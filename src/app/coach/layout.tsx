'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push('/login');
        return;
      }
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const data = userDoc.data();
        const role = data?.role;
        if (role !== 'coach' && role !== 'admin') {
          router.push('/login');
          return;
        }
        setUserName(data?.name || 'Coach');
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-ink-soft">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col max-w-[430px] mx-auto">
      {/* Header */}
      <div className="bg-yellow-brand px-5 pt-12 pb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green-mid to-green-deep text-white font-bold flex items-center justify-center text-sm">L</div>
          <div>
            <div className="font-bold text-ink text-sm">LeahFit</div>
            <div className="text-[10px] text-ink-soft">教练端</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-ink">{userName}</span>
          <div className="w-8 h-8 rounded-full bg-ink/10 flex items-center justify-center text-xs font-bold text-ink">{userName[0]}</div>
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 p-4 pb-24">{children}</main>

      {/* Bottom tab */}
      <div className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto bg-white/96 backdrop-blur-xl border-t border-black/[0.08] pt-2.5 pb-6 flex justify-around z-30">
        {[
          { emoji: '🏠', label: '今日', href: '/coach' },
          { emoji: '📅', label: '课表', href: '/coach/classes' },
          { emoji: '👥', label: '学员', href: '/coach/students' },
          { emoji: '👤', label: '我的', href: '/coach/me' },
        ].map(t => (
          <a key={t.label} href={t.href} className="flex flex-col items-center gap-1 px-2 py-1 text-ink-soft">
            <span className="text-[22px] leading-none">{t.emoji}</span>
            <span className="text-[11px] font-medium">{t.label}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
