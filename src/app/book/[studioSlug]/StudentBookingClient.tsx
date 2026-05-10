'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, getDoc, limit, Timestamp, addDoc, updateDoc, runTransaction } from 'firebase/firestore';
import { ClassSession, CourseCategory, User } from '@/types';
import { format, addDays, isSameDay } from 'date-fns';

const FALLBACK_GRADIENTS: Record<CourseCategory, string> = {
  pilates: 'linear-gradient(135deg, #C8B59A, #7A6E5C)',
  strength: 'linear-gradient(135deg, #4A4038, #1A1310)',
  pt: 'linear-gradient(135deg, #685A4A, #2A1F18)',
  kids: 'linear-gradient(135deg, #E5C088, #B88848)',
  postnatal: 'linear-gradient(135deg, #E5A89E, #B0635A)',
  bungee: 'linear-gradient(135deg, #B0A4C8, #7A6DA0)',
  yoga: 'linear-gradient(135deg, #A8CC92, #5C7A4A)',
};

export default function StudentBookingClient() {
  const params = useParams();
  const searchParams = useSearchParams();
  const studioSlug = params.studioSlug as string;
  const userToken = searchParams.get('u');

  const [studioId, setStudioId] = useState('');
  const [studioName, setStudioName] = useState('LeahFit');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [coaches, setCoaches] = useState<Record<string, User>>({});
  const [bookings, setBookings] = useState<Record<string, { status: string; bookingId: string }>>({});
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [phoneDialog, setPhoneDialog] = useState(false);
  const [phone, setPhone] = useState('');
  const [pendingClassId, setPendingClassId] = useState('');

  const datePills = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));

  useEffect(() => { loadStudio(); }, [studioSlug]);
  useEffect(() => { if (studioId) loadDayClasses(); }, [studioId, selectedDate]);
  useEffect(() => { if (userToken && studioId) identifyUser(); }, [userToken, studioId]);

  async function loadStudio() {
    try {
      const snap = await getDocs(query(collection(db, 'studios'), where('slug', '==', studioSlug), limit(1)));
      if (!snap.empty) {
        const data = snap.docs[0].data();
        setStudioId(snap.docs[0].id);
        setStudioName(data.name || 'LeahFit');
      }
    } catch (e) { console.error(e); }
  }

  async function identifyUser() {
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('publicAccessToken', '==', userToken), limit(1)));
      if (!snap.empty) {
        const u = { id: snap.docs[0].id, ...snap.docs[0].data() } as User;
        setCurrentUser(u);
        loadUserBookings(u.id);
      }
    } catch (e) { console.error(e); }
  }

  async function loadUserBookings(userId: string) {
    const allClassesSnap = await getDocs(query(collection(db, 'classes'), where('studioId', '==', studioId)));
    const bookingMap: Record<string, { status: string; bookingId: string }> = {};
    for (const c of allClassesSnap.docs) {
      const bSnap = await getDocs(query(
        collection(db, 'classes', c.id, 'bookings'),
        where('userId', '==', userId),
        where('status', 'in', ['booked', 'waitlist'])
      ));
      bSnap.docs.forEach(d => { bookingMap[c.id] = { status: d.data().status, bookingId: d.id }; });
    }
    setBookings(bookingMap);
  }

  async function loadDayClasses() {
    setLoading(true);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const snap = await getDocs(
        query(
          collection(db, 'classes'),
          where('studioId', '==', studioId),
          where('date', '==', dateStr),
          where('status', 'in', ['scheduled', 'confirmed']),
          orderBy('startTime')
        )
      );
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassSession));
      setClasses(list);
      const coachIds = Array.from(new Set(list.map(c => c.coachId)));
      const map: Record<string, User> = {};
      for (const cid of coachIds) {
        const cd = await getDoc(doc(db, 'users', cid));
        if (cd.exists()) map[cid] = { id: cd.id, ...cd.data() } as User;
      }
      setCoaches(map);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  function handleBookClick(classId: string) {
    if (!currentUser) { setPendingClassId(classId); setPhoneDialog(true); return; }
    performBooking(classId);
  }

  async function performBooking(classId: string) {
    if (!currentUser) return;
    try {
      await runTransaction(db, async (tx) => {
        const classRef = doc(db, 'classes', classId);
        const classSnap = await tx.get(classRef);
        if (!classSnap.exists()) throw new Error('课程不存在');
        const cData = classSnap.data() as ClassSession;
        const existingSnap = await getDocs(query(
          collection(db, 'classes', classId, 'bookings'),
          where('userId', '==', currentUser.id),
          where('status', 'in', ['booked', 'waitlist'])
        ));
        if (!existingSnap.empty) throw new Error('你已预约过这节课');
        const isFull = cData.bookedCount >= cData.capacity;
        const bRef = doc(collection(db, 'classes', classId, 'bookings'));
        if (isFull) {
          tx.set(bRef, {
            userId: currentUser.id, userName: currentUser.name, userPhone: currentUser.phone,
            status: 'waitlist', bookedAt: Timestamp.now(), creditDeducted: false,
          });
          tx.update(classRef, { waitlistCount: cData.waitlistCount + 1 });
        } else {
          tx.set(bRef, {
            userId: currentUser.id, userName: currentUser.name, userPhone: currentUser.phone,
            status: 'booked', bookedAt: Timestamp.now(), creditDeducted: false,
          });
          tx.update(classRef, { bookedCount: cData.bookedCount + 1 });
        }
      });
      alert('预约成功！');
      loadDayClasses();
      if (currentUser) loadUserBookings(currentUser.id);
    } catch (e: any) { alert(e.message || '预约失败'); }
  }

  async function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) return;
    try {
      const snap = await getDocs(query(
        collection(db, 'users'),
        where('phone', '==', phone.trim()),
        where('studioId', '==', studioId),
        limit(1)
      ));
      if (snap.empty) { alert('未找到该手机号，请联系教练注册'); return; }
      const u = { id: snap.docs[0].id, ...snap.docs[0].data() } as User;
      setCurrentUser(u);
      loadUserBookings(u.id);
      setPhoneDialog(false);
      if (pendingClassId) performBooking(pendingClassId);
    } catch (e: any) { alert('验证失败：' + e.message); }
  }

  return (
    <div className="min-h-screen bg-[#E8E4DA]" style={{ fontFamily: "'Noto Sans SC','Inter',-apple-system,sans-serif" }}>
      <div className="max-w-[430px] mx-auto min-h-screen bg-[#F2F0EA] relative shadow-xl">
        <div className="bg-[#F5C842] px-6 pt-14 pb-7">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[32px] font-bold text-[#1F2418] tracking-tight">约课管理</h1>
              <p className="text-sm text-[#5C5C52] mt-1">{studioName}</p>
            </div>
            <div className="flex items-center bg-[#FCE9A8] rounded-full px-3.5 py-2 gap-2 text-sm text-[#5C5C52]">
              <span>···</span>
              <span className="w-px h-3.5 bg-[#1F2418]/18" />
              <span>⊙</span>
            </div>
          </div>
        </div>

        <div className="bg-[#F2F0EA] pt-5 pb-2">
          <div className="flex items-center justify-between px-6 mb-4">
            <h2 className="text-xl font-bold text-[#1F2418]">课程表</h2>
            <span className="text-2xl text-[#9C9C90]">📅</span>
          </div>
          <div className="flex gap-0 px-4 overflow-x-auto no-scrollbar">
            {datePills.map((d) => {
              const isToday = isSameDay(d, new Date());
              const isActive = isSameDay(d, selectedDate);
              return (
                <button key={d.toISOString()} onClick={() => setSelectedDate(d)}
                  className={`flex-1 min-w-[46px] text-center py-2.5 rounded-full transition-all ${isActive ? 'bg-[#5DB87C]' : 'hover:bg-white/50'}`}>
                  <div className={`text-[13px] font-medium mb-1.5 ${isActive ? 'text-white font-semibold' : isToday ? 'text-[#5DB87C]' : 'text-[#5C5C52]'}`}>
                    {isToday ? '今' : format(d, 'EEE')}
                  </div>
                  <div className={`text-lg font-semibold font-num leading-none ${isActive ? 'text-white font-bold' : isToday ? 'text-[#5DB87C]' : 'text-[#5C5C52]'}`}>
                    {isToday ? '今' : format(d, 'd')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-4 pb-32 pt-4 space-y-4">
          {loading ? (
            <div className="text-center py-12 text-[#9C9C90]">加载中...</div>
          ) : classes.length === 0 ? (
            <div className="text-center py-12 text-[#9C9C90]">今日暂无课程</div>
          ) : (
            classes.map((c) => {
              const coach = coaches[c.coachId];
              const myBooking = bookings[c.id];
              const isFull = c.bookedCount >= c.capacity;
              const stars = '★'.repeat(c.difficulty) + '☆'.repeat(5 - c.difficulty);
              const start = c.startTime.toDate();
              const end = c.endTime.toDate();
              const fmt = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
              let btnLabel = '代约';
              let btnClass = 'bg-[#5DB87C] text-white';
              if (myBooking?.status === 'booked') { btnLabel = '已预约'; btnClass = 'bg-white/95 text-[#5C5C52]'; }
              else if (myBooking?.status === 'waitlist') { btnLabel = '代排队'; btnClass = 'bg-white/95 text-[#3D8859]'; }
              else if (isFull) { btnLabel = '代排队'; btnClass = 'bg-white/95 text-[#3D8859]'; }
              return (
                <div key={c.id} className="relative h-[200px] rounded-[18px] overflow-hidden shadow-[0_4px_16px_rgba(0,0,0,0.08)] cursor-pointer active:scale-[0.99] transition-transform"
                  style={{
                    backgroundImage: c.coverImageUrl
                      ? `linear-gradient(135deg,rgba(0,0,0,0.15)_0%,rgba(0,0,0,0.55)_100%),url(${c.coverImageUrl})`
                      : `${FALLBACK_GRADIENTS[c.category]},${FALLBACK_GRADIENTS[c.category]}`,
                    backgroundSize: 'cover', backgroundPosition: 'center',
                  }}>
                  <div className="absolute inset-0 p-[18px] flex flex-col justify-between text-white">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[21px] font-bold leading-tight mb-2 drop-shadow-md">{c.nameZh}</h3>
                        <div className="text-xs text-white/85">难度 <span className="text-[#FFC93C] tracking-wider">{stars}</span></div>
                      </div>
                      <div className="text-right ml-3.5 flex-shrink-0">
                        <div className="text-[26px] font-semibold font-num drop-shadow-md leading-none">{fmt(start)}</div>
                        <div className="text-[11px] text-white/85 mt-1">{fmt(end)} 结束</div>
                      </div>
                    </div>
                    <div className="flex justify-between items-end">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#A8CC92] to-[#5C7A4A] flex items-center justify-center text-white font-bold border-2 border-white/40 font-num text-base">
                          {coach?.name?.[0] || 'L'}
                        </div>
                        <div>
                          <div className="text-[13px] font-semibold drop-shadow">{coach?.name || 'LeahFit'}</div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="text-[13px] font-medium font-num">{c.bookedCount}/{c.capacity}</span>
                            {isFull && <span className="bg-[#E8615E] text-white text-[10px] px-1.5 py-0.5 rounded-full font-medium">满</span>}
                            {!isFull && c.minToOpen > 1 && c.bookedCount < c.minToOpen && (
                              <span className="bg-black/45 text-white/95 text-[11px] px-2 py-0.5 rounded-full backdrop-blur-sm">满 {c.minToOpen} 人开课</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button onClick={() => handleBookClick(c.id)}
                        className={`px-6 py-2.5 rounded-full font-semibold text-[15px] active:scale-95 transition-transform shadow-md ${btnClass}`}>
                        {btnLabel}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto bg-white/96 backdrop-blur-xl border-t border-black/[0.08] pt-2.5 pb-6 flex justify-around z-30">
          {[
            { emoji: '🏠', label: '今天' },
            { emoji: '📅', label: '课程', active: true },
            { emoji: '👥', label: '会员' },
            { emoji: '📊', label: '报表' },
            { emoji: '🏢', label: '场馆' },
          ].map(t => (
            <div key={t.label} className={`flex flex-col items-center gap-1 px-2 py-1 cursor-pointer ${t.active ? 'text-[#1F2418]' : 'text-[#9C9C90]'}`}>
              <span className="text-[22px] leading-none">{t.emoji}</span>
              <span className="text-[11px] font-medium">{t.label}</span>
            </div>
          ))}
        </div>

        {phoneDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setPhoneDialog(false)}>
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-modal" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-bold text-[#1F2418] mb-4">验证手机号</h3>
              <p className="text-sm text-[#5C5C52] mb-4">请输入你注册时使用的手机号</p>
              <form onSubmit={handlePhoneSubmit} className="space-y-4">
                <input type="tel" placeholder="手机号" value={phone} onChange={e => setPhone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#F2F0EA] border border-[#1F2418]/10 focus:border-[#5DB87C] outline-none" />
                <button type="submit" className="w-full py-3 rounded-full bg-[#5DB87C] text-white font-semibold shadow-md active:scale-95 transition-transform">
                  验证并预约
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
