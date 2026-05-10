'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, getDoc, Timestamp, addDoc, updateDoc, runTransaction, limit, orderBy } from 'firebase/firestore';
import { User, CreditTransaction, ClassSession, Booking } from '@/types';
import { format } from 'date-fns';

export default function StudentDetailClient() {
  const params = useParams();
  const userId = params.id as string;
  const [student, setStudent] = useState<User | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [bookings, setBookings] = useState<(Booking & { className: string; classDate: string; startTime: string })[]>([]);
  const [activeTab, setActiveTab] = useState<'bookings' | 'history' | 'notes' | 'info'>('bookings');
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [rechargeForm, setRechargeForm] = useState({ category: 'pilates', sessions: 10, validDays: 90, amount: 0, notes: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userId) loadStudent();
  }, [userId]);

  async function loadStudent() {
    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'users', userId));
      if (snap.exists()) setStudent({ id: snap.id, ...snap.data() } as User);

      const txSnap = await getDocs(
        query(collection(db, 'creditTransactions'), where('userId', '==', userId), orderBy('createdAt', 'desc'))
      );
      setTransactions(txSnap.docs.map(d => ({ id: d.id, ...d.data() } as CreditTransaction)));

      const allClassesSnap = await getDocs(collection(db, 'classes'));
      const bookingList: any[] = [];
      for (const c of allClassesSnap.docs) {
        const bSnap = await getDocs(query(
          collection(db, 'classes', c.id, 'bookings'),
          where('userId', '==', userId)
        ));
        bSnap.docs.forEach(d => {
          const cData = c.data() as ClassSession;
          bookingList.push({
            id: d.id, ...d.data(),
            className: cData.nameZh,
            classDate: cData.date,
            startTime: format(cData.startTime.toDate(), 'HH:mm'),
          });
        });
      }
      bookingList.sort((a, b) => b.bookedAt.toMillis() - a.bookedAt.toMillis());
      setBookings(bookingList);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleRecharge(e: React.FormEvent) {
    e.preventDefault();
    try {
      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', userId);
        const userSnap = await tx.get(userRef);
        const balances = userSnap.data()?.creditBalances || {};
        const newBalance = (balances[rechargeForm.category] || 0) + rechargeForm.sessions;

        const txRef = doc(collection(db, 'creditTransactions'));
        tx.set(txRef, {
          studioId: student?.studioId,
          userId,
          type: 'purchase',
          category: rechargeForm.category,
          amount: rechargeForm.sessions,
          balanceAfter: newBalance,
          expiresAt: Timestamp.fromDate(new Date(Date.now() + rechargeForm.validDays * 86400000)),
          notes: rechargeForm.notes,
          createdAt: Timestamp.now(),
          createdBy: 'admin',
        });

        tx.update(userRef, {
          [`creditBalances.${rechargeForm.category}`]: newBalance,
          updatedAt: Timestamp.now(),
        });
      });
      setRechargeOpen(false);
      loadStudent();
    } catch (e: any) {
      alert('充值失败：' + e.message);
    }
  }

  if (loading) return <div className="text-center py-12 text-ink-soft">加载中...</div>;
  if (!student) return <div className="text-center py-12 text-ink-soft">学员不存在</div>;

  const categories = ['pilates', 'strength', 'pt', 'kids', 'postnatal', 'bungee', 'yoga'];
  const catLabels: Record<string, string> = {
    pilates: '普拉提', strength: '力量训练', pt: '私教', kids: '儿童体能',
    postnatal: '产后恢复', bungee: '室内蹦极', yoga: '瑜伽',
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-card p-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-mid to-green-deep text-white text-2xl font-bold flex items-center justify-center">
            {student.name[0]}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-ink">{student.name}</h2>
              {student.nameEn && <span className="text-sm text-ink-soft">{student.nameEn}</span>}
            </div>
            <div className="text-sm text-ink-soft mt-1">
              {student.wechatName && `微信：${student.wechatName}`}
              {student.phone && ` · ${student.phone}`}
            </div>
            <div className="flex items-center gap-2 mt-2">
              {student.membershipStatus && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  student.membershipStatus === 'active' ? 'bg-green-soft text-green-deep' :
                  student.membershipStatus === 'paused' ? 'bg-yellow-soft text-yellow-deep' :
                  'bg-ink/5 text-ink-soft'
                }`}>
                  {student.membershipStatus}
                </span>
              )}
              {student.joinedAt && (
                <span className="text-[10px] text-ink-faint">
                  加入于 {format(student.joinedAt.toDate(), 'yyyy-MM-dd')}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-ink">课时余额</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {categories.map(cat => {
            const balance = student.creditBalances?.[cat] || 0;
            const low = balance <= 2 && balance > 0;
            const empty = balance === 0;
            return (
              <div key={cat} className={`rounded-xl p-4 ${empty ? 'bg-ink/5' : low ? 'bg-red-50' : 'bg-green-soft/50'}`}>
                <div className="text-xs text-ink-soft mb-1">{catLabels[cat]}</div>
                <div className={`text-2xl font-num font-bold ${empty ? 'text-ink-faint' : low ? 'text-red-dot' : 'text-green-deep'}`}>
                  {balance}节
                </div>
                <button
                  onClick={() => { setRechargeForm(f => ({ ...f, category: cat })); setRechargeOpen(true); }}
                  className="mt-2 text-xs text-green-deep font-medium hover:underline"
                >
                  + 充值
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex gap-1 bg-white rounded-xl p-1">
        {[
          { key: 'bookings' as const, label: '📅 预约历史' },
          { key: 'history' as const, label: '💰 课时流水' },
          { key: 'notes' as const, label: '📝 备注' },
          { key: 'info' as const, label: '👤 信息' },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === t.key ? 'bg-green-brand text-white' : 'text-ink-soft hover:bg-ink/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'bookings' && (
        <div className="space-y-2">
          {bookings.length === 0 ? (
            <div className="bg-white rounded-card p-8 text-center text-ink-soft">暂无预约记录</div>
          ) : (
            bookings.map(b => (
              <div key={b.id} className="bg-white rounded-xl p-4 flex items-center justify-between">
                <div>
                  <div className="font-medium text-ink">{b.className}</div>
                  <div className="text-xs text-ink-soft mt-0.5">{b.classDate} {b.startTime}</div>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                  b.status === 'booked' ? 'bg-green-soft text-green-deep' :
                  b.status === 'attended' ? 'bg-green-brand text-white' :
                  b.status === 'absent' ? 'bg-red-50 text-red-dot' :
                  b.status === 'cancelled' ? 'bg-ink/5 text-ink-soft' :
                  'bg-yellow-soft text-yellow-deep'
                }`}>
                  {b.status === 'booked' ? '已预约' : b.status === 'attended' ? '已出席' : b.status === 'absent' ? '缺席' : b.status === 'cancelled' ? '已取消' : b.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-2">
          {transactions.length === 0 ? (
            <div className="bg-white rounded-card p-8 text-center text-ink-soft">暂无课时流水</div>
          ) : (
            transactions.map(tx => (
              <div key={tx.id} className="bg-white rounded-xl p-4 flex items-center justify-between">
                <div>
                  <div className="font-medium text-ink text-sm">
                    {tx.type === 'purchase' ? '充值' : tx.type === 'deduct' ? '扣课' : tx.type === 'refund' ? '退款' : tx.type}
                    {' '}
                    <span className={tx.amount > 0 ? 'text-green-deep' : 'text-red-dot'}>
                      {tx.amount > 0 ? '+' : ''}{tx.amount} 节
                    </span>
                  </div>
                  <div className="text-xs text-ink-soft mt-0.5">
                    {catLabels[tx.category] || tx.category} · 余额 {tx.balanceAfter} 节
                  </div>
                  {tx.notes && <div className="text-xs text-ink-faint mt-0.5">{tx.notes}</div>}
                </div>
                <div className="text-xs text-ink-faint">
                  {tx.createdAt ? format(tx.createdAt.toDate(), 'MM-dd HH:mm') : ''}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="bg-white rounded-card p-4">
          <textarea
            defaultValue={student.notes || ''}
            className="w-full h-40 resize-none outline-none text-sm text-ink"
            placeholder="学员备注..."
          />
        </div>
      )}

      {activeTab === 'info' && (
        <div className="bg-white rounded-card p-4 space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-ink-soft">姓名</span><span className="text-ink">{student.name}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">英文名</span><span className="text-ink">{student.nameEn || '-'}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">微信</span><span className="text-ink">{student.wechatName || '-'}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">手机</span><span className="text-ink">{student.phone || '-'}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">邮箱</span><span className="text-ink">{student.email || '-'}</span></div>
          <div className="flex justify-between"><span className="text-ink-soft">语言</span><span className="text-ink">{student.language === 'zh' ? '中文' : 'English'}</span></div>
        </div>
      )}

      {rechargeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setRechargeOpen(false)}>
          <div className="bg-bg rounded-2xl w-full max-w-sm p-6 shadow-modal" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-ink mb-4">充值 - {catLabels[rechargeForm.category]}</h3>
            <form onSubmit={handleRecharge} className="space-y-4">
              <div>
                <label className="block text-sm text-ink-soft mb-1.5">节数</label>
                <input type="number" min={1} value={rechargeForm.sessions}
                  onChange={e => setRechargeForm(f => ({ ...f, sessions: Number(e.target.value) }))}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
              </div>
              <div>
                <label className="block text-sm text-ink-soft mb-1.5">有效期（天）</label>
                <input type="number" min={1} value={rechargeForm.validDays}
                  onChange={e => setRechargeForm(f => ({ ...f, validDays: Number(e.target.value) }))}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
              </div>
              <div>
                <label className="block text-sm text-ink-soft mb-1.5">金额（分）</label>
                <input type="number" min={0} value={rechargeForm.amount}
                  onChange={e => setRechargeForm(f => ({ ...f, amount: Number(e.target.value) }))}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
              </div>
              <div>
                <label className="block text-sm text-ink-soft mb-1.5">备注</label>
                <input type="text" value={rechargeForm.notes}
                  onChange={e => setRechargeForm(f => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setRechargeOpen(false)} className="flex-1 py-3 rounded-pill border border-ink/10 text-ink-soft font-semibold">取消</button>
                <button type="submit" className="flex-1 py-3 rounded-pill bg-green-brand text-white font-semibold shadow-cta">确认充值</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
