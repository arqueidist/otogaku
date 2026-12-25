import {
  analyzeKey, intervals, MAJOR_KEYS,
  buildChord,
  ChordQuality,
  getKeyInfo,
  getScaleMidisInRange,
  isSamePitchClass,
  KeyId,
  midiToNoteName,
  normalizePc,
  pitchClassName,
  soundingBassToWrittenMidi,
  writtenBassToSoundingMidi,
} from '../../theory';
import { mapDetectedMidiForBass } from '../../audio/pitchDetector';

export type StaffClefMode = 'treble' | 'bass' | 'grand';
export type StaffTier = 1 | 2 | 3 | 4;
export type StaffInputMode = 'piano' | 'bass' | 'buttons';

export interface StaffChordMeta {
  symbol: string;
  quality: ChordQuality;
  inversion: 'root' | 'inv';
  choices: string[];
}

export interface StaffQuestion {
  id: string;
  clef: StaffClefMode;
  activeStave: 'treble' | 'bass';
  tier: StaffTier;
  keyId: KeyId;
  /** Exact pitches as written on the staff (for Bass Clef, 4-string playable range is E2=40..G4=67) */
  writtenMidis: number[];
  /** Sounding pitches (for bass clef 8vb = writtenMidis - 12 when played as electric bass) */
  soundingMidis: number[];
  answerLabel: string;
  mnemonic: string;
  chordMeta?: StaffChordMeta;
}

export const STAFF_TIERS: Array<{ id: StaffTier; title: string; desc: string }> = [
  { id: 1, title: 'Lv.1 地标音', desc: '中央 C4 / 高音 G4 / 低音 F3 周边速认' },
  { id: 2, title: 'Lv.2 五线自然音', desc: '谱表五条线与四个间内的全部自然音' },
  { id: 3, title: 'Lv.3 加线与日系调号', desc: 'C/G/D/F/Bb/Eb 大调调号 + 精确八度' },
  { id: 4, title: 'Lv.4 块状和弦识谱', desc: '一眼看“雪人”形状辨认三和弦与转位' },
];

export const NOTE_BUTTONS_NATURAL = [
  { id: 'C', label: 'C', solfege: 'Do' },
  { id: 'D', label: 'D', solfege: 'Re' },
  { id: 'E', label: 'E', solfege: 'Mi' },
  { id: 'F', label: 'F', solfege: 'Fa' },
  { id: 'G', label: 'G', solfege: 'Sol' },
  { id: 'A', label: 'A', solfege: 'La' },
  { id: 'B', label: 'B', solfege: 'Si' },
] as const;

export const NOTE_BUTTONS_ACCIDENTAL = [
  { id: 'C#', alt: 'Db', label: 'C# / Db' },
  { id: 'D#', alt: 'Eb', label: 'D# / Eb' },
  { id: 'F#', alt: 'Gb', label: 'F# / Gb' },
  { id: 'G#', alt: 'Ab', label: 'G# / Ab' },
  { id: 'A#', alt: 'Bb', label: 'A# / Bb' },
] as const;

const TIER3_KEYS: readonly KeyId[] = ['C', 'G', 'D', 'F', 'Bb', 'Eb'];

// Treble landmarks around C4, G4, C5
const TREBLE_T1 = [60, 62, 64, 65, 67, 69, 72];
// Treble inside-staff naturals E4..F5
const TREBLE_T2 = [64, 65, 67, 69, 71, 72, 74, 76, 77];

// Bass written landmarks strictly inside 4-string playable written E2(40)..G4(67)
const BASS_T1 = [48, 50, 52, 53, 55, 57, 60];
// Bass inside-staff naturals G2(43)..A3(57)
const BASS_T2 = [43, 45, 47, 48, 50, 52, 53, 55, 57];

const TIER4_CHORDS: Array<{ rootPc: number; quality: 'maj' | 'min'; symbol: string }> = [
  { rootPc: 0, quality: 'maj', symbol: 'C' },
  { rootPc: 2, quality: 'min', symbol: 'Dm' },
  { rootPc: 4, quality: 'min', symbol: 'Em' },
  { rootPc: 5, quality: 'maj', symbol: 'F' },
  { rootPc: 7, quality: 'maj', symbol: 'G' },
  { rootPc: 9, quality: 'min', symbol: 'Am' },
];

export function isBassInputAllowed(clef: StaffClefMode, tier: StaffTier): boolean {
  return clef === 'bass' && tier <= 3;
}

