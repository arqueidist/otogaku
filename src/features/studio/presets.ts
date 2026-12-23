import { GrooveStyle, KeyId } from '../../theory';
import { TrackScratchpad } from '../../store/progressStore';

export interface JamPreset {
  minor?: boolean;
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
  {
    id:'parallel-ivm', title:'坂道系平行借用', tag:'催泪解决',
    description:'沿 IV → IVm → I，听六级降半音再落到五级。',
    bars:['I','IV','IVm','I'], defaultKey:'B', style:'sakamichi-ballad', bpm:86, codexId:'sakamichi-ivm',
  },
  {
    id:'rock-finale', title:'热血摇滚终结', tag:'借用大三',
    description:'从同主音小调借来两个和弦，沿 bVI → bVII → I 冲回主音。',
    bars:['IV','bVI','bVII','I'], defaultKey:'Eb', style:'jrock-eighth', bpm:160, codexId:'mario-cadence',
  },
  {
    id:'minor-leading', title:'小调和声导音张力', tag:'V7 强解决', minor:true,
    description:'在 V7 升高自然小调的七级，听导音上行半音回到 i。',
    bars:['i','iv','V7','i'], defaultKey:'A', style:'sakamichi-ballad', bpm:98, codexId:'harmonic-minor',
  },
  {
    id:'city-chain', title:'都市感副属和弦链', tag:'City Pop',
    description:'沿五度下行串起属七和弦，听张力在大七和弦上松开。',
    bars:['Imaj7','III7','VI7','II7','V7','Imaj7','IVmaj7','V7'], defaultKey:'C',
    style:'marunouchi-groove', bpm:108, codexId:'secondary-dominant',
  },
] as const;

const badges = {
  T: {label:'主 T', style:'bg-emerald-100 text-emerald-900'},
  S: {label:'下属 S', style:'bg-sky-100 text-sky-900'},
  D: {label:'属 D', style:'bg-amber-100 text-amber-900'},
  outside: {label:'借用/离调', style:'bg-purple-100 text-purple-900'},
};

export function functionBadge(token:string, minor=false) {
  const degree = token.split('/')[0];
  if (['V','V7'].includes(degree)) return badges.D;
  if ((minor ? ['i'] : ['I','Imaj7','iii','vi','vi7']).includes(degree)) return badges.T;
  if ((minor ? ['iv','IVm','bVI'] : ['ii','IV','IVmaj7']).includes(degree)) return badges.S;
  if (minor && degree==='bVII') return badges.D;
  return badges.outside;
}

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
  'i', 'iv', 'V7', 'Imaj7', 'VI7', 'II7',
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

export function formatScratchpadText(pad: TrackScratchpad): string {
  const meta = [`${pad.keyId} 大调`, pad.bpm ? `${pad.bpm} BPM` : null].filter(Boolean).join(' · ');
  const barsText = pad.bars
    .map((b, i) => `小节${i + 1}: ${b.chord || '-'}${b.note ? ` (${b.note})` : ''}`)
    .join('\n');
  return `${pad.trackName} (${meta})\n${barsText}`;
}
