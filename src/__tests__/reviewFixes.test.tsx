import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { midiToVexKey } from '../theory';
import { computeLoopBarStep, audioEngine } from '../audio/engine';
import { loadProgress } from '../store/progressStore';
import { AppProvider } from '../store/AppContext';
import { resolveStaffNotes } from '../components/instruments/StaffDisplay';
import { shouldRevealLiveHint } from '../features/quest/LessonRunner';
import { normalizeMidisToOctave } from '../features/arcade/generators';

describe('Final Review Critical & Important regression suite', () => {
  // C1: Dynamic totalSteps when shrinking 8-bar -> 4-bar loop mid-playback
  it('[C1] safely wraps step index when loop shrinks from 8 bars to 4 bars', () => {
    const res = computeLoopBarStep(80, 4, true);
    expect(res).not.toBeNull();
    expect(res!.barIndex).toBeGreaterThanOrEqual(0);
    expect(res!.barIndex).toBeLessThan(4);
    expect(computeLoopBarStep(64, 4, false)).toBeNull();
  });

  // C2: Ear-quiz & transcribe-mini must NOT leak live chord answers before solved
  it('[C2] hides live chord/key hints during unsolved ear-quiz and transcribe-mini cards', () => {
    expect(shouldRevealLiveHint('listen-discover', false)).toBe(true);
    expect(shouldRevealLiveHint('play-along', false)).toBe(true);
    expect(shouldRevealLiveHint('ear-quiz', false)).toBe(false);
    expect(shouldRevealLiveHint('transcribe-mini', false)).toBe(false);
    expect(shouldRevealLiveHint('ear-quiz', true)).toBe(true);
    expect(shouldRevealLiveHint('transcribe-mini', true)).toBe(true);
  });

  // C3 & C4: Grand staff keeps treble notes < 60 on treble stave when bassMidis=[] is explicit
  it('[C3/C4] keeps treble Am [57, 60, 64] on treble stave when bassMidis=[] is provided', () => {
    const grandTreble = resolveStaffNotes('grand', [57, 60, 64], []);
    expect(grandTreble.treble).toEqual([57, 60, 64]);
    expect(grandTreble.bass).toEqual([]);

    const grandBass = resolveStaffNotes('grand', [], [45]);
    expect(grandBass.treble).toEqual([]);
    expect(grandBass.bass).toEqual([45]);
  });

  // I2: Borrowed flat chords & Gb major Cb spelling in VexFlow
  it('[I2] spells borrowed flat chords with flats and Gb major degree 4 as Cb', () => {
    expect(midiToVexKey(63, 'G', true)).toEqual({ key: 'eb/4', accidental: 'b' });
    expect(midiToVexKey(68, 'C', true)).toEqual({ key: 'ab/4', accidental: 'b' });
    expect(midiToVexKey(59, 'Gb')).toEqual({ key: 'cb/4', accidental: 'b' });
    expect(midiToVexKey(71, 'Gb')).toEqual({ key: 'cb/5', accidental: 'b' });
  });

  // I5: Partial nested corruption sanitized cleanly & AppProvider skips initial mount overwrite
  it('[I5] sanitizes corrupted nested localStorage objects and does not overwrite storage on mount', () => {
    const poisoned = JSON.stringify({
      version: 1,
      xp: 100,
      streakDays: Number.NaN,
      lastActiveDate: 12345,
      completedLessons: { '1-1': null, '1-2': { stars: 3, bestScore: 100 } },
      unlockedCodexIds: ['tonic-home', 999, null],
      staffStats: { 'treble:t1': null, 'bass:t1': { attempts: 5, correct: 4, bestSprint: 30 } },
      transcriberNotes: {
        bad: { trackName: 'x.mp3', keyId: 'C', bpm: null, bars: null, updatedAt: '' },
      },
      settings: { noteLabelMode: 'invalid-mode', freeUnlock: 'yes', bassFlipView: true },
    });
    const loaded = loadProgress({ getItem: () => poisoned });
    expect(loaded.completedLessons['1-1']).toBeUndefined();
    expect(loaded.completedLessons['1-2']?.stars).toBe(3);
    expect(loaded.staffStats['treble:t1']).toBeUndefined();
    expect(loaded.staffStats['bass:t1']?.correct).toBe(4);
    expect(loaded.transcriberNotes.bad).toBeUndefined();
    expect(loaded.settings.noteLabelMode).toBe('both');
    expect(loaded.settings.bassFlipView).toBe(true);

    const setSpy = vi.spyOn(Storage.prototype, 'setItem');
    setSpy.mockClear();
    render(
      <AppProvider>
        <div>probe</div>
      </AppProvider>
    );
    expect(screen.getByText('probe')).toBeInTheDocument();
    expect(setSpy).not.toHaveBeenCalled();
    setSpy.mockRestore();
  });

  // I8: audioEngine.subscribeLoopStop notifies UI listeners when stopped externally
  it('[I8] notifies subscribeLoopStop listeners on stopLoop()', () => {
    const onStop = vi.fn();
    const unsub = audioEngine.subscribeLoopStop(onStop);
    audioEngine.stopLoop();
    expect(onStop).toHaveBeenCalledTimes(1);
    unsub();
  });

  // I9: Arcade interval-motif normalizes target highlights into visible 1-octave keyboard
  it('[I9] normalizes motif MIDIs in G/A/Bb into visible [60..72] octave range', () => {
    const normalized = normalizeMidisToOctave([79, 81, 86], 4);
    expect(normalized).toHaveLength(3);
    for (const m of normalized) {
      expect(m).toBeGreaterThanOrEqual(60);
      expect(m).toBeLessThanOrEqual(72);
    }
    expect(normalized.map((m) => m % 12)).toEqual([7, 9, 2]);
  });
});
