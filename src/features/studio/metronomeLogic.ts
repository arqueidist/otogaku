import {
  BASS_STRINGS,
  getBassMidi,
  GrooveStyle,
  isSamePitchClass,
  KeyId,
  midiToNoteName,
  normalizePc,
  ResolvedChord,
} from '../../theory';
import { mapDetectedMidiForBass } from '../../audio/pitchDetector';
import type { MetronomeSessionRecord } from '../../store/progressStore';

export type MetronomePresetId =
  | 'royal-road'
  | 'komuro'
  | 'marunouchi'
  | 'canon-jpop'
  | 'bass-fretboard-10m';

export interface MetronomePreset {
  id: MetronomePresetId;
  title: string;
  shortTitle: string;
  tag: string;
  description: string;
  kind: 'progression' | 'bass-fretboard';
  bars: string[];
  defaultKey: KeyId;
  style: GrooveStyle;
  startBpm: number;
  targetBpm: number;
  stepBpm: number;
  barsPerStep: number;
  pianoTip: string;
  bassTip: string;
  codexId: string;
}

export const METRONOME_PRESETS: readonly MetronomePreset[] = [
  {
    id: 'royal-road',
    title: 'J-Pop 王道进行 (4-5-3-6)',
    shortTitle: '王道进行',
    tag: '最必练',
    description: 'IV → V → iii → vi，从 80 BPM 慢练换手，每 4 小节自动 +5 BPM 冲刺到 150 BPM 日偶实战速度。',
    kind: 'progression',
    bars: ['IV', 'V', 'iii', 'vi'],
    defaultKey: 'C',
    style: 'royal-drive',
    startBpm: 80,
    targetBpm: 150,
    stepBpm: 5,
    barsPerStep: 4,
    pianoTip: '右手就近转位：C 调练 F(F-A-C) → G(G-B-D) → Em(G-B-E) → Am(A-C-E)，几乎不用大幅跳手！',
    bassTip: 'C 调贴着 0–5 品走：E 弦 1 品(F) → 3 品(G) → 0 品(E) → A 弦 0 品(A)，高速八分稳住交替拨弦。',
    codexId: 'royal-road-4536',
  },
  {
    id: 'komuro',
    title: '小室进行 (6-4-5-1)',
    shortTitle: '小室进行',
    tag: '青春疾走',
    description: 'vi → IV → V → I，副歌疾走感核心骨架，逐步提速建立从 6 级推回 1 级的肌肉记忆。',
    kind: 'progression',
    bars: ['vi', 'IV', 'V', 'I'],
    defaultKey: 'D',
    style: 'jrock-eighth',
    startBpm: 80,
    targetBpm: 150,
    stepBpm: 5,
    barsPerStep: 4,
    pianoTip: 'D 调练 Bm → G → A → D，留意 F# 与 C# 黑键，左手根音同步落拍。',
    bassTip: 'D 调可锁定 A 弦 2 品(B) → E 弦 3 品(G) → E 弦 5 品/A 空弦(A) → A 弦 5 品(D)。',
    codexId: 'komuro-6451',
  },
  {
    id: 'marunouchi',
    title: '丸之内进行 (IVmaj7-III7-vi7-I7)',
    shortTitle: '丸之内进行',
    tag: '都会切分',
    description: '《丸の内サディスティック》招牌七和弦套路，70 → 125 BPM 练稳切分律动与七和弦指型。',
    kind: 'progression',
    bars: ['IVmaj7', 'III7', 'vi7', 'I7'],
    defaultKey: 'F',
    style: 'marunouchi-groove',
    startBpm: 70,
    targetBpm: 125,
    stepBpm: 5,
    barsPerStep: 4,
    pianoTip: '右手可先省略根音弹 3-5-7 声部，感受 III7 副属导音滑向 vi7 的都市张力。',
    bassTip: '第 1 拍稳扎根音，第 2 拍后半拍顺滑跳高八度或经过音连接下一小节根音。',
    codexId: 'marunouchi-groove',
  },
  {
    id: 'canon-jpop',
    title: '卡农下行进行 (1-7-6-5-4-3-4m-5)',
    shortTitle: '卡农下行',
    tag: '抒情必杀',
    description: '8 小节完整日系抒情卡农含坂道小四级 IVm，70 → 120 BPM 练透斜杠低音顺阶下行。',
    kind: 'progression',
    bars: ['I', 'V/VII', 'vi', 'iii/V', 'IV', 'I/III', 'IVm', 'V'],
    defaultKey: 'C',
    style: 'sakamichi-ballad',
    startBpm: 70,
    targetBpm: 120,
    stepBpm: 5,
    barsPerStep: 4,
    pianoTip: '第 7 小节 IV → IVm 时，右手仅需将大三度降半音（C 调 A → Ab），左手保持 4 级根音不动！',
    bassTip: '斜杠和弦贝斯只弹斜杠后面的低音：C → B → A → G → F → E → F → G，像下楼梯一样丝滑。',
    codexId: 'canon-slash-bass',
  },
  {
    id: 'bass-fretboard-10m',
    title: '真贝斯指板找音 10 分钟冲刺',
    shortTitle: '贝斯指板冲刺',
    tag: '实弹专项',
    description: '每小节第 1 拍切一个 4 弦贝斯 E/A/D/G（0–12 品）目标音，跟着节拍器用真贝斯或 MIDI 实时击中！',
    kind: 'bass-fretboard',
    bars: ['I'],
    defaultKey: 'C',
    style: 'royal-drive',
    startBpm: 65,
    targetBpm: 120,
    stepBpm: 5,
    barsPerStep: 4,
    pianoTip: '也可用 MIDI 键盘在低音区（E1–G3）同步对照识音。',
    bassTip: '开启上方麦克风收音（选「真贝斯 36–450Hz」），先盯住 0/3/5/7/12 品点位地标快速落指！',
    codexId: 'bass-open-strings',
  },
];