function randomPick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildMnemonic(writtenMidi: number, activeStave: 'treble' | 'bass', keyId: KeyId): string {
  const name = midiToNoteName(writtenMidi, getKeyInfo(keyId).preferFlats);
  if (writtenMidi === 60) return `${name} 就是中央 C（高音下加一线 / 低音上加一线），最核心的地标音！`;
  if (activeStave === 'treble') {
    if (writtenMidi === 67) return `${name} 正好踩在高音谱号漩涡中心（第二线）上。`;
    if (writtenMidi >= 72) return `${name} 在高音谱表上半区（高音 C5 附近），注意向上数线/间。`;
    return `${name} 靠近中央 C4 与第二线 G4 之间，可顺着 C-E-G 线音快速定位。`;
  }
  if (writtenMidi === 53) return `${name} 正好夹在低音谱号两点之间（第四线 F3）！`;
  if (writtenMidi === 48) return `${name} 是低音谱表第二间 C3（贝斯 A 弦 3 品的常用根音）。`;
  return `${name} 位于低音谱表，对应电贝斯实际低八度发声（8vb），先瞄准第四线 F3 或第二间 C3 再推算。`;
}

export function generateStaffQuestion(clef: StaffClefMode, tier: StaffTier): StaffQuestion {
  const activeStave: 'treble' | 'bass' =
    clef === 'grand' ? (Math.random() < 0.5 ? 'treble' : 'bass') : clef;

  if (tier === 4) {
    const picked = randomPick(TIER4_CHORDS);
    const inversion: 'root' | 'inv' = Math.random() < 0.55 ? 'root' : 'inv';
    const invStep: 0 | 1 = inversion === 'root' ? 0 : 1;
    const oct = activeStave === 'bass' ? 3 : 4;
    const built = buildChord(picked.rootPc, picked.quality, oct, invStep, undefined, false);
    let midis = built.pianoMidis;
    if (activeStave === 'bass') {
      // Keep bass staff chord visually neat inside bass stave (C3..A4 -> shift down an octave if needed)
      while (midis[midis.length - 1] > 64) {
        midis = midis.map((m) => m - 12);
      }
    }
    const otherSymbols = TIER4_CHORDS.filter((c) => c.symbol !== picked.symbol)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((c) => c.symbol);
    const choices = [picked.symbol, ...otherSymbols].sort(() => Math.random() - 0.5);

    return {
      id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clef,
      activeStave,
      tier,
      keyId: 'C',
      writtenMidis: midis,
      soundingMidis: midis,
      answerLabel: `${picked.symbol}（${inversion === 'root' ? '原位雪人' : '第一转位'}）`,
      mnemonic:
        inversion === 'root'
          ? `三个音均匀“线-线-线”或“间-间-间”叠成标准雪人，最底下的音就是根音 ${picked.symbol}！`
          : `上方出现一个较宽的四度空隙，说明这是转位和弦，根音被挪到了最上面（${picked.symbol}）。`,
      chordMeta: {
        symbol: picked.symbol,
        quality: picked.quality,
        inversion,
        choices,
      },
    };
  }

  let keyId: KeyId = 'C';
  let writtenMidi = 60;

  if (tier === 1) {
    writtenMidi = activeStave === 'treble' ? randomPick(TREBLE_T1) : randomPick(BASS_T1);
  } else if (tier === 2) {
    writtenMidi = activeStave === 'treble' ? randomPick(TREBLE_T2) : randomPick(BASS_T2);
  } else {
    // Tier 3: J-Pop common keys + ledger lines (Bass strictly bounded within written E2=40..G4=67)
    keyId = randomPick(TIER3_KEYS);
    const range = activeStave === 'treble' ? ([57, 81] as const) : ([40, 64] as const);
    const candidates = getScaleMidisInRange(keyId, range[0], range[1]);
    writtenMidi = randomPick(candidates);
  }

  const preferFlats = getKeyInfo(keyId).preferFlats;
  const label = midiToNoteName(writtenMidi, preferFlats);
  const sounding = activeStave === 'bass' ? writtenBassToSoundingMidi(writtenMidi) : writtenMidi;

  return {
    id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    clef,
    activeStave,
    tier,
    keyId,
    writtenMidis: [writtenMidi],
    soundingMidis: [sounding],
    answerLabel: label,
    mnemonic: buildMnemonic(writtenMidi, activeStave, keyId),
  };
}

export type DrillKind = 'major' | 'minor' | 'pitch' | 'interval';

