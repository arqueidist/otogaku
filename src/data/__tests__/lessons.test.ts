import { describe, it, expect } from 'vitest';
import { CHAPTERS, LESSONS } from '../lessons';
import { CODEX_ENTRIES } from '../codex';
import { parseDegreeChord } from '../../theory';

describe('Quest 20-lesson curriculum integrity', () => {
  it('defines 8 chapters and 32 lessons (0-1 through 7-4 inclusive)', () => {
    expect(CHAPTERS).toHaveLength(8);
    expect(LESSONS).toHaveLength(32);
    const ids = LESSONS.map((l) => l.id);
    expect(ids[0]).toBe('0-1');
    expect(ids[27]).toBe('6-4');
    expect(new Set(ids).size).toBe(32);
  });

  it('links every lesson to valid Codex IDs and valid chord tokens', () => {
    const codexSet = new Set(CODEX_ENTRIES.map((c) => c.id));
    for (const lesson of LESSONS) {
      expect(lesson.cards.length).toBeGreaterThanOrEqual(4);
      expect(lesson.cards.length).toBeLessThanOrEqual(6);
      expect(lesson.codexIds.length).toBeGreaterThan(0);
      for (const cid of lesson.codexIds) {
        expect(codexSet.has(cid)).toBe(true);
      }
      for (const card of lesson.cards) {
        if (card.type !== 'listen-discover') {
          expect(card.aha.summary.length).toBeGreaterThan(5);
        }
        if (card.loop) {
          for (const bar of card.loop.bars) {
            expect(() => parseDegreeChord(bar, card.loop!.keyId)).not.toThrow();
          }
        }
      }
    }
  });

  it('includes sequential pitch-slot melody hook transcription in 5-2 and 5-4 Final Boss', () => {
    const l52 = LESSONS.find((l) => l.id === '5-2');
    const l54 = LESSONS.find((l) => l.id === '5-4');
    expect(l52?.cards.some((c) => c.type === 'transcribe-mini' && c.mode === 'melody-slots')).toBe(true);
    expect(l54?.cards.some((c) => c.type === 'transcribe-mini' && c.mode === 'melody-slots')).toBe(true);
    expect(l54?.cards.some((c) => c.type === 'transcribe-mini' && c.mode === 'bars' && c.barsAnswer.length === 8)).toBe(true);
  });
});
