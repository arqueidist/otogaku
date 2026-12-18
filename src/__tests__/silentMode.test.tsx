import { describe, it, expect, vi } from 'vitest';
import {
  createDefaultProgress,
  exportBackupCode,
  importBackupCode,
  loadProgress,
} from '../store/progressStore';
import { audioEngine } from '../audio/engine';
import {
  ARCADE_MODES,
  Difficulty,
  generateArcadeRound,
  gradeArcadeAnswer,
} from '../features/arcade/generators';
import { CODEX_ENTRIES } from '../data/codex';

describe('Silent mode & 3 pure-visual arcade games', () => {
  it('persists settings.silentMode safely and handles whitespace in backup codes', () => {
    const def = createDefaultProgress();
    expect(def.settings.silentMode).toBe(false);

    const loaded = loadProgress({
      getItem: () => JSON.stringify({ ...def, settings: { ...def.settings, silentMode: true } }),
    });
    expect(loaded.settings.silentMode).toBe(true);

    const code = exportBackupCode(loaded);
    const wrapped = `${code.slice(0, 20)}\n  ${code.slice(20, 50)}\r\n${code.slice(50)}`;
    const res = importBackupCode(wrapped);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.settings.silentMode).toBe(true);
    }
  });

  it('mutes audioEngine cleanly and stops active loops when setMuted(true) is enabled', () => {
    const onStop = vi.fn();
    const unsub = audioEngine.subscribeLoopStop(onStop);

    audioEngine.setMuted(true);
    expect(audioEngine.isMuted()).toBe(true);
    expect(onStop).toHaveBeenCalledTimes(1);

    // Calling play methods while muted must be safe no-ops
    expect(() => audioEngine.playPiano(60)).not.toThrow();
    expect(() => audioEngine.playBass(36)).not.toThrow();

    audioEngine.setMuted(false);
    expect(audioEngine.isMuted()).toBe(false);
    unsub();
  });

  it('registers all 3 silent-friendly visual arcade modes with valid rounds across 3 difficulties', () => {
    const silentModes = ['fret-key-flash', 'degree-translator', 'chord-builder'] as const;
    const diffs: Difficulty[] = ['easy', 'normal', 'jpop-hell'];
    const codexSet = new Set(CODEX_ENTRIES.map((c) => c.id));

    for (const modeId of silentModes) {
      const meta = ARCADE_MODES.find((m) => m.id === modeId);
      expect(meta).toBeDefined();
      expect(meta?.silentFriendly).toBe(true);

      for (const diff of diffs) {
        const round = generateArcadeRound(modeId, diff, 8);
        expect(round).toHaveLength(8);
        for (const q of round) {
          expect(q.prompt.length).toBeGreaterThan(4);
          expect(q.aha.summary.length).toBeGreaterThan(4);
          if (q.aha.codexId) {
            expect(codexSet.has(q.aha.codexId)).toBe(true);
          }
        }
      }
    }
  });

  it('grades fret-key-flash, degree-translator, and chord-builder (any inversion) accurately', () => {
    // fret-key-flash: pitch-class grading across octaves/frets
    const fk = generateArcadeRound('fret-key-flash', 'normal', 1)[0];
    expect(fk.targetNoteMidi).toBeDefined();
    expect(gradeArcadeAnswer(fk, fk.targetNoteMidi!)).toBe(true);
    expect(gradeArcadeAnswer(fk, fk.targetNoteMidi! + 12)).toBe(true);
    expect(gradeArcadeAnswer(fk, fk.targetNoteMidi! + 1)).toBe(false);

    // degree-translator: option ID grading
    const dt = generateArcadeRound('degree-translator', 'jpop-hell', 1)[0];
    expect(dt.options && dt.options.length).toBe(4);
    expect(gradeArcadeAnswer(dt, dt.correctId)).toBe(true);
    expect(gradeArcadeAnswer(dt, '__wrong__')).toBe(false);

    // chord-builder: accepts chord notes in any order or octave/inversion, rejects missing or extra notes
    const cb = generateArcadeRound('chord-builder', 'normal', 1)[0];
    expect(cb.builderTargetMidis && cb.builderTargetMidis.length).toBeGreaterThanOrEqual(3);
    const inverted = [...cb.builderTargetMidis!].reverse().map((m, i) => (i === 0 ? m + 12 : m));
    expect(gradeArcadeAnswer(cb, inverted)).toBe(true);
    expect(gradeArcadeAnswer(cb, cb.builderTargetMidis!.slice(0, 2))).toBe(false);
    expect(gradeArcadeAnswer(cb, [...cb.builderTargetMidis!, cb.builderTargetMidis![0] + 1])).toBe(false);
  });
});
