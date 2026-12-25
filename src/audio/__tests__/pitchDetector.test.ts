import { describe, expect, it, vi } from 'vitest';
import {
  detectPitch,
  mapDetectedMidiForBass,
  mapMicErrorMessage,
  MicPitchEngine,
  PitchDetectionResult,
  StableNoteTracker,
} from '../pitchDetector';

function synthesizeTone(
  freq: number,
  sampleRate = 48000,
  length = 4096,
  harmonics: number[] = [1, 0.45, 0.25, 0.12],
  amplitude = 0.5,
  dcOffset = 0
): Float32Array {
  const buf = new Float32Array(length);
  const norm = harmonics.reduce((acc, w) => acc + Math.abs(w), 0) || 1;
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    let sum = 0;
    for (let h = 0; h < harmonics.length; h += 1) {
      sum += harmonics[h] * Math.sin(2 * Math.PI * freq * (h + 1) * t);
    }
    buf[i] = dcOffset + (amplitude * sum) / norm;
  }
  return buf;
}

describe('detectPitch (YIN / CMNDF)', () => {
  const bassCases = [
    { label: 'E1 (open E bass string)', freq: 41.2034, expectedMidi: 28, expectedName: 'E1' },
    { label: 'A1 (open A bass string)', freq: 55.0, expectedMidi: 33, expectedName: 'A1' },
    { label: 'D2 (open D bass string)', freq: 73.4162, expectedMidi: 38, expectedName: 'D2' },
    { label: 'G2 (open G bass string)', freq: 97.9989, expectedMidi: 43, expectedName: 'G2' },
  ] as const;

  it.each(bassCases)(
    'accurately detects real bass fundamental $label ($freq Hz) with harmonics and DC offset',
    ({ freq, expectedMidi, expectedName }) => {
      const buffer = synthesizeTone(freq, 48000, 4096, [1, 0.6, 0.35, 0.2], 0.45, 0.04);
      const res = detectPitch(buffer, 48000, { preset: 'bass' });
      expect(res).not.toBeNull();
      expect(res!.midi).toBe(expectedMidi);
      expect(res!.noteName).toBe(expectedName);
      expect(Math.abs(res!.cents)).toBeLessThanOrEqual(4);
      expect(res!.clarity).toBeGreaterThan(0.9);
      expect(Math.abs(res!.frequency - freq) / freq).toBeLessThan(0.003);
    }
  );

  it('accurately detects piano C4 (261.63 Hz) and A4 (440.00 Hz) with sub-cent parabolic precision', () => {
    const c4 = detectPitch(synthesizeTone(261.6256, 44100, 4096), 44100, { preset: 'piano' });
    expect(c4).not.toBeNull();
    expect(c4!.midi).toBe(60);
    expect(c4!.noteName).toBe('C4');
    expect(Math.abs(c4!.cents)).toBeLessThanOrEqual(3);

    const a4 = detectPitch(synthesizeTone(440.0, 44100, 4096), 44100, { preset: 'piano' });
    expect(a4).not.toBeNull();
    expect(a4!.midi).toBe(69);
    expect(a4!.noteName).toBe('A4');
    expect(Math.abs(a4!.cents)).toBeLessThanOrEqual(2);
  });

  it('rejects silence, very quiet signals, and aperiodic noise cleanly', () => {
    const silence = new Float32Array(4096);
    expect(detectPitch(silence, 48000, { preset: 'all' })).toBeNull();

    const quiet = synthesizeTone(440, 48000, 4096, [1], 0.003);
    expect(detectPitch(quiet, 48000, { preset: 'piano' })).toBeNull();

    // Deterministic LCG white noise
    const noise = new Float32Array(4096);
    let seed = 1234567;
    for (let i = 0; i < noise.length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.4;
    }
    expect(detectPitch(noise, 48000, { preset: 'all' })).toBeNull();
  });
});

describe('mapDetectedMidiForBass', () => {
  it('keeps real 4-string bass sounding MIDI unchanged and folds out-of-range octaves cleanly', () => {
    expect(mapDetectedMidiForBass(28)).toBe(28); // Open E1
    expect(mapDetectedMidiForBass(33)).toBe(33); // Open A1
    expect(mapDetectedMidiForBass(43)).toBe(43); // Open G2
    expect(mapDetectedMidiForBass(55)).toBe(55); // G3 (fret 12)
    expect(mapDetectedMidiForBass(26)).toBe(38); // Drop D1 -> D2
    expect(mapDetectedMidiForBass(60)).toBe(48); // Piano C4 -> C3 (A-15/D-10/G-5)
    expect(mapDetectedMidiForBass(67)).toBe(55); // Written G4 -> Sounding G3
  });
});

