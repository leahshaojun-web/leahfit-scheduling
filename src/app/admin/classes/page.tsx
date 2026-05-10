'use client';
import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, getDocs, doc, getDoc, Timestamp, addDoc, updateDoc } from 'firebase/firestore';
import { ClassCard } from '@/components/ui/ClassCard';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { ClassSession, CourseType, User, CourseCategory } from '@/types';
import { format, addDays, startOfWeek, isSameDay, parseISO } from 'date-fns';

export default function AdminClasses() {
  const [view, setView] = useState<'day' | 'week'>('day');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [courseTypes, setCourseTypes] = useState<CourseType[]>([]);
  const [coaches, setCoaches] = useState<User[]>([]);
  const [coachesMap, setCoachesMap] = useState<Record<string, User>>({});
  const [studioId] = useState('leahfit-melbourne');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassSession | null>(null);

  useEffect(() => {
    loadClasses();
  }, [currentDate, view]);

  async function loadClasses() {
    setLoading(true);
    try {
      // 加载课程类型
      const ctSnap = await getDocs(query(collection(db, 'courseTypes'), where('studioId', '==', studioId)));
      setCourseTypes(ctSnap.docs.map(d => ({ id: d.id, ...d.data() } as CourseType)));

      // 加载教练
      const coachSnap = await getDocs(query(collection(db, 'users'), where('studioId', '==', studioId), where('role', '==', 'coach')));
      const coachList = coachSnap.docs.map(d => ({ id: d.id, ...d.data() } as User));
      setCoaches(coachList);
      const map: Record<string, User> = {};
      coachList.forEach(c => map[c.id] = c);
      setCoachesMap(map);

      // 加载课程
      let q;
      if (view === 'day') {
        const dateStr = format(currentDate, 'yyyy-MM-dd');
        q = query(collection(db, 'classes'), where('studioId', '==', studioId), where('date', '==', dateStr), orderBy('startTime'));
      } else {
        const weekStart = format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const weekKey = format(currentDate, "yyyy-'W'II");
        q = query(collection(db, 'classes'), where('studioId', '==', studioId), where('weekKey', '==', weekKey), orderBy('startTime'));
      }
      const snap = await getDocs(q);
      setClasses(snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassSession)));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), i));

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* 顶部工具栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setCurrentDate(addDays(currentDate, view === 'day' ? -1 : -7))}
            className="w-9 h-9 rounded-xl bg-white border border-ink/10 flex items-center justify-center text-ink-soft hover:text-ink"
          >←</button>
          <button onClick={() => setCurrentDate(new Date())}
            className="px-3 py-1.5 rounded-lg bg-white border border-ink/10 text-sm text-ink-soft hover:text-ink"
          >今天</button>
          <button onClick={() => setCurrentDate(addDays(currentDate, view === 'day' ? 1 : 7))}
            className="w-9 h-9 rounded-xl bg-white border border-ink/10 flex items-center justify-center text-ink-soft hover:text-ink"
          >→</button>
          <span className="text-sm font-medium text-ink ml-2">
            {view === 'day' ? format(currentDate, 'yyyy年MM月dd日 EEEE') : `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MM/dd')} - ${format(addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), 6), 'MM/dd')}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-white border border-ink/10 rounded-lg p-0.5">
            <button onClick={() => setView('day')} className={`px-3 py-1.5 rounded-md text-sm ${view === 'day' ? 'bg-green-brand text-white' : 'text-ink-soft'}`}>日</button>
            <button onClick={() => setView('week')} className={`px-3 py-1.5 rounded-md text-sm ${view === 'week' ? 'bg-green-brand text-white' : 'text-ink-soft'}`}>周</button>
          </div>
          <button onClick={() => { setEditingClass(null); setDialogOpen(true); }}
            className="px-4 py-2 rounded-lg bg-green-brand text-white font-semibold text-sm shadow-cta"
          >+ 新增课程</button>
        </div>
      </div>

      {/* 日视图 */}
      {view === 'day' && (
        <div className="space-y-4">
          {classes.length === 0 ? (
            <div className="bg-white rounded-card p-8 text-center text-ink-soft">今日暂无课程</div>
          ) : (
            classes.map(c => (
              <ClassCard key={c.id} classData={c} coachName={coachesMap[c.coachId]?.name || '教练'} showAction="admin"
                onClick={() => { setEditingClass(c); setDialogOpen(true); }}
              />
            ))
          )}
        </div>
      )}

      {/* 周视图 */}
      {view === 'week' && (
        <div className="overflow-x-auto no-scrollbar">
          <div className="flex gap-3 min-w-max">
            {weekDays.map(day => {
              const dayStr = format(day, 'yyyy-MM-dd');
              const dayClasses = classes.filter(c => c.date === dayStr);
              const isToday = isSameDay(day, new Date());
              return (
                <div key={dayStr} className={`w-[140px] flex-shrink-0 ${isToday ? 'ring-2 ring-green-brand rounded-xl' : ''}`}>
                  <div className={`text-center py-2 rounded-t-xl text-xs font-medium ${isToday ? 'bg-green-brand text-white' : 'bg-white text-ink-soft border-b border-ink/8'}`}>
                    <div>{format(day, 'MM/dd')}</div>
                    <div>{format(day, 'EEE')}</div>
                  </div>
                  <div className="space-y-2 p-2 bg-white rounded-b-xl min-h-[200px]">
                    {dayClasses.length === 0 ? (
                      <div className="text-center text-xs text-ink-faint py-4">无课程</div>
                    ) : (
                      dayClasses.map(c => (
                        <div key={c.id} onClick={() => { setEditingClass(c); setDialogOpen(true); }}
                          className="p-2 rounded-lg bg-ink/5 cursor-pointer hover:bg-ink/10"
                        >
                          <div className="text-xs font-bold text-ink">{c.startTime.toDate().getHours()}:{String(c.startTime.toDate().getMinutes()).padStart(2, '0')}</div>
                          <div className="text-[11px] text-ink-soft truncate">{c.nameZh}</div>
                          <div className="text-[10px] text-green-deep font-num">{c.bookedCount}/{c.capacity}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 课程表单弹窗 */}
      {dialogOpen && (
        <ClassFormDialog
          studioId={studioId}
          editingClass={editingClass}
          courseTypes={courseTypes}
          coaches={coaches}
          onClose={() => { setDialogOpen(false); setEditingClass(null); }}
          onSaved={loadClasses}
        />
      )}
    </div>
  );
}

// 课程表单弹窗
function ClassFormDialog({ studioId, editingClass, courseTypes, coaches, onClose, onSaved }: {
  studioId: string;
  editingClass: ClassSession | null;
  courseTypes: CourseType[];
  coaches: User[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    courseTypeId: editingClass?.courseTypeId || '',
    date: editingClass?.date || format(new Date(), 'yyyy-MM-dd'),
    startTime: editingClass ? format(editingClass.startTime.toDate(), 'HH:mm') : '09:00',
    endTime: editingClass ? format(editingClass.endTime.toDate(), 'HH:mm') : '10:00',
    coachId: editingClass?.coachId || '',
    room: editingClass?.room || 'Studio A',
    capacity: editingClass?.capacity || 3,
    minToOpen: editingClass?.minToOpen || 1,
    difficulty: editingClass?.difficulty || 3,
    coverImageUrl: editingClass?.coverImageUrl || '',
    isRecurring: false,
    recurringWeeks: 4,
    notes: editingClass?.notes || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [classId, setClassId] = useState(editingClass?.id || '');

  // 自动计算结束时间
  useEffect(() => {
    if (!form.courseTypeId || editingClass) return;
    const ct = courseTypes.find(c => c.id === form.courseTypeId);
    if (ct) {
      const [h, m] = form.startTime.split(':').map(Number);
      const end = new Date(2000, 0, 1, h, m + ct.defaultDuration);
      setForm(f => ({ ...f, endTime: `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}` }));
    }
  }, [form.courseTypeId, form.startTime, courseTypes, editingClass]);

  // 选择课程类型时自动填充默认值
  function handleCourseTypeChange(id: string) {
    const ct = courseTypes.find(c => c.id === id);
    if (ct) {
      setForm(f => ({
        ...f,
        courseTypeId: id,
        capacity: ct.defaultCapacity,
        minToOpen: ct.minToOpen,
        difficulty: ct.difficulty,
        room: ct.defaultRoom,
        coverImageUrl: ct.coverImageUrl || '',
      }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ct = courseTypes.find(c => c.id === form.courseTypeId);
      const baseDate = parseISO(form.date);
      const [sh, sm] = form.startTime.split(':').map(Number);
      const [eh, em] = form.endTime.split(':').map(Number);

      const createClassDoc = (dateOffset: number = 0, recurringId?: string) => {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + dateOffset * 7);
        const dateStr = format(d, 'yyyy-MM-dd');
        const weekKey = format(d, "yyyy-'W'II");

        return {
          studioId,
          courseTypeId: form.courseTypeId,
          coachId: form.coachId,
          startTime: Timestamp.fromDate(new Date(d.getFullYear(), d.getMonth(), d.getDate(), sh, sm)),
          endTime: Timestamp.fromDate(new Date(d.getFullYear(), d.getMonth(), d.getDate(), eh, em)),
          date: dateStr,
          weekKey,
          nameZh: ct?.nameZh || '课程',
          nameEn: ct?.nameEn || 'Class',
          category: ct?.category || 'pilates',
          difficulty: form.difficulty,
          capacity: form.capacity,
          minToOpen: form.minToOpen,
          room: form.room,
          coverImageUrl: form.coverImageUrl,
          status: 'scheduled' as const,
          bookedCount: 0,
          waitlistCount: 0,
          attendanceMarked: false,
          recurringId,
          isRecurring: !!recurringId,
          notes: form.notes,
          reminderSent: false,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
          createdBy: 'admin',
        };
      };

      if (editingClass) {
        await updateDoc(doc(db, 'classes', editingClass.id), {
          ...createClassDoc(),
          updatedAt: Timestamp.now(),
        });
      } else if (form.isRecurring) {
        const parentRef = await addDoc(collection(db, 'classes'), createClassDoc());
        for (let i = 1; i < form.recurringWeeks; i++) {
          await addDoc(collection(db, 'classes'), createClassDoc(i, parentRef.id));
        }
        setClassId(parentRef.id);
      } else {
        const ref = await addDoc(collection(db, 'classes'), createClassDoc());
        setClassId(ref.id);
      }

      onSaved();
      if (!form.coverImageUrl || editingClass) onClose();
    } catch (e: any) {
      alert('保存失败：' + e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-bg rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-modal" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-bg border-b border-ink/8 px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">{editingClass ? '编辑课程' : '新增课程'}</h2>
          <button onClick={onClose} className="text-ink-soft hover:text-ink text-xl">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* 课程类型 */}
          <div>
            <label className="block text-sm text-ink-soft mb-1.5">课程类型</label>
            <select required value={form.courseTypeId} onChange={e => handleCourseTypeChange(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none"
            >
              <option value="">请选择</option>
              {courseTypes.map(ct => <option key={ct.id} value={ct.id}>{ct.nameZh}</option>)}
            </select>
          </div>

          {/* 日期和时间 */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">日期</label>
              <input type="date" required value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">开始</label>
              <input type="time" required value={form.startTime} onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">结束</label>
              <input type="time" required value={form.endTime} onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
          </div>

          {/* 教练和房间 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">教练</label>
              <select required value={form.coachId} onChange={e => setForm(f => ({ ...f, coachId: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none"
              >
                <option value="">请选择</option>
                {coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">房间</label>
              <input type="text" value={form.room} onChange={e => setForm(f => ({ ...f, room: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
          </div>

          {/* 人数和难度 */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">最大人数</label>
              <input type="number" min={1} value={form.capacity} onChange={e => setForm(f => ({ ...f, capacity: Number(e.target.value) }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">最少开课</label>
              <input type="number" min={1} value={form.minToOpen} onChange={e => setForm(f => ({ ...f, minToOpen: Number(e.target.value) }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">难度 (1-5)</label>
              <input type="number" min={1} max={5} value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: Number(e.target.value) }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none" />
            </div>
          </div>

          {/* 封面图 */}
          {!editingClass && classId && (
            <div>
              <label className="block text-sm text-ink-soft mb-1.5">课程封面图</label>
              <ImageUploader studioId={studioId} classId={classId} initialUrl={form.coverImageUrl}
                onUploaded={url => setForm(f => ({ ...f, coverImageUrl: url }))}
              />
            </div>
          )}

          {/* 循环设置（仅新增时） */}
          {!editingClass && (
            <div className="bg-white rounded-xl p-3 space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.isRecurring} onChange={e => setForm(f => ({ ...f, isRecurring: e.target.checked }))}
                  className="w-4 h-4 accent-green-brand" />
                <span className="text-sm text-ink">循环课程（每周重复）</span>
              </label>
              {form.isRecurring && (
                <div>
                  <label className="block text-sm text-ink-soft mb-1.5">重复周数</label>
                  <input type="number" min={2} max={52} value={form.recurringWeeks}
                    onChange={e => setForm(f => ({ ...f, recurringWeeks: Number(e.target.value) }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-bg border border-ink/10 focus:border-green-brand outline-none" />
                </div>
              )}
            </div>
          )}

          {/* 备注 */}
          <div>
            <label className="block text-sm text-ink-soft mb-1.5">备注</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-ink/10 focus:border-green-brand outline-none resize-none h-20"
              placeholder="课程备注..." />
          </div>

          {/* 按钮 */}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 rounded-pill border border-ink/10 text-ink-soft font-semibold">取消</button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-3 rounded-pill bg-green-brand text-white font-semibold shadow-cta disabled:opacity-50"
            >{submitting ? '保存中...' : (editingClass ? '保存' : '创建')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
