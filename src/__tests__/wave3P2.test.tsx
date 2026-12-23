import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalTranscriber } from '../features/studio/LocalTranscriber';
import { formatScratchpadText } from '../features/studio/presets';
import { ArcadeGameSession } from '../features/arcade/ArcadeGameSession';
import { App } from '../App';
import type { ArcadeQuestion } from '../features/arcade/generators';
import type { TrackScratchpad } from '../store/progressStore';

const mockStore = vi.hoisted(() => ({
  transcriberNotes: {} as Record<string, TrackScratchpad>,
  saveTrackScratchpad: vi.fn(),
  deleteTrackScratchpad: vi.fn(),
  recordArcadeScore: vi.fn(),
  updateSettings: vi.fn(),
}));

vi.mock('../store/AppContext', () => ({
  AppProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAppStore: () => ({
    progress: {
      version: 1,
      xp: 0,
      streakDays: 0,
      lastActiveDate: null,
      completedLessons: {},
      readCourseIds: [],
      unlockedCodexIds: [],
      arcadeHighScores: {},
      staffStats: {},
      transcriberNotes: mockStore.transcriberNotes,
      settings: {
        noteLabelMode: 'both' as const,
        freeUnlock: false,
        bassFlipView: false,
        silentMode: true,
      },
    },
    completeLesson: vi.fn(),
    markCourseRead: vi.fn(),
    unlockCodex: vi.fn(),
    recordArcadeScore: mockStore.recordArcadeScore,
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
    isReady: () => false,
    subscribeReady: () => () => {},
    subscribeLoopStop: () => () => {},
    stopLoop: vi.fn(),
    playPiano: vi.fn(),
    playSequence: vi.fn(),
    startLoop: vi.fn(),
    updateLoopOptions: vi.fn(),
    setMuted: vi.fn(),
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

const mockArcadeQuestions: ArcadeQuestion[] = [
  {
    id: 'q1',
    mode: 'scale-builder',
    difficulty: 'easy',
    keyId: 'C',
    prompt: 'C 大调的 IV 级是什么？',
    silentFriendly: true,
    options: [
      { id: 'F', label: 'F' },
      { id: 'G', label: 'G' },
    ],
    correctId: 'F',
    correctLabel: 'F',
    aha: { summary: 'C 大调 4 级是 F', jpopTip: '王道起点', codexId: 'royal-road-4536' },
  },
  {
    id: 'q2',
    mode: 'scale-builder',
    difficulty: 'easy',
    keyId: 'C',
    prompt: 'C 大调的 V 级是什么？',
    silentFriendly: true,
    options: [
      { id: 'G', label: 'G' },
      { id: 'Am', label: 'Am' },
    ],
    correctId: 'G',
    correctLabel: 'G',
    aha: { summary: 'C 大调 5 级是 G', jpopTip: '属和弦', codexId: 'royal-road-4536' },
  },
];

vi.mock('../features/arcade/generators', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../features/arcade/generators')>();
  return {
    ...actual,
    generateArcadeRound: () => mockArcadeQuestions,
  };
});

afterEach(() => {
  cleanup();
  mockStore.transcriberNotes = {};
  mockStore.saveTrackScratchpad.mockClear();
  mockStore.deleteTrackScratchpad.mockClear();
  mockStore.recordArcadeScore.mockClear();
  vi.restoreAllMocks();
});

describe('Wave 3 P2 features', () => {
  it('LocalTranscriber renders saved drafts collapsible card with expand, copy, and delete', async () => {
    mockStore.transcriberNotes = {
      'songA.mp3:1024': {
        trackName: 'Snow halation.mp3',
        keyId: 'E',
        bpm: 173,
        bars: [
          { id: 'b1', bass: 'IV', chord: 'A', note: '副歌起' },
          { id: 'b2', bass: 'V', chord: 'B', note: '' },
        ],
        updatedAt: '2026-12-23T08:00:00.000Z',
      },
    };

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<LocalTranscriber />);

    const toggleBtn = screen.getByRole('button', { name: /已保存曲目草稿（1）/ });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Snow halation.mp3')).toBeInTheDocument();
    expect(screen.getByText('E 大调')).toBeInTheDocument();
    expect(screen.getByText('173 BPM')).toBeInTheDocument();
    expect(screen.getByText('A | B')).toBeInTheDocument();

    // Expand without importing audio
    fireEvent.click(screen.getByRole('button', { name: '展开查看' }));
    expect(screen.getByText('副歌起')).toBeInTheDocument();

    // Copy plain text chord chart
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /复制和弦谱/ }));
    });
    expect(writeText).toHaveBeenCalledWith(
      formatScratchpadText(mockStore.transcriberNotes['songA.mp3:1024'])
    );

    // Delete single draft
    fireEvent.click(screen.getByRole('button', { name: '删除草稿 Snow halation.mp3' }));
    expect(mockStore.deleteTrackScratchpad).toHaveBeenCalledWith('songA.mp3:1024');
  });

  it('ArcadeGameSession summary shows retry-wrong-only button and restarts with only missed questions', () => {
    render(
      <ArcadeGameSession
        mode="scale-builder"
        difficulty="easy"
        onExit={vi.fn()}
        onOpenCodex={vi.fn()}
      />
    );

    // Q1: answer wrongly (pick G instead of F)
    fireEvent.click(screen.getByRole('button', { name: 'G' }));
    fireEvent.click(screen.getByRole('button', { name: /下一题/ }));

    // Q2: answer correctly (pick G)
    fireEvent.click(screen.getByRole('button', { name: 'G' }));
    fireEvent.click(screen.getByRole('button', { name: /查看结算/ }));

    expect(screen.getByText(/本局结算/)).toBeInTheDocument();
    const retryWrongBtn = screen.getByRole('button', { name: '只练本局错题' });
    fireEvent.click(retryWrongBtn);

    // New round should have only 1 question (the missed Q1)
    expect(screen.getByText('第 1/1 题')).toBeInTheDocument();
    expect(screen.getByText('C 大调的 IV 级是什么？')).toBeInTheDocument();
  });

  it('App shows non-blocking PWA update banner only when controller existed on load', () => {
    const listeners = new Map<string, Set<EventListener>>();
    const makeMockSw = (controller: object | null) => ({
      controller,
      addEventListener: (type: string, cb: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(cb);
      },
      removeEventListener: (type: string, cb: EventListener) => {
        listeners.get(type)?.delete(cb);
      },
    });

    // Case 1: no existing controller -> first visit should NOT show banner
    Object.defineProperty(navigator, 'serviceWorker', {
      value: makeMockSw(null),
      configurable: true,
    });
    const first = render(<App />);
    act(() => {
      listeners.get('controllerchange')?.forEach((cb) => cb(new Event('controllerchange')));
    });
    expect(screen.queryByText('检测到新版本，点击刷新生效')).not.toBeInTheDocument();
    first.unmount();
    listeners.clear();

    // Case 2: existing controller -> controllerchange shows banner, close dismisses it
    Object.defineProperty(navigator, 'serviceWorker', {
      value: makeMockSw({ state: 'activated' }),
      configurable: true,
    });
    render(<App />);
    expect(screen.queryByText('检测到新版本，点击刷新生效')).not.toBeInTheDocument();

    act(() => {
      listeners.get('controllerchange')?.forEach((cb) => cb(new Event('controllerchange')));
    });
    expect(screen.getByText('检测到新版本，点击刷新生效')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '刷新' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '关闭更新提示' }));
    expect(screen.queryByText('检测到新版本，点击刷新生效')).not.toBeInTheDocument();
  });
});
