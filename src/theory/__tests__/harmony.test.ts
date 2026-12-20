import { expect, it } from 'vitest';
import { exploreMode, MAJOR_KEYS, Mode, modes, naturalMidi, normalizePc,
  parseDegreeChord, qualities, voiceChord, voicings } from '..';
import { JAM_PRESETS, functionBadge } from '../../features/studio/presets';

it('keeps the chosen bass, letter and ascending register in every inversion',()=>{
  expect(qualities).toHaveLength(12);
  for(const {id} of MAJOR_KEYS) for(const quality of qualities) {
    const {roles,formula}=voicings[quality];
    roles.forEach((role,i)=>{
      const c=voiceChord(id,quality,i);
      expect(c.tones[0].role).toBe(role);
      expect(c.pianoMidis).toEqual([...new Set(c.pianoMidis)].sort((a,b)=>a-b));
      expect(normalizePc(c.bassMidi)).toBe(normalizePc(c.pianoMidis[0]));
      expect([c.bassMidi,c.rootMidi].every(m=>m>=28&&m<=55)).toBe(true);
      expect(c.tones.map(t=>normalizePc(naturalMidi(t.name)))).toEqual(c.pianoMidis.map(normalizePc));
      expect(c.tones.map(t=>normalizePc(t.midi-naturalMidi(id))).sort()).toEqual(formula.map(normalizePc).sort());
    });
  }
  expect(voiceChord('C','dim7').tones.map(t=>t.name)).toEqual(['C','Eb','Gb','Bbb']);
  expect(voiceChord('F','maj7',1).pianoMidis).toEqual([69,72,76,77]);
  expect(voiceChord('G#','m7').zh).toBe('小七');
  expect(()=>voiceChord('C','maj',3)).toThrow();
});

it('spells every mode by letter and identifies differences against its own baseline',()=>{
  for(const k of MAJOR_KEYS) for(const id of Object.keys(modes) as Mode[]) {
    const scale=exploreMode(k.id,id);
    expect(new Set(scale.notes.map(n=>n.name[0])).size).toBe(7);
    expect(scale.notes.map(n=>normalizePc(naturalMidi(n.name)-k.rootPc))).toEqual(scale.steps);
  }
  expect(exploreMode('B','ionian').notes.map(n=>n.name)).toEqual(['B','C#','D#','E','F#','G#','A#']);
  expect(exploreMode('Gb','ionian').notes[3].name).toBe('Cb');
  expect(exploreMode('G#','harmonic').changes[0]).toMatchObject({change:'#7',name:'F##',before:'F#'});
  expect(exploreMode('A','dorian').changes[0].name).toBe('F#');
  expect(exploreMode('C','mixolydian').changes[0].change).toBe('b7');
  expect(exploreMode('C','lydian').changes[0].change).toBe('#4');
  expect(exploreMode('A','melodic').changes.map(n=>n.change)).toEqual(['#6','#7']);
});

it('transposes borrowed chords and preserves the minor dominant resolution',()=>{
  expect(JAM_PRESETS).toHaveLength(10);
  expect(JAM_PRESETS.slice(6).map(p=>p.bars.join(' '))).toEqual([
    'I IV IVm I','IV bVI bVII I','i iv V7 i','Imaj7 III7 VI7 II7 V7 Imaj7 IVmaj7 V7']);
  expect(parseDegreeChord('bVI','Eb').symbol).toBe('Cb');
  expect(parseDegreeChord('IVm','B').symbol).toBe('Em');
  expect(parseDegreeChord('bVII','B').symbol).toBe('A');
  expect(JAM_PRESETS[8].bars.map(t=>parseDegreeChord(t,'A').symbol)).toEqual(['Am','Dm','E7','Am']);
  expect(['i','iv','V7'].map(t=>functionBadge(t,true).label)).toEqual(['主 T','下属 S','属 D']);
  expect(functionBadge('III7').label).toBe('借用/离调');
  expect(functionBadge('V/VII').label).toBe('属 D');
});
