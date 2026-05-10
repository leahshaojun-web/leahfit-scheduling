'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc } from 'firebase/firestore';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const userDoc = await getDoc(doc(db, 'users', cred.user.uid));
      const role = userDoc.data()?.role;
      if (role === 'admin') router.push('/admin');
      else if (role === 'coach') router.push('/coach');
      else throw new Error('该账号无权访问');
    } catch (e: any) {
      setError(e.message || '登录失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-bg p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-green-mid to-green-deep text-white text-3xl font-bold shadow-cta mb-4">L</div>
          <h1 className="text-3xl font-bold text-ink">LeahFit</h1>
          <p className="text-ink-soft text-sm mt-1">工作室管理系统</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <input type="email" required placeholder="邮箱"
            value={email} onChange={e=>setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
          <input type="password" required placeholder="密码"
            value={password} onChange={e=>setPassword(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
          {error && <div className="text-red-dot text-sm">{error}</div>}
          <button type="submit" disabled={loading}
            className="w-full py-3 rounded-pill bg-green-brand text-white font-semibold shadow-cta tappable disabled:opacity-50">
            {loading ? '登录中...' : '登录'}
          </button>
        </form>
      </div>
    </main>
  );
}
