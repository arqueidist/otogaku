import { describe, it, expect } from 'vitest';
import {
  generateArcadeRound,
  gradeArcadeAnswer,
  ArcadeModeId,
  Difficulty,
} from '../generators';
import { CODEX_ENTRIES } from '../../../data/codex';
import { parseDegreeChord } from '../../../theory';

describe('Arcade ear-training generators & grading', () => {
  const modes: ArcadeModeId[] = ['bass-root', 'progression', 'chord-color', 'interval-motif'];
  const diffs: Difficulty[] = ['easy', 'normal', 'jpop-hell'];

  it('generates valid rounds for all 4 modes x 3 difficulties with valid codex links', () => {
    const codexSet = new Set(CODEX_ENTRIES.map((c) => c.id));
    for (const mode of modes) {
      for (const diff of diffs) {
        const round = generateArcadeRound(mode, diff, 8);
        expect(round).toHaveLength(8);
        for (const q of round) {
          expect(q.prompt.length).toBeGreaterThan(0);
          expect(q.aha.summary.length).toBeGreaterThan(0);
          if (q.aha.codexId) {
            expect(codexSet.has(q.aha.codexId)).toBe(true);
          }
          if (q.bars) {
            for (const bar of q.bars) {
              expect(() => parseDegreeChord(bar, q.keyId)).not.toThrow();
            }
          }
        }
      }
    }
  });

  it('restricts easy chord-color to maj/min/dom7/sus4 and expands normal/jpop-hell to include maj7/min7', () => {
    const easy = generateArcadeRound('chord-color', 'easy', 25);
    expect(easy.every((q) => ['maj', 'min', 'dom7', 'sus4'].includes(q.correctId))).toBe(true);

    const hell = generateArcadeRound('chord-color', 'jpop-hell', 40);
    expect(hell.some((q) => ['maj7', 'min7'].includes(q.correctId))).toBe(true);
  });

  it('grades equivalent bass pitches and motif sequences accurately', () => {
    const bassQ = generateArcadeRound('bass-root', 'easy', 1)[0];
    expect(gradeArcadeAnswer(bassQ, bassQ.targetBassMidi!)).toBe(true);
    // Same pitch class an octave up also accepted
    expect(gradeArcadeAnswer(bassQ, bassQ.targetBassMidi! + 12)).toBe(true);
    expect(gradeArcadeAnswer(bassQ, bassQ.targetBassMidi! + 1)).toBe(false);

    const motifQ = generateArcadeRound('interval-motif', 'normal', 1)[0];
    expect(gradeArcadeAnswer(motifQ, motifQ.motifMidis!)).toBe(true);
    expect(gradeArcadeAnswer(motifQ, [60, 61])).toBe(false);
  });
});
