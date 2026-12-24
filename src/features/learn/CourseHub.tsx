import React, { useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, ChevronRight, Clock, Search, VolumeX } from 'lucide-react';
import { COURSE_ARTICLES } from '../../data/courses';
import { freeLabs } from '../../data/practice';
import { useAppStore } from '../../store/AppContext';
import { CourseReader } from './CourseReader';
import { PracticePanel } from './PracticePanel';

export interface CourseHubProps {
  selectedCourseId?: string | null;
  onSelectCourse?: (courseId: string | null) => void;
  onJumpLesson?: (lessonId: string) => void;
}

const LEVELS = ['全部', '绝对零基础', '乐器与识谱', '和声与日系套路', '编配与扒谱实战'] as const;

export const CourseHub: React.FC<CourseHubProps> = ({
  selectedCourseId: controlledCourseId,
  onSelectCourse,
  onJumpLesson,
}) => {
  const { progress } = useAppStore();
  const [localCourseId, setLocalCourseId] = useState<string | null>(controlledCourseId ?? null);
  const [levelFilter, setLevelFilter] = useState<(typeof LEVELS)[number]>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyUnread, setOnlyUnread] = useState(false);

  const activeCourseId = controlledCourseId !== undefined ? controlledCourseId : localCourseId;

  const selectCourse = (id: string | null) => {
    if (onSelectCourse) {
      onSelectCourse(id);
    } else {
      setLocalCourseId(id);
    }
  };

  const readSet = useMemo(() => new Set(progress.readCourseIds), [progress.readCourseIds]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COURSE_ARTICLES.filter((c) => {
      if (levelFilter !== '全部' && c.level !== levelFilter) return false;
      if (onlyUnread && readSet.has(c.id)) return false;
      if (!q) return true;
      if (c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)) return true;
      return c.sections.some(
        (sec) =>
          sec.heading.toLowerCase().includes(q) ||
          sec.paragraphs.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [levelFilter, onlyUnread, readSet, searchQuery]);

  if (activeCourseId) {
    return (
      <CourseReader
        courseId={activeCourseId}
        onBack={() => selectCourse(null)}
        onSelectCourse={(id) => selectCourse(id)}
        onJumpLesson={onJumpLesson}
      />
    );
  }

  const nextUnread = COURSE_ARTICLES.find((c) => !readSet.has(c.id)) ?? COURSE_ARTICLES[0];

  return (
    <div className="space-y-4">
      {/* Banner */}
      <section className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF4FF] px-2.5 py-0.5 text-xs font-bold text-[#2563EB]">
              <BookMarked className="h-3.5 w-3.5" />
              零基础到扒谱 · {COURSE_ARTICLES.length} 篇图文实战课
            </div>
            <h1 className="mt-2 text-lg font-extrabold text-[#141923]">
              系统乐理课堂（文字精讲 + 互动工具 + 随堂测验）
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6475]">
              从“C D E 其实就是 Do Re Mi”讲起，配交互对照表、节拍器、和弦计算器和随堂练习。静音通勤也能系统学完！
            </p>
          </div>
          <button
            type="button"
            onClick={() => selectCourse(nextUnread.id)}
            className="shrink-0 rounded-2xl bg-[#141923] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2A3346]"
          >
            {readSet.size === 0 ? '从第 1 课开读' : `续读第 ${nextUnread.number} 课`}
          </button>
        </div>

        <div className="mt-3.5 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F0F2F7]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#E63973]"
              style={{ width: `${Math.round((readSet.size / COURSE_ARTICLES.length) * 100)}%` }}
            />
          </div>
          <span className="text-xs font-bold text-[#5A6475] tabular-nums">
            已读 {readSet.size} / {COURSE_ARTICLES.length}
          </span>
        </div>

        {/* Search + Filter strip */}
        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E96A4]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索课程：五度圈、转位、七和弦、贝斯指板..."
              aria-label="搜索乐理课程"
              className="w-full rounded-xl border border-[#E3E7F0] bg-[#F5F6FA] py-2 pr-3 pl-9 text-xs font-medium text-[#141923] placeholder:text-[#8E96A4] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            aria-pressed={onlyUnread}
            onClick={() => setOnlyUnread((v) => !v)}
            className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition ${
              onlyUnread
                ? 'bg-[#2563EB] text-white'
                : 'border border-[#E3E7F0] bg-white text-[#5A6475] hover:bg-[#F5F6FA]'
            }`}
          >
            仅看未读
          </button>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {LEVELS.map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLevelFilter(lv)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                levelFilter === lv
                  ? 'bg-[#141923] text-white'
                  : 'bg-[#F5F6FA] text-[#5A6475] hover:bg-[#E8ECF4]'
              }`}
            >
              {lv}
            </button>
          ))}
        </div>
      </section>

      <PracticePanel title="🧪 自由乐理实验室" prompts={freeLabs} />

      {/* Course Cards */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-[#E3E7F0] bg-white p-6 text-center">
            <p className="text-sm font-bold text-[#141923]">没有找到匹配的课程</p>
            <p className="mt-1 text-xs text-[#5A6475]">可以试试更短的关键词，或重置筛选条件</p>
            <button
              type="button"
              onClick={() => {
                setLevelFilter('全部');
                setSearchQuery('');
                setOnlyUnread(false);
              }}
              className="mt-3 rounded-xl bg-[#141923] px-4 py-2 text-xs font-bold text-white"
            >
              查看全部课程
            </button>
          </div>
        ) : (
          filtered.map((course) => {
            const isRead = readSet.has(course.id);
            const badgeTone =
              course.level === '绝对零基础'
                ? 'bg-[#ECFDF5] text-[#059669]'
                : course.level === '乐器与识谱'
                  ? 'bg-[#EFF4FF] text-[#2563EB]'
                  : course.level === '和声与日系套路'
                    ? 'bg-[#FDF2F6] text-[#E63973]'
                    : 'bg-[#FFFBEB] text-[#B45309]';

            return (
              <button
                key={course.id}
                type="button"
                onClick={() => selectCourse(course.id)}
                className="flex w-full items-center justify-between gap-3 rounded-3xl border border-[#E3E7F0] bg-white p-4 text-left shadow-2xs transition hover:border-[#2563EB] hover:shadow-sm active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeTone}`}>
                      第 {course.number} 课 · {course.level}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#8E96A4]">
                      <Clock className="h-3 w-3" />
                      {course.readMinutes}分钟
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#64748B]">
                      <VolumeX className="h-3 w-3" />
                      静音可读
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-sm font-extrabold text-[#141923] sm:text-base">
                    {course.title}
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#5A6475]">
                    {course.subtitle}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {isRead && <CheckCircle2 className="h-5 w-5 text-[#10B981]" />}
                  <ChevronRight className="h-5 w-5 text-[#9CA3AF]" />
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
