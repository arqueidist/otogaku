export type KeyId =
  | 'C'
  | 'G'
  | 'D'
  | 'A'
  | 'E'
  | 'B'
  | 'F'
  | 'Bb'
  | 'Eb'
  | 'Ab'
  | 'Db'
  | 'Gb';

export type NoteLabelMode = 'both' | 'cde' | 'doremi' | 'degree' | 'off';

export interface KeyInfo {
  id: KeyId;
  label: string;
  shortLabel: string;
  rootPc: number;
  preferFlats: boolean;
  vexKeySig: KeyId;
  relativeMinor: string;
}

export const MAJOR_KEYS: readonly KeyInfo[] = [
  { id: 'C', label: 'C 大调 / Am', shortLabel: 'C / Am', rootPc: 0, preferFlats: false, vexKeySig: 'C', relativeMinor: 'Am' },
  { id: 'G', label: 'G 大调 / Em', shortLabel: 'G / Em', rootPc: 7, preferFlats: false, vexKeySig: 'G', relativeMinor: 'Em' },
  { id: 'D', label: 'D 大调 / Bm', shortLabel: 'D / Bm', rootPc: 2, preferFlats: false, vexKeySig: 'D', relativeMinor: 'Bm' },
  { id: 'A', label: 'A 大调 / F#m', shortLabel: 'A / F#m', rootPc: 9, preferFlats: false, vexKeySig: 'A', relativeMinor: 'F#m' },
  { id: 'E', label: 'E 大调 / C#m', shortLabel: 'E / C#m', rootPc: 4, preferFlats: false, vexKeySig: 'E', relativeMinor: 'C#m' },
  { id: 'B', label: 'B 大调 / G#m', shortLabel: 'B / G#m', rootPc: 11, preferFlats: false, vexKeySig: 'B', relativeMinor: 'G#m' },
  { id: 'F', label: 'F 大调 / Dm', shortLabel: 'F / Dm', rootPc: 5, preferFlats: true, vexKeySig: 'F', relativeMinor: 'Dm' },
  { id: 'Bb', label: 'Bb 大调 / Gm', shortLabel: 'Bb / Gm', rootPc: 10, preferFlats: true, vexKeySig: 'Bb', relativeMinor: 'Gm' },
  { id: 'Eb', label: 'Eb 大调 / Cm', shortLabel: 'Eb / Cm', rootPc: 3, preferFlats: true, vexKeySig: 'Eb', relativeMinor: 'Cm' },
  { id: 'Ab', label: 'Ab 大调 / Fm', shortLabel: 'Ab / Fm', rootPc: 8, preferFlats: true, vexKeySig: 'Ab', relativeMinor: 'Fm' },
  { id: 'Db', label: 'Db 大调 / Bbm', shortLabel: 'Db / Bbm', rootPc: 1, preferFlats: true, vexKeySig: 'Db', relativeMinor: 'Bbm' },
  { id: 'Gb', label: 'Gb 大调 / Ebm', shortLabel: 'Gb / Ebm', rootPc: 6, preferFlats: true, vexKeySig: 'Gb', relativeMinor: 'Ebm' },
] as const;

export const KEY_MAP: Record<KeyId, KeyInfo> = MAJOR_KEYS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<KeyId, KeyInfo>
);

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const FIXED_DO_SHARP = ['Do', '#Do', 'Re', '#Re', 'Mi', 'Fa', '#Fa', 'Sol', '#Sol', 'La', '#La', 'Si'] as const;
const FIXED_DO_FLAT = ['Do', 'bRe', 'Re', 'bMi', 'Mi', 'Fa', 'bSol', 'Sol', 'bLa', 'La', 'bSi', 'Si'] as const;

const NOTE_BASE_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

export const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11] as const;

export function getKeyInfo(keyId: KeyId = 'C'): KeyInfo {
  return KEY_MAP[keyId] ?? KEY_MAP.C;
}

