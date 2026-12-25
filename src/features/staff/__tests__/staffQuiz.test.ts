import { describe, it, expect } from 'vitest';
import {
  isBassInputAllowed,
  generateStaffQuestion,
  gradeStaffAnswer,
  resolveLiveBassJudgeMidi,
  StaffClefMode,
  StaffTier,
} from '../staffQuiz';
import { getBassMidi, writtenBassToSoundingMidi } from '../../../theory';

describe('staff sight-reading quiz engine', () => {
  it('allows bass fretboard input ONLY for bass clef tiers 1-3', () => {
    expect(isBassInputAllowed('bass', 1)).toBe(true);
    expect(isBassInputAllowed('bass', 2)).toBe(true);
    expect(isBassInputAllowed('bass', 3)).toBe(true);
    expect(isBassInputAllowed('bass', 4)).toBe(false);
    expect(isBassInputAllowed('treble', 1)).toBe(false);
    expect(isBassInputAllowed('grand', 2)).toBe(false);
  });

  it('keeps all generated bass clef tiers 1-3 notes inside playable 4-string written range E2-G4 (MIDI 40..67)', () => {
    for (const tier of [1, 2, 3] as StaffTier[]) {
      for (let i = 0; i < 30; i += 1) {
        const q = generateStaffQuestion('bass', tier);
        expect(q.writtenMidis).toHaveLength(1);
        expect(q.writtenMidis[0]).toBeGreaterThanOrEqual(40);
        expect(q.writtenMidis[0]).toBeLessThanOrEqual(67);
      }
    }
  });

  it('generates valid questions for all 3 clefs x 4 tiers including J-Pop key signatures in tier 3', () => {
    const clefs: StaffClefMode[] = ['treble', 'bass', 'grand'];
    const tiers: StaffTier[] = [1, 2, 3, 4];
    for (const clef of clefs) {
      for (const tier of tiers) {
        const q = generateStaffQuestion(clef, tier);
        expect(q.writtenMidis.length).toBeGreaterThanOrEqual(tier === 4 ? 3 : 1);
        expect(q.mnemonic.length).toBeGreaterThan(2);
      }
    }
  });

  it('grades Tier 1-2 piano by pitch-class, Tier 3 piano by exact octave, and Bass by exact sounding pitch with same-pitch equivalence', () => {
    const t1 = generateStaffQuestion('treble', 1);
    const target = t1.writtenMidis[0];
    expect(gradeStaffAnswer(t1, 'piano', target)).toBe(true);
    expect(gradeStaffAnswer(t1, 'piano', target - 12)).toBe(true); // pitch-class accepted in Tier 1-2

    const t3 = generateStaffQuestion('treble', 3);
    const t3Target = t3.writtenMidis[0];
    expect(gradeStaffAnswer(t3, 'piano', t3Target)).toBe(true);
    expect(gradeStaffAnswer(t3, 'piano', t3Target - 12)).toBe(false); // exact octave required in Tier 3

    // Bass same-pitch equivalence: E-string fret 5 (A1=33) == open A string (33) -> written A2 (45)
    const bassQ = {
      ...generateStaffQuestion('bass', 2),
      writtenMidis: [45],
      soundingMidis: [writtenBassToSoundingMidi(45)],
    };
    expect(gradeStaffAnswer(bassQ, 'bass', getBassMidi(0, 5))).toBe(true);
    expect(gradeStaffAnswer(bassQ, 'bass', getBassMidi(1, 0))).toBe(true);
    expect(gradeStaffAnswer(bassQ, 'bass', getBassMidi(1, 1))).toBe(false);
  });

  it('grades Tier 4 block chords via chord+inversion buttons and sequential 3-note piano input', () => {
    const t4 = generateStaffQuestion('treble', 4);
    expect(t4.chordMeta).toBeDefined();
    expect(
      gradeStaffAnswer(t4, 'buttons', {
        chordLabel: t4.chordMeta!.symbol,
        inversion: t4.chordMeta!.inversion,
      })
    ).toBe(true);
    expect(
      gradeStaffAnswer(t4, 'buttons', {
        chordLabel: t4.chordMeta!.symbol,
        inversion: t4.chordMeta!.inversion === 'root' ? 'inv' : 'root',
      })
    ).toBe(false);

    // Sequential 3-note piano input (any order)
    expect(gradeStaffAnswer(t4, 'piano', [...t4.writtenMidis].reverse())).toBe(true);
    expect(gradeStaffAnswer(t4, 'piano', [60, 61, 62])).toBe(false);
  });

  it('preserves raw MIDI octave in strict bass mode (rejecting G4=67 for target G3=55) while allowing pitch-class folding in smart mode', () => {
    const bassG3Question = {
      ...generateStaffQuestion('bass', 3),
      writtenMidis: [67], // Written G4 on bass clef
      soundingMidis: [55], // Sounding G3 (G string fret 12)
    };

    // Strict octave mode (smartOctave = false): NO octave folding
    expect(
      gradeStaffAnswer(bassG3Question, 'bass', resolveLiveBassJudgeMidi(55, 55, false))
    ).toBe(true);
    expect(
      gradeStaffAnswer(bassG3Question, 'bass', resolveLiveBassJudgeMidi(67, 55, false))
    ).toBe(false);
    expect(
      gradeStaffAnswer(bassG3Question, 'bass', resolveLiveBassJudgeMidi(43, 55, false))
    ).toBe(false);

    // Smart octave mode (smartOctave = true): accepts octave-folded pitch class, still rejects wrong pitch class
    expect(
      gradeStaffAnswer(bassG3Question, 'bass', resolveLiveBassJudgeMidi(67, 55, true))
    ).toBe(true);
    expect(
      gradeStaffAnswer(bassG3Question, 'bass', resolveLiveBassJudgeMidi(43, 55, true))
    ).toBe(true);
    expect(
      gradeStaffAnswer(bassG3Question, 'bass', resolveLiveBassJudgeMidi(68, 55, true))
    ).toBe(false);
  });
});
