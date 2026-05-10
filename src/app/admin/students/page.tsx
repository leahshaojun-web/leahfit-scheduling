'use client';
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, Timestamp } from 'firebase/firestore';
import { User } from '@/types';

export default function StudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'paused' | 'inactive' | 'followUp' | 'lowCredit'>('all');
  const [loading, setLoading] = useState(true);
  const [studioId] = useState('leahfit-melbourne');

  useEffect(() => {
    loadStudents();
  }, []);

  async function loadStudents() {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'users'), where('studioId', '==', studioId), where('role', '==', 'student'), orderBy('name'))
      );
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() } as User)));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    let list = students;
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(u =>
        u.name?.toLowerCase().includes(s) ||
        u.wechatName?.toLowerCase().includes(s) ||
        u.phone?.includes(s)
      );
    }
    if (filter === 'active') list = list.filter(u => u.membershipStatus === 'active');
    if (filter === 'paused') list = list.filter(u => u.membershipStatus === 'paused');
    if (filter === 'inactive') list = list.filter(u => u.membershipStatus === 'inactive');
    if (filter === 'followUp') list = list.filter(u => u.needsFollowUp);
    if (filter === 'lowCredit') list = list.filter(u => {
      const b = u.creditBalances || {};
      return Object.values(b).some(v => v < 2);
    });
    return list;
  }, [students, search, filter]);

  const filters = [
    { key: 'all', label: '全部' },
    { key: 'active', label: 'Active' },
    { key: 'paused', label: 'Paused' },
    { key: 'inactive', label: 'Inactive' },
    { key: 'followUp', label: '重点跟进' },
    { key: 'lowCredit', label: '课时≤2' },
  ] as const;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* 工具栏 */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="搜索姓名 / 微信 / 手机号..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none text-sm"
        />
        <button className="px-4 py-2.5 rounded-lg bg-green-brand text-white font-semibold text-sm shadow-cta">+ 新增学员</button>
      </div>

      {/* 过滤器 */}
      <div className="flex flex-wrap gap-2">
        {filters.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === f.key ? 'bg-green-brand text-white' : 'bg-white text-ink-soft border border-ink/10'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* 列表 */}
      {loading ? (
        <div className="text-center py-12 text-ink-soft">加载中...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-card p-8 text-center text-ink-soft">暂无学员</div>
      ) : (
        <div className="space-y-2">
          {filtered.map(u => {
            const totalCredits = Object.values(u.creditBalances || {}).reduce((a, b) => a + b, 0);
            return (
              <div
                key={u.id}
                onClick={() => router.push(`/admin/students/${u.id}`)}
                className="bg-white rounded-card p-4 flex items-center gap-4 cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="w-12 h-12 rounded-full bg-ink/10 flex items-center justify-center font-bold text-ink flex-shrink-0">
                  {u.name?.[0] || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">{u.name}</span>
                    {u.nameEn && <span className="text-xs text-ink-soft">{u.nameEn}</span>}
                  </div>
                  <div className="text-xs text-ink-soft mt-0.5">
                    {u.wechatName && `微信：${u.wechatName}`} {u.phone && `· ${u.phone}`}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    {u.membershipStatus && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        u.membershipStatus === 'active' ? 'bg-green-soft text-green-deep' :
                        u.membershipStatus === 'paused' ? 'bg-yellow-soft text-yellow-deep' :
                        'bg-ink/5 text-ink-soft'
                      }`}>
                        {u.membershipStatus}
                      </span>
                    )}
                    {u.needsFollowUp && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-50 text-red-dot font-medium">需跟进</span>
                    )}
                  </div>
                </div>
                <div className={`text-lg font-num font-bold ${totalCredits <= 2 ? 'text-red-dot' : 'text-green-deep'}`}>
                  {totalCredits}节
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