export interface ProgressiveTempoInput {
  startBpm: number;
  targetBpm: number;
  stepBpm: number;
  barsPerStep: number;
  completedBars: number;
  manualOffsetBpm?: number;
}

export interface ProgressiveTempoState {
  currentBpm: number;
  stepsEarned: number;
  barsUntilNextRamp: number;
  reachedTarget: boolean;
  progressPercent: number;
}

/**
 * Pure progressive BPM step calculator.
 * Example: start 80, target 150, step +5, barsPerStep 4:
 *   completedBars 0..3 -> 80 BPM (4..1 bars left)
 *   completedBars 4..7 -> 85 BPM (4..1 bars left)
 *   ...clamped at targetBpm (150 BPM, 0 bars left).
 */
export function computeProgressiveTempo(input: ProgressiveTempoInput): ProgressiveTempoState {
  const safeStart = Math.max(40, Math.min(220, Math.round(input.startBpm)));
  const safeTarget = Math.max(safeStart, Math.min(220, Math.round(input.targetBpm)));
  const safeStep = Math.max(1, Math.round(input.stepBpm));
  const safeBarsPerStep = Math.max(1, Math.floor(input.barsPerStep));
  const safeCompleted = Math.max(0, Math.floor(input.completedBars));
  const manualOffset = Math.round(input.manualOffsetBpm ?? 0);

  const stepsEarned = Math.floor(safeCompleted / safeBarsPerStep);
  const rampedBpm = Math.min(safeTarget, safeStart + stepsEarned * safeStep);
  const currentBpm =
    manualOffset === 0
      ? rampedBpm
      : Math.max(40, Math.min(220, rampedBpm + manualOffset));

  const reachedTarget = currentBpm >= safeTarget;
  const barsIntoStep = safeCompleted % safeBarsPerStep;
  const barsUntilNextRamp = reachedTarget ? 0 : safeBarsPerStep - barsIntoStep;

  const span = safeTarget - safeStart;
  const progressPercent =
    span <= 0
      ? 100
      : Math.max(0, Math.min(100, Math.round(((currentBpm - safeStart) / span) * 100)));

  return {
    currentBpm,
    stepsEarned,
    barsUntilNextRamp,
    reachedTarget,
    progressPercent,
  };
}

