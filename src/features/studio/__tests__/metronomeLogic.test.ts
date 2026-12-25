import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BassSprintTarget,
  checkBassSprintHit,
  checkLiveChordHit,
  computeMetronomeStats,
  computeProgressiveTempo,
  formatCountdown,
  generateBassSprintTarget,
  METRONOME_PRESETS,
} from '../metronomeLogic';
import { CODEX_ENTRIES } from '../../../data/codex';
import { parseDegreeChord } from '../../../theory';
import { parseHashRoute, serializeHashRoute } from '../../../utils/hashRoute';
import {
  createDefaultProgress,
  exportBackupCode,
  importBackupCode,
  loadProgress,
} from '../../../store/progressStore';
import { StudioView } from '../StudioView';

const mockRuntime = vi.hoisted(() => {
  const stopListeners = new Set<() => void>();
  const fireStop = () => {
    stopListeners.forEach((cb) => cb());
  };
  const stopLoop = vi.fn(() => {
    fireStop();
  });
  const startLoop = vi.fn(async () => {
    // Mirror real OtoGakuAudioEngine.startLoop() calling this.stopLoop() synchronously on startup
    stopLoop();
  });
  return {
    silentMode: false,
    stopListeners,
    fireStop,
    stopLoop,
    startLoop,
    updateLoopOptions: vi.fn(),
  };
});

vi.mock('../../../store/AppContext', () => ({
  useAppStore: () => ({
    progress: {
      ...createDefaultProgress(),
      settings: {
        ...createDefaultProgress().settings,
        silentMode: mockRuntime.silentMode,
      },
      metronomeSessions: [
        { date: '2026-12-25', minutes: 10, presetId: 'royal-road', maxBpm: 135 },
      ],
    },
    recordMetronomeSession: vi.fn(),
    updateSettings: vi.fn(),
    saveTrackScratchpad: vi.fn(),
    deleteTrackScratchpad: vi.fn(),
  }),
}));

vi.mock('../../../audio/engine', () => ({
  audioEngine: {
    subscribeLoopStop: (cb: () => void) => {
      mockRuntime.stopListeners.add(cb);
      return () => {
        mockRuntime.stopListeners.delete(cb);
      };
    },
    stopLoop: mockRuntime.stopLoop,
    playPiano: vi.fn(),
    playBass: vi.fn(),
    playMetronomeClick: vi.fn(),
    startLoop: mockRuntime.startLoop,
    updateLoopOptions: mockRuntime.updateLoopOptions,
  },
}));

vi.mock('../../../components/instruments/PianoKeyboard', () => ({ PianoKeyboard: () => null }));
vi.mock('../../../components/instruments/BassFretboard', () => ({ BassFretboard: () => null }));
vi.mock('../../../components/instruments/StaffDisplay', () => ({ StaffDisplay: () => null }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  mockRuntime.silentMode = false;
  mockRuntime.stopListeners.clear();
  mockRuntime.stopLoop.mockClear();
  mockRuntime.startLoop.mockClear();
  mockRuntime.updateLoopOptions.mockClear();
  vi.restoreAllMocks();
});