export function generateDrill(clef: 'bass' | 'treble', kind: DrillKind, key: KeyId = randomPick(MAJOR_KEYS).id) {
  const keyId = kind === 'interval' ? 'C' : key;
  const { notes, signature, relativeMinor } = analyzeKey(keyId);
  const scale = clef === 'bass' ? getScaleMidisInRange(keyId,40,67) : getScaleMidisInRange(keyId,60,81);
  const base = { clef, keyId, signature, spellings: {} as Record<number,string> };
  if (kind === 'interval') {
    // Natural notes preserve the diatonic distance on the staff.
    const low = randomPick(scale.slice(0,-7));
    const high = scale[scale.indexOf(low) + randomPick([1,2,3,4,5,6,7])];
    return { ...base, midis:[low,high], prompt:'这两个音构成什么音程？',
      choices:intervals.slice(1).map(i=>i.name), answer:intervals[high-low].name,
      explanation:midiToNoteName(low)+' → '+midiToNoteName(high)+'，相距 '+(high-low)+' 个半音。' };
  }
  const explanation = signature.mnemonic+' '+signature.accidentals.join(' ')+' · '+keyId+' 大调的第六级是关系小调 '+relativeMinor+' 的主音。';
  if (kind === 'pitch') {
    const note = randomPick(notes);
    const midi = randomPick(scale.filter(m=>normalizePc(m)===normalizePc(note.midi)));
    return { ...base, midis:[midi], spellings:{[midi]:note.name},
      prompt:'应用调号后，这个音的音名是？', answer:note.name,
      choices:[...new Set([...'CDEFGAB',...signature.accidentals])],
      explanation:note.name[0] + (note.name.length>1 ? ' 在各八度都要按调号变为 '+note.name : ' 保持自然音')+'。'+explanation };
  }
  const minor = kind === 'minor';
  return { ...base, midis:[] as number[], prompt:minor?'这个调号对应哪个关系小调？':'这个调号对应哪个大调？',
    choices:MAJOR_KEYS.map(k=>minor?k.relativeMinor:k.id), answer:minor?relativeMinor:keyId, explanation };
}

export type StaffAnswerPayload =
  | number
  | string
  | number[]
  | { chordLabel: string; inversion: 'root' | 'inv' };

export function gradeStaffAnswer(
  q: StaffQuestion,
  inputMode: StaffInputMode,
  answer: StaffAnswerPayload
): boolean {
  if (q.tier === 4 && q.chordMeta) {
    if (
      inputMode === 'buttons' &&
      typeof answer === 'object' &&
      answer !== null &&
      !Array.isArray(answer)
    ) {
      return (
        answer.chordLabel === q.chordMeta.symbol &&
        answer.inversion === q.chordMeta.inversion
      );
    }
    if (inputMode === 'piano' && Array.isArray(answer)) {
      if (answer.length !== q.writtenMidis.length) return false;
      const targetPcs = [...q.writtenMidis.map(normalizePc)].sort((a, b) => a - b);
      const userPcs = [...answer.map(normalizePc)].sort((a, b) => a - b);
      return targetPcs.every((pc, i) => pc === userPcs[i]);
    }
    return false;
  }

  const targetWritten = q.writtenMidis[0];
  const preferFlats = getKeyInfo(q.keyId).preferFlats;

  if (inputMode === 'buttons' && typeof answer === 'string') {
    const targetSharp = pitchClassName(targetWritten, false);
    const targetFlat = pitchClassName(targetWritten, true);
    const cleaned = answer.trim();
    return cleaned === targetSharp || cleaned === targetFlat || cleaned === pitchClassName(targetWritten, preferFlats);
  }

  if (inputMode === 'piano' && typeof answer === 'number') {
    if (q.tier <= 2) {
      return isSamePitchClass(answer, targetWritten);
    }
    return answer === targetWritten;
  }

  if (inputMode === 'bass' && typeof answer === 'number') {
    if (!isBassInputAllowed(q.clef, q.tier)) return false;
    // Convert sounding bass MIDI back to written bass clef MIDI (accepts E-5th == open A)
    return soundingBassToWrittenMidi(answer) === targetWritten;
  }

  return false;
}

/**
 * Resolves a live MIDI/Mic note for StaffTrainer bass clef scoring.
 * - Strict octave mode (smartOctave === false): preserves raw MIDI octave with NO octave folding.
 * - Smart octave mode (smartOctave === true): folds into bass range and accepts pitch-class match.
 */
export function resolveLiveBassJudgeMidi(
  playedMidi: number,
  targetSoundingMidi: number,
  smartOctave: boolean
): number {
  if (!smartOctave) {
    return playedMidi;
  }
  const mapped = mapDetectedMidiForBass(playedMidi);
  return isSamePitchClass(mapped, targetSoundingMidi) ? targetSoundingMidi : mapped;
}
