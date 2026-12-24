import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseHashRoute, serializeHashRoute } from '../utils/hashRoute';
import {
  applyThemeToDocument,
  computeQuickToggleTheme,
  persistThemePreference,
  readStoredThemePreference,
  THEME_STORAGE_KEY,
} from '../utils/theme';
import {
  createDefaultProgress,
  exportBackupCode,
  importBackupCode,
  loadProgress,
} from '../store/progressStore';
import { QuestMap } from '../features/quest/QuestMap';
import { CourseHub } from '../features/learn/CourseHub';
import { JamSandbox } from '../features/studio/JamSandbox';
import { LocalTranscriber } from '../features/studio/LocalTranscriber';
import type { TrackScratchpad } from '../store/progressStore';

const mockStore = vi.hoisted(() => ({
  completedLessons: {} as Record<string, { stars: 1 | 2 | 3; bestScore: number }>,
  readCourseIds: [] as string[],
  transcriberNotes: {} as Record<string, TrackScratchpad>,
  saveTrackScratchpad: vi.fn(),
  deleteTrackScratchpad: vi.fn(),
  updateSettings: vi.fn(),
}));

vi.mock('../store/AppContext', () => ({
  useAppStore: () => ({
    progress: {
      version: 1,
      xp: 120,
      streakDays: 3,
      lastActiveDate: '2026-12-24',
      completedLessons: mockStore.completedLessons,
      readCourseIds: mockStore.readCourseIds,
      unlockedCodexIds: ['pitch-octave', 'piano-landmarks'],
      arcadeHighScores: {},
      staffStats: {},
      transcriberNotes: mockStore.transcriberNotes,
      settings: {
        noteLabelMode: 'both' as const,
        freeUnlock: true,
        bassFlipView: false,
        silentMode: false,
        theme: 'system' as const,
        masterVolume: 0.85,
        showQwertyHints: true,
      },
    },
    completeLesson: vi.fn(),
    markCourseRead: vi.fn(),
    unlockCodex: vi.fn(),
    recordArcadeScore: vi.fn(),
    recordStaffAttempt: vi.fn(),
    saveTrackScratchpad: mockStore.saveTrackScratchpad,
    deleteTrackScratchpad: mockStore.deleteTrackScratchpad,
    updateSettings: mockStore.updateSettings,
    exportCode: () => 'OTOGAKU1:test',
    importCode: () => ({ ok: true as const }),
  }),
}));

vi.mock('../audio/engine', () => ({
  audioEngine: {
    isReady: () => true,
    subscribeReady: () => () => {},
    subscribeLoopStop: () => () => {},
    stopLoop: vi.fn(),
    playPiano: vi.fn(),
    playBass: vi.fn(),
    playSequence: vi.fn(),
    startLoop: vi.fn(),
    updateLoopOptions: vi.fn(),
    setMuted: vi.fn(),
    setMasterVolume: vi.fn(),
    unlock: vi.fn().mockResolvedValue(true),
  },
}));

vi.mock('../audio/localAudio', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../audio/localAudio')>();
  return {
    ...actual,
    createLocalAudioController: () => ({
      loadFile: vi.fn(),
      play: vi.fn(),
      pause: vi.fn(),
      seek: vi.fn(),
      setPlaybackRate: vi.fn(),
      setBassFocus: vi.fn(),
      getCurrentTime: () => 0,
      isPlaying: () => false,
      onTimeUpdate: () => () => {},
      dispose: vi.fn(),
    }),
  };
});

vi.mock('../components/instruments/PianoKeyboard', () => ({ PianoKeyboard: () => null }));
vi.mock('../components/instruments/BassFretboard', () => ({ BassFretboard: () => null }));
vi.mock('../components/instruments/StaffDisplay', () => ({ StaffDisplay: () => null }));

afterEach(() => {
  cleanup();
  mockStore.completedLessons = {};
  mockStore.readCourseIds = [];
  mockStore.transcriberNotes = {};
  mockStore.saveTrackScratchpad.mockClear();
  mockStore.deleteTrackScratchpad.mockClear();
  mockStore.updateSettings.mockClear();
  try {
    window.localStorage?.removeItem?.(THEME_STORAGE_KEY);
  } catch {
    // Ignore restricted storage in jsdom
  }
  vi.restoreAllMocks();
});