export function normalizePc(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function pitchClassName(pc: number, preferFlats = false): string {
  const idx = normalizePc(pc);
  return preferFlats ? FLAT_NAMES[idx] : SHARP_NAMES[idx];
}

export function midiToNoteName(midi: number, preferFlats = false): string {
  const pc = normalizePc(midi);
  const octave = Math.floor(midi / 12) - 1;
  return `${pitchClassName(pc, preferFlats)}${octave}`;
}

export function noteNameToMidi(name: string): number {
  const match = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(name.trim());
  if (!match) {
    throw new Error(`Invalid note name: ${name}`);
  }
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = Number.parseInt(match[3], 10);
  let pc = NOTE_BASE_PC[letter];
  if (accidental === '#') pc += 1;
  if (accidental === 'b') pc -= 1;
  return (octave + 1) * 12 + pc;
}

export function midiToVexKey(
  midi: number,
  keyId: KeyId | 'F#' = 'C',
  preferFlatsOverride?: boolean
): { key: string; accidental: '#' | 'b' | 'n' | null } {
  const preferFlats = preferFlatsOverride ?? (keyId !== 'F#' && getKeyInfo(keyId).preferFlats);
  const pc = normalizePc(midi);
  const octave = Math.floor(midi / 12) - 1;
  if (keyId === 'F#' && pc === 5) return { key: 'e#/' + octave, accidental: '#' };
  // In Gb major, scale degree 4 (pc 11) must be spelled as Cb in the next octave
  if (keyId === 'Gb' && pc === 11) {
    return {
      key: `cb/${octave + 1}`,
      accidental: 'b',
    };
  }
  const raw = pitchClassName(pc, preferFlats);
  const lower = raw.toLowerCase();
  const accidental: '#' | 'b' | null = raw.includes('#') ? '#' : raw.includes('b') ? 'b' : null;
  return {
    key: `${lower}/${octave}`,
    accidental,
  };
}

/** 4-string bass sounds 1 octave lower than written bass clef (8vb). */
export function soundingBassToWrittenMidi(midi: number): number {
  return midi + 12;
}

export function writtenBassToSoundingMidi(midi: number): number {
  return midi - 12;
}

export function getScaleDegree(midi: number, keyId: KeyId = 'C'): number | null {
  const { rootPc } = getKeyInfo(keyId);
  const rel = normalizePc(midi - rootPc);
  const idx = MAJOR_INTERVALS.indexOf(rel as (typeof MAJOR_INTERVALS)[number]);
  return idx === -1 ? null : idx + 1;
}

export function formatNoteLabel(midi: number, mode: NoteLabelMode, keyId: KeyId = 'C'): string {
  if (mode === 'off') return '';
  const info = getKeyInfo(keyId);
  const pc = normalizePc(midi);
  if (keyId === 'Gb' && pc === 11 && (mode === 'both' || mode === 'cde')) return 'Cb';
  if (mode === 'both') {
    const letter = pitchClassName(pc, info.preferFlats);
    if (letter.includes('#') || letter.includes('b')) {
      return letter;
    }
    return `${letter}/${FIXED_DO_SHARP[pc]}`;
  }
  if (mode === 'cde') {
    return pitchClassName(pc, info.preferFlats);
  }
  if (mode === 'doremi') {
    return info.preferFlats ? FIXED_DO_FLAT[pc] : FIXED_DO_SHARP[pc];
  }
  // Movable degree (1..7) relative to key tonic
  const rel = normalizePc(midi - info.rootPc);
  const deg = MAJOR_INTERVALS.indexOf(rel as (typeof MAJOR_INTERVALS)[number]);
  if (deg !== -1) return String(deg + 1);
  const chromaticMap: Record<number, string> = {
    1: 'b2',
    3: 'b3',
    6: '#4',
    8: 'b6',
    10: 'b7',
  };
  return chromaticMap[rel] ?? '';
}

export function isSameSoundingPitch(a: number, b: number): boolean {
  return a === b;
}

export function isSamePitchClass(a: number, b: number): boolean {
  return normalizePc(a) === normalizePc(b);
}
