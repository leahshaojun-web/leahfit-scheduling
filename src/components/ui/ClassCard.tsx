'use client';

import Image from 'next/image';
import { ClassSession, CourseCategory } from '@/types';

const FALLBACK_GRADIENTS: Record<CourseCategory, string> = {
  pilates: 'linear-gradient(135deg, #C8B59A, #7A6E5C)',
  strength: 'linear-gradient(135deg, #4A4038, #1A1310)',
  pt: 'linear-gradient(135deg, #685A4A, #2A1F18)',
  kids: 'linear-gradient(135deg, #E5C088, #B88848)',
  postnatal: 'linear-gradient(135deg, #E5A89E, #B0635A)',
  bungee: 'linear-gradient(135deg, #B0A4C8, #7A6DA0)',
  yoga: 'linear-gradient(135deg, #A8CC92, #5C7A4A)',
};

interface Attendee {
  id: string;
  avatarUrl?: string;
  name: string;
}

interface Props {
  classData: ClassSession;
  coachName: string;
  coachAvatarUrl?: string;
  attendees?: Attendee[];
  showAction?: 'book' | 'waitlist' | 'booked' | 'admin' | 'coach' | null;
  onAction?: () => void;
  onClick?: () => void;
}

export function ClassCard({ classData, coachName, coachAvatarUrl, attendees = [], showAction, onAction, onClick }: Props) {
  const startTime = classData.startTime.toDate();
  const endTime = classData.endTime.toDate();
  const formatTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  const isFull = classData.bookedCount >= classData.capacity;
  const stars = '★'.repeat(classData.difficulty) + '☆'.repeat(5 - classData.difficulty);

  return (
    <div onClick={onClick}
      className="relative h-[200px] rounded-card overflow-hidden shadow-card tappable cursor-pointer animate-fade-up">
      {/* 背景图 */}
      <div className="absolute inset-0"
        style={{
          backgroundImage: classData.coverImageUrl
            ? `url(${classData.coverImageUrl})`
            : FALLBACK_GRADIENTS[classData.category],
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }} />
      {/* 蒙层 */}
      <div className="absolute inset-0 class-card-overlay" />

      {/* 内容 */}
      <div className="relative h-full p-5 flex flex-col justify-between text-white">
        {/* 顶部 */}
        <div className="flex justify-between items-start">
          <div className="flex-1 min-w-0">
            <h3 className="text-xl font-bold leading-tight mb-2 drop-shadow-md">
              {classData.nameZh}
            </h3>
            <div className="text-xs text-white/85">
              难度 <span className="text-yellow-400 tracking-wider">{stars}</span>
            </div>
          </div>
          <div className="text-right ml-4 flex-shrink-0">
            <div className="text-2xl font-num font-semibold drop-shadow-md leading-none">
              {formatTime(startTime)}
            </div>
            <div className="text-[11px] text-white/85 mt-1">
              {formatTime(endTime)} 结束
            </div>
          </div>
        </div>

        {/* 底部 */}
        <div className="flex justify-between items-end">
          <div className="flex items-center gap-2.5">
            {coachAvatarUrl ? (
              <Image src={coachAvatarUrl} alt={coachName} width={44} height={44} className="rounded-full border-2 border-white/40 object-cover" />
            ) : (
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-green-mid to-green-deep flex items-center justify-center text-white font-bold border-2 border-white/40 font-num">
                {coachName[0]}
              </div>
            )}
            <div>
              <div className="text-xs font-semibold drop-shadow">{coachName}</div>
              <div className="flex items-center gap-2 mt-1.5">
                {attendees.length > 0 && (
                  <div className="flex">
                    {attendees.slice(0, 3).map((a, i) => (
                      <div key={a.id}
                        style={{ marginLeft: i === 0 ? 0 : -6 }}
                        className="w-6 h-6 rounded-full border-[1.5px] border-white/60 bg-white/30 flex items-center justify-center text-[10px] font-bold font-num">
                        {a.name[0]}
                      </div>
                    ))}
                  </div>
                )}
                <span className="text-xs font-medium font-num">
                  {classData.bookedCount}/{classData.capacity}
                </span>
                {isFull && (
                  <span className="bg-red-dot text-white text-[10px] px-1.5 py-0.5 rounded-pill font-medium">
                    满
                  </span>
                )}
                {!isFull && classData.minToOpen > 1 && classData.bookedCount < classData.minToOpen && (
                  <span className="bg-black/45 text-white/95 text-[11px] px-2 py-0.5 rounded-pill backdrop-blur-sm">
                    满 {classData.minToOpen} 人开课
                  </span>
                )}
              </div>
            </div>
          </div>

          {showAction && (
            <ActionButton type={showAction} onClick={(e) => { e.stopPropagation(); onAction?.(); }} />
          )}
        </div>
      </div>
    </div>
  );
}

function ActionButton({ type, onClick }: { type: string; onClick: (e: React.MouseEvent) => void }) {
  const config: Record<string, { label: string; className: string }> = {
    book: { label: '代约', className: 'bg-green-brand text-white shadow-cta' },
    waitlist: { label: '代排队', className: 'bg-white/95 text-green-deep shadow-md' },
    booked: { label: '已预约', className: 'bg-white/95 text-ink-soft' },
    admin: { label: '详情 →', className: 'bg-white/95 text-ink' },
    coach: { label: '签到 ✓', className: 'bg-green-brand text-white shadow-cta' },
  };
  const c = config[type];
  if (!c) return null;
  return (
    <button onClick={onClick}
      className={`px-6 py-2.5 rounded-pill font-semibold text-sm tappable ${c.className}`}>
      {c.label}
    </button>
  );
}