describe('Progressive Metronome pure logic', () => {
  it('defines all 5 required presets with valid chord progressions and codex links', () => {
    const ids = METRONOME_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      'royal-road',
      'komuro',
      'marunouchi',
      'canon-jpop',
      'bass-fretboard-10m',
    ]);
    const codexIds = new Set(CODEX_ENTRIES.map((c) => c.id));
    for (const preset of METRONOME_PRESETS) {
      expect(codexIds.has(preset.codexId)).toBe(true);
      expect(preset.startBpm).toBeLessThan(preset.targetBpm);
      for (const tok of preset.bars) {
        expect(() => parseDegreeChord(tok, preset.defaultKey)).not.toThrow();
      }
    }
  });

  it('ramps BPM every 4 bars by +5 BPM and clamps cleanly at targetBpm', () => {
    const base = { startBpm: 80, targetBpm: 150, stepBpm: 5, barsPerStep: 4 };

    expect(computeProgressiveTempo({ ...base, completedBars: 0 })).toEqual({
      currentBpm: 80,
      stepsEarned: 0,
      barsUntilNextRamp: 4,
      reachedTarget: false,
      progressPercent: 0,
    });
    expect(computeProgressiveTempo({ ...base, completedBars: 3 })).toEqual({
      currentBpm: 80,
      stepsEarned: 0,
      barsUntilNextRamp: 1,
      reachedTarget: false,
      progressPercent: 0,
    });
    expect(computeProgressiveTempo({ ...base, completedBars: 4 })).toEqual({
      currentBpm: 85,
      stepsEarned: 1,
      barsUntilNextRamp: 4,
      reachedTarget: false,
      progressPercent: 7,
    });
    expect(computeProgressiveTempo({ ...base, completedBars: 8 }).currentBpm).toBe(90);

    // 14 steps * 5 = +70 -> 150 BPM cap
    expect(computeProgressiveTempo({ ...base, completedBars: 56 })).toEqual({
      currentBpm: 150,
      stepsEarned: 14,
      barsUntilNextRamp: 0,
      reachedTarget: true,
      progressPercent: 100,
    });
    // Beyond cap stays clamped at targetBpm
    expect(computeProgressiveTempo({ ...base, completedBars: 120 }).currentBpm).toBe(150);

    // Manual offset works cleanly
    expect(
      computeProgressiveTempo({ ...base, completedBars: 4, manualOffsetBpm: -5 }).currentBpm
    ).toBe(80);
    expect(
      computeProgressiveTempo({ ...base, completedBars: 4, manualOffsetBpm: 10 }).currentBpm
    ).toBe(95);
  });

  it('formats 10-minute countdown timer cleanly', () => {
    expect(formatCountdown(600)).toBe('10:00');
    expect(formatCountdown(599)).toBe('09:59');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(5)).toBe('00:05');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(-12)).toBe('00:00');
  });

  it('checks live bass-root and chord-tone hits accurately (including slash chords)', () => {
    const fMaj = parseDegreeChord('IV', 'C'); // F major: F(5), A(9), C(0)
    expect(checkLiveChordHit(29, fMaj, 'bass-root')).toMatchObject({ hit: true, kind: 'bass-root' }); // F1
    expect(checkLiveChordHit(65, fMaj, 'bass-root')).toMatchObject({ hit: true, kind: 'bass-root' }); // F4
    expect(checkLiveChordHit(69, fMaj, 'bass-root')).toMatchObject({ hit: false, kind: 'miss' }); // A4

    expect(checkLiveChordHit(69, fMaj, 'chord-tone')).toMatchObject({ hit: true, kind: 'chord-tone' }); // A4
    expect(checkLiveChordHit(60, fMaj, 'chord-tone')).toMatchObject({ hit: true, kind: 'chord-tone' }); // C4
    expect(checkLiveChordHit(62, fMaj, 'chord-tone')).toMatchObject({ hit: false, kind: 'miss' }); // D4

    // Slash chord V/VII in C -> G/B (bass root = B)
    const gOverB = parseDegreeChord('V/VII', 'C');
    expect(checkLiveChordHit(35, gOverB, 'bass-root').hit).toBe(true); // B1
    expect(checkLiveChordHit(31, gOverB, 'bass-root').hit).toBe(false); // G1 is not slash bass
    expect(checkLiveChordHit(31, gOverB, 'chord-tone').hit).toBe(true); // G1 is chord tone
  });

  it('generates valid bass fretboard sprint targets and rejects wrong octaves in strict mode', () => {
    const target = generateBassSprintTarget(undefined, 12, () => 0.25);
    expect(target.fret).toBeGreaterThanOrEqual(0);
    expect(target.fret).toBeLessThanOrEqual(12);
    expect(target.midi).toBeGreaterThanOrEqual(28);
    expect(target.midi).toBeLessThanOrEqual(55);

    expect(checkBassSprintHit(target.midi, target, true)).toBe(true);
    expect(checkBassSprintHit(target.midi + 12, target, false)).toBe(true);
    expect(checkBassSprintHit(target.midi + 1, target, false)).toBe(false);

    // Explicit strict-octave check: G4 (MIDI 67) must be REJECTED for target G3 (MIDI 55) under strictOctave=true
    const g3Target: BassSprintTarget = {
      stringIndex: 3,
      stringName: 'G',
      fret: 12,
      midi: 55,
      noteName: 'G3',
    };
    expect(checkBassSprintHit(55, g3Target, true)).toBe(true);
    expect(checkBassSprintHit(67, g3Target, true)).toBe(false);
    expect(checkBassSprintHit(43, g3Target, true)).toBe(false);
    expect(checkBassSprintHit(67, g3Target, false)).toBe(true);
    expect(checkBassSprintHit(43, g3Target, false)).toBe(true);
  });

  it('computes daily metronome streaks and round-trips metronomeSessions in progressStore', () => {
    const stats = computeMetronomeStats(
      [
        { date: '2026-12-23', minutes: 10, presetId: 'royal-road', maxBpm: 120 },
        { date: '2026-12-24', minutes: 10, presetId: 'komuro', maxBpm: 130 },
        { date: '2026-12-25', minutes: 5, presetId: 'bass-fretboard-10m', maxBpm: 95 },
        { date: '2026-12-25', minutes: 10, presetId: 'royal-road', maxBpm: 145 },
      ],
      '2026-12-25'
    );
    expect(stats).toEqual({
      todaySessions: 2,
      todayMinutes: 15,
      totalSessions: 4,
      streakDays: 3,
    });

    const def = createDefaultProgress();
    const withSessions = {
      ...def,
      metronomeSessions: [
        { date: '2026-12-25', minutes: 10, presetId: 'royal-road', maxBpm: 145 },
      ],
    };
    const loaded = loadProgress({ getItem: () => JSON.stringify(withSessions) });
    expect(loaded.metronomeSessions).toHaveLength(1);
    expect(loaded.metronomeSessions?.[0].maxBpm).toBe(145);

    const restored = importBackupCode(exportBackupCode(loaded));
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state.metronomeSessions?.[0].presetId).toBe('royal-road');
    }
  });

  it('parses and serializes #studio/metronome hash route cleanly', () => {
    const parsed = parseHashRoute('#studio/metronome');
    expect(parsed).toEqual({
      tab: 'studio',
      lessonId: null,
      courseId: null,
      studioSubTab: 'metronome',
    });
    expect(serializeHashRoute(parsed)).toBe('#studio/metronome');
  });

  it('renders StudioView with all 3 tabs including 10分钟渐进节拍器', () => {
    render(React.createElement(StudioView, { subTab: 'metronome', onOpenCodex: vi.fn() }));
    expect(screen.getByRole('button', { name: '自由实验台' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '10分钟渐进节拍器' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '本地音频扒谱台' })).toBeInTheDocument();
    expect(screen.getByText('每日 10 分钟渐进加速节拍器')).toBeInTheDocument();
    expect(screen.getByText('10:00')).toBeInTheDocument();

    // Switch to Bass Fretboard Sprint preset
    fireEvent.click(screen.getByRole('button', { name: /贝斯指板冲刺/ }));
    expect(screen.getByText(/本小节目标指板音/)).toBeInTheDocument();
  });

  it('[P1] keeps metronome playing when audioEngine.startLoop emits synchronous startup stopLoop, and stops cleanly on second click or external stop', () => {
    vi.useFakeTimers();
    render(React.createElement(StudioView, { subTab: 'metronome', onOpenCodex: vi.fn() }));

    const startBtn = screen.getByRole('button', { name: /开始渐进训练/ });
    fireEvent.click(startBtn);

    // Even though mocked startLoop synchronously invokes stopLoop() -> subscribeLoopStop(),
    // ProgressiveMetronome must stay in playing state with countdown ticking.
    expect(mockRuntime.startLoop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /停止训练/ })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('09:59')).toBeInTheDocument();

    // Second click stops playback cleanly
    fireEvent.click(screen.getByRole('button', { name: /停止训练/ }));
    expect(screen.getByRole('button', { name: /开始渐进训练/ })).toBeInTheDocument();

    // Start again, then verify an external stopLoop() still resets UI state
    fireEvent.click(screen.getByRole('button', { name: /开始渐进训练/ }));
    expect(screen.getByRole('button', { name: /停止训练/ })).toBeInTheDocument();
    act(() => {
      mockRuntime.fireStop();
    });
    expect(screen.getByRole('button', { name: /开始渐进训练/ })).toBeInTheDocument();
  });

  it('[P2] dynamically reschedules silent-mode visual beats on +5 BPM ramp and manual BPM changes', () => {
    vi.useFakeTimers();
    mockRuntime.silentMode = true;
    render(React.createElement(StudioView, { subTab: 'metronome', onOpenCodex: vi.fn() }));

    // Royal-road preset starts at 80 BPM -> 750ms per beat
    fireEvent.click(screen.getByRole('button', { name: /开始渐进训练/ }));
    expect(screen.getByRole('button', { name: /停止训练/ })).toBeInTheDocument();
    expect(screen.getByText(/已完成 0 小节/)).toBeInTheDocument();

    // Advance 4 bars (16 beats * 750ms = 12000ms) -> ramps to 85 BPM (706ms/beat)
    for (let i = 0; i < 16; i += 1) {
      act(() => {
        vi.advanceTimersByTime(750);
      });
    }
    expect(screen.getByText(/已完成 4 小节/)).toBeInTheDocument();
    expect(screen.getByText(/本轮最高 85 BPM/)).toBeInTheDocument();

    // At 85 BPM (706ms/beat), 4 beats take 4 * 706ms = 2824ms (< 4 * 750ms = 3000ms!)
    for (let i = 0; i < 4; i += 1) {
      act(() => {
        vi.advanceTimersByTime(706);
      });
    }
    expect(screen.getByText(/已完成 5 小节/)).toBeInTheDocument();

    // Manual +5 BPM (85 -> 90 BPM, 667ms/beat) reschedules immediately
    fireEvent.click(screen.getByRole('button', { name: '速度加 5 BPM' }));
    expect(screen.getByText(/本轮最高 90 BPM/)).toBeInTheDocument();
    for (let i = 0; i < 4; i += 1) {
      act(() => {
        vi.advanceTimersByTime(667);
      });
    }
    expect(screen.getByText(/已完成 6 小节/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /停止训练/ }));
    expect(screen.getByRole('button', { name: /开始渐进训练/ })).toBeInTheDocument();
  });
});
