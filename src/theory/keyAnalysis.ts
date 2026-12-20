import { KEY_MAP, KeyId, MAJOR_KEYS, normalizePc, pitchClassName } from './notes';
import { getMajorScaleMidis } from './scales';
import { BASS_MIN_SOUNDING_MIDI } from './fretboard';

export type LabKey = KeyId | 'F#';
export const canonicalKey = (key: LabKey): KeyId => key === 'F#' ? 'Gb' : key;
export const bassRoot = (midi: number) =>
  BASS_MIN_SOUNDING_MIDI + normalizePc(midi - BASS_MIN_SOUNDING_MIDI);

const letters = 'CDEFGAB';
const natural = [0, 2, 4, 5, 7, 9, 11];

// Choose the letter by degree before adjusting the pitch, including double sharps.
export function spell(letter: string, midi: number) {
  const delta = normalizePc(midi - natural[letters.indexOf(letter)] + 6) - 6;
  return letter + (delta < 0 ? 'b' : '#').repeat(Math.abs(delta));
}

function signature(key: LabKey) {
  const pc = KEY_MAP[canonicalKey(key)].rootPc;
  const flats = key !== 'F#' && KEY_MAP[canonicalKey(key)].preferFlats;
  const count = normalizePc(pc * (flats ? -7 : 7));
  const order = flats ? 'BEADGCF' : 'FCGDAEB';
  const accidentals = [...order.slice(0, count)].map(l => l + (flats ? 'b' : '#'));
  const mnemonic = !count ? 'C 大调没有升降号，七个音全在白键上。'
    : flats ? '降号记 7 3 6 2 5 1 4（固定唱名）。一个降号是 F 调，两个起看倒数第二个降音就是主音。'
    : '升号记 4 1 5 2 6 3 7（固定唱名）。最后一个升音再上半音，就是主音。';
  return { count, kind: !count ? '无升降号' : flats ? '降号' : '升号', accidentals, mnemonic };
}

const triadDegrees = ['I','ii','iii','IV','V','vi','vii°'];
const seventhDegrees = ['Imaj7','ii7','iii7','IVmaj7','V7','vi7','viiø7'];
const functions = ['T','S','T','S','D','T','D'] as const;

export function analyzeKey(key: LabKey) {
  const id = canonicalKey(key);
  const midis = getMajorScaleMidis(id);
  const notes = midis.map((midi, i) => {
    const letter = letters[(letters.indexOf(key[0]) + i) % 7];
    const name = spell(letter, midi);
    const other = pitchClassName(midi, name.includes('#'));
    const black = !natural.includes(normalizePc(midi));
    const explanation = '第' + (i+1) + '级要用字母 ' + letter + '。' +
      (other !== name ? name + ' 和 ' + other + ' 同键，写成 ' + other + ' 会重复 ' + other[0] + '，漏掉 ' + letter + '。'
        : '自然音 ' + name + ' 已经在正确的位置，无需升降。');
    return { name, midi, black, explanation };
  });
  const at = (i: number) => ({ ...notes[i%7], midi: midis[i%7] + 12 * Math.floor(i/7) });
  const steps = notes.map((from, i) => {
    const to = at(i+1);
    const semitones = to.midi - from.midi;
    return { from, to, semitones, span: semitones === 2 ? 'W' : 'H', zh: semitones === 2 ? '全音' : '半音' };
  });
  const chords = (seven: boolean) => notes.map((root, i) => {
    const tones = Array.from({length: seven ? 4 : 3}, (_, j) => at(i + j*2));
    const suffix = seven ? ['maj7','m7','m7','maj7','7','m7','m7b5'] : ['','m','m','','','m','dim'];
    return {
      degree: (seven ? seventhDegrees : triadDegrees)[i], name: root.name + suffix[i],
      function: functions[i], notes: tones.map(n => n.name),
      pianoMidis: tones.map(n => n.midi), bassMidi: bassRoot(root.midi)
    };
  });
  const minor = (harmonic: boolean) => notes.map((_, i) => {
    const n = at(i+5);
    const raised = harmonic && i === 6;
    const midi = n.midi - 12 + Number(raised);
    return { midi, name: raised ? spell(n.name[0], midi) : n.name, degree: raised ? '#7' : String(i+1) };
  });
  return { key, id, notes, steps, signature: signature(key), relativeMinor: notes[5].name + 'm',
    naturalMinor: minor(false), harmonicMinor: minor(true), triads: chords(false), sevenths: chords(true) };
}

const byPitch = (pc: number) => MAJOR_KEYS.find(k => k.rootPc === normalizePc(pc))!.id;
export const circleOfFifths = Array.from({length: 12}, (_, i) => {
  const key = byPitch(i * 7);
  const clockwise = byPitch(i * 7 + 7);
  const counterclockwise = byPitch(i * 7 - 7);
  const relativeMinor = KEY_MAP[key].relativeMinor;
  return { key, clockwise, counterclockwise, relativeMinor, signature: signature(key),
    nearby: [counterclockwise, clockwise, relativeMinor, KEY_MAP[counterclockwise].relativeMinor, KEY_MAP[clockwise].relativeMinor],
    modulations: { halfUp: byPitch(i*7+1), wholeUp: byPitch(i*7+2), parallelMinor: key + 'm' } };
});
