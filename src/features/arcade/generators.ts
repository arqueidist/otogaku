import {
  buildChord,
  CHORD_QUALITY_LABELS,
  ChordQuality,
  findBassPositions,
  getKeyInfo,
  getMajorScaleMidis,
  GrooveStyle,
  isSamePitchClass,
  KeyId,
  normalizePc,
  parseDegreeChord,
  pitchClassName,
} from '../../theory';
import { theoryRound, TheoryMode } from './theoryRound';
import { AhaExplain } from '../../data/lessonTypes';

export type ArcadeModeId =
  | 'bass-root'
  | 'progression'
  | 'chord-color'
  | 'interval-motif'
  | 'fret-key-flash'
  | 'degree-translator'
  | 'chord-builder'
  | TheoryMode;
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
  silentFriendly?: boolean;
  prompt: string;
  correctId: string;
  correctLabel: string;
  options?: ArcadeOption[];
  preview?: number[][];
  bars?: string[];
  style?: GrooveStyle;
  bpm?: number;
  targetBassMidi?: number;
  tonicMidis?: number[];
  chordMidis?: number[];
  motifMidis?: number[];
  /** For fret-key-flash */
  targetInstrument?: 'piano' | 'bass';
  targetNoteMidi?: number;
  /** For chord-builder */
  builderTargetMidis?: number[];
  builderChordSymbol?: string;
  builderNoteCount?: number;
  builderShowLabels?: boolean;
  aha: AhaExplain;
}

export interface ArcadeModeMeta {
  id: ArcadeModeId;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  silentFriendly: boolean;
}

