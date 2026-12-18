import { GrooveStyle, KeyId } from '../../theory';
import { TrackScratchpad } from '../../store/progressStore';

export interface JamPreset {
  id: string;
  title: string;
  tag: string;
  description: string;
  bars: string[];
  defaultKey: KeyId;
  style: GrooveStyle;
  bpm: number;
  codexId: string;
}

export const JAM_PRESETS: readonly JamPreset[] = [
  {
    id: 'lovelive-royal',
    title: 'Love Live! 元气八度王道',
    tag: '日偶招牌',
    description: '4-5-3-6 接 4-5-1，配上八度跳动贝斯瞬间自带舞台荧光棒氛围',
    bars: ['IV', 'V', 'iii', 'vi', 'IV', 'V', 'I', 'I'],
    defaultKey: 'C',
    style: 'idol-octave',
    bpm: 152,
    codexId: 'royal-road-4536',
  },
  {
    id: 'sakamichi-tears',
    title: '坂道系抒情泪腺（含 IVm）',
    tag: '催泪抒情',
    description: '温柔分解钢琴托起卡农下行与小四级 IVm，酸甜怀旧感拉满',
    bars: ['I', 'V/VII', 'vi', 'iii/V', 'IV', 'I/III', 'IVm', 'V'],
    defaultKey: 'G',
    style: 'sakamichi-ballad',
    bpm: 92,
    codexId: 'sakamichi-ivm',
  },
  {
    id: 'sashihara-komuro',
    title: '指原系疾走小室进行',
    tag: '青春疾走',
    description: '6-4-5-1 疾走副歌，从酷飒小调一路冲向明朗主和弦',
    bars: ['vi', 'IV', 'V', 'I'],
    defaultKey: 'D',
    style: 'royal-drive',
    bpm: 146,
    codexId: 'komuro-6451',
  },
  {
    id: 'jrock-anime-op',
    title: 'J-Rock 动漫 OP 八分驱动',
    tag: '热血乐队',
    description: '紧实八分根音推进 + 副属 III7 张力拉扯，越听越燃',
    bars: ['IV', 'V', 'III7', 'vi'],
    defaultKey: 'E',
    style: 'jrock-eighth',
    bpm: 150,
    codexId: 'secondary-dominant',
  },
  {
    id: 'marunouchi-night',
    title: '丸之内都市夜曲',
    tag: '都会时髦',
    description: 'IVmaj7 - III7 - vi7 - I7 爵士七和弦切分，微醺又高级',
    bars: ['IVmaj7', 'III7', 'vi7', 'I7'],
    defaultKey: 'F',
    style: 'marunouchi-groove',
    bpm: 112,
    codexId: 'marunouchi-groove',
  },
  {
    id: 'idol-encore-mario',
    title: '安可热血终止（bVI-bVII-I）',
    tag: '大合唱收尾',
    description: '最后三拍借用大三和弦大步冲顶回主音，终曲烟花感！',
    bars: ['IV', 'V', 'bVI', 'bVII'],
    defaultKey: 'C',
    style: 'idol-octave',
    bpm: 154,
    codexId: 'mario-cadence',
  },
] as const;

export const EDITABLE_CHORD_TOKENS = [
  'I',
  'ii',
  'iii',
  'IV',
  'V',
  'vi',
  'IVm',
  'III7',
  'IVmaj7',
  'vi7',
  'I7',
  'V/VII',
  'I/III',
  'bVI',
  'bVII',
] as const;

export function buildTrackId(name: string, size: number): string {
  return `${name}:${size}`;
}

export type ScratchBar = TrackScratchpad['bars'][number];

export function addScratchBar(bars: ScratchBar[], bass = 'I', chord = 'I', note = ''): ScratchBar[] {
  return [
    ...bars,
    {
      id: `bar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bass,
      chord,
      note,
    },
  ];
}

export function updateScratchBar(
  bars: ScratchBar[],
  id: string,
  patch: Partial<Omit<ScratchBar, 'id'>>
): ScratchBar[] {
  return bars.map((b) => (b.id === id ? { ...b, ...patch } : b));
}

export function removeScratchBar(bars: ScratchBar[], id: string): ScratchBar[] {
  return bars.filter((b) => b.id !== id);
}

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
