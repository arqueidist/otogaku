import { normalizePc } from './notes';

export interface BassStringDef {
  index: 0 | 1 | 2 | 3;
  name: 'E' | 'A' | 'D' | 'G';
  openMidi: number; // Sounding MIDI (E1=28, A1=33, D2=38, G2=43)
  gaugePx: number;
}

/** Indexed 0=E (thickest/lowest) .. 3=G (thinnest/highest). */
export const BASS_STRINGS: readonly BassStringDef[] = [
  { index: 0, name: 'E', openMidi: 28, gaugePx: 4 },
  { index: 1, name: 'A', openMidi: 33, gaugePx: 3.2 },
  { index: 2, name: 'D', openMidi: 38, gaugePx: 2.4 },
  { index: 3, name: 'G', openMidi: 43, gaugePx: 1.8 },
] as const;

export const BASS_MIN_SOUNDING_MIDI = 28; // Open E1
export const BASS_MAX_SOUNDING_MIDI = 55; // G string fret 12 (G3 sounding == G4 written)

export interface BassPosition {
  stringIndex: 0 | 1 | 2 | 3;
  fret: number;
}

export function getBassMidi(stringIndex: 0 | 1 | 2 | 3, fret: number): number {
  return BASS_STRINGS[stringIndex].openMidi + fret;
}

export function findBassPositions(midi: number, maxFret = 12): BassPosition[] {
  const result: BassPosition[] = [];
  for (const str of BASS_STRINGS) {
    const fret = midi - str.openMidi;
    if (fret >= 0 && fret <= maxFret) {
      result.push({ stringIndex: str.index, fret });
    }
  }
  return result;
}

export function findBassPositionsByPitchClass(pc: number, maxFret = 12): BassPosition[] {
  const norm = normalizePc(pc);
  const result: BassPosition[] = [];
  for (const str of BASS_STRINGS) {
    for (let fret = 0; fret <= maxFret; fret += 1) {
      if (normalizePc(str.openMidi + fret) === norm) {
        result.push({ stringIndex: str.index, fret });
      }
    }
  }
  return result;
}

export function getOctavePosition(pos: BassPosition, maxFret = 12): BassPosition | null {
  const targetString = pos.stringIndex + 2;
  const targetFret = pos.fret + 2;
  if (targetString <= 3 && targetFret <= maxFret) {
    return {
      stringIndex: targetString as 0 | 1 | 2 | 3,
      fret: targetFret,
    };
  }
  return null;
}
