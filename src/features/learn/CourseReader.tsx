import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Lightbulb,
  List,
  Play,
  Volume2,
  XCircle,
} from 'lucide-react';
import { COURSE_ARTICLES, CourseAudioExample, getCourseById } from '../../data/courses';
import { useAppStore } from '../../store/AppContext';
import { audioEngine } from '../../audio/engine';
import { CourseWidget } from './InteractiveWidgets';
import { PracticePanel } from './PracticePanel';

export interface CourseReaderProps {
  courseId: string;
  onBack: () => void;
  onSelectCourse: (nextId: string) => void;
  onJumpLesson?: (lessonId: string) => void;
}

function renderBoldText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold text-[#141923]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CourseReader: React.FC<CourseReaderProps> = ({
  courseId,
  onBack,
  onSelectCourse,
  onJumpLesson,
}) => {
  const course = getCourseById(courseId);
  const { progress, markCourseRead, unlockCodex } = useAppStore();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    setAnswers({});
    setReadProgress(0);
    audioEngine.stopLoop();
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    return () => {
      audioEngine.stopLoop();
    };
  }, [courseId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleScroll = () => {
      const doc = document.documentElement;
      const scrollMax = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(100, Math.round((window.scrollY / scrollMax) * 100)));
      setReadProgress(pct);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [courseId]);

  if (!course) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center">
        <p className="text-sm text-[#5A6475]">未找到该乐理课程</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-3 rounded-xl bg-[#141923] px-4 py-2 text-xs font-bold text-white"
        >
          返回目录
        </button>
      </div>
    );
  }

  const finish = () => {
    markCourseRead(course.id);
    if (course.codexIds?.length) unlockCodex(course.codexIds);
  };
  const isRead = progress.readCourseIds.includes(course.id);
  const prevCourse = COURSE_ARTICLES.find((c) => c.number === course.number - 1);
  const nextCourse = COURSE_ARTICLES.find((c) => c.number === course.number + 1);

  const playExample = (ex: CourseAudioExample) => {
    audioEngine.stopLoop();
    if (ex.type === 'progression' && ex.bars) {
      void audioEngine.startLoop({
        bars: ex.bars,
        keyId: ex.keyId ?? 'C',
        style: ex.style ?? 'royal-drive',
        bpm: ex.bpm ?? 128,
        loop: false,
      });
    } else if (ex.type === 'chord' && ex.midis) {
      audioEngine.playPiano(ex.midis, 1.0);
    } else if (ex.type === 'notes' && ex.midis) {
      audioEngine.playSequence(
        ex.midis.map((midi, i) => ({
          midi,
          delayMs: i * 380,
          duration: 0.48,
          instrument: ex.instrument ?? 'piano',
        }))
      );
    }
  };

  const scrollToSection = (sectionIndex: number) => {
    const el = document.getElementById(`course-sec-${sectionIndex}`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <article className="space-y-4">
      {/* Reading progress bar */}
      <div
        className="sticky top-[53px] z-20 -mx-1 h-1 overflow-hidden rounded-full bg-[#E3E7F0]/70"
        aria-hidden="true"
      >
        <div
          className="h-full bg-gradient-to-r from-[#2563EB] to-[#E63973] transition-[width] duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      {/* Top nav */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-3 py-1.5 text-xs font-bold text-[#141923] hover:border-[#CBD3E1]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          课程目录
        </button>

        {course.linkedLessonId && onJumpLesson && (
          <button
            type="button"
            onClick={() => onJumpLesson(course.linkedLessonId!)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#FDF2F6] px-3 py-1.5 text-xs font-bold text-[#E63973] ring-1 ring-[#F9C6D8]"
          >
            <Compass className="h-3.5 w-3.5" />
            去对应闯关实战 ({course.linkedLessonId})
          </button>
        )}
      </div>

      {/* Article Header + Quick TOC */}
      <header className="rounded-3xl border border-[#E3E7F0] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="rounded-full bg-[#141923] px-2.5 py-0.5 text-white">
            第 {course.number} 课 · {course.level}
          </span>
          <span className="rounded-full bg-[#F5F6FA] px-2.5 py-0.5 text-[#5A6475]">
            约 {course.readMinutes} 分钟阅读
          </span>
          <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[#475569]">
            🔇 静音可读
          </span>
          {isRead && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[#059669]">
              <CheckCircle2 className="h-3 w-3" />
              已读完
            </span>
          )}
        </div>
        <h1 className="mt-3 text-xl font-extrabold leading-snug text-[#141923] sm:text-2xl">
          {course.title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#5A6475]">{course.subtitle}</p>

        {course.sections.length > 1 && (
          <nav aria-label="本课目录" className="mt-4 border-t border-[#F0F2F7] pt-3">
            <div className="mb-2 flex items-center gap-1 text-[11px] font-bold text-[#5A6475]">
              <List className="h-3.5 w-3.5" />
              本课要点跳转
            </div>
            <div className="flex flex-wrap gap-1.5">
              {course.sections.map((sec, idx) => (
                <button
                  key={sec.heading}
                  type="button"
                  onClick={() => scrollToSection(idx)}
                  className="rounded-xl bg-[#F5F6FA] px-2.5 py-1 text-[11px] font-semibold text-[#4B5565] transition hover:bg-[#EFF4FF] hover:text-[#2563EB]"
                >
                  {sec.heading}
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Sections */}
      {course.sections.map((sec, secIdx) => (
        <section
          id={`course-sec-${secIdx}`}
          key={sec.heading}
          className="scroll-mt-20 space-y-3 rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5"
        >
          <h2 className="text-base font-extrabold text-[#141923]">{sec.heading}</h2>

          <div className="space-y-2.5 text-sm leading-7 text-[#374151]">
            {sec.paragraphs.map((p, i) => (
              <p key={i}>{renderBoldText(p)}</p>
            ))}
          </div>

          {sec.bullets && (
            <ul className="space-y-2 rounded-2xl bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-[#334155]">
              {sec.bullets.map((b, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E63973]" />
                  <span>{renderBoldText(b)}</span>
                </li>
              ))}
            </ul>
          )}

          {sec.table && (
            <div className="overflow-x-auto rounded-2xl border border-[#E3E7F0]">
              <table className="w-full min-w-[320px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#F5F6FA] text-[#5A6475]">
                    {sec.table.headers.map((h) => (
                      <th key={h} className="border-b border-[#E3E7F0] px-3 py-2 font-bold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F7]">
                  {sec.table.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="bg-white">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 ${cIdx === 0 ? 'font-extrabold text-[#141923]' : 'text-[#4B5565]'}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {sec.callout && (
            <div className="rounded-2xl border border-[#F3D9A4] bg-[#FFFBEB] p-3.5 text-xs leading-relaxed text-[#2D3648]">
              <div className="mb-1 flex items-center gap-1.5 font-extrabold text-[#9A5B06]">
                <Lightbulb className="h-4 w-4 text-[#D98A16]" />
                {sec.callout.title}
              </div>
              <p>{renderBoldText(sec.callout.text)}</p>
            </div>
          )}

          {sec.audioExamples && (
            <div className="flex flex-wrap gap-2">
              {sec.audioExamples.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => playExample(ex)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#F9C6D8] bg-[#FDF2F6] px-3.5 py-2 text-left text-xs font-bold text-[#E63973] hover:opacity-90"
                >
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>
                    {ex.label}
                    {ex.description && (
                      <span className="ml-1 font-medium text-[#5A6475]">· {ex.description}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}

          {sec.widget && <CourseWidget type={sec.widget} />}
        </section>
      ))}

      {/* Inline Practical Quizzes */}
      <section className="space-y-3 rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#141923]">📝 随堂实战小测（读完马上验收）</h2>
            <p className="text-xs text-[#5A6475]">完全无需开声音，点选答案立即看大白话解析</p>
          </div>
        </div>

        <div className="space-y-4">
          {course.quizzes.map((q, qIdx) => {
            const picked = answers[q.id];
            const isCorrect = picked === q.correctId;
            return (
              <div key={q.id} className="rounded-2xl bg-[#F8FAFC] p-3.5">
                <div className="text-sm font-bold text-[#141923]">
                  {qIdx + 1}. {q.question}
                </div>
                <div className="mt-2.5 space-y-2">
                  {q.options.map((opt) => {
                    const selected = picked === opt.id;
                    const rightOpt = opt.id === q.correctId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                        className={`flex w-full items-center justify-between rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition ${
                          picked && rightOpt
                            ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
                            : selected && !rightOpt
                              ? 'border-[#EF4444] bg-[#FEF2F2] text-[#991B1B]'
                              : 'border-[#E3E7F0] bg-white text-[#141923] hover:border-[#E63973]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {picked && rightOpt && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />}
                        {selected && !rightOpt && <XCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />}
                      </button>
                    );
                  })}
                </div>
                {picked && (
                  <p
                    className={`mt-2.5 rounded-xl px-3 py-2 text-xs leading-relaxed font-medium ${
                      isCorrect ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FFFBEB] text-[#9A5B06]'
                    }`}
                  >
                    <strong>{isCorrect ? '答对了！' : '解析：'}</strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {!!course.practicePrompts?.length && <PracticePanel key={course.id} prompts={course.practicePrompts} />}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <button
          type="button"
          onClick={finish}
          className={`inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
            isRead
              ? 'bg-[#ECFDF5] text-[#059669]'
              : 'bg-[#10B981] text-white hover:bg-[#059669]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          {isRead ? '已标记学完 ✓' : '标记本课已学完 (+35 XP)'}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {prevCourse && (
            <button
              type="button"
              onClick={() => onSelectCourse(prevCourse.id)}
              className="inline-flex items-center gap-1 rounded-2xl border border-[#E3E7F0] bg-white px-3.5 py-2.5 text-xs font-bold text-[#141923] hover:bg-[#F5F6FA]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              上一课
            </button>
          )}
          {course.linkedLessonId && onJumpLesson && (
            <button
              type="button"
              onClick={() => onJumpLesson(course.linkedLessonId!)}
              className="inline-flex items-center gap-1 rounded-2xl border border-[#F9C6D8] bg-[#FDF2F6] px-4 py-2.5 text-xs font-bold text-[#E63973]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              动手练一关
            </button>
          )}
          {nextCourse && (
            <button
              type="button"
              onClick={() => {
                if (!isRead) finish();
                onSelectCourse(nextCourse.id);
              }}
              className="inline-flex items-center gap-1 rounded-2xl bg-[#141923] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2A3346]"
            >
              下一课
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
