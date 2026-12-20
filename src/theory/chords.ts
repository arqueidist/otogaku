import { degreeName } from './harmony';
import { getKeyInfo, KeyId, MAJOR_INTERVALS, normalizePc, pitchClassName } from './notes';

export type ChordQuality = 'maj' | 'min' | 'dom7' | 'maj7' | 'min7' | 'sus4' | 'dim';

export interface ResolvedChord {
  token: string;
  symbol: string;
  rootPc: number;
  bassPc: number;
  quality: ChordQuality;
  pianoMidis: number[];
  bassMidi: number;
  degreeLabel: string;
}

const QUALITY_INTERVALS: Record<ChordQuality, readonly number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dom7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
};

const QUALITY_SUFFIX: Record<ChordQuality, string> = {
  maj: '',
  min: 'm',
  dom7: '7',
  maj7: 'maj7',
  min7: 'm7',
  sus4: 'sus4',
  dim: 'dim',
};

function bassMidiFromPc(pc: number): number {
  // Keep 4-string bass root comfortably inside E1 (28) .. G2 (43)
  const norm = normalizePc(pc);
  const e1 = 28; // pc 4
  const offset = (norm - 4 + 12) % 12;
  return e1 + offset;
}

export function buildChord(
  rootPc: number,
  quality: ChordQuality,
  octave = 4,
  inversion: 0 | 1 | 2 = 0,
  bassPc?: number,
  preferFlats = false
): { pianoMidis: number[]; bassMidi: number; symbol: string } {
  const normRoot = normalizePc(rootPc);
  const normBass = bassPc !== undefined ? normalizePc(bassPc) : normRoot;
  let baseMidi = (octave + 1) * 12 + normRoot;
  // Keep piano voicing centered comfortably around C4–E5
  if (baseMidi > 67) baseMidi -= 12;
  if (baseMidi < 55) baseMidi += 12;

  const midis = QUALITY_INTERVALS[quality].map((semi) => baseMidi + semi);
  for (let i = 0; i < inversion; i += 1) {
    const first = midis.shift();
    if (first !== undefined) midis.push(first + 12);
  }

  const rootName = pitchClassName(normRoot, preferFlats);
  const bassName = pitchClassName(normBass, preferFlats);
  const suffix = QUALITY_SUFFIX[quality];
  const symbol = normBass !== normRoot ? `${rootName}${suffix}/${bassName}` : `${rootName}${suffix}`;

  return {
    pianoMidis: midis,
    bassMidi: bassMidiFromPc(normBass),
    symbol,
  };
}

const ROMAN_TO_INDEX: Record<string, number> = {
  I: 0,
  II: 1,
  III: 2,
  IV: 3,
  V: 4,
  VI: 5,
  VII: 6,
};

function parseRomanDegreeToPc(token: string, keyId: KeyId): { degree: number; pc: number; isLower: boolean; suffix: string } {
  const { rootPc } = getKeyInfo(keyId);
  const match = /^([b#]?)(vii|iii|iv|vi|ii|v|i|VII|III|IV|VI|II|V|I)(.*)$/.exec(token.trim());
  if (!match) {
    throw new Error(`Invalid degree token: ${token}`);
  }
  const acc = match[1];
  const romanRaw = match[2];
  const suffix = match[3] ?? '';
  const isLower = romanRaw === romanRaw.toLowerCase();
  const degIndex = ROMAN_TO_INDEX[romanRaw.toUpperCase()];
  let semi = MAJOR_INTERVALS[degIndex];
  if (acc === 'b') semi -= 1;
  if (acc === '#') semi += 1;
  return {
    degree: degIndex + 1,
    pc: normalizePc(rootPc + semi),
    isLower,
    suffix,
  };
}

export function parseDegreeChord(degreeToken: string, keyId: KeyId = 'C'): ResolvedChord {
  const info = getKeyInfo(keyId);
  const [mainPart, slashPart] = degreeToken.trim().split('/');
  const parsed = parseRomanDegreeToPc(mainPart, keyId);

  let quality: ChordQuality;
  const s = parsed.suffix.toLowerCase();
  if (s === 'maj7') {
    quality = 'maj7';
  } else if (s === 'm7') {
    quality = 'min7';
  } else if (s === 'm') {
    quality = 'min';
  } else if (s === 'sus4' || s === '7sus4') {
    quality = 'sus4';
  } else if (s === 'dim' || s === '°') {
    quality = 'dim';
  } else if (s === '7') {
    quality = parsed.isLower ? 'min7' : 'dom7';
  } else {
    quality = parsed.isLower ? 'min' : 'maj';
  }

  const bass = slashPart ? parseRomanDegreeToPc(slashPart, keyId) : parsed;
  const bassPc = bass.pc;
  const rootName = degreeName(keyId, parsed.degree, parsed.pc);
  const slash = bassPc === parsed.pc ? '' : '/' + degreeName(keyId, bass.degree, bassPc);

  // Use flats when key prefers flats OR when chord itself is a flat-borrowed chord like bVI / bVII / IVm
  const useFlats = info.preferFlats || mainPart.startsWith('b') || degreeToken === 'IVm';
  const built = buildChord(parsed.pc, quality, 4, 0, bassPc, useFlats);

  return {
    token: degreeToken,
    symbol: rootName + QUALITY_SUFFIX[quality] + slash,
    rootPc: parsed.pc,
    bassPc,
    quality,
    pianoMidis: built.pianoMidis,
    bassMidi: built.bassMidi,
    degreeLabel: degreeToken,
  };
}

export const DEGREE_FRIENDLY_ZH: Record<string, string> = {
  I: '1级·家',
  ii: '2级小',
  iii: '3级小',
  IV: '4级大',
  V: '5级推',
  vi: '6级小',
  IVm: '小4泪腺',
  III7: '副属3',
  IVmaj7: '大七4',
  vi7: '小七6',
  I7: '属七1',
  bVI: '降6燃',
  bVII: '降7燃',
  'V/VII': '5/7下行',
  'I/III': '1/3下行',
  'iii/V': '3/5下行',
};

export function getDegreeFriendlyZh(token: string): string {
  return DEGREE_FRIENDLY_ZH[token] ?? '';
}

export const CHORD_QUALITY_LABELS: Record<ChordQuality, { zh: string; vibe: string }> = {
  maj: { zh: '大三和弦', vibe: '阳光明亮、元气开阔' },
  min: { zh: '小三和弦', vibe: '忧郁细腻、青春伤感' },
  dom7: { zh: '属七和弦', vibe: '强烈推力、迫不及待想解决' },
  maj7: { zh: '大七和弦', vibe: '都市柔光、微甜治愈感' },
  min7: { zh: '小七和弦', vibe: '松弛时髦、City Pop 味道' },
  sus4: { zh: '挂四和弦', vibe: '悬空蓄力、J-Pop 副歌前奏最爱' },
  dim: { zh: '减三和弦', vibe: '紧张悬疑、快速过渡' },
};