export const ARCADE_MODES: readonly ArcadeModeMeta[] = [
  {
    id: 'bass-root',
    title: '抓贝斯根音',
    subtitle: '在日系鼓组与钢琴下，用贝斯指板精准抓出目标根音（支持独奏贝斯提示）',
    badge: 'Bass Hunter',
    accent: 'bg-[#EFF4FF] text-[#2563EB]',
    silentFriendly: false,
  },
  {
    id: 'progression',
    title: '日系套路盲盒',
    subtitle: '随机调性先给主和弦定调，盲听王道、小室、卡农、丸之内、坂道 IVm 与热血终止',
    badge: 'Progression',
    accent: 'bg-[#FDF2F6] text-[#E63973]',
    silentFriendly: false,
  },
  {
    id: 'chord-color',
    title: '和弦情绪快猜',
    subtitle: '秒辨大三 / 小三 / 属七 / Sus4 / 大七 / 小七的色彩气质',
    badge: 'Chord Color',
    accent: 'bg-[#FFFBEB] text-[#B45309]',
    silentFriendly: false,
  },
  {
    id: 'interval-motif',
    title: '旋律音程捕手',
    subtitle: '听完主音参考和日系旋律短动机，直接在钢琴键盘上弹出来复现',
    badge: 'Melody Catch',
    accent: 'bg-[#ECFDF5] text-[#059669]',
    silentFriendly: false,
  },
  {
    id: 'fret-key-flash',
    title: '指板 & 琴键秒定位',
    subtitle: '零音频纯脑力反应：给出音名或调内级数，在空白贝斯指板与钢琴键上秒点出来',
    badge: '静音可刷',
    accent: 'bg-[#F1F5F9] text-[#334155]',
    silentFriendly: true,
  },
  {
    id: 'degree-translator',
    title: '日系级数 ↔ 和弦速算',
    subtitle: '秒算各调的王道 4536、小室 6451、坂道 IVm 与副属 III7 具体是哪几个和弦',
    badge: '静音可刷',
    accent: 'bg-[#F1F5F9] text-[#334155]',
    silentFriendly: true,
  },
  {
    id: 'chord-builder',
    title: '和弦拼图（Chord Builder）',
    subtitle: '看到 Fm / E7 / Fmaj7 等日系和弦名，在静音钢琴键盘上点亮拼出全部组成音',
    badge: '静音可刷',
    accent: 'bg-[#F1F5F9] text-[#334155]',
    silentFriendly: true,
  },
  {
    id: 'scale-builder', title: '12 调音阶与调号速算', badge: 'Scale Builder',
    subtitle: '按级数拼音名、数升降号，再从完整音阶反查调名。',
    accent: 'bg-emerald-50 text-emerald-700', silentFriendly: true,
  },
  {
    id: 'interval-sprint', title: '音程推算与听辨', badge: 'Interval Sprint',
    subtitle: '从起音推终点，或看两音认距离。有声时可试听两音。',
    accent: 'bg-blue-50 text-blue-700', silentFriendly: true,
  },
  {
    id: 'diatonic-transpose', title: '顺阶和弦与日系套路换调', badge: 'Transpose',
    subtitle: '把罗马数字换成和弦，答完试听整组进行。',
    accent: 'bg-rose-50 text-rose-700', silentFriendly: true,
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

const DEGREE_TOKENS_TRANSLATE: Array<{
  token: string;
  name: string;
  codexId: string;
  tip: string;
  minDiff: Difficulty;
}> = [
  { token: 'IV', name: '王道起手大四级 (IV)', codexId: 'degree-thinking', tip: '145 是大三和弦，4 级从主音往上数 5 个半音。', minDiff: 'easy' },
  { token: 'V', name: '推力属和弦 (V)', codexId: 'degree-thinking', tip: '5 级在主音上方纯五度（7 个半音），在贝斯上就是主音“右二上一”。', minDiff: 'easy' },
  { token: 'vi', name: '关系小调六级 (vi)', codexId: 'degree-thinking', tip: '6 级永远在主音往下 3 个半音（小三度），如 C 调是 Am、G 调是 Em。', minDiff: 'easy' },
  { token: 'iii', name: '温柔小三级 (iii)', codexId: 'royal-road-4536', tip: '3 级在主音上方大三度（4 个半音），天生是小三和弦。', minDiff: 'easy' },
  { token: 'IVm', name: '坂道泪腺小四级 (IVm)', codexId: 'sakamichi-ivm', tip: '找到大四级 IV，直接把性质改成小三和弦（加 m）就是催泪小四级！', minDiff: 'easy' },
  { token: 'III7', name: '副属和弦 (III7 → vi)', codexId: 'secondary-dominant', tip: '把原本的小三级 iii 升级成大属七和弦 III7，狠狠拉向 vi。', minDiff: 'normal' },
  { token: 'IVmaj7', name: '丸之内起手大七 (IVmaj7)', codexId: 'marunouchi-groove', tip: '在 4 级大三和弦顶上再叠一个大七度，瞬间都会高级感。', minDiff: 'normal' },
  { token: 'bVI', name: '热血借用降六级 (bVI)', codexId: 'mario-cadence', tip: '把自然 6 级降半音并变成大三和弦，如 C 调的 Ab、G 调的 Eb。', minDiff: 'jpop-hell' },
  { token: 'bVII', name: '热血借用降七级 (bVII)', codexId: 'mario-cadence', tip: '在主音下方一个全音的大三和弦，如 C 调的 Bb、D 调的 C。', minDiff: 'jpop-hell' },
];

const CHORD_BUILDER_POOL: Record<
  Difficulty,
  Array<{ rootPc: number; quality: ChordQuality; preferFlats: boolean; vibe: string; codexId: string }>
> = {
  easy: [
    { rootPc: 0, quality: 'maj', preferFlats: false, vibe: '最阳光的基础主和弦', codexId: 'major-minor-triads' },
    { rootPc: 5, quality: 'maj', preferFlats: false, vibe: 'C 调王道起手 4 级', codexId: 'royal-road-4536' },
    { rootPc: 7, quality: 'maj', preferFlats: false, vibe: 'C 调蓄力 5 级', codexId: 'degree-thinking' },
    { rootPc: 9, quality: 'min', preferFlats: false, vibe: 'C 调最常用 6 级小和弦', codexId: 'major-minor-triads' },
    { rootPc: 2, quality: 'min', preferFlats: false, vibe: 'C 调温柔 2 级', codexId: 'degree-thinking' },
    { rootPc: 4, quality: 'min', preferFlats: false, vibe: 'C 调王道第 3 拍', codexId: 'royal-road-4536' },
    { rootPc: 5, quality: 'min', preferFlats: true, vibe: 'C 调坂道泪腺小四级 IVm', codexId: 'sakamichi-ivm' },
  ],
  normal: [
    { rootPc: 2, quality: 'maj', preferFlats: false, vibe: '带 F# 黑键的明亮大三和弦', codexId: 'major-minor-triads' },
    { rootPc: 4, quality: 'maj', preferFlats: false, vibe: '带 G# 黑键的大三和弦', codexId: 'major-minor-triads' },
    { rootPc: 9, quality: 'maj', preferFlats: false, vibe: '带 C# 黑键的大三和弦', codexId: 'major-minor-triads' },
    { rootPc: 11, quality: 'min', preferFlats: false, vibe: 'G 调 3 级 / D 调 6 级', codexId: 'degree-thinking' },
    { rootPc: 7, quality: 'min', preferFlats: true, vibe: 'D 调坂道泪腺小四级 IVm', codexId: 'sakamichi-ivm' },
    { rootPc: 4, quality: 'dom7', preferFlats: false, vibe: 'C 调副属和弦 III7 → Am', codexId: 'secondary-dominant' },
    { rootPc: 7, quality: 'dom7', preferFlats: false, vibe: '强烈想解决回 C 的属七', codexId: 'degree-thinking' },
    { rootPc: 0, quality: 'sus4', preferFlats: false, vibe: 'J-Pop 副歌悬空蓄力挂四', codexId: 'major-minor-triads' },
  ],
  'jpop-hell': [
    { rootPc: 5, quality: 'maj7', preferFlats: false, vibe: 'C 调丸之内起手大七和弦', codexId: 'marunouchi-groove' },
    { rootPc: 0, quality: 'maj7', preferFlats: false, vibe: '治愈都市感主大七和弦', codexId: 'marunouchi-groove' },
    { rootPc: 9, quality: 'min7', preferFlats: false, vibe: '丸之内核心小七和弦', codexId: 'marunouchi-groove' },
    { rootPc: 2, quality: 'min7', preferFlats: false, vibe: 'City Pop 2-5-1 起手小七', codexId: 'marunouchi-groove' },
    { rootPc: 0, quality: 'dom7', preferFlats: true, vibe: '丸之内第 4 拍强推 I7', codexId: 'marunouchi-groove' },
    { rootPc: 8, quality: 'maj', preferFlats: true, vibe: 'C 调热血终止 bVI', codexId: 'mario-cadence' },
    { rootPc: 10, quality: 'maj', preferFlats: true, vibe: 'C 调热血终止 bVII', codexId: 'mario-cadence' },
    { rootPc: 3, quality: 'maj', preferFlats: true, vibe: '日偶高频 Eb 大三和弦', codexId: 'major-minor-triads' },
  ],
};

const BASS_STRING_NAMES = ['E 弦', 'A 弦', 'D 弦', 'G 弦'] as const;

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
  if (mode === 'scale-builder' || mode === 'interval-sprint' || mode === 'diatonic-transpose') {
    return theoryRound(mode, difficulty, count, shuffled);
  }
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
    } else if (mode === 'interval-motif') {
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
    } else if (mode === 'fret-key-flash') {
      const targetInstrument: 'piano' | 'bass' = i % 2 === 0 ? 'bass' : 'piano';
      const scale = getMajorScaleMidis(keyId, 4);
      const degIdx = Math.floor(Math.random() * 7);
      const deg = degIdx + 1;
      const rawMidi = scale[degIdx];
      const noteName = pitchClassName(rawMidi, keyInfo.preferFlats);
      const targetNoteMidi =
        targetInstrument === 'bass'
          ? 28 + ((normalizePc(rawMidi) - 4 + 12) % 12)
          : normalizeMidisToOctave([rawMidi], 4)[0];

      const bassPos = findBassPositions(targetNoteMidi, 5)[0];
      const posHint =
        targetInstrument === 'bass' && bassPos
          ? `贝斯 ${BASS_STRING_NAMES[bassPos.stringIndex]} ${bassPos.fret} 品`
          : `钢琴上的 ${noteName} 键`;

      const prompt =
        difficulty === 'easy'
          ? `【${targetInstrument === 'bass' ? '4弦贝斯' : '钢琴'}秒定位】请迅速点出「${noteName}」音（${keyInfo.shortLabel} 的 ${deg} 级）`
          : `【${targetInstrument === 'bass' ? '4弦贝斯' : '钢琴'}盲算】在「${keyInfo.label}」中，第 ${deg} 级音在哪里？`;

      questions.push({
        id: `flash-${i}-${Date.now()}`,
        mode,
        difficulty,
        keyId,
        silentFriendly: true,
        prompt,
        correctId: noteName,
        correctLabel: `${noteName}（${keyInfo.shortLabel} 第 ${deg} 级 · ${posHint}）`,
        targetInstrument,
        targetNoteMidi,
        aha: {
          summary: `${keyInfo.shortLabel} 的第 ${deg} 级音是 ${noteName}，最顺手的位置在 ${posHint}。`,
          jpopTip:
            targetInstrument === 'bass'
              ? '贝斯记品位别死背：先锁住 E 弦 0/1/3/5 品（E-F-G-A）和 A 弦 0/2/3/5 品（A-B-C-D）！'
              : '钢琴记键位永远先瞄“2黑键左是 C，3黑键左是 F”，往左右一挪就到！',
          codexId: targetInstrument === 'bass' ? 'bass-open-strings' : 'piano-landmarks',
        },
      });
    } else if (mode === 'degree-translator') {
      const subKind =
        difficulty === 'easy' ? (i % 2 === 0 ? 'single' : 'reverse-prog') : (['single', 'prog-to-chords', 'reverse-prog'] as const)[i % 3];

      if (subKind === 'single') {
        const pool = DEGREE_TOKENS_TRANSLATE.filter((d) =>
          difficulty === 'easy'
            ? d.minDiff === 'easy'
            : difficulty === 'normal'
              ? d.minDiff !== 'jpop-hell'
              : true
        );
        const item = pick(shuffled(pool), i);
        const resolved = parseDegreeChord(item.token, keyId);
        const distractorTokens = shuffled(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'IVm', 'III7', 'bVI', 'bVII']).filter(
          (t) => parseDegreeChord(t, keyId).symbol !== resolved.symbol
        );
        const optionSymbols = new Map<string, ArcadeOption>();
        optionSymbols.set(resolved.symbol, { id: resolved.symbol, label: resolved.symbol });
        for (const dt of distractorTokens) {
          if (optionSymbols.size >= 4) break;
          const sym = parseDegreeChord(dt, keyId).symbol;
          if (!optionSymbols.has(sym)) {
            optionSymbols.set(sym, { id: sym, label: sym });
          }
        }
        const options = shuffled(Array.from(optionSymbols.values()));

        questions.push({
          id: `deg-${i}-${Date.now()}`,
          mode,
          difficulty,
          keyId,
          silentFriendly: true,
          prompt: `【级数速算】在「${keyInfo.label}」中，${item.name} 对应哪个具体和弦？`,
          correctId: resolved.symbol,
          correctLabel: `${resolved.symbol}（${keyId} 调 ${item.token}）`,
          options,
          aha: {
            summary: `${keyInfo.shortLabel} 的 ${item.token} 就是 ${resolved.symbol}！`,
            jpopTip: item.tip,
            codexId: item.codexId,
          },
        });
      } else if (subKind === 'prog-to-chords') {
        const allowed = PROGRESSION_POOL.filter((p) =>
          difficulty === 'normal' ? p.minDiff !== 'jpop-hell' : true
        );
        const chosen = pick(shuffled(allowed), i);
        const correctSeq = chosen.bars.map((b) => parseDegreeChord(b, keyId).symbol).join(' - ');
        const optionMap = new Map<string, ArcadeOption>();
        optionMap.set(correctSeq, { id: correctSeq, label: correctSeq });

        for (const other of shuffled(allowed)) {
          if (optionMap.size >= 4) break;
          const seq = other.bars.map((b) => parseDegreeChord(b, keyId).symbol).join(' - ');
          if (!optionMap.has(seq)) optionMap.set(seq, { id: seq, label: seq });
        }
        // Fallback distractor shifted by another key if needed
        for (const altKey of shuffled(KEYS_BY_DIFF.normal)) {
          if (optionMap.size >= 4) break;
          const seq = chosen.bars.map((b) => parseDegreeChord(b, altKey).symbol).join(' - ');
          if (!optionMap.has(seq)) optionMap.set(seq, { id: seq, label: seq });
        }

        questions.push({
          id: `degp-${i}-${Date.now()}`,
          mode,
          difficulty,
          keyId,
          silentFriendly: true,
          prompt: `【套路翻译】把「${keyInfo.shortLabel}」的 ${chosen.label} 翻译成实际和弦谱：`,
          correctId: correctSeq,
          correctLabel: `${correctSeq}（${chosen.bars.join('-')}）`,
          options: shuffled(Array.from(optionMap.values())),
          aha: {
            summary: `${keyInfo.shortLabel} 下，${chosen.bars.join(' - ')} 对应 ${correctSeq}。`,
            jpopTip: chosen.tip,
            codexId: chosen.codexId,
          },
        });
      } else {
        // reverse-prog: chord symbols -> progression name
        const allowed = PROGRESSION_POOL.filter((p) => {
          if (difficulty === 'easy') return p.minDiff === 'easy';
          if (difficulty === 'normal') return p.minDiff !== 'jpop-hell';
          return true;
        });
        const chosen = pick(shuffled(allowed), i);
        const chordSeq = chosen.bars.map((b) => parseDegreeChord(b, keyId).symbol).join(' - ');
        const options = shuffled(allowed)
          .slice(0, 4)
          .map((p) => ({ id: p.id, label: p.label, sub: p.sub }));
        if (!options.some((o) => o.id === chosen.id)) {
          options[0] = { id: chosen.id, label: chosen.label, sub: chosen.sub };
        }

        questions.push({
          id: `degr-${i}-${Date.now()}`,
          mode,
          difficulty,
          keyId,
          silentFriendly: true,
          prompt: `【看谱识套路】在「${keyInfo.shortLabel}」的谱子上看到「${chordSeq}」，这是哪种日系进行？`,
          correctId: chosen.id,
          correctLabel: `${chosen.label}（${chordSeq}）`,
          options: shuffled(options),
          aha: {
            summary: `一眼认出 ${chosen.label}！在 ${keyInfo.shortLabel} 里 ${chordSeq} 正好就是 ${chosen.bars.join(' - ')}。`,
            jpopTip: chosen.tip,
            codexId: chosen.codexId,
          },
        });
      }
    } else {
      // chord-builder
      const pool = CHORD_BUILDER_POOL[difficulty];
      const spec = pick(shuffled(pool), i);
      const built = buildChord(spec.rootPc, spec.quality, 4, 0, undefined, spec.preferFlats);
      const targetInOctave = normalizeMidisToOctave(built.pianoMidis, 4);
      const noteNames = built.pianoMidis.map((m) => pitchClassName(m, spec.preferFlats)).join(' - ');
      const qualMeta = CHORD_QUALITY_LABELS[spec.quality];

      questions.push({
        id: `build-${i}-${Date.now()}`,
        mode,
        difficulty,
        keyId: spec.preferFlats ? 'F' : 'C',
        silentFriendly: true,
        prompt: `【和弦拼图】请在钢琴键盘上点亮拼出「${built.symbol}」（${qualMeta.zh} · 共 ${built.pianoMidis.length} 个音）`,
        correctId: built.symbol,
        correctLabel: `${built.symbol}（${noteNames}）`,
        builderTargetMidis: targetInOctave,
        builderChordSymbol: built.symbol,
        builderNoteCount: built.pianoMidis.length,
        builderShowLabels: difficulty !== 'jpop-hell',
        aha: {
          summary: `${built.symbol}（${qualMeta.zh}）的组成音是 ${noteNames} —— ${spec.vibe}。`,
          jpopTip:
            spec.quality === 'min'
              ? '小三和弦口诀：从根音起“+3 半音 +4 半音”（比大三和弦把中间音降半音）。'
              : spec.quality === 'maj'
                ? '大三和弦口诀：从根音起“+4 半音 +3 半音”。'
                : spec.quality === 'sus4'
                  ? 'Sus4 口诀：把大三和弦中间的三音往上挪 1 个半音（+5 半音 +2 半音）！'
                  : '七和弦就是在三和弦上面再叠一颗七度音（大七=根音下方1半音，属七/小七=根音下方2半音）。',
          codexId: spec.codexId,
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
  if (q.mode === 'fret-key-flash' && typeof userAnswer === 'number' && q.targetNoteMidi !== undefined) {
    return isSamePitchClass(userAnswer, q.targetNoteMidi);
  }
  if (q.mode === 'chord-builder' && Array.isArray(userAnswer) && q.builderTargetMidis) {
    const targetPcs = new Set(q.builderTargetMidis.map(normalizePc));
    const userPcs = new Set(
      userAnswer.filter((v): v is number => typeof v === 'number').map(normalizePc)
    );
    if (userPcs.size !== targetPcs.size) return false;
    for (const pc of targetPcs) {
      if (!userPcs.has(pc)) return false;
    }
    return true;
  }
  if (q.mode === 'interval-motif' && Array.isArray(userAnswer) && q.motifMidis) {
    if (userAnswer.length !== q.motifMidis.length) return false;
    return q.motifMidis.every((target, idx) =>
      typeof userAnswer[idx] === 'number' ? isSamePitchClass(target, userAnswer[idx]) : false
    );
  }
  return String(userAnswer) === q.correctId;
}
