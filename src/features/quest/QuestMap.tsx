import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Lock,
  Play,
  Sparkles,
  Star,
  Unlock,
  VolumeX,
} from 'lucide-react';
import { CHAPTERS, LESSONS } from '../../data/lessons';
import { COURSE_ARTICLES } from '../../data/courses';
import { CODEX_ENTRIES } from '../../data/codex';
import { useAppStore } from '../../store/AppContext';

export interface QuestMapProps {
  onSelectLesson: (lessonId: string) => void;
  onQuickJump?: (tab: 'learn' | 'arcade' | 'staff') => void;
  onOpenCodex?: () => void;
}

type QuestFilter = 'all' | 'todo' | 'silent' | 'boss';

const SILENT_OK_LESSONS = new Set(['0-1', '0-2', '0-3', '1-1', '1-2', '2-2', '6-2', '6-3']);

const FILTER_TABS: Array<{ id: QuestFilter; label: string }> = [
  { id: 'all', label: '全部关卡' },
  { id: 'todo', label: '待通关' },
  { id: 'silent', label: '静音可刷' },
  { id: 'boss', label: 'Boss 实战' },
];

export const QuestMap: React.FC<QuestMapProps> = ({
  onSelectLesson,
  onQuickJump,
  onOpenCodex,
}) => {
  const { progress, updateSettings } = useAppStore();
  const [filter, setFilter] = useState<QuestFilter>('all');
  const [collapsedChapters, setCollapsedChapters] = useState<Record<number, boolean>>({});

  const completedCount = Object.keys(progress.completedLessons).length;
  const totalStars = useMemo(
    () => Object.values(progress.completedLessons).reduce((sum, r) => sum + r.stars, 0),
    [progress.completedLessons]
  );
  const maxStars = LESSONS.length * 3;
  const isSilent = progress.settings.silentMode;

  const nextLesson =
    LESSONS.find((l) => !progress.completedLessons[l.id]) ?? LESSONS[LESSONS.length - 1];

  const isLessonUnlocked = (order: number) => {
    if (progress.settings.freeUnlock || order === 1) return true;
    const prev = LESSONS.find((l) => l.order === order - 1);
    return prev ? Boolean(progress.completedLessons[prev.id]) : true;
  };

  const toggleChapter = (chapterId: number) => {
    setCollapsedChapters((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  const completedChapterIds = useMemo(
    () =>
      CHAPTERS.filter((ch) => {
        const list = LESSONS.filter((l) => l.chapterId === ch.id);
        return list.length > 0 && list.every((l) => Boolean(progress.completedLessons[l.id]));
      }).map((ch) => ch.id),
    [progress.completedLessons]
  );

  const anyCollapsed = Object.values(collapsedChapters).some(Boolean);

  const handleToggleCollapseAllDone = () => {
    if (anyCollapsed) {
      setCollapsedChapters({});
      return;
    }
    const next: Record<number, boolean> = {};
    for (const id of completedChapterIds) {
      next[id] = true;
    }
    setCollapsedChapters(next);
  };

  const visibleChapters = useMemo(() => {
    return CHAPTERS.map((chapter) => {
      const allInChapter = LESSONS.filter((l) => l.chapterId === chapter.id);
      const filteredLessons = allInChapter.filter((lesson) => {
        if (filter === 'todo') return !progress.completedLessons[lesson.id];
        if (filter === 'silent') return SILENT_OK_LESSONS.has(lesson.id);
        if (filter === 'boss') return Boolean(lesson.isBoss);
        return true;
      });
      return {
        chapter,
        allInChapter,
        filteredLessons,
        doneInChapter: allInChapter.filter((l) => progress.completedLessons[l.id]).length,
      };
    }).filter((entry) => entry.filteredLessons.length > 0);
  }, [filter, progress.completedLessons]);

  return (
    <div className="space-y-5">
      {/* Hero Banner: Jump straight into next lesson */}
      <section className="rounded-3xl bg-[#141923] p-5 text-white shadow-sm ring-1 ring-white/10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-[#F9A8D4]">
              <Sparkles className="h-3.5 w-3.5" />
              J-Pop · J-Rock · 日偶扒谱主线
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">
              {completedCount === 0
                ? '从零开始，听懂你爱的每一段副歌'
                : `已通关 ${completedCount} / ${LESSONS.length} 关`}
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

        {/* Compact study telemetry strip */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/6 px-3 py-2">
            <div className="text-[10px] font-medium text-[#94A3B8]">主线星级</div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold text-white tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              {totalStars} / {maxStars}
            </div>
          </div>
          <div className="rounded-2xl bg-white/6 px-3 py-2">
            <div className="text-[10px] font-medium text-[#94A3B8]">当前进度</div>
            <div className="mt-0.5 text-xs font-extrabold text-white tabular-nums">
              第 {nextLesson.chapterId} 章 · {nextLesson.id}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onQuickJump?.('learn')}
            className="rounded-2xl bg-white/6 px-3 py-2 text-left transition hover:bg-white/12"
          >
            <div className="text-[10px] font-medium text-[#94A3B8]">图文课堂</div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold text-[#93C5FD] tabular-nums">
              <BookMarked className="h-3.5 w-3.5" />
              {progress.readCourseIds.length} / {COURSE_ARTICLES.length} 课
            </div>
          </button>
          <button
            type="button"
            onClick={() => onOpenCodex?.()}
            className="rounded-2xl bg-white/6 px-3 py-2 text-left transition hover:bg-white/12"
          >
            <div className="text-[10px] font-medium text-[#94A3B8]">人话图鉴</div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold text-[#F9A8D4] tabular-nums">
              <BookOpen className="h-3.5 w-3.5" />
              {progress.unlockedCodexIds.length} / {CODEX_ENTRIES.length} 张
            </div>
          </button>
        </div>
      </section>

      {isSilent && onQuickJump && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-[#334155]">
            <VolumeX className="h-4 w-4 shrink-0 text-[#475569]" />
            <span>
              <strong>静音模式已开</strong>：主线多为听音扒谱，建议先刷「静音街机」或「五线谱 2 分钟冲刺」！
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

      {/* Filter & Chapter Fold Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="筛选关卡">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-[#141923] text-white'
                  : 'border border-[#E3E7F0] bg-white text-[#5A6475] hover:border-[#CBD3E1]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(completedChapterIds.length > 0 || anyCollapsed) && (
          <button
            type="button"
            onClick={handleToggleCollapseAllDone}
            className="rounded-full border border-[#E3E7F0] bg-white px-3 py-1 text-[11px] font-bold text-[#5A6475] hover:text-[#141923]"
          >
            {anyCollapsed ? '展开全部章节' : `收起已通关章节 (${completedChapterIds.length})`}
          </button>
        )}
      </div>

      {/* Chapters Skill Tree */}
      <div className="space-y-4">
        {visibleChapters.length === 0 ? (
          <div className="rounded-3xl border border-[#E3E7F0] bg-white p-6 text-center">
            <p className="text-sm font-bold text-[#141923]">当前筛选条件下没有关卡了</p>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="mt-3 rounded-xl bg-[#141923] px-4 py-2 text-xs font-bold text-white"
            >
              查看全部 32 关
            </button>
          </div>
        ) : (
          visibleChapters.map(({ chapter, allInChapter, filteredLessons, doneInChapter }) => {
            const isCollapsed = Boolean(collapsedChapters[chapter.id]);
            const isAllDone = doneInChapter === allInChapter.length && allInChapter.length > 0;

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
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleChapter(chapter.id)}
                  className="flex w-full items-start justify-between gap-2 text-left"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${accentBadge}`}>
                        {chapter.title}
                      </span>
                      {isAllDone && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                          <CheckCircle2 className="h-3 w-3" />
                          全通
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5A6475]">{chapter.subtitle}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs font-bold text-[#8E96A4] tabular-nums">
                    <span>
                      {doneInChapter}/{allInChapter.length}
                    </span>
                    {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="relative mt-3.5 space-y-2.5 pl-4 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-0.5 before:bg-[#E3E7F0]">
                    {filteredLessons.map((lesson) => {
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
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};
