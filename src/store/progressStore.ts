import { KeyId, NoteLabelMode } from '../theory';
import { isThemePreference, ThemePreference } from '../utils/theme';

export interface LessonResult {
  stars: 1 | 2 | 3;
  bestScore: number;
}

export interface StaffStat {
  attempts: number;
  correct: number;
  bestSprint: number;
}

export interface TrackScratchpad {
  trackName: string;
  keyId: KeyId;
  bpm: number | null;
  bars: Array<{ id: string; bass: string; chord: string; note?: string }>;
  updatedAt: string;
}

export interface MetronomeSessionRecord {
  date: string;
  minutes: number;
  presetId: string;
  maxBpm: number;
}

export interface UserSettings {
  noteLabelMode: NoteLabelMode;
  freeUnlock: boolean;
  bassFlipView: boolean;
  silentMode: boolean;
  theme?: ThemePreference;
  masterVolume?: number;
  showQwertyHints?: boolean;
}

export interface ProgressState {
  version: 1;
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;
  completedLessons: Record<string, LessonResult>;
  readCourseIds: string[];
  unlockedCodexIds: string[];
  arcadeHighScores: Record<string, number>;
  staffStats: Record<string, StaffStat>;
  transcriberNotes: Record<string, TrackScratchpad>;
  metronomeSessions?: MetronomeSessionRecord[];
  settings: UserSettings;
}

export const STORAGE_KEY = 'otogaku_progress_v1';

export function createDefaultProgress(): ProgressState {
  return {
    version: 1,
    xp: 0,
    streakDays: 0,
    lastActiveDate: null,
    completedLessons: {},
    readCourseIds: [],
    unlockedCodexIds: ['pitch-octave', 'piano-landmarks'],
    arcadeHighScores: {},
    staffStats: {},
    transcriberNotes: {},
    metronomeSessions: [],
    settings: {
      noteLabelMode: 'both',
      freeUnlock: false,
      bassFlipView: false,
      silentMode: false,
      theme: 'system',
      masterVolume: 0.85,
      showQwertyHints: true,
    },
  };
}

const VALID_LABEL_MODES: ReadonlySet<string> = new Set(['both', 'cde', 'doremi', 'degree', 'off']);

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isValidProgressShape(raw: unknown): raw is ProgressState {
  if (!isRecord(raw)) return false;
  if (raw.version !== 1) return false;
  if (typeof raw.xp !== 'number' || !Number.isFinite(raw.xp)) return false;
  if (!isRecord(raw.completedLessons)) return false;
  if (!Array.isArray(raw.unlockedCodexIds)) return false;
  if (!isRecord(raw.settings)) return false;
  return true;
}

function mergeWithDefaults(raw: ProgressState): ProgressState {
  const def = createDefaultProgress();

  const completedLessons: Record<string, LessonResult> = {};
  if (isRecord(raw.completedLessons)) {
    for (const [k, v] of Object.entries(raw.completedLessons)) {
      if (isRecord(v) && typeof v.stars === 'number' && typeof v.bestScore === 'number') {
        const clamped = Math.max(1, Math.min(3, Math.round(v.stars))) as 1 | 2 | 3;
        completedLessons[k] = { stars: clamped, bestScore: Number.isFinite(v.bestScore) ? v.bestScore : 0 };
      }
    }
  }

  const readCourseIds = Array.from(
    new Set(
      Array.isArray(raw.readCourseIds)
        ? raw.readCourseIds.filter((id): id is string => typeof id === 'string')
        : []
    )
  );

  const unlockedCodexIds = Array.from(
    new Set([
      ...def.unlockedCodexIds,
      ...(Array.isArray(raw.unlockedCodexIds)
        ? raw.unlockedCodexIds.filter((id): id is string => typeof id === 'string')
        : []),
    ])
  );

  const arcadeHighScores: Record<string, number> = {};
  if (isRecord(raw.arcadeHighScores)) {
    for (const [k, v] of Object.entries(raw.arcadeHighScores)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) arcadeHighScores[k] = v;
    }
  }

  const staffStats: Record<string, StaffStat> = {};
  if (isRecord(raw.staffStats)) {
    for (const [k, v] of Object.entries(raw.staffStats)) {
      if (
        isRecord(v) &&
        typeof v.attempts === 'number' &&
        typeof v.correct === 'number' &&
        typeof v.bestSprint === 'number' &&
        Number.isFinite(v.attempts) &&
        Number.isFinite(v.correct)
      ) {
        staffStats[k] = {
          attempts: Math.max(0, v.attempts),
          correct: Math.max(0, v.correct),
          bestSprint: Number.isFinite(v.bestSprint) ? Math.max(0, v.bestSprint) : 0,
        };
      }
    }
  }

  const transcriberNotes: Record<string, TrackScratchpad> = {};
  if (isRecord(raw.transcriberNotes)) {
    for (const [k, v] of Object.entries(raw.transcriberNotes)) {
      if (isRecord(v) && typeof v.trackName === 'string' && Array.isArray(v.bars)) {
        const cleanBars = v.bars.filter(
          (b): b is TrackScratchpad['bars'][number] =>
            isRecord(b) &&
            typeof b.id === 'string' &&
            typeof b.bass === 'string' &&
            typeof b.chord === 'string'
        );
        transcriberNotes[k] = {
          trackName: v.trackName,
          keyId: (typeof v.keyId === 'string' ? v.keyId : 'C') as KeyId,
          bpm: typeof v.bpm === 'number' && Number.isFinite(v.bpm) ? v.bpm : null,
          bars: cleanBars,
          updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : '',
        };
      }
    }
  }

  const metronomeSessions: MetronomeSessionRecord[] = Array.isArray(raw.metronomeSessions)
    ? raw.metronomeSessions
        .filter(
          (item): item is MetronomeSessionRecord =>
            isRecord(item) &&
            typeof item.date === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
            typeof item.minutes === 'number' &&
            Number.isFinite(item.minutes) &&
            item.minutes > 0 &&
            typeof item.presetId === 'string' &&
            typeof item.maxBpm === 'number' &&
            Number.isFinite(item.maxBpm) &&
            item.maxBpm > 0
        )
        .slice(-200)
    : [];

  const rawSettings: Record<string, unknown> = isRecord(raw.settings) ? raw.settings : {};
  const settings: UserSettings = {
    noteLabelMode:
      typeof rawSettings.noteLabelMode === 'string' && VALID_LABEL_MODES.has(rawSettings.noteLabelMode)
        ? (rawSettings.noteLabelMode as NoteLabelMode)
        : def.settings.noteLabelMode,
    freeUnlock: typeof rawSettings.freeUnlock === 'boolean' ? rawSettings.freeUnlock : def.settings.freeUnlock,
    bassFlipView:
      typeof rawSettings.bassFlipView === 'boolean' ? rawSettings.bassFlipView : def.settings.bassFlipView,
    silentMode:
      typeof rawSettings.silentMode === 'boolean' ? rawSettings.silentMode : def.settings.silentMode,
    theme: isThemePreference(rawSettings.theme) ? rawSettings.theme : def.settings.theme,
    masterVolume:
      typeof rawSettings.masterVolume === 'number' && Number.isFinite(rawSettings.masterVolume)
        ? Math.max(0, Math.min(1, rawSettings.masterVolume))
        : def.settings.masterVolume,
    showQwertyHints:
      typeof rawSettings.showQwertyHints === 'boolean'
        ? rawSettings.showQwertyHints
        : def.settings.showQwertyHints,
  };

  return {
    version: 1,
    xp: Math.max(0, raw.xp),
    streakDays:
      typeof raw.streakDays === 'number' && Number.isFinite(raw.streakDays) && raw.streakDays >= 0
        ? Math.floor(raw.streakDays)
        : 0,
    lastActiveDate:
      typeof raw.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastActiveDate)
        ? raw.lastActiveDate
        : null,
    completedLessons,
    readCourseIds,
    unlockedCodexIds,
    arcadeHighScores,
    staffStats,
    transcriberNotes,
    metronomeSessions,
    settings,
  };
}

