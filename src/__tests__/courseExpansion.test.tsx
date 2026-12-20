import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CourseHub } from '../features/learn/CourseHub';
import { CourseReader } from '../features/learn/CourseReader';
import { CodexDrawer } from '../components/CodexDrawer';
import { COURSE_ARTICLES } from '../data/courses';
import { CODEX_ENTRIES } from '../data/codex';

const store = vi.hoisted(() => ({
  progress:{readCourseIds:['c06-scales-keys'],unlockedCodexIds:['pitch-octave'],settings:{silentMode:true,noteLabelMode:'both'}},
  markCourseRead:vi.fn(),unlockCodex:vi.fn()
}));
vi.mock('../store/AppContext',()=>({useAppStore:()=>store}));
vi.mock('../audio/engine',()=>({audioEngine:{stopLoop:vi.fn()}}));
vi.mock('../components/instruments/StaffDisplay',()=>({StaffDisplay:()=>null}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks();});

it('has 15 consecutive lessons and complete exercises, prompts and audio',()=>{
  expect(COURSE_ARTICLES.map(c=>c.number)).toEqual(Array.from({length:15},(_,i)=>i+1));
  expect(COURSE_ARTICLES.every(c=>c.practicePrompts?.length)).toBe(true);
  for (const c of COURSE_ARTICLES.slice(10)) {
    expect(c.sections.some(s=>s.widget)).toBe(true);
    expect(c.sections.some(s=>s.table)).toBe(true);
    expect(c.sections.some(s=>s.bullets || s.callout)).toBe(true);
    expect(c.practicePrompts?.length).toBeGreaterThan(0);
    const examples=c.sections.flatMap(s=>s.audioExamples??[]);
    expect(examples.length).toBeGreaterThanOrEqual(2);
    for (const ex of examples) expect(ex.midis?.every(m=>Number.isInteger(m)&&m>=0&&m<=127)).toBe(true);
    expect(c.quizzes).toHaveLength(4);
    expect(new Set(c.quizzes.map(q=>q.id)).size).toBe(4);
    for (const q of c.quizzes) expect(q.options.filter(o=>o.id===q.correctId)).toHaveLength(1);
  }
});

it('keeps the legacy collection and makes all new entries earnable',()=>{
  expect(CODEX_ENTRIES).toHaveLength(35);
  expect(new Set(CODEX_ENTRIES.map(e=>e.id)).size).toBe(35);
  expect(CODEX_ENTRIES.slice(0,20).map(e=>e.id)).toEqual(
    'pitch-octave piano-landmarks bass-open-strings tonic-home major-scale eighth-bass-drive octave-bass core-intervals major-minor-triads degree-thinking royal-road-4536 komuro-6451 canon-slash-bass sakamichi-ivm secondary-dominant marunouchi-groove mario-cadence transcribe-sop final-chorus-modulation staff-clefs-8vb'.split(' '));
  expect(COURSE_ARTICLES.flatMap(c=>c.codexIds??[]).sort()).toEqual(CODEX_ENTRIES.slice(20).map(e=>e.id).sort());
  for(const e of CODEX_ENTRIES.slice(20)) {
    for(const field of [e.title,e.oneLiner,e.jpopVibe,e.cheatSheet]) expect(field.length).toBeGreaterThan(5);
    expect(e.demo.midis?.length).toBeGreaterThan(1);
  }
});

it('opens the labs without entering a course and respects the B challenge',()=>{
  render(<CourseHub/>);
  expect(screen.getByText(/15 篇图文实战课/)).toBeVisible();
  fireEvent.click(screen.getByText('五度圈探索仪'));
  expect(screen.getByLabelText('五度圈')).toBeVisible();
  fireEvent.click(screen.getByText('音程透视实验室'));
  expect(screen.getByText('先单音后合奏')).toBeVisible();
  fireEvent.click(screen.getByText('12 调构成与拼调实验室'));
  expect(screen.getByText('拆解模式')).toHaveAttribute('aria-pressed','true');
  fireEvent.click(screen.getByText('挑战 B 大调拼调'));
  expect(screen.getByRole('status')).toHaveTextContent('先点主音 B');
});

it('opens a fresh preset in the reader and awards its glossary cards on completion',()=>{
  vi.stubGlobal('scrollTo',vi.fn());
  const course=COURSE_ARTICLES[10];
  render(<CourseReader courseId={course.id} onBack={vi.fn()} onSelectCourse={vi.fn()}/>);
  fireEvent.click(screen.getByText('去拼一个 B 大调音阶'));
  expect(screen.getByRole('status')).toHaveTextContent('先点主音 B');
  const panel = within(screen.getByRole('region',{name:'学完巩固 · 举一反三玩一玩'}));
  fireEvent.click(panel.getByLabelText('B4'));
  expect(screen.getByRole('status')).toHaveTextContent('1/7');
  fireEvent.click(screen.getByText('去拼一个 Gb 大调音阶'));
  expect(screen.getByRole('status')).toHaveTextContent('先点主音 Gb');
  fireEvent.click(screen.getByText(/标记本课已学完/));
  expect(store.markCourseRead).toHaveBeenCalledWith(course.id);
  expect(store.unlockCodex).toHaveBeenCalledWith(course.codexIds);
});

it('filters by category and searches the cheat sheet',()=>{
  render(<CodexDrawer open onClose={vi.fn()}/>);
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'F##'}});
  expect(screen.getByText('和声小调 · 升高七级')).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'基础手感'}));
  expect(screen.queryByText('和声小调 · 升高七级')).toBeNull();
});
