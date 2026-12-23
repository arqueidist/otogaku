import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CodexDrawer } from '../components/CodexDrawer';
import { SettingsModal } from '../components/SettingsModal';
import { FretboardMap } from '../features/learn/FretboardMap';
import { StaffTrainer } from '../features/staff/StaffTrainer';

const mockState = vi.hoisted(() => ({
  silentMode: false,
  bassFlipView: false,
  staffStats: {} as Record<string, { attempts: number; correct: number; bestSprint: number }>,
  recordStaffAttempt: vi.fn(),
  updateSettings: vi.fn(),
  playPiano: vi.fn(),
  playSequence: vi.fn(),
  stopLoop: vi.fn(),
}));

vi.mock('../store/AppContext', () => ({
  useAppStore: () => ({
    progress: {
      version: 1,
      xp: 0,
      streakDays: 0,
      lastActiveDate: null,
      completedLessons: {},
      readCourseIds: [],
      unlockedCodexIds: ['pitch-octave'],
      arcadeHighScores: {},
      staffStats: mockState.staffStats,
      transcriberNotes: {},
      settings: {
        noteLabelMode: 'both',
        freeUnlock: false,
        bassFlipView: mockState.bassFlipView,
        silentMode: mockState.silentMode,
      },
    },
    recordStaffAttempt: mockState.recordStaffAttempt,
    updateSettings: mockState.updateSettings,
    exportCode: () => 'OTOGAKU1:test',
    importCode: () => ({ ok: true as const }),
  }),
}));

vi.mock('../audio/engine', () => ({
  audioEngine: {
    playPiano: mockState.playPiano,
    playSequence: mockState.playSequence,
    stopLoop: mockState.stopLoop,
  },
}));

vi.mock('../components/instruments/PianoKeyboard', () => ({ PianoKeyboard: () => null }));
vi.mock('../components/instruments/StaffDisplay', () => ({
  StaffDisplay: ({ keyId, midis, clef }: { keyId: string; midis: number[]; clef: string }) => (
    <div data-testid="staff">{clef}:{keyId}:{midis.join(',')}</div>
  ),
}));

afterEach(() => {
  cleanup();
  mockState.silentMode = false;
  mockState.bassFlipView = false;
  mockState.staffStats = {};
  mockState.recordStaffAttempt.mockClear();
  mockState.playPiano.mockClear();
  mockState.playSequence.mockClear();
  mockState.stopLoop.mockClear();
  vi.restoreAllMocks();
});

it('CodexDrawer allows collapsing focused entry and closes on backdrop click or Escape', () => {
  const onClose = vi.fn();
  const { container } = render(
    <CodexDrawer open={true} onClose={onClose} focusEntryId="pitch-octave" />
  );
  // Initially expanded
  expect(screen.getByText(/日系歌里怎么听/)).toBeInTheDocument();
  // Clicking the focused entry title collapses it
  const titleBtn = screen.getByText(/音名与八度|音高/).closest('button')!;
  fireEvent.click(titleBtn);
  expect(screen.queryByText(/日系歌里怎么听/)).not.toBeInTheDocument();
  // Backdrop click closes
  fireEvent.click(container.firstElementChild!);
  expect(onClose).toHaveBeenCalledTimes(1);
  // Escape closes
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('SettingsModal shows 8 章 32 关 and closes on backdrop click or Escape', () => {
  const onClose = vi.fn();
  const { container } = render(<SettingsModal open={true} onClose={onClose} />);
  expect(screen.getByText(/全部 8 章 32 关/)).toBeInTheDocument();
  fireEvent.click(container.firstElementChild!);
  expect(onClose).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('FretboardMap respects bassFlipView setting', () => {
  const { container, rerender } = render(<FretboardMap tonic="C" play={vi.fn()} />);
  const rowsStandard = Array.from(container.querySelectorAll('.map-scroll > div')).slice(1);
  expect(rowsStandard.map((r) => r.querySelector('strong')?.textContent)).toEqual(['G', 'D', 'A', 'E']);

  mockState.bassFlipView = true;
  rerender(<FretboardMap tonic="C" play={vi.fn()} />);
  const rowsFlipped = Array.from(container.querySelectorAll('.map-scroll > div')).slice(1);
  expect(rowsFlipped.map((r) => r.querySelector('strong')?.textContent)).toEqual(['E', 'A', 'D', 'G']);
});

it('StaffTrainer Wave 5 drills record attempts in independent buckets and play audio when unmuted', () => {
  mockState.staffStats = {
    'drill:keysig:treble': { attempts: 4, correct: 3, bestSprint: 0 },
    'drill:interval:bass': { attempts: 2, correct: 2, bestSprint: 0 },
  };
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.45);
  render(<StaffTrainer onOpenCodex={vi.fn()} />);

  fireEvent.click(screen.getByText('调号速读与按调识谱'));
  expect(screen.getByText(/75%/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('B'));
  expect(mockState.recordStaffAttempt).toHaveBeenCalledWith('drill:keysig:treble', true);
  expect(mockState.playPiano).toHaveBeenCalled();
  expect(screen.getByText('连对 1')).toBeInTheDocument();

  rng.mockReturnValue(0);
  fireEvent.click(screen.getByText('五线谱音程辨识'));
  fireEvent.click(screen.getByText('贝斯低音谱'));
  expect(screen.getByText(/100%/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('小二度'));
  expect(mockState.recordStaffAttempt).toHaveBeenCalledWith('drill:interval:bass', true);
  expect(mockState.playSequence).toHaveBeenCalled();
});