export function loadProgress(storage?: Pick<Storage, 'getItem'>): ProgressState {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!target) return createDefaultProgress();
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed: unknown = JSON.parse(raw);
    if (!isValidProgressShape(parsed)) return createDefaultProgress();
    return mergeWithDefaults(parsed);
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(state: ProgressState, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!target) return;
    target.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or private mode; ignore safely
  }
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dayDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function recordActivity(state: ProgressState, todayIso: string, xpGain: number): ProgressState {
  let nextStreak = state.streakDays;
  if (!state.lastActiveDate) {
    nextStreak = 1;
  } else {
    const diff = dayDiff(state.lastActiveDate, todayIso);
    if (diff === 1) {
      nextStreak = Math.max(1, state.streakDays) + 1;
    } else if (diff > 1 || diff < 0) {
      nextStreak = 1;
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }
  }
  return {
    ...state,
    xp: Math.max(0, state.xp + Math.max(0, xpGain)),
    streakDays: nextStreak,
    lastActiveDate: todayIso,
  };
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(code: string): string {
  const binary = atob(code.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportBackupCode(state: ProgressState): string {
  return `OTOGAKU1:${toBase64Utf8(JSON.stringify(state))}`;
}

export function importBackupCode(
  rawCode: string
): { ok: true; state: ProgressState } | { ok: false; error: string } {
  try {
    const cleaned = rawCode.replace(/\s+/g, '');
    if (!cleaned) return { ok: false, error: '存档码不能为空' };
    const payload = cleaned.startsWith('OTOGAKU1:') ? cleaned.slice('OTOGAKU1:'.length) : cleaned;
    const json = fromBase64Utf8(payload);
    const parsed: unknown = JSON.parse(json);
    if (!isValidProgressShape(parsed)) {
      return { ok: false, error: '存档版本不受支持或结构已损坏' };
    }
    return { ok: true, state: mergeWithDefaults(parsed) };
  } catch {
    return { ok: false, error: '无法解析存档码，请确认完整复制后再试' };
  }
}

const RANKS = [
  { level: 1, minXp: 0, title: '见习听音员' },
  { level: 2, minXp: 150, title: '主音寻路人' },
  { level: 3, minXp: 400, title: '贝斯根音猎手' },
  { level: 4, minXp: 750, title: '王道进行专家' },
  { level: 5, minXp: 1200, title: '日偶和声解构师' },
  { level: 6, minXp: 1800, title: '副歌扒谱达人' },
  { level: 7, minXp: 2600, title: '全能排练室主理人' },
];

export function getRankTitle(xp: number): { level: number; title: string; nextXp: number; progressPct: number } {
  let current = RANKS[0];
  let next = RANKS[1];
  for (let i = 0; i < RANKS.length; i += 1) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] ?? RANKS[i];
    }
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct =
    next.level === current.level ? 100 : Math.min(100, Math.round(((xp - current.minXp) / span) * 100));
  return {
    level: current.level,
    title: current.title,
    nextXp: next.minXp,
    progressPct,
  };
}