export function formatCountdown(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type LiveChordJudgeMode = 'bass-root' | 'chord-tone';

export interface LiveChordHitResult {
  hit: boolean;
  kind: 'bass-root' | 'chord-tone' | 'miss';
  label: string;
}

export function checkLiveChordHit(
  playedMidi: number,
  chord: ResolvedChord,
  mode: LiveChordJudgeMode
): LiveChordHitResult {
  const playedPc = normalizePc(playedMidi);
  const rootPc = normalizePc(chord.bassMidi);

  if (mode === 'bass-root') {
    if (playedPc === rootPc) {
      return { hit: true, kind: 'bass-root', label: '✓ 命中根音' };
    }
    return { hit: false, kind: 'miss', label: '未命中根音' };
  }

  if (playedPc === rootPc) {
    return { hit: true, kind: 'bass-root', label: '✓ 命中根音' };
  }
  const chordPcs = new Set(chord.pianoMidis.map(normalizePc));
  if (chordPcs.has(playedPc)) {
    return { hit: true, kind: 'chord-tone', label: '✓ 命中和弦音' };
  }
  return { hit: false, kind: 'miss', label: '和弦外音' };
}

export interface BassSprintTarget {
  stringIndex: 0 | 1 | 2 | 3;
  stringName: 'E' | 'A' | 'D' | 'G';
  fret: number;
  midi: number;
  noteName: string;
}

export function generateBassSprintTarget(
  prevMidi?: number,
  maxFret = 12,
  rng: () => number = Math.random
): BassSprintTarget {
  const clampedMax = Math.max(0, Math.min(12, Math.floor(maxFret)));
  let candidate: BassSprintTarget | null = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const str = BASS_STRINGS[Math.floor(rng() * BASS_STRINGS.length) % BASS_STRINGS.length];
    const fret = Math.floor(rng() * (clampedMax + 1)) % (clampedMax + 1);
    const midi = getBassMidi(str.index, fret);
    candidate = {
      stringIndex: str.index,
      stringName: str.name,
      fret,
      midi,
      noteName: midiToNoteName(midi),
    };
    if (prevMidi === undefined || midi !== prevMidi) {
      return candidate;
    }
  }
  return candidate!;
}

export function checkBassSprintHit(
  playedMidi: number,
  target: BassSprintTarget,
  strictOctave = false
): boolean {
  if (strictOctave) {
    return playedMidi === target.midi;
  }
  const mapped = mapDetectedMidiForBass(playedMidi);
  return isSamePitchClass(mapped, target.midi);
}

function isoDayDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

export function computeMetronomeStats(
  sessions: readonly MetronomeSessionRecord[] | undefined,
  todayIso: string
): { todaySessions: number; todayMinutes: number; totalSessions: number; streakDays: number } {
  const list = sessions ?? [];
  let todaySessions = 0;
  let todayMinutes = 0;
  const uniqueDates = new Set<string>();

  for (const s of list) {
    if (s.date === todayIso) {
      todaySessions += 1;
      todayMinutes += s.minutes;
    }
    uniqueDates.add(s.date);
  }

  const sortedDates = Array.from(uniqueDates).sort().reverse();
  let streakDays = 0;
  if (sortedDates.length > 0) {
    const latestDiff = isoDayDiff(sortedDates[0], todayIso);
    if (latestDiff === 0 || latestDiff === 1) {
      streakDays = 1;
      for (let i = 1; i < sortedDates.length; i += 1) {
        if (isoDayDiff(sortedDates[i], sortedDates[i - 1]) === 1) {
          streakDays += 1;
        } else {
          break;
        }
      }
    }
  }

  return {
    todaySessions,
    todayMinutes,
    totalSessions: list.length,
    streakDays,
  };
}
