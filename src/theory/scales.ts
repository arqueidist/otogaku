import { getKeyInfo, KeyId, MAJOR_INTERVALS, normalizePc } from './notes';

export const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10] as const;

export function getMajorScaleMidis(keyId: KeyId, startOctave = 4): number[] {
  const { rootPc } = getKeyInfo(keyId);
  const rootMidi = (startOctave + 1) * 12 + rootPc;
  return MAJOR_INTERVALS.map((interval) => rootMidi + interval);
}

export function getMajorScalePitchClasses(keyId: KeyId): number[] {
  const { rootPc } = getKeyInfo(keyId);
  return MAJOR_INTERVALS.map((interval) => normalizePc(rootPc + interval));
}

export function getScaleMidisInRange(keyId: KeyId, minMidi: number, maxMidi: number): number[] {
  const pcs = new Set(getMajorScalePitchClasses(keyId));
  const result: number[] = [];
  for (let m = minMidi; m <= maxMidi; m += 1) {
    if (pcs.has(normalizePc(m))) result.push(m);
  }
  return result;
}
