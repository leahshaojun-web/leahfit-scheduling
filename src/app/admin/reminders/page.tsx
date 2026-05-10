'use client';
import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, getDoc, updateDoc, addDoc, Timestamp } from 'firebase/firestore';
import { ClassSession, User } from '@/types';
import { format, addDays } from 'date-fns';
import { generateIndividualReminder, generateGroupReminder } from '@/lib/reminders';

export default function RemindersPage() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [classes, setClasses] = useState<(ClassSession & { bookings: any[] })[]>([]);
  const [studio, setStudio] = useState<any>(null);
  const [generatedText, setGeneratedText] = useState('');
  const [language, setLanguage] = useState<'zh' | 'en'>('zh');
  const [loading, setLoading] = useState(true);
  const [studioId] = useState('leahfit-melbourne');

  useEffect(() => {
    loadReminders();
  }, [selectedDate]);

  async function loadReminders() {
    setLoading(true);
    try {
      const studioSnap = await getDoc(doc(db, 'studios', studioId));
      if (studioSnap.exists()) setStudio(studioSnap.data());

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

      const list: (ClassSession & { bookings: any[] })[] = [];
      for (const d of snap.docs) {
        const c = { id: d.id, ...d.data() } as ClassSession;
        const bSnap = await getDocs(collection(db, 'classes', d.id, 'bookings'));
        const bookings = bSnap.docs.map(bd => ({ id: bd.id, ...bd.data() }));
        list.push({ ...c, bookings });
      }
      setClasses(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function generateAllReminders() {
    if (!studio) return;
    const text = generateGroupReminder(classes, studio, language);
    setGeneratedText(text);
  }

  function generateSingleReminder(classData: any) {
    if (!studio || classData.bookings.length === 0) return;
    const texts = classData.bookings.map((b: any) =>
      generateIndividualReminder(b, classData, studio, language)
    ).join('\n\n---\n\n');
    setGeneratedText(texts);
  }

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(generatedText);
      alert('已复制到剪贴板');
      // 记录到 reminders collection
      for (const c of classes) {
        if (!c.reminderSent) {
          await updateDoc(doc(db, 'classes', c.id), {
            reminderSent: true,
            reminderSentAt: Timestamp.now(),
          });
        }
      }
    } catch (e) {
      alert('复制失败');
    }
  }

  const dateTabs = [
    { label: '明天', date: addDays(new Date(), 1) },
    { label: '今天', date: new Date() },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* 日期切换 */}
      <div className="flex items-center gap-3">
        {dateTabs.map(t => (
          <button
            key={t.label}
            onClick={() => setSelectedDate(t.date)}
            className={`px-4 py-2 rounded-xl text-sm font-medium ${
              format(selectedDate, 'yyyy-MM-dd') === format(t.date, 'yyyy-MM-dd')
                ? 'bg-green-brand text-white'
                : 'bg-white text-ink-soft border border-ink/10'
            }`}
          >
            {t.label} ({format(t.date, 'MM/dd')})
          </button>
        ))}
        <input
          type="date"
          value={format(selectedDate, 'yyyy-MM-dd')}
          onChange={e => setSelectedDate(new Date(e.target.value))}
          className="px-3 py-2 rounded-xl bg-white border border-ink/10 text-sm"
        />
      </div>

      {/* 语言切换 */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-ink-soft">语言：</span>
        <div className="flex bg-white border border-ink/10 rounded-lg p-0.5">
          <button onClick={() => setLanguage('zh')} className={`px-3 py-1 rounded-md text-sm ${language === 'zh' ? 'bg-green-brand text-white' : 'text-ink-soft'}`}>中文</button>
          <button onClick={() => setLanguage('en')} className={`px-3 py-1 rounded-md text-sm ${language === 'en' ? 'bg-green-brand text-white' : 'text-ink-soft'}`}>English</button>
        </div>
      </div>

      {/* 一键生成 */}
      <button
        onClick={generateAllReminders}
        className="w-full py-3 rounded-pill bg-green-brand text-white font-semibold shadow-cta"
      >
        一键生成今日全部提醒
      </button>

      {/* 课程列表 */}
      {loading ? (
        <div className="text-center py-12 text-ink-soft">加载中...</div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-card p-8 text-center text-ink-soft">当天暂无课程</div>
      ) : (
        <div className="space-y-4">
          {classes.map(c => (
            <div key={c.id} className="bg-white rounded-card p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="font-bold text-ink">{c.nameZh}</div>
                  <div className="text-xs text-ink-soft">
                    {format(c.startTime.toDate(), 'HH:mm')} · {c.room} · {c.bookings.length}人预约
                    {c.reminderSent && <span className="ml-2 text-green-deep">✓ 已提醒</span>}
                  </div>
                </div>
                <button
                  onClick={() => generateSingleReminder(c)}
                  className="px-3 py-1.5 rounded-lg bg-yellow-soft text-yellow-deep text-xs font-medium"
                >
                  生成提醒
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.bookings.map((b: any) => (
                  <span key={b.id} className="px-2 py-1 rounded-full bg-green-soft/50 text-green-deep text-xs">
                    {b.userName}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 文案预览 */}
      {generatedText && (
        <div className="bg-white rounded-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-ink">文案预览</h3>
            <div className="flex gap-2">
              <button onClick={() => setGeneratedText('')} className="text-sm text-ink-soft">清除</button>
              <button onClick={copyToClipboard} className="px-3 py-1.5 rounded-lg bg-green-brand text-white text-sm font-medium">
                📋 复制
              </button>
            </div>
          </div>
          <pre className="bg-ink/5 rounded-xl p-4 text-sm text-ink whitespace-pre-wrap font-sans leading-relaxed">
            {generatedText}
          </pre>
        </div>
      )}
    </div>
  );
}
