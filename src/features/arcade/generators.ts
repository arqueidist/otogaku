import {
  buildChord,
  CHORD_QUALITY_LABELS,
  ChordQuality,
  getKeyInfo,
  getMajorScaleMidis,
  GrooveStyle,
  isSamePitchClass,
  KeyId,
  parseDegreeChord,
} from '../../theory';
import { AhaExplain } from '../../data/lessonTypes';

export type ArcadeModeId = 'bass-root' | 'progression' | 'chord-color' | 'interval-motif';
export type Difficulty = 'easy' | 'normal' | 'jpop-hell';

export interface ArcadeOption {
  id: string;
  label: string;
  sub?: string;
}

export interface ArcadeQuestion {
  id: string;
  mode: ArcadeModeId;
  difficulty: Difficulty;
  keyId: KeyId;
  prompt: string;
  correctId: string;
  correctLabel: string;
  options?: ArcadeOption[];
  bars?: string[];
  style?: GrooveStyle;
  bpm?: number;
  targetBassMidi?: number;
  tonicMidis?: number[];
  chordMidis?: number[];
  motifMidis?: number[];
  aha: AhaExplain;
}

export interface ArcadeModeMeta {
  id: ArcadeModeId;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
}

export const ARCADE_MODES: readonly ArcadeModeMeta[] = [
  {
    id: 'bass-root',
    title: '抓贝斯根音',
    subtitle: '在日系鼓组与钢琴下，用贝斯指板精准抓出目标根音（支持独奏贝斯提示）',
    badge: 'Bass Hunter',
    accent: 'bg-[#EFF4FF] text-[#2563EB]',
  },
  {
    id: 'progression',
    title: '日系套路盲盒',
    subtitle: '随机调性先给主和弦定调，盲听王道、小室、卡农、丸之内、坂道 IVm 与热血终止',
    badge: 'Progression',
    accent: 'bg-[#FDF2F6] text-[#E63973]',
  },
  {
    id: 'chord-color',
    title: '和弦情绪快猜',
    subtitle: '秒辨大三 / 小三 / 属七 / Sus4 / 大七 / 小七的色彩气质',
    badge: 'Chord Color',
    accent: 'bg-[#FFFBEB] text-[#B45309]',
  },
  {
    id: 'interval-motif',
    title: '旋律音程捕手',
    subtitle: '听完主音参考和日系旋律短动机，直接在钢琴键盘上弹出来复现',
    badge: 'Melody Catch',
    accent: 'bg-[#ECFDF5] text-[#059669]',
  },
];

const KEYS_BY_DIFF: Record<Difficulty, KeyId[]> = {
  easy: ['C', 'G'],
  normal: ['C', 'G', 'D', 'F'],
  'jpop-hell': ['C', 'G', 'D', 'A', 'F', 'Bb', 'Eb'],
};

const PROGRESSION_POOL: Array<{
  id: string;
  label: string;
  sub: string;
  bars: string[];
  style: GrooveStyle;
  bpm: number;
  codexId: string;
  tip: string;
  minDiff: Difficulty;
}> = [
  {
    id: 'royal',
    label: '王道进行 (4-5-3-6)',
    sub: 'IV - V - iii - vi',
    bars: ['IV', 'V', 'iii', 'vi'],
    style: 'royal-drive',
    bpm: 138,
    codexId: 'royal-road-4536',
    tip: '上扬 4→5 后微酸落到 3 再起跳到 6，Love Live!/坂道/指原系头号招牌。',
    minDiff: 'easy',
  },
  {
    id: 'komuro',
    label: '小室进行 (6-4-5-1)',
    sub: 'vi - IV - V - I',
    bars: ['vi', 'IV', 'V', 'I'],
    style: 'jrock-eighth',
    bpm: 146,
    codexId: 'komuro-6451',
    tip: '偏酷的小和弦 6 级起手，落 4 后一路 4→5→1 燃向高潮。',
    minDiff: 'easy',
  },
  {
    id: 'pop1564',
    label: '万能四和弦 (1-5-6-4)',
    sub: 'I - V - vi - IV',
    bars: ['I', 'V', 'vi', 'IV'],
    style: 'idol-octave',
    bpm: 144,
    codexId: 'degree-thinking',
    tip: '从稳稳的主和弦 1 出发，最百搭的流行副歌骨架。',
    minDiff: 'easy',
  },
  {
    id: 'sakamichi-ivm',
    label: '坂道泪腺小四级 (1-4-4m-1)',
    sub: 'I - IV - IVm - I',
    bars: ['I', 'IV', 'IVm', 'I'],
    style: 'sakamichi-ballad',
    bpm: 92,
    codexId: 'sakamichi-ivm',
    tip: '第 3 小节贝斯停在 4 级没动，但钢琴瞬间转暗成小三和弦，催泪暴击！',
    minDiff: 'easy',
  },
  {
    id: 'canon',
    label: '卡农下行贝斯 (1-7-6-5)',
    sub: 'I - V/VII - vi - iii/V',
    bars: ['I', 'V/VII', 'vi', 'iii/V'],
    style: 'sakamichi-ballad',
    bpm: 96,
    codexId: 'canon-slash-bass',
    tip: '贝斯像下楼梯一样一步步顺滑往下走（1→7→6→5）。',
    minDiff: 'normal',
  },
  {
    id: 'marunouchi',
    label: '丸之内进行 (IVmaj7-III7-vi7-I7)',
    sub: '都会爵士七和弦律动',
    bars: ['IVmaj7', 'III7', 'vi7', 'I7'],
    style: 'marunouchi-groove',
    bpm: 112,
    codexId: 'marunouchi-groove',
    tip: '毛茸茸的七和弦质感 + 切分律动，现代 J-Pop/夜系乐队最爱。',
    minDiff: 'normal',
  },
  {
    id: 'mario',
    label: '热血终止 (IV-bVI-bVII-I)',
    sub: '借用大三和弦冲顶收尾',
    bars: ['IV', 'bVI', 'bVII', 'I'],
    style: 'idol-octave',
    bpm: 150,
    codexId: 'mario-cadence',
    tip: '最后三拍贝斯大跨步（全音+全音）冲回主和弦，像通关烟花一样燃！',
    minDiff: 'jpop-hell',
  },
];

