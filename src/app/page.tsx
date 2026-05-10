'use client';
import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, getDocs, limit, query } from 'firebase/firestore';

export default function Home() {
  const [status, setStatus] = useState('checking...');

  useEffect(() => {
    (async () => {
      try {
        await getDocs(query(collection(db, 'studios'), limit(1)));
        setStatus('✅ Firebase connected');
      } catch (e: any) {
        setStatus('❌ ' + e.message);
      }
    })();
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-bg">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-ink mb-4">LeahFit Scheduling OS</h1>
        <p className="text-ink-soft">{status}</p>
      </div>
    </main>
  );
}
