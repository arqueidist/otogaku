import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { COURSE_ARTICLES } from '../data/courses';
import { freeLabs } from '../data/practice';
import { PracticePanel } from '../features/learn/PracticePanel';
import { JamSandbox } from '../features/studio/JamSandbox';

vi.mock('../audio/engine',()=>({audioEngine:{stopLoop:vi.fn(),subscribeLoopStop:()=>vi.fn()}}));
vi.mock('../store/AppContext',()=>({useAppStore:()=>({progress:{settings:{silentMode:true,noteLabelMode:'both'}}})}));
vi.mock('../components/instruments/StaffDisplay',()=>({StaffDisplay:()=>null}));
vi.mock('../components/instruments/PianoKeyboard',()=>({PianoKeyboard:()=>null}));
afterEach(cleanup);

it('opens all four configured challenges through the course panel',()=>{
  expect(new Set(freeLabs.map(p=>p.type)).size).toBe(6);
  for (const [lesson, label, expected] of [
    [7,'拼 D 大调的 F#m',/D 大调 · F#m/],
    [14,'听 G# 和声小调',/#7 F# → F##/],
    [14,'拼 B 大调的 G#m7',/B 大调 · G#m7/],
    [15,'拼 C 大调 Fmaj7 第一转位',/C 大调 · Fmaj7\/A/],
  ] as const) {
    const panel=render(<PracticePanel prompts={COURSE_ARTICLES[lesson-1].practicePrompts!}/>);
    fireEvent.click(screen.getByText(label));
    expect(screen.getByText(expected)).toBeTruthy();
    panel.unmount();
  }
});

it('updates borrowed names in the grid and switches to minor functions',()=>{
  render(<JamSandbox onOpenCodex={vi.fn()}/>);
  fireEvent.click(screen.getByText('热血摇滚终结'));
  const bar=screen.getByText('bVI').closest('button')!;
  expect(bar.textContent).toContain('Cb');
  expect(bar.textContent).toContain('借用/离调');
  fireEvent.change(screen.getByLabelText('选择调性'),{target:{value:'B'}});
  expect(bar.textContent).toContain('G借用/离调');
  fireEvent.click(screen.getByText('小调和声导音张力'));
  expect(screen.getByText('V7').closest('button')!.textContent).toContain('E7属 D');
});
