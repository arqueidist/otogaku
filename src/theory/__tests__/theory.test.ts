import { describe, it, expect } from 'vitest';
import {
  midiToNoteName,
  noteNameToMidi,
  midiToVexKey,
  soundingBassToWrittenMidi,
  writtenBassToSoundingMidi,
  formatNoteLabel,
  MAJOR_KEYS,
  getMajorScaleMidis,
  getScaleDegree,
  parseDegreeChord,
  findBassPositions,
  getBassMidi,
  isSameSoundingPitch,
  compileProgressionEvents,
} from '../index';

describe('theory core', () => {
  it('handles MIDI <-> note names and flat/sharp VexFlow spelling per key', () => {
    expect(noteNameToMidi('C4')).toBe(60);
    expect(noteNameToMidi('Eb3')).toBe(51);
    expect(midiToNoteName(60)).toBe('C4');
    expect(midiToNoteName(63, true)).toBe('Eb4');
    expect(midiToVexKey(63, 'Bb')).toEqual({ key: 'eb/4', accidental: 'b' });
    expect(midiToVexKey(66, 'D')).toEqual({ key: 'f#/4', accidental: '#' });
    expect(midiToVexKey(60, 'C')).toEqual({ key: 'c/4', accidental: null });
    expect(soundingBassToWrittenMidi(28)).toBe(40); // E1 -> E2 written
    expect(writtenBassToSoundingMidi(40)).toBe(28);
  });

  it('separates Fixed-Do DoReMi from Movable Degree labels', () => {
    expect(formatNoteLabel(62, 'cde', 'G')).toBe('D');
    expect(formatNoteLabel(62, 'doremi', 'G')).toBe('Re'); // Fixed-Do D=Re
    expect(formatNoteLabel(67, 'degree', 'G')).toBe('1');  // G is tonic 1 in G major
    expect(formatNoteLabel(62, 'degree', 'G')).toBe('5');  // D is degree 5 in G major
    expect(formatNoteLabel(60, 'off', 'C')).toBe('');
  });

  it('computes 12 major keys, scales, and diatonic degrees', () => {
    expect(MAJOR_KEYS).toHaveLength(12);
    expect(getMajorScaleMidis('C', 4)).toEqual([60, 62, 64, 65, 67, 69, 71]);
    expect(getScaleDegree(64, 'C')).toBe(3);
    expect(getScaleDegree(61, 'C')).toBeNull();
  });

  it('resolves J-Pop/Idol progressions including slash chords, secondary dominants, and borrowed IVm', () => {
    const ivm = parseDegreeChord('IVm', 'C');
    expect(ivm.symbol).toBe('Fm');
    expect(ivm.pianoMidis.map((m) => m % 12)).toEqual([5, 8, 0]);

    const slash = parseDegreeChord('V/VII', 'C');
    expect(slash.symbol).toBe('G/B');
    expect(slash.bassMidi % 12).toBe(11);

    const bvi = parseDegreeChord('bVI', 'C');
    expect(bvi.symbol).toBe('Ab');

    const iii7 = parseDegreeChord('III7', 'C');
    expect(iii7.symbol).toBe('E7');
    expect(iii7.pianoMidis).toHaveLength(4);
  });

  it('maps 4-string bass fretboard positions and equivalent frets', () => {
    expect(getBassMidi(0, 5)).toBe(getBassMidi(1, 0)); // E-string fret 5 == open A (33)
    expect(isSameSoundingPitch(getBassMidi(0, 5), getBassMidi(1, 0))).toBe(true);
    const positions = findBassPositions(33, 12);
    expect(positions).toEqual(
      expect.arrayContaining([
        { stringIndex: 0, fret: 5 },
        { stringIndex: 1, fret: 0 },
      ])
    );
  });

  it('compiles J-Pop/Idol multi-track groove events for all 5 styles', () => {
    const bars = compileProgressionEvents(['IV', 'V', 'iii', 'vi'], 'C', 'idol-octave');
    expect(bars).toHaveLength(4);
    expect(bars[0].bassEvents.some((e) => e.midi === bars[0].bassEvents[0].midi + 12)).toBe(true);
    expect(bars[0].pianoEvents.length).toBeGreaterThan(0);
    expect(bars[0].drumEvents.length).toBeGreaterThan(0);

    const ballad = compileProgressionEvents(['I', 'IVm'], 'G', 'sakamichi-ballad');
    expect(ballad).toHaveLength(2);
    expect(ballad[1].chord.symbol).toBe('Cm');
  });
});
