import { describe, expect, it } from 'vitest';
import { analyzeKey, calculateInterval, circleOfFifths, intervals, KeyId, MAJOR_KEYS,
  midiToVexKey, normalizePc, soundingBassToWrittenMidi } from '..';

const expected: Record<KeyId,string> = {
  C:'C D E F G A B', G:'G A B C D E F#', D:'D E F# G A B C#',
  A:'A B C# D E F# G#', E:'E F# G# A B C# D#', B:'B C# D# E F# G# A#',
  F:'F G A Bb C D E', Bb:'Bb C D Eb F G A', Eb:'Eb F G Ab Bb C D',
  Ab:'Ab Bb C Db Eb F G', Db:'Db Eb F Gb Ab Bb C', Gb:'Gb Ab Bb Cb Db Eb F'
};
describe('major keys', () => {
  it.each(MAJOR_KEYS)('$id scale, minors, signature, chords', ({id,relativeMinor}) => {
    const k = analyzeKey(id);
    const names = expected[id].split(' ');
    expect(k.notes.map(n=>n.name)).toEqual(names);
    expect(k.steps.map(s=>s.span).join('')).toBe('WWHWWWH');
    expect(k.steps.map(s=>s.semitones)).toEqual([2,2,1,2,2,2,1]);
    expect(k.steps[6].to.midi).toBe(k.notes[0].midi+12);
    expect(k.signature.accidentals.slice().sort()).toEqual(names.filter(n=>n.length>1).sort());
    expect(k.relativeMinor).toBe(relativeMinor);
    expect(k.naturalMinor.map(n=>n.name)).toEqual([...names.slice(5),...names.slice(0,5)]);
    expect(k.harmonicMinor.map(n=>n.midi-k.naturalMinor[0].midi)).toEqual([0,2,3,5,7,8,11]);
    expect(k.harmonicMinor[6].degree).toBe('#7');
    expect(k.triads.map(c=>c.degree).join(' ')).toBe('I ii iii IV V vi vii°');
    expect(k.sevenths.map(c=>c.degree).join(' ')).toBe('Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7');
    expect(k.triads.map(c=>c.function).join('')).toBe('TSTSDTD');
    for (const family of [k.triads,k.sevenths]) family.forEach((c,i) => {
      expect(c.notes).toEqual([0,2,4,6].slice(0,family===k.triads?3:4).map(j=>names[(i+j)%7]));
      expect(c.pianoMidis.map(m=>m-c.pianoMidis[0])).toEqual([
        [0,4,7,11],[0,3,7,10],[0,3,7,10],[0,4,7,11],[0,4,7,10],[0,3,7,10],[0,3,6,10]
      ][i].slice(0,c.notes.length));
      expect(normalizePc(c.bassMidi)).toBe(normalizePc(k.notes[i].midi));
      expect(soundingBassToWrittenMidi(c.bassMidi)).toBeGreaterThanOrEqual(40);
      expect(soundingBassToWrittenMidi(c.bassMidi)).toBeLessThanOrEqual(67);
    });
  });
  it('distinguishes enharmonic white keys and raised leading tones', () => {
    expect(analyzeKey('B').signature.accidentals.join(' ')).toBe('F# C# G# D# A#');
    expect(analyzeKey('B').notes[2].explanation).toContain('Eb');
    expect(analyzeKey('B').harmonicMinor[6].name).toBe('F##');
    expect(analyzeKey('Gb').signature.accidentals.join(' ')).toBe('Bb Eb Ab Db Gb Cb');
    expect(analyzeKey('Gb').notes[3]).toMatchObject({black:false,name:'Cb'});
    expect(analyzeKey('F#').notes.map(n=>n.name).join(' ')).toBe('F# G# A# B C# D# E#');
    expect(midiToVexKey(77,'F#').key).toBe('e#/5');
  });
  it('closes the circle in both directions', () => {
    expect(circleOfFifths.map(n=>n.key).join(' ')).toBe('C G D A E B Gb Db Ab Eb Bb F');
    circleOfFifths.forEach((n,i) => {
      expect(n.clockwise).toBe(circleOfFifths[(i+1)%12].key);
      expect(n.counterclockwise).toBe(circleOfFifths[(i+11)%12].key);
      expect(n.nearby).toHaveLength(5);
    });
    expect(circleOfFifths[0].modulations).toEqual({halfUp:'Db',wholeUp:'D',parallelMinor:'Cm'});
  });
  it('calculates every interval at all twelve roots', () => {
    expect(intervals.map(i=>i.code).join(' ')).toBe('P1 m2 M2 m3 M3 P4 TT P5 m6 M6 m7 M7 P8');
    for (const {id} of MAJOR_KEYS) for (const {semitones} of intervals) {
      const {pianoMidis,bassMidis} = calculateInterval(id,semitones);
      for (const [a,b] of [pianoMidis,bassMidis]) expect(b-a).toBe(semitones);
      expect(bassMidis[1]).toBeLessThanOrEqual(55);
    }
    expect(calculateInterval('Gb',5).target).toBe('Cb');
    expect(() => calculateInterval('C',13)).toThrow(RangeError);
  });
});
