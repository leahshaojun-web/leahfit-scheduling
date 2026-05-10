'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

const navItems = [
  { label: '今日总览', href: '/admin', emoji: '🏠' },
  { label: '课表排班', href: '/admin/classes', emoji: '📅' },
  { label: '学员管理', href: '/admin/students', emoji: '👥' },
  { label: '微信提醒', href: '/admin/reminders', emoji: '💬' },
  { label: '设置', href: '/admin/settings', emoji: '⚙️' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [userName, setUserName] = useState('');
  const [studioName, setStudioName] = useState('LeahFit');
  const [loading, setLoading] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push('/login');
        return;
      }
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const data = userDoc.data();
        if (!data || data.role !== 'admin') {
          router.push('/login');
          return;
        }
        setUserName(data.name || 'Admin');
        if (data.studioId) {
          const studioDoc = await getDoc(doc(db, 'studios', data.studioId));
          if (studioDoc.exists()) {
            setStudioName(studioDoc.data().name || 'LeahFit');
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [router]);

  async function handleLogout() {
    await signOut(auth);
    router.push('/login');
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-ink-soft">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-60 flex-col bg-white border-r border-ink/8 sticky top-0 h-screen">
        <div className="p-5 border-b border-ink/8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-mid to-green-deep text-white font-bold flex items-center justify-center">L</div>
            <div>
              <div className="font-bold text-ink text-sm">{studioName}</div>
              <div className="text-xs text-ink-soft">Admin</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                pathname === item.href
                  ? 'bg-green-soft text-green-deep'
                  : 'text-ink-soft hover:bg-ink/5'
              }`}
            >
              <span className="text-lg">{item.emoji}</span>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="p-4 border-t border-ink/8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-ink/10 flex items-center justify-center text-xs font-bold text-ink">{userName[0]}</div>
            <div className="text-sm text-ink">{userName}</div>
          </div>
          <button onClick={handleLogout} className="w-full py-2 text-xs text-ink-soft hover:text-ink border border-ink/10 rounded-lg">退出登录</button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-white border-b border-ink/8 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-mid to-green-deep text-white font-bold flex items-center justify-center text-sm">L</div>
          <span className="font-bold text-ink">{studioName}</span>
        </div>
        <button onClick={() => setMobileNavOpen(!mobileNavOpen)} className="text-ink-soft text-xl">
          {mobileNavOpen ? '✕' : '☰'}
        </button>
      </div>

      {/* Mobile nav overlay */}
      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-white pt-16">
          <nav className="p-4 space-y-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium ${
                  pathname === item.href
                    ? 'bg-green-soft text-green-deep'
                    : 'text-ink-soft'
                }`}
              >
                <span className="text-xl">{item.emoji}</span>
                {item.label}
              </a>
            ))}
            <div className="pt-4 mt-4 border-t border-ink/8">
              <button onClick={handleLogout} className="w-full py-3 text-red-dot font-medium">退出登录</button>
            </div>
          </nav>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 md:p-8 pt-16 md:pt-8">
        {children}
      </main>
    </div>
  );
}