describe('Hash routing & theme utilities', () => {
  it('parses and serializes tab, lesson, course, and studio routes safely', () => {
    expect(parseHashRoute('')).toEqual({
      tab: 'quest',
      lessonId: null,
      courseId: null,
      studioSubTab: 'jam',
    });

    const lessonRoute = parseHashRoute('#quest/lesson/1-2');
    expect(lessonRoute).toEqual({
      tab: 'quest',
      lessonId: '1-2',
      courseId: null,
      studioSubTab: 'jam',
    });
    expect(serializeHashRoute(lessonRoute)).toBe('#quest/lesson/1-2');

    const courseRoute = parseHashRoute('#learn/course/c01-cde-doremi');
    expect(courseRoute.tab).toBe('learn');
    expect(courseRoute.courseId).toBe('c01-cde-doremi');
    expect(serializeHashRoute(courseRoute)).toBe('#learn/course/c01-cde-doremi');

    const studioRoute = parseHashRoute('#studio/transcriber');
    expect(studioRoute.tab).toBe('studio');
    expect(studioRoute.studioSubTab).toBe('transcriber');
    expect(serializeHashRoute(studioRoute)).toBe('#studio/transcriber');

    expect(parseHashRoute('#unknown-tab/foo').tab).toBe('quest');
  });

  it('applies color-scheme meta and reverts quick toggle back to system when matching OS', () => {
    expect(computeQuickToggleTheme('system', 'light')).toBe('dark');
    expect(computeQuickToggleTheme('dark', 'light')).toBe('system');
    expect(computeQuickToggleTheme('system', 'dark')).toBe('light');
    expect(computeQuickToggleTheme('light', 'dark')).toBe('system');

    applyThemeToDocument('dark');
    expect(document.documentElement.dataset.resolvedTheme).toBe('dark');
    expect(document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content).toBe('dark');

    applyThemeToDocument('system');
    expect(document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content).toBe('light dark');

    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    };
    persistThemePreference('dark', fakeStorage);
    expect(readStoredThemePreference(fakeStorage)).toBe('dark');
    persistThemePreference('system', fakeStorage);
    expect(readStoredThemePreference(fakeStorage)).toBe('system');
    expect(mem.has(THEME_STORAGE_KEY)).toBe(false);
  });

  it('sanitizes and round-trips theme, masterVolume, and showQwertyHints in progressStore', () => {
    const def = createDefaultProgress();
    expect(def.settings.theme).toBe('system');
    expect(def.settings.masterVolume).toBe(0.85);
    expect(def.settings.showQwertyHints).toBe(true);

    const loaded = loadProgress({
      getItem: () =>
        JSON.stringify({
          ...def,
          settings: {
            ...def.settings,
            theme: 'dark',
            masterVolume: 2.5,
            showQwertyHints: false,
          },
        }),
    });
    expect(loaded.settings.theme).toBe('dark');
    expect(loaded.settings.masterVolume).toBe(1);
    expect(loaded.settings.showQwertyHints).toBe(false);

    const imported = importBackupCode(exportBackupCode(loaded));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.settings.theme).toBe('dark');
      expect(imported.state.settings.masterVolume).toBe(1);
      expect(imported.state.settings.showQwertyHints).toBe(false);
    }
  });
});

describe('UX upgrades across QuestMap, CourseHub, JamSandbox, and LocalTranscriber', () => {
  it('QuestMap filters Boss lessons and allows collapsing chapters', () => {
    render(<QuestMap onSelectLesson={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Boss 实战' }));
    expect(screen.queryByRole('button', { name: /0-1/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1-4/ })).toBeInTheDocument();

    const ch1Toggle = screen.getByRole('button', { name: /第 1 章/, expanded: true });
    expect(ch1Toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(ch1Toggle);
    expect(ch1Toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /1-4/ })).not.toBeInTheDocument();
  });

  it('CourseHub supports keyword search and empty-state reset', () => {
    render(<CourseHub />);

    const input = screen.getByLabelText('搜索乐理课程');
    fireEvent.change(input, { target: { value: '五度圈' } });
    expect(screen.getAllByText(/五度圈/).length).toBeGreaterThan(0);

    fireEvent.change(input, { target: { value: '不存在的神秘关键词XYZ' } });
    expect(screen.getByText('没有找到匹配的课程')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '查看全部课程' }));
    expect(screen.queryByText('没有找到匹配的课程')).not.toBeInTheDocument();
  });

  it('JamSandbox allows editing a bar, restoring preset defaults, and copying progression', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<JamSandbox onOpenCodex={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /恢复模板/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /1 小节/ }));
    fireEvent.click(screen.getByRole('button', { name: 'bVI' }));

    const restoreBtn = screen.getByRole('button', { name: /恢复模板/ });
    expect(restoreBtn).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /复制和弦进行/ }));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('bVI');

    fireEvent.click(restoreBtn);
    expect(screen.queryByRole('button', { name: /恢复模板/ })).not.toBeInTheDocument();
  });

  it('LocalTranscriber loads a saved draft back into the editor and copies current draft', async () => {
    mockStore.transcriberNotes = {
      'demo.mp3:512': {
        trackName: 'Start Dash.mp3',
        keyId: 'G',
        bpm: 168,
        bars: [
          { id: 'b1', bass: 'IV', chord: 'C', note: '入副歌' },
          { id: 'b2', bass: 'V', chord: 'D', note: '' },
        ],
        updatedAt: '2026-12-24T10:00:00.000Z',
      },
    };

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<LocalTranscriber />);

    fireEvent.click(screen.getByRole('button', { name: /已保存曲目草稿（1）/ }));
    fireEvent.click(screen.getByRole('button', { name: /载入编辑/ }));

    expect(screen.getByText(/正在纯文本编辑历史草稿「Start Dash\.mp3」/)).toBeInTheDocument();
    expect(screen.getByDisplayValue('C')).toBeInTheDocument();
    expect(screen.getByDisplayValue('入副歌')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /复制当前草稿/ }));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('Start Dash.mp3');
  });
});
