import React from 'react';
import { CheckCircle2, Crown, Lock, Play, Sparkles, Star, Unlock, VolumeX } from 'lucide-react';
import { CHAPTERS, LESSONS } from '../../data/lessons';
import { useAppStore } from '../../store/AppContext';

export interface QuestMapProps {
  onSelectLesson: (lessonId: string) => void;
  onQuickJump?: (tab: 'learn' | 'arcade' | 'staff') => void;
}

const SILENT_OK_LESSONS = new Set(['0-1', '0-2', '0-3', '1-1', '1-2', '2-2', '6-2', '6-3']);

export const QuestMap: React.FC<QuestMapProps> = ({ onSelectLesson, onQuickJump }) => {
  const { progress, updateSettings } = useAppStore();
  const completedCount = Object.keys(progress.completedLessons).length;
  const isSilent = progress.settings.silentMode;

  const nextLesson =
    LESSONS.find((l) => !progress.completedLessons[l.id]) ?? LESSONS[LESSONS.length - 1];

  const isLessonUnlocked = (order: number) => {
    if (progress.settings.freeUnlock || order === 1) return true;
    const prev = LESSONS.find((l) => l.order === order - 1);
    return prev ? Boolean(progress.completedLessons[prev.id]) : true;
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner: Jump straight into next lesson */}
      <section className="rounded-3xl bg-[#141923] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-[#F9A8D4]">
              <Sparkles className="h-3.5 w-3.5" />
              J-Pop · J-Rock · 日偶扒谱主线
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">
              {completedCount === 0 ? '从零开始，听懂你爱的每一段副歌' : `已通关 ${completedCount} / ${LESSONS.length} 关`}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
              下一关：{nextLesson.id} {nextLesson.title}（约 {nextLesson.durationMin} 分钟）
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectLesson(nextLesson.id)}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#E63973] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#D12862] active:scale-95"
          >
            <Play className="h-4 w-4 fill-current" />
            {completedCount === 0 ? '开始第 1 关' : '继续闯关'}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E63973] to-[#F59E0B] transition-all"
                style={{ width: `${Math.round((completedCount / LESSONS.length) * 100)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ freeUnlock: !progress.settings.freeUnlock })}
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
              progress.settings.freeUnlock
                ? 'bg-[#10B981]/20 text-[#6EE7B7] ring-1 ring-[#10B981]/40'
                : 'bg-white/10 text-[#CBD5E1] hover:bg-white/15'
            }`}
          >
            {progress.settings.freeUnlock ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {progress.settings.freeUnlock ? '自由跳关已开' : '开启自由跳关'}
          </button>
        </div>
      </section>

      {isSilent && onQuickJump && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-[#334155]">
            <VolumeX className="h-4 w-4 shrink-0 text-[#475569]" />
            <span>
              <strong>静音模式已开</strong>：主线多为听音扒谱，建议先刷「静音街机 3 玩法」或「五线谱 2 分钟冲刺」！
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onQuickJump('learn')}
              className="rounded-xl bg-[#E63973] px-3 py-1.5 font-bold text-white"
            >
              看图文课堂
            </button>
            <button
              type="button"
              onClick={() => onQuickJump('arcade')}
              className="rounded-xl bg-[#1E293B] px-3 py-1.5 font-bold text-white"
            >
              静音街机
            </button>
            <button
              type="button"
              onClick={() => onQuickJump('staff')}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 font-bold text-[#141923]"
            >
              刷五线谱
            </button>
          </div>
        </div>
      )}

      {/* 5 Chapters Skill Tree */}
      <div className="space-y-5">
        {CHAPTERS.map((chapter) => {
          const chapterLessons = LESSONS.filter((l) => l.chapterId === chapter.id);
          const doneInChapter = chapterLessons.filter((l) => progress.completedLessons[l.id]).length;

          const accentBadge =
            chapter.accent === 'idol'
              ? 'bg-[#FDF2F6] text-[#E63973]'
              : chapter.accent === 'bass'
                ? 'bg-[#EFF4FF] text-[#2563EB]'
                : chapter.accent === 'piano'
                  ? 'bg-[#FFFBEB] text-[#B45309]'
                  : 'bg-[#ECFDF5] text-[#059669]';

          return (
            <section
              key={chapter.id}
              className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5"
            >
              <div className="mb-3.5 flex items-start justify-between gap-2">
                <div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${accentBadge}`}>
                    {chapter.title}
                  </span>
                  <p className="mt-1 text-xs text-[#5A6475]">{chapter.subtitle}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-[#8E96A4] tabular-nums">
                  {doneInChapter}/{chapterLessons.length}
                </span>
              </div>

              <div className="relative space-y-2.5 pl-4 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-0.5 before:bg-[#E3E7F0]">
                {chapterLessons.map((lesson) => {
                  const res = progress.completedLessons[lesson.id];
                  const unlocked = isLessonUnlocked(lesson.order);
                  const isCurrent = lesson.id === nextLesson.id;

                  return (
                    <div key={lesson.id} className="relative">
                      <span
                        className={`absolute top-1/2 -left-[19px] flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border-2 ${
                          res
                            ? 'border-[#10B981] bg-[#10B981] text-white'
                            : isCurrent
                              ? 'border-[#E63973] bg-white ring-4 ring-[#FDF2F6]'
                              : unlocked
                                ? 'border-[#CBD3E1] bg-white'
                                : 'border-[#E3E7F0] bg-[#F5F6FA]'
                        }`}
                      >
                        {res && <CheckCircle2 className="h-3 w-3" />}
                      </span>

                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectLesson(lesson.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          isCurrent
                            ? 'border-[#E63973] bg-[#FDF2F6]/60 shadow-2xs'
                            : unlocked
                              ? 'border-[#E3E7F0] bg-white hover:border-[#CBD3E1] hover:bg-[#FAFBFD]'
                              : 'cursor-not-allowed border-[#F0F2F7] bg-[#F8F9FC] opacity-65'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {lesson.isBoss && (
                              <Crown className="h-4 w-4 shrink-0 text-[#D98A16]" />
                            )}
                            <span className="truncate text-sm font-bold text-[#141923]">
                              {lesson.id} {lesson.title}
                            </span>
                            {SILENT_OK_LESSONS.has(lesson.id) && (
                              <span className="shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold text-[#475569]">
                                🔇 静音可刷
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#5A6475]">
                            {lesson.subtitle}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {res ? (
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-3.5 w-3.5 ${
                                    n <= res.stars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#E3E7F0]'
                                  }`}
                                />
                              ))}
                            </div>
                          ) : !unlocked ? (
                            <Lock className="h-4 w-4 text-[#9CA3AF]" />
                          ) : (
                            <span className="rounded-full bg-[#141923] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              {lesson.durationMin}分钟
                            </span>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
