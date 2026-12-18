import { describe, it, expect } from 'vitest';
import {
  normalizeLoopBounds,
  computeTapTempo,
  downsamplePeaks,
} from '../localAudio';

describe('localAudio helpers', () => {
  it('normalizes and guards A-B loop bounds including reversed B <= A', () => {
    expect(normalizeLoopBounds(10, 25, 180)).toEqual({ a: 10, b: 25, active: true });
    // Reversed B < A auto-swaps safely when separated by >= 0.3s
    expect(normalizeLoopBounds(30, 12, 180)).toEqual({ a: 12, b: 30, active: true });
    // Identical or too-narrow loop deactivates safely
    expect(normalizeLoopBounds(10, 10.1, 180).active).toBe(false);
    // Clamps outside duration
    expect(normalizeLoopBounds(-5, 250, 180)).toEqual({ a: 0, b: 180, active: true });
  });

  it('computes accurate BPM from tap timestamps and ignores long pauses', () => {
    // 500ms apart = 120 BPM
    expect(computeTapTempo([1000, 1500, 2000, 2500])).toBe(120);
    // Single tap returns null
    expect(computeTapTempo([1000])).toBeNull();
    // Gap > 2.5s resets measurement window to recent taps (400ms = 150 BPM)
    expect(computeTapTempo([1000, 6000, 6400, 6800])).toBe(150);
  });

  it('downsamples PCM channel data into normalized [0..1] peak bars', () => {
    const pcm = new Float32Array(1000);
    for (let i = 0; i < 1000; i += 1) {
      pcm[i] = i < 500 ? 0.25 : -0.8;
    }
    const peaks = downsamplePeaks(pcm, 20);
    expect(peaks).toHaveLength(20);
    expect(Math.max(...peaks)).toBeCloseTo(1, 3);
    expect(peaks[0]).toBeLessThan(peaks[15]);
  });
});
