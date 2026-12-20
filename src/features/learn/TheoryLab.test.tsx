import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TheoryLab } from './TheoryLab';

const state = vi.hoisted(() => ({ silentMode:false, noteLabelMode:'both', play:vi.fn() }));
vi.mock('../../audio/engine', () => ({ audioEngine:{ playSequence:state.play } }));
vi.mock('../../store/AppContext', () => ({ useAppStore:()=>({progress:{settings:state}}) }));
vi.mock('../../components/instruments/StaffDisplay', () => ({StaffDisplay:({keyId}:{keyId:string})=><span>谱表 {keyId}</span>}));
afterEach(() => { cleanup(); state.silentMode=false; state.play.mockClear(); });
const click = (name:string) => fireEvent.click(screen.getByRole('button',{name}));

it('corrects a short step, completes B and resets on a new key', () => {
  render(<TheoryLab type="key-builder-lab"/>);
  click('B');
  expect(screen.getByText('谱表 B')).toBeVisible();
  click('动手拼调');
  ['B4','C#5','D5'].forEach(click);
  expect(screen.getByRole('status')).toHaveTextContent('右移 1 个半音到 D#');
  ['D#5','E5','F#5','G#5','A#5'].forEach(click);
  expect(screen.getByRole('status')).toHaveTextContent('拼调成功');
  click('七和弦'); click('试听全部');
  expect(state.play.mock.lastCall?.[0][0].midi).toEqual([71,75,78,82]);
  click('Gb');
  expect(screen.getByText('谱表 Gb')).toBeVisible();
});
it('plays a cadence and opens the selected key', () => {
  render(<TheoryLab type="circle-of-fifths-lab"/>);
  click('D / Bm'); click('试听 I–IV–V–I · 出发再回家');
  expect(state.play.mock.lastCall?.[0].map((e:{midi:number[]})=>e.midi[0])).toEqual([62,67,69,62]);
  click('拆解 D 大调');
  expect(screen.getByText('谱表 D')).toBeVisible();
});
it('shows intervals and grades without audio in silent mode', () => {
  state.silentMode=true;
  render(<TheoryLab type="interval-trainer-lab"/>);
  click('TT'); click('先单音后合奏');
  expect(screen.getByText(/三全音/)).toBeVisible();
  const random = vi.spyOn(Math,'random').mockReturnValue(0);
  click('快速自测');
  random.mockRestore();
  click('m2');
  expect(screen.getByRole('status')).toHaveTextContent('偏小');
  click('P5');
  expect(screen.getByRole('status')).toHaveTextContent('答对');
  expect(state.play).not.toHaveBeenCalled();
});

it('keeps high bass targets on screen and plays ascending notes then the pair', () => {
  render(<TheoryLab type="interval-trainer-lab"/>);
  click('Eb'); click('P8');
  expect(screen.getByTestId('bass-fret-3-8')).toBeVisible();
  click('先单音后合奏');
  expect(state.play.mock.lastCall?.[0].map((e:{midi:number | number[]})=>e.midi)).toEqual([63,75,[63,75]]);
});

it('spells the sixth circle position both ways while preserving fixed and movable labels', () => {
  const view = render(<TheoryLab type="key-builder-lab"/>);
  click('Gb');
  expect(screen.getByRole('button',{name:'B4'})).toHaveTextContent('Cb');
  click('F# 大调 · 与 Gb 同键');
  expect(screen.getByRole('button',{name:'F5'})).toHaveTextContent('E#');
  state.noteLabelMode = 'degree';
  view.rerender(<TheoryLab type="key-builder-lab"/>);
  expect(screen.getByRole('button',{name:'F5'})).toHaveTextContent('7');
  state.noteLabelMode = 'doremi';
  view.rerender(<TheoryLab type="key-builder-lab"/>);
  expect(screen.getByRole('button',{name:'F5'})).toHaveTextContent('Fa');
  state.noteLabelMode = 'both';
});

it('plays inversions and corrects extra and missing intervals',()=>{
  render(<TheoryLab type="chord-voicing-lab"/>);
  click('maj7 大七');
  click('第一转位');
  click('柱式试听');
  expect(state.play.mock.calls[0][0][0].midi).toEqual([64,67,71,72]);
  click('分解琶音');
  expect(state.play.mock.calls[1][0]).toHaveLength(4);
  click('拼和弦');
  click('七和弦');
  click('IVmaj7 Fmaj7');
  click('第一转位');
  click('B4');
  expect(screen.getByRole('status').textContent).toContain('多了 b5 · 少了 3');
  click('B4');
  ['A4','C5','E5','F5'].forEach(click);
  expect(screen.getByRole('status').textContent).toContain('答对了');
});

it('compares relative major and highlights the raised seventh silently',()=>{
  state.silentMode=true;
  render(<TheoryLab type="minor-modes-lab" tonic="G#" mode="harmonic"/>);
  expect(screen.getByText(/#7 F# → F##/)).toBeTruthy();
  click('关系大小调对比');
  expect(screen.getByText(/B 自然大调 Ionian/)).toBeTruthy();
  click('试听当前音阶');
  expect(state.play).not.toHaveBeenCalled();
  click('A');
  click('Dorian 多利亚');
  expect(screen.getByText(/#6 F → F#/)).toBeTruthy();
});