describe('StableNoteTracker', () => {
  const makeReading = (midi: number, cents = 0, rms = 0.08, clarity = 0.95): PitchDetectionResult => ({
    frequency: 440 * Math.pow(2, (midi - 69) / 12),
    exactMidi: midi + cents / 100,
    midi,
    cents,
    noteName: `M${midi}`,
    clarity,
    rms,
  });

  it('requires N consistent frames, suppresses sustain duplicates, and re-triggers on pitch change or RMS re-attack', () => {
    const tracker = new StableNoteTracker({
      requiredFrames: 3,
      maxCentsDeviation: 35,
      retriggerCooldownMs: 250,
    });

    // 2 frames not enough
    expect(tracker.update(makeReading(28), 0).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(28), 20).triggeredMidi).toBeNull();
    // 3rd consistent frame emits E1 (28)
    expect(tracker.update(makeReading(28), 40).triggeredMidi).toBe(28);

    // Sustained frames must NOT re-trigger
    expect(tracker.update(makeReading(28, 3, 0.07), 80).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(28, -4, 0.05), 140).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(28, 1, 0.03), 320).triggeredMidi).toBeNull();

    // Fresh pluck on the SAME string (RMS jumps from 0.03 -> 0.09 after cooldown) re-triggers cleanly
    expect(tracker.update(makeReading(28, 0, 0.09), 360).triggeredMidi).toBe(28);

    // Out-of-tune frame (>35c) ignored
    expect(tracker.update(makeReading(33, 45, 0.08), 400).triggeredMidi).toBeNull();

    // Pitch change to A1 (33) triggers after 3 clean frames
    expect(tracker.update(makeReading(33), 420).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(33), 440).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(33), 460).triggeredMidi).toBe(33);

    // Silence release then same pitch A1 triggers again
    expect(tracker.update(null, 500).triggeredMidi).toBeNull();
    expect(tracker.update(null, 520).triggeredMidi).toBeNull();
    expect(tracker.update(null, 540).currentMidi).toBeNull();

    expect(tracker.update(makeReading(33), 560).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(33), 580).triggeredMidi).toBeNull();
    expect(tracker.update(makeReading(33), 600).triggeredMidi).toBe(33);
  });
});

describe('MicPitchEngine error messages & lifecycle cleanup', () => {
  it('maps permission and device errors to friendly Chinese messages', () => {
    const denied = new Error('Permission denied');
    denied.name = 'NotAllowedError';
    expect(mapMicErrorMessage(denied)).toContain('权限被拒绝');

    const missing = new Error('No mic');
    missing.name = 'NotFoundError';
    expect(mapMicErrorMessage(missing)).toContain('未检测到');
  });

  it('releases MediaStream tracks and closes AudioContext cleanly on stop()', async () => {
    const stopTrack = vi.fn();
    const closeCtx = vi.fn().mockResolvedValue(undefined);
    const disconnectSource = vi.fn();
    const disconnectAnalyser = vi.fn();

    const fakeStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    class FakeAudioContext {
      state = 'running';
      sampleRate = 48000;
      createMediaStreamSource = () => ({ connect: vi.fn(), disconnect: disconnectSource });
      createAnalyser = () => ({
        fftSize: 4096,
        smoothingTimeConstant: 0,
        getFloatTimeDomainData: vi.fn(),
        disconnect: disconnectAnalyser,
      });
      resume = vi.fn().mockResolvedValue(undefined);
      close = closeCtx;
    }

    vi.stubGlobal('AudioContext', FakeAudioContext);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
      configurable: true,
    });
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
    const cancelRaf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const engine = new MicPitchEngine();
    const res = await engine.start({ preset: 'bass' });
    expect(res.ok).toBe(true);
    expect(engine.isRunning()).toBe(true);

    engine.stop();
    expect(engine.isRunning()).toBe(false);
    expect(cancelRaf).toHaveBeenCalledWith(42);
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(disconnectSource).toHaveBeenCalledTimes(1);
    expect(disconnectAnalyser).toHaveBeenCalledTimes(1);
    expect(closeCtx).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
