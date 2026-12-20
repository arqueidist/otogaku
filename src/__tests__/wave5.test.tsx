import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { COURSE_ARTICLES } from '../data/courses';
import { freeLabs } from '../data/practice';
import { CourseHub } from '../features/learn/CourseHub';
import { CourseReader } from '../features/learn/CourseReader';
import { TheoryLab } from '../features/learn/TheoryLab';
import { StaffTrainer } from '../features/staff/StaffTrainer';
import { generateDrill } from '../features/staff/staffQuiz';
import { intervals, MAJOR_KEYS, naturalMidi, normalizePc } from '../theory';

vi.mock('../store/AppContext',()=>({useAppStore:()=>({
  progress:{readCourseIds:[],staffStats:{},settings:{silentMode:true,noteLabelMode:'both'}},
})}));
vi.mock('../audio/engine',()=>({audioEngine:{stopLoop:vi.fn()}}));
vi.mock('../components/instruments/PianoKeyboard',()=>({PianoKeyboard:()=>null}));
vi.mock('../components/instruments/StaffDisplay',()=>({
  StaffDisplay:({keyId,midis,clef}:{keyId:string;midis:number[];clef:string})=>
    <div data-testid="staff">{clef}:{keyId}:{midis.join(',')}</div>,
}));
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
const click = (label:string)=>fireEvent.click(screen.getByText(label));

it('reads ordered signatures and their relative minors',()=>{
  for (const [key,signs,minor] of [
    ['B','F# C# G# D# A#','G#m'],['Eb','Bb Eb Ab','Cm'],['Gb','Bb Eb Ab Db Gb Cb','Ebm'],
  ] as const) {
    const q=generateDrill('treble','major',key);
    expect(q.signature.accidentals).toEqual(signs.split(' '));
    expect(q.midis).toEqual([]);
    expect(q.answer).toBe(key);
    expect(generateDrill('bass','minor',key).answer).toBe(minor);
  }
});

it('applies the signature to F in both octaves without a local accidental',()=>{
  const rng=vi.spyOn(Math,'random');
  for (const [fraction,midi] of [[0,66],[0.99,78]]) {
    rng.mockReturnValueOnce(4/7).mockReturnValueOnce(fraction);
    const q=generateDrill('treble','pitch','B');
    expect(q.midis).toEqual([midi]);
    expect(q.spellings[midi]).toBe('F#');
    expect(q.answer).toBe('F#');
    expect(q.choices).toContain('F');
  }
});

it('keeps written bass pitches and both interval endpoints inside E2–G4',()=>{
  const rng=vi.spyOn(Math,'random');
  for (const {id} of MAJOR_KEYS) {
    for (let i=0;i<7;i++) {
      rng.mockReturnValue((i+0.5)/7);
      const q=generateDrill('bass','pitch',id);
      expect(normalizePc(naturalMidi(q.answer))).toBe(normalizePc(q.midis[0]));
      const pair=generateDrill('bass','interval',id);
      const [low,high]=pair.midis;
      expect(pair.answer).toBe(intervals[high-low].name);
      expect(high).toBeGreaterThan(low);
      expect([...q.midis,low,high].every(m=>m>=40 && m<=67)).toBe(true);
    }
  }
});

it('switches from signature to pitch and answers bass intervals silently',()=>{
  render(<StaffTrainer onOpenCodex={vi.fn()}/>);
  const rng=vi.spyOn(Math,'random').mockReturnValue(0.45);
  click('调号速读与按调识谱');
  expect(screen.getByTestId('staff')).toHaveTextContent('treble:B:');
  click('B');
  expect(screen.getByRole('status')).toHaveTextContent('最后一个升音');
  click('下一题');
  expect(screen.getByText(/应用调号后/)).toBeVisible();
  rng.mockReturnValue(0);
  click('五线谱音程辨识');
  click('贝斯低音谱');
  expect(screen.getByTestId('staff')).toHaveTextContent('bass:C:40,41');
  click('小二度');
  expect(screen.getByRole('status')).toHaveTextContent('答对了');
});

it('opens the sixth free lab and maps every tonic across four scale modes',()=>{
  render(<CourseHub/>);
  const hub=within(screen.getByRole('region',{name:'🧪 自由乐理实验室'}));
  expect(new Set(freeLabs.map(p=>p.type)).size).toBe(6);
  freeLabs.forEach(p=>expect(hub.getByText(p.label)).toBeVisible());
  click('全指板与琴键 12 调透视');
  expect(hub.getAllByLabelText(/ 弦 \d+ 品$/)).toHaveLength(52);
  for (const {id,rootPc} of MAJOR_KEYS) {
    fireEvent.click(hub.getByRole('button',{name:id}));
    expect(hub.getByLabelText('E 弦 '+normalizePc(rootPc-4)+' 品')).toHaveAttribute('data-tone','root');
    expect(hub.getAllByLabelText('琴键 '+id)[0]).toHaveAttribute('data-tone','root');
  }
  // Gb needs adjacent white keys on both edges to support the black tonic.
  for (const [name,expected] of [
    ['自然小调','Gb Gb Ab Bbb Cb Db Ebb Fb'],
    ['大调五声','Gb Gb Ab Bb Db Eb'],
    ['小调五声','Gb Gb Bbb Cb Db Fb'],
    ['自然大调','Gb Gb Ab Bb Cb Db Eb F F'],
  ]) {
    click(name);
    const keys=hub.getByLabelText('钢琴键盘').querySelectorAll('[data-tone]');
    expect(Array.from(keys,k=>k.textContent).sort()).toEqual(expected.split(' ').sort());
  }
  click('首调级数');
  expect(hub.getByLabelText('E 弦 2 品')).toHaveTextContent('1');
  click('高亮和弦内音 · 1 3 5 7');
  expect(hub.getByLabelText('E 弦 6 品')).toHaveAttribute('data-tone','change');
  click('试听音阶');
  click('试听琶音');
});

it('counts distinct positions even at the same pitch, ignoring mistakes and repeats',()=>{
  render(<TheoryLab type="fretboard-map-lab" initialKey="B"/>);
  click('指板找音巩固挑战');
  const tap=(id:string)=>fireEvent.click(screen.getByLabelText(id));
  tap('E 弦 0 品');
  tap('E 弦 11 品');
  tap('E 弦 11 品');
  expect(screen.getByRole('status')).toHaveTextContent('D#） · 1/4');
  tap('A 弦 6 品');
  tap('D 弦 1 品');
  tap('G 弦 8 品');
  expect(screen.getByRole('status')).toHaveTextContent('4/4');
  expect(screen.getByRole('status')).toHaveTextContent(/高八度.*纯五度/);
});

it.each([[4,'E',1,'E'],[6,'B',3,'D#'],[11,'Eb',5,'Bb']] as const)(
  'opens the preset challenge from lesson %i',(number,key,degree,note)=>{
    vi.stubGlobal('scrollTo',vi.fn());
    render(<CourseReader courseId={COURSE_ARTICLES[number-1].id} onBack={vi.fn()} onSelectCourse={vi.fn()}/>);
    const panel=within(screen.getByRole('region',{name:'学完巩固 · 举一反三玩一玩'}));
    fireEvent.click(panel.getByText('指板找音 · '+key+' 大调第 '+degree+' 级'));
    expect(panel.getByRole('status')).toHaveTextContent('所有 '+degree+' 音（'+note+'）');
  });
