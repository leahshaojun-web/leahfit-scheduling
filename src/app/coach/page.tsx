'use client';
import { useEffect, useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, getDoc, Timestamp } from 'firebase/firestore';
import { ClassSession, User } from '@/types';
import { format, isSameDay } from 'date-fns';

export default function CoachTodayPage() {
  const [todayClasses, setTodayClasses] = useState<ClassSession[]>([]);
  const [coachesMap, setCoachesMap] = useState<Record<string, User>>({});
  const [stats, setStats] = useState({ total: 0, completed: 0, upcoming: 0, unsigned: 0 });
  const [loading, setLoading] = useState(true);
  const [studioId] = useState('leahfit-melbourne');
  const [coachId, setCoachId] = useState('');

  useEffect(() => {
    if (auth.currentUser) {
      setCoachId(auth.currentUser.uid);
      loadToday();
    }
  }, []);

  async function loadToday() {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const snap = await getDocs(
        query(
          collection(db, 'classes'),
          where('studioId', '==', studioId),
          where('coachId', '==', auth.currentUser.uid),
          where('date', '==', todayStr),
          orderBy('startTime')
        )
      );
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassSession));
      setTodayClasses(list);

      const now = new Date();
      const completed = list.filter(c => c.status === 'completed').length;
      const upcoming = list.filter(c => c.startTime.toDate() > now).length;
      const unsigned = list.filter(c => c.status === 'scheduled' && !c.attendanceMarked).length;
      setStats({ total: list.length, completed, upcoming, unsigned });

      // 教练信息（虽然都是自己）
      const coachDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (coachDoc.exists()) {
        setCoachesMap({ [auth.currentUser.uid]: { id: coachDoc.id, ...coachDoc.data() } as User });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div className="text-center py-12 text-ink-soft">加载中...</div>;

  return (
    <div className="space-y-5">
      {/* 统计卡 */}
      <div className="bg-gradient-to-br from-green-deep to-green-brand rounded-2xl p-5 text-white">
        <div className="text-sm opacity-90 mb-1">今天 · {format(new Date(), 'EEEE, MMM d')}</div>
        <div className="text-2xl font-bold mb-3">你今天有 {stats.total} 节课</div>
        <div className="flex gap-4">
          <div>
            <div className="text-2xl font-num font-bold">{stats.completed}</div>
            <div className="text-[11px] opacity-80">已完成</div>
          </div>
          <div>
            <div className="text-2xl font-num font-bold">{stats.upcoming}</div>
            <div className="text-[11px] opacity-80">即将</div>
          </div>
          <div>
            <div className="text-2xl font-num font-bold">{stats.unsigned}</div>
            <div className="text-[11px] opacity-80">未签到</div>
          </div>
        </div>
      </div>

      {/* 今日课程 */}
      <div>
        <h3 className="font-bold text-ink mb-3">今日课程</h3>
        {todayClasses.length === 0 ? (
          <div className="bg-white rounded-card p-8 text-center text-ink-soft">今日暂无课程</div>
        ) : (
          <div className="space-y-3">
            {todayClasses.map(c => {
              const coach = coachesMap[c.coachId];
              const start = c.startTime.toDate();
              const end = c.endTime.toDate();
              const fmt = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
              const isFull = c.bookedCount >= c.capacity;

              return (
                <div key={c.id} className="bg-white rounded-card overflow-hidden">
                  <div className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-bold text-ink">{c.nameZh}</div>
                        <div className="text-xs text-ink-soft">{fmt(start)} - {fmt(end)} · {c.room}</div>
                      </div>
                      <div className={`text-xs px-2 py-1 rounded-full font-medium ${
                        c.status === 'completed' ? 'bg-green-soft text-green-deep' :
                        c.attendanceMarked ? 'bg-green-soft text-green-deep' :
                        'bg-yellow-soft text-yellow-deep'
                      }`}>
                        {c.status === 'completed' ? '已完成' : c.attendanceMarked ? '已签到' : '待签到'}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-mid to-green-deep text-white text-xs font-bold flex items-center justify-center">
                          {coach?.name?.[0] || 'L'}
                        </div>
                        <span className="text-sm text-ink">{coach?.name || 'LeahFit'}</span>
                        <span className="text-xs text-ink-soft font-num">{c.bookedCount}/{c.capacity}</span>
                        {isFull && <span className="bg-red-dot text-white text-[10px] px-1.5 py-0.5 rounded-full">满</span>}
                      </div>
                      <a href={`/coach/classes/${c.id}`} className="px-3 py-1.5 rounded-lg bg-green-brand text-white text-xs font-medium">
                        签到 ✓
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
