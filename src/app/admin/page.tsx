'use client';
import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, getDoc, Timestamp } from 'firebase/firestore';
import { ClassCard } from '@/components/ui/ClassCard';
import { ClassSession, User } from '@/types';
import { format } from 'date-fns';

export default function AdminDashboard() {
  const [todayClasses, setTodayClasses] = useState<ClassSession[]>([]);
  const [coaches, setCoaches] = useState<Record<string, User>>({});
  const [stats, setStats] = useState({ classes: 0, bookings: 0, reminders: 0, lowCredits: 0 });
  const [lowCreditStudents, setLowCreditStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [studioId, setStudioId] = useState('leahfit-melbourne');

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    try {
      const todayStr = format(new Date(), 'yyyy-MM-dd');

      // 今日课程
      const classesSnap = await getDocs(
        query(
          collection(db, 'classes'),
          where('studioId', '==', studioId),
          where('date', '==', todayStr),
          orderBy('startTime')
        )
      );
      const classes = classesSnap.docs.map(d => ({ id: d.id, ...d.data() } as ClassSession));
      setTodayClasses(classes);

      // 教练信息
      const coachIds = Array.from(new Set(classes.map(c => c.coachId)));
      const coachMap: Record<string, User> = {};
      for (const cid of coachIds) {
        const cd = await getDoc(doc(db, 'users', cid));
        if (cd.exists()) coachMap[cid] = { id: cd.id, ...cd.data() } as User;
      }
      setCoaches(coachMap);

      // 统计
      let totalBookings = 0;
      classes.forEach(c => { totalBookings += c.bookedCount; });

      // 低课时学员
      const usersSnap = await getDocs(
        query(collection(db, 'users'), where('studioId', '==', studioId), where('role', '==', 'student'))
      );
      const students = usersSnap.docs.map(d => ({ id: d.id, ...d.data() } as User));
      const low = students.filter(s => {
        const balances = s.creditBalances || {};
        return Object.values(balances).some(v => v < 2);
      });

      setStats({
        classes: classes.length,
        bookings: totalBookings,
        reminders: classes.filter(c => !c.reminderSent).length,
        lowCredits: low.length,
      });
      setLowCreditStudents(low);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const statCards = [
    { label: '今日课程', value: stats.classes, emoji: '📅', color: 'text-green-brand', bg: 'bg-green-soft/50' },
    { label: '今日预约', value: stats.bookings, emoji: '👥', color: 'text-purple-600', bg: 'bg-purple-100' },
    { label: '未发提醒', value: stats.reminders, emoji: '💬', color: 'text-yellow-deep', bg: 'bg-yellow-soft/50' },
    { label: '课时告警', value: stats.lowCredits, emoji: '⚠️', color: 'text-red-dot', bg: 'bg-red-50' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-ink-soft">加载中...</div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* 统计卡 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <div key={s.label} className={`${s.bg} rounded-2xl p-4`}>
            <div className="text-2xl mb-1">{s.emoji}</div>
            <div className={`text-3xl font-num font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-ink-soft mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* 今日课程 */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-ink">今日课程</h2>
          <span className="text-sm text-ink-soft">{format(new Date(), 'yyyy年MM月dd日')}</span>
        </div>
        {todayClasses.length === 0 ? (
          <div className="bg-white rounded-card p-8 text-center text-ink-soft">今日暂无课程</div>
        ) : (
          <div className="space-y-4">
            {todayClasses.map((c) => (
              <ClassCard
                key={c.id}
                classData={c}
                coachName={coaches[c.coachId]?.name || '教练'}
                showAction="admin"
              />
            ))}
          </div>
        )}
      </div>

      {/* 续费提醒 */}
      {lowCreditStudents.length > 0 && (
        <div className="bg-white rounded-card p-5">
          <h3 className="font-bold text-ink mb-4">⚠️ 课时即将耗尽</h3>
          <div className="space-y-3">
            {lowCreditStudents.map((s) => (
              <div key={s.id} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-ink/10 flex items-center justify-center font-bold text-sm text-ink">
                  {s.name[0]}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium text-ink">{s.name}</div>
                  <div className="text-xs text-ink-soft">
                    {Object.entries(s.creditBalances || {}).map(([k, v]) => `${k}: ${v}节`).join(' | ')}
                  </div>
                </div>
                <div className="text-red-dot font-num font-bold">{Object.values(s.creditBalances || {}).reduce((a, b) => a + b, 0)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
