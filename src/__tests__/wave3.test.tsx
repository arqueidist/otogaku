import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ArcadeGameSession } from '../features/arcade/ArcadeGameSession';
import { ARCADE_MODES, generateArcadeRound, gradeArcadeAnswer } from '../features/arcade/generators';
import { theoryRound } from '../features/arcade/theoryRound';
import { LESSONS } from '../data/lessons';
import { COURSE_ARTICLES } from '../data/courses';
import { getCodexEntry } from '../data/codex';
import { audioEngine } from '../audio/engine';

const store = vi.hoisted(() => ({
  progress: { settings: { silentMode: true } }, recordArcadeScore: vi.fn(),
}));
vi.mock('../store/AppContext', () => ({ useAppStore: () => store }));
vi.mock('../audio/engine', () => ({ audioEngine: {
  subscribeLoopStop: () => () => {}, stopLoop: vi.fn(), playSequence: vi.fn(),
} }));
afterEach(() => {
  cleanup();
  store.progress.settings.silentMode = true;
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const choicesForQuestion = () => within(screen.getByRole('group', {name: '答案选项'})).getAllByRole('button');

const modes = ['scale-builder', 'interval-sprint', 'diatonic-transpose'] as const;
it.each(modes)('%s always provides four distinct visual choices', mode => {
  expect(ARCADE_MODES).toHaveLength(10);
  for (const difficulty of ['easy', 'normal', 'jpop-hell'] as const) {
    for (const q of generateArcadeRound(mode, difficulty, 16)) {
      expect(q.silentFriendly).toBe(true);
      expect(new Set(q.options!.map(o => o.label)).size).toBe(4);
      expect(q.options!.filter(o => gradeArcadeAnswer(q, o.id)).map(o => o.label)).toEqual([q.correctLabel]);
      expect(getCodexEntry(q.aha.codexId!)).toBeDefined();
      if (mode === 'interval-sprint') expect(q.aha.summary).toMatch(/半音.*钢琴.*贝斯/);
    }
  }
});

it('keeps B, Gb and F# spellings distinct', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.3);
  const round = theoryRound('scale-builder', 'jpop-hell', 16, items => [...items]);
  expect(round[0].correctId).toBe('D#');
  expect(gradeArcadeAnswer(round[0], 'Eb')).toBe(false);
  expect(round[0].aha.summary).toContain('B - C# - D# - E - F# - G# - A#');
  expect(round[2].aha.summary).toContain('Gb - Ab - Bb - Cb - Db - Eb - F');
  expect(round[3].aha.summary).toContain('F# - G# - A# - B - C# - D# - E#');
});

it('rotates B through single chords and a playable progression', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.75);
  const round = theoryRound('diatonic-transpose', 'jpop-hell', 8, items => [...items]);
  expect(round[0].correctId).toBe('G#m');
  expect(round[7].keyId).toBe('B');
  expect(round[7].preview).toHaveLength(4);
  expect(round.filter(q => q.preview?.length === 4).map(q => q.prompt).join(' ')).toContain('王道');
});

it.each(modes)('%s completes a muted round with wrong-answer review', mode => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  render(<ArcadeGameSession mode={mode} difficulty="easy" onExit={vi.fn()} onOpenCodex={vi.fn()} />);
  for (let i = 0; i < 8; i++) {
    const choices = choicesForQuestion();
    expect(choices).toHaveLength(4);
    fireEvent.click(choices[1]);
    expect(screen.queryByText(/试听两音|试听答案/)).toBeNull();
    fireEvent.click(screen.getByText(i === 7 ? '查看结算' : '下一题'));
  }
  expect(screen.getByText(/错题回放复盘（8 题）/)).toBeTruthy();
  expect(audioEngine.playSequence).not.toHaveBeenCalled();
  expect(store.recordArcadeScore).toHaveBeenCalledWith(mode + ':easy', 0, 20);
});

it.each(['interval-sprint', 'diatonic-transpose'] as const)('%s plays optional audio', mode => {
  store.progress.settings.silentMode = false;
  render(<ArcadeGameSession mode={mode} difficulty="normal" onExit={vi.fn()} onOpenCodex={vi.fn()} />);
  if (mode === 'diatonic-transpose') {
    expect(screen.queryByText('试听答案')).toBeNull();
    fireEvent.click(choicesForQuestion()[0]);
  }
  fireEvent.click(screen.getByText(/试听两音|试听答案/));
  expect(audioEngine.playSequence).toHaveBeenCalledOnce();
});

it('appends four ordered lessons with verified answers, codex and course links', () => {
  const answers = [
    ['E', 'F# C# G# D# A#', 'D#', 'G# B D#'],
    ['Ab', 'Eb', 'Cb', 'B'],
    ['G → A', 'G#', 'E7', 'B7 → Em'],
    ['E - F# - D#m - G#m', 'G - A - F#m - Bm', 'Abmaj7 - G7 - Cm7 - Eb7', 'Emaj7 - D#7 - G#m7 - B7'],
  ];
  expect(LESSONS.map(l => l.id)).toEqual(Array.from({length:32}, (_, i) => Math.floor(i/4) + '-' + (i%4+1)));
  LESSONS.slice(28).forEach((lesson, i) => {
    expect(lesson.chapterId).toBe(7);
    expect(lesson.order).toBe(29 + i);
    expect(lesson.cards.map(card => {
      if (card.type !== 'ear-quiz') throw Error(card.id);
      expect(lesson.codexIds).toContain(card.aha.codexId);
      expect(getCodexEntry(card.aha.codexId!)).toBeDefined();
      return card.options!.filter(o => o.id === card.correctOptionId).map(o => o.label);
    })).toEqual(answers[i].map(a => [a]));
  });
  expect(COURSE_ARTICLES.slice(10).map(c => c.linkedLessonId)).toEqual(['7-1','7-2','7-1','7-3','7-4']);
});