function pick<T>(arr: readonly T[], idx: number): T {
  return arr[((idx % arr.length) + arr.length) % arr.length];
}

function shuffled<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateArcadeRound(
  mode: ArcadeModeId,
  difficulty: Difficulty,
  count = 8
): ArcadeQuestion[] {
  const keys = KEYS_BY_DIFF[difficulty];
  const questions: ArcadeQuestion[] = [];

  for (let i = 0; i < count; i += 1) {
    const keyId = keys[Math.floor(Math.random() * keys.length)];
    const keyInfo = getKeyInfo(keyId);
    const tonicChord = parseDegreeChord('I', keyId);

    if (mode === 'bass-root') {
      const degreeChoices =
        difficulty === 'easy'
          ? ['I', 'IV', 'V', 'vi']
          : difficulty === 'normal'
            ? ['I', 'ii', 'iii', 'IV', 'V', 'vi']
            : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'bVI', 'bVII'];
      const targetDeg = pick(shuffled(degreeChoices), i);
      const targetChord = parseDegreeChord(targetDeg, keyId);
      const style: GrooveStyle =
        difficulty === 'easy' ? 'royal-drive' : difficulty === 'normal' ? 'jrock-eighth' : 'idol-octave';
      const bars = ['I', targetDeg];

      questions.push({
        id: `bass-${i}-${Date.now()}`,
        mode,
        difficulty,
        keyId,
        prompt: `先听第 1 小节主音（${keyInfo.shortLabel}），在贝斯指板上点出第 2 小节换去的根音！`,
        correctId: targetDeg,
        correctLabel: `${targetDeg} 级 (${targetChord.symbol.replace(/m|7|maj7|sus4/g, '')})`,
        bars,
        style,
        bpm: difficulty === 'jpop-hell' ? 148 : 126,
        targetBassMidi: targetChord.bassMidi,
        tonicMidis: tonicChord.pianoMidis,
        aha: {
          summary: `第 2 小节贝斯落在了 ${keyId} 大调的 ${targetDeg} 级（和弦 ${targetChord.symbol}）。`,
          jpopTip: '抓贝斯时先记住第 1 小节主音的“回家高度”，再听第 2 小节是往上抬还是往下落！',
          codexId: style === 'idol-octave' ? 'octave-bass' : 'eighth-bass-drive',
        },
      });
    } else if (mode === 'progression') {
      const allowed = PROGRESSION_POOL.filter((p) => {
        if (difficulty === 'easy') return p.minDiff === 'easy';
        if (difficulty === 'normal') return p.minDiff !== 'jpop-hell';
        return true;
      });
      const chosen = pick(shuffled(allowed), i);
      const options = shuffled(allowed)
        .slice(0, Math.min(4, allowed.length))
        .map((p) => ({ id: p.id, label: p.label, sub: p.sub }));
      if (!options.some((o) => o.id === chosen.id)) {
        options[0] = { id: chosen.id, label: chosen.label, sub: chosen.sub };
      }

      questions.push({
        id: `prog-${i}-${Date.now()}`,
        mode,
        difficulty,
        keyId,
        prompt: `已先为你定调（${keyInfo.label}），听这段 4 小节伴奏属于哪种日系进行？`,
        correctId: chosen.id,
        correctLabel: chosen.label,
        options: shuffled(options),
        bars: chosen.bars,
        style: chosen.style,
        bpm: chosen.bpm,
        tonicMidis: tonicChord.pianoMidis,
        aha: {
          summary: `这是 ${chosen.label}（${chosen.bars.join(' → ')}）！`,
          jpopTip: chosen.tip,
          codexId: chosen.codexId,
        },
      });
    } else if (mode === 'chord-color') {
      const qualities: ChordQuality[] =
        difficulty === 'easy'
          ? ['maj', 'min', 'dom7', 'sus4']
          : ['maj', 'min', 'dom7', 'sus4', 'maj7', 'min7'];
      const q = qualities[Math.floor(Math.random() * qualities.length)];
      const rootPc = Math.floor(Math.random() * 12);
      const built = buildChord(rootPc, q, 4, 0, undefined, keyInfo.preferFlats);
      const options = qualities.map((qual) => ({
        id: qual,
        label: CHORD_QUALITY_LABELS[qual].zh,
        sub: CHORD_QUALITY_LABELS[qual].vibe,
      }));

      questions.push({
        id: `chord-${i}-${Date.now()}`,
        mode,
        difficulty,
        keyId,
        prompt: '听这个钢琴和弦的情绪色彩，快速判断它的和弦性质！',
        correctId: q,
        correctLabel: `${built.symbol}（${CHORD_QUALITY_LABELS[q].zh}）`,
        options,
        chordMidis: built.pianoMidis,
        aha: {
          summary: `刚刚是 ${built.symbol}（${CHORD_QUALITY_LABELS[q].zh}）——${CHORD_QUALITY_LABELS[q].vibe}。`,
          jpopTip:
            q === 'sus4'
              ? 'Sus4 是 J-Pop 副歌停顿处超爱的“悬空蓄力”音色，往往紧接着落回大三和弦！'
              : q === 'maj7' || q === 'min7'
                ? '七和弦自带丸之内/City Pop 的都会高级感，听起来比三和弦更圆润丰富。'
                : '大三阳光、小三忧郁、属七强烈想解决，先分清这三种就搞定 80% 流行歌！',
          codexId: q === 'maj7' || q === 'min7' ? 'marunouchi-groove' : 'major-minor-triads',
        },
      });
    } else {
      // interval-motif
      const scale = getMajorScaleMidis(keyId, 4);
      const len = difficulty === 'easy' ? 2 : 3;
      const motifs2: number[][] = [
        [scale[0], scale[2]], // Maj 3rd
        [scale[0], scale[3]], // P4
        [scale[0], scale[4]], // P5
        [scale[0], scale[5]], // Maj 6th
        [scale[0], scale[0] + 12], // Octave
      ];
      const motifs3: number[][] = [
        [scale[0], scale[2], scale[4]], // 1-3-5
        [scale[2], scale[4], scale[5]], // 3-5-6 (classic J-Pop hook!)
        [scale[4], scale[3], scale[2]], // 5-4-3
        [scale[4], scale[5], scale[0] + 12], // 5-6-1'
        [scale[5], scale[4], scale[2]], // 6-5-3
      ];
      const pool = len === 2 ? motifs2 : motifs3;
      const motif = pool[Math.floor(Math.random() * pool.length)];

      questions.push({
        id: `motif-${i}-${Date.now()}`,
        mode,
        difficulty,
        keyId,
        prompt: `先听主和弦定调（${keyInfo.shortLabel}），再在钢琴上依次弹出刚刚听到的 ${len} 个旋律音！`,
        correctId: motif.join(','),
        correctLabel: `${len} 音旋律动机`,
        tonicMidis: tonicChord.pianoMidis,
        motifMidis: motif,
        aha: {
          summary: `完美复现！记住每两个音之间的跳跃感，副歌抓旋律就会越来越快。`,
          jpopTip: '日系副歌最常在 1-2-3-5-6 五声音阶里来回跳跃，摸旋律时优先盯住它们！',
          codexId: 'core-intervals',
        },
      });
    }
  }

  return questions;
}

export function normalizeMidisToOctave(midis: number[], startOctave = 4): number[] {
  const minMidi = (startOctave + 1) * 12;
  const maxMidi = minMidi + 12;
  return midis.map((m) => {
    let v = m;
    while (v > maxMidi) v -= 12;
    while (v < minMidi) v += 12;
    return v;
  });
}

export function gradeArcadeAnswer(q: ArcadeQuestion, userAnswer: unknown): boolean {
  if (q.mode === 'bass-root' && typeof userAnswer === 'number' && q.targetBassMidi !== undefined) {
    return isSamePitchClass(userAnswer, q.targetBassMidi);
  }
  if (q.mode === 'interval-motif' && Array.isArray(userAnswer) && q.motifMidis) {
    if (userAnswer.length !== q.motifMidis.length) return false;
    return q.motifMidis.every((target, idx) =>
      typeof userAnswer[idx] === 'number' ? isSamePitchClass(target, userAnswer[idx]) : false
    );
  }
  return String(userAnswer) === q.correctId;
}
