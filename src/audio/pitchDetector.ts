import { BASS_STRINGS, BassStringDef, midiToNoteName } from '../theory';

export type PitchRangePreset = 'bass' | 'piano' | 'all';

export interface PitchRangeSpec {
  id: PitchRangePreset;
  label: string;
  shortLabel: string;
  minFreq: number;
  maxFreq: number;
}

export const PITCH_RANGE_PRESETS: Record<PitchRangePreset, PitchRangeSpec> = {
  bass: {
    id: 'bass',
    label: '真贝斯 36–450Hz',
    shortLabel: '真贝斯',
    minFreq: 36, // Covers Drop D1 (36.71 Hz) & low E1 (41.20 Hz) up to A4
    maxFreq: 450,
  },
  piano: {
    id: 'piano',
    label: '钢琴 65–1200Hz',
    shortLabel: '钢琴',
    minFreq: 65, // C2 (65.41 Hz) to D6 (1174.66 Hz)
    maxFreq: 1200,
  },
  all: {
    id: 'all',
    label: '全音域 36–1200Hz',
    shortLabel: '全音域',
    minFreq: 36,
    maxFreq: 1200,
  },
};

export interface PitchDetectOptions {
  preset?: PitchRangePreset;
  minFreq?: number;
  maxFreq?: number;
  minRms?: number;
  yinThreshold?: number;
}

export interface PitchDetectionResult {
  frequency: number;
  exactMidi: number;
  midi: number;
  cents: number;
  noteName: string;
  clarity: number;
  rms: number;
}

/**
 * Pure YIN / Cumulative Mean Normalized Difference Function (CMNDF) pitch detector
 * with parabolic lag interpolation for sub-cent accuracy.
 */
export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  options: PitchDetectOptions = {}
): PitchDetectionResult | null {
  const len = buffer.length;
  if (len < 128 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return null;
  }

  const presetSpec = options.preset ? PITCH_RANGE_PRESETS[options.preset] : PITCH_RANGE_PRESETS.all;
  const minFreq = options.minFreq ?? presetSpec.minFreq;
  const maxFreq = options.maxFreq ?? presetSpec.maxFreq;
  const minRms = options.minRms ?? 0.012;
  const yinThreshold = options.yinThreshold ?? 0.15;

  // Remove DC offset and compute RMS
  let mean = 0;
  for (let i = 0; i < len; i += 1) {
    mean += buffer[i];
  }
  mean /= len;

  let sumSq = 0;
  const centered = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const v = buffer[i] - mean;
    centered[i] = v;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / len);
  if (!Number.isFinite(rms) || rms < minRms) {
    return null;
  }

  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
  const desiredMaxLag = Math.ceil(sampleRate / minFreq) + 2;
  const maxLag = Math.min(desiredMaxLag, Math.floor(len * 0.62));
  const windowSize = len - maxLag - 1;
  if (maxLag <= minLag + 1 || windowSize < 64) {
    return null;
  }

  // Step 1 & 2: Difference function + Cumulative Mean Normalized Difference Function (CMNDF)
  // Must accumulate from tau = 1 so CMNDF normalization is mathematically exact.
  const cmndf = new Float32Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= maxLag; tau += 1) {
    let diff = 0;
    for (let i = 0; i < windowSize; i += 1) {
      const delta = centered[i] - centered[i + tau];
      diff += delta * delta;
    }
    runningSum += diff;
    cmndf[tau] = runningSum > 0 ? (diff * tau) / runningSum : 1;
  }

  // Step 3: Absolute threshold search (first dip below yinThreshold, refined to local valley)
  let tauEstimate = -1;
  for (let tau = minLag; tau < maxLag; tau += 1) {
    if (cmndf[tau] < yinThreshold) {
      let best = tau;
      while (best + 1 <= maxLag && cmndf[best + 1] < cmndf[best]) {
        best += 1;
      }
      tauEstimate = best;
      break;
    }
  }

  if (tauEstimate === -1) {
    return null;
  }

  // Step 4: Parabolic interpolation around the minimum lag for sub-cent precision
  let betterTau = tauEstimate;
  if (tauEstimate > 1 && tauEstimate < maxLag) {
    const s0 = cmndf[tauEstimate - 1];
    const s1 = cmndf[tauEstimate];
    const s2 = cmndf[tauEstimate + 1];
    const denom = 2 * (s0 - 2 * s1 + s2);
    if (Math.abs(denom) > 1e-12) {
      const shift = Math.max(-0.5, Math.min(0.5, (s0 - s2) / denom));
      betterTau = tauEstimate + shift;
    }
  }

  const frequency = sampleRate / betterTau;
  if (!Number.isFinite(frequency) || frequency < minFreq || frequency > maxFreq) {
    return null;
  }

  const clarity = Math.max(0, Math.min(1, 1 - cmndf[tauEstimate]));
  const exactMidi = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(exactMidi);
  const cents = Math.max(-50, Math.min(50, Math.round((exactMidi - midi) * 100)));

  return {
    frequency,
    exactMidi,
    midi,
    cents,
    noteName: midiToNoteName(midi),
    clarity,
    rms,
  };
}

/**
 * Maps a detected real-world MIDI note into the playable 4-string bass sounding range
 * (E1=28 .. G3=55 by default, matching BASS_STRINGS.openMidi).
 * Notes already within range keep their exact sounding octave; out-of-range notes
 * (e.g. Drop D, high piano MIDI keys, or 2nd harmonics) fold cleanly by ±12 semitones.
 */
export function mapDetectedMidiForBass(
  midi: number,
  bassStrings: readonly BassStringDef[] = BASS_STRINGS,
  maxFret = 12
): number {
  if (!bassStrings.length) return midi;
  let minMidi = Infinity;
  let maxMidi = -Infinity;
  for (const s of bassStrings) {
    if (s.openMidi < minMidi) minMidi = s.openMidi;
    if (s.openMidi + maxFret > maxMidi) maxMidi = s.openMidi + maxFret;
  }
  let mapped = midi;
  while (mapped < minMidi) mapped += 12;
  while (mapped > maxMidi) mapped -= 12;
  return mapped;
}

export interface StableNoteTrackerOptions {
  requiredFrames?: number;
  maxCentsDeviation?: number;
  minClarity?: number;
  retriggerCooldownMs?: number;
  reAttackRmsRatio?: number;
  silenceFramesToRelease?: number;
}

export interface StableNoteUpdate {
  triggeredMidi: number | null;
  currentMidi: number | null;
}

/**
 * Stateful frame stabilizer requiring N consistent in-tune frames before emitting
 * a discrete note trigger, with silence release and RMS re-attack detection.
 */
export class StableNoteTracker {
  private readonly requiredFrames: number;
  private readonly maxCentsDeviation: number;
  private readonly minClarity: number;
  private readonly retriggerCooldownMs: number;
  private readonly reAttackRmsRatio: number;
  private readonly silenceFramesToRelease: number;

  private candidateMidi: number | null = null;
  private candidateCount = 0;
  private latchedMidi: number | null = null;
  private nullFrames = 0;
  private lastTriggerMs = -Infinity;
  private minRmsSinceLatch = Infinity;

  constructor(options: StableNoteTrackerOptions = {}) {
    this.requiredFrames = Math.max(1, options.requiredFrames ?? 3);
    this.maxCentsDeviation = options.maxCentsDeviation ?? 35;
    this.minClarity = options.minClarity ?? 0.78;
    this.retriggerCooldownMs = options.retriggerCooldownMs ?? 240;
    this.reAttackRmsRatio = options.reAttackRmsRatio ?? 1.45;
    this.silenceFramesToRelease = Math.max(1, options.silenceFramesToRelease ?? 3);
  }

  reset(): void {
    this.candidateMidi = null;
    this.candidateCount = 0;
    this.latchedMidi = null;
    this.nullFrames = 0;
    this.lastTriggerMs = -Infinity;
    this.minRmsSinceLatch = Infinity;
  }

  update(reading: PitchDetectionResult | null, nowMs = Date.now()): StableNoteUpdate {
    if (
      !reading ||
      Math.abs(reading.cents) > this.maxCentsDeviation ||
      reading.clarity < this.minClarity
    ) {
      this.nullFrames += 1;
      this.candidateMidi = null;
      this.candidateCount = 0;
      if (this.nullFrames >= this.silenceFramesToRelease) {
        this.latchedMidi = null;
        this.minRmsSinceLatch = Infinity;
      }
      return { triggeredMidi: null, currentMidi: this.latchedMidi };
    }

    this.nullFrames = 0;

    if (reading.midi === this.candidateMidi) {
      this.candidateCount += 1;
    } else {
      this.candidateMidi = reading.midi;
      this.candidateCount = 1;
    }

    if (this.latchedMidi === reading.midi) {
      this.minRmsSinceLatch = Math.min(this.minRmsSinceLatch, reading.rms);
    }

    if (this.candidateCount >= this.requiredFrames) {
      const elapsed = nowMs - this.lastTriggerMs;
      if (reading.midi !== this.latchedMidi) {
        if (this.latchedMidi === null || elapsed >= 80) {
          this.latchedMidi = reading.midi;
          this.lastTriggerMs = nowMs;
          this.minRmsSinceLatch = reading.rms;
          return { triggeredMidi: reading.midi, currentMidi: this.latchedMidi };
        }
      } else if (
        elapsed >= this.retriggerCooldownMs &&
        this.minRmsSinceLatch < Infinity &&
        reading.rms >= this.minRmsSinceLatch * this.reAttackRmsRatio &&
        reading.rms >= 0.025
      ) {
        this.lastTriggerMs = nowMs;
        this.minRmsSinceLatch = reading.rms;
        return { triggeredMidi: reading.midi, currentMidi: this.latchedMidi };
      }
    }

    return { triggeredMidi: null, currentMidi: this.latchedMidi };
  }
}

export interface MicPitchEngineCallbacks {
  preset?: PitchRangePreset;
  onReading?: (reading: PitchDetectionResult | null, currentMidi: number | null) => void;
  onNoteDetected?: (midi: number, reading: PitchDetectionResult) => void;
}

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export function mapMicErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return '麦克风权限被拒绝，请在浏览器地址栏允许麦克风访问后重试';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '未检测到可用的麦克风设备，请检查麦克风或声卡连接';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麦克风正被其他程序占用，请关闭占用应用后重试';
  }
  return '无法启动麦克风收音，请检查设备权限与安全连接';
}

/**
 * Browser Microphone real-time pitch detection engine.
 * Processes audio strictly in memory (zero recording/persistence/upload) and
 * cleanly releases MediaStream tracks, rAF loop, and AudioContext on stop().
 */
export class MicPitchEngine {
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private running = false;
  private startGen = 0;
  private preset: PitchRangePreset = 'bass';
  private tracker = new StableNoteTracker();
  private callbacks: MicPitchEngineCallbacks = {};

  static isSupported(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const AudioCtx = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
    return Boolean(AudioCtx && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
  }

  isRunning(): boolean {
    return this.running;
  }

  getPreset(): PitchRangePreset {
    return this.preset;
  }

  setPreset(preset: PitchRangePreset): void {
    this.preset = preset;
    this.tracker.reset();
  }

  async start(callbacks: MicPitchEngineCallbacks = {}): Promise<{ ok: true } | { ok: false; error: string }> {
    this.stop();

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return { ok: false, error: '麦克风功能需要在 HTTPS 或 localhost 安全环境下使用' };
    }
    if (!MicPitchEngine.isSupported()) {
      return { ok: false, error: '当前浏览器不支持麦克风音频采集，请更换现代浏览器重试' };
    }

    const myGen = ++this.startGen;
    this.preset = callbacks.preset ?? this.preset;
    this.callbacks = callbacks;
    this.tracker.reset();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      // Guard against stop() called while awaiting permission prompt
      if (myGen !== this.startGen) {
        stream.getTracks().forEach((t) => t.stop());
        return { ok: false, error: '麦克风启动已取消' };
      }

      const AudioCtx = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext!;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (myGen !== this.startGen) {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
        return { ok: false, error: '麦克风启动已取消' };
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);

      this.stream = stream;
      this.audioCtx = ctx;
      this.sourceNode = source;
      this.analyserNode = analyser;
      this.timeBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.running = true;

      const tick = () => {
        if (!this.running || myGen !== this.startGen || !this.analyserNode || !this.audioCtx || !this.timeBuffer) {
          return;
        }
        this.analyserNode.getFloatTimeDomainData(this.timeBuffer);
        const reading = detectPitch(this.timeBuffer, this.audioCtx.sampleRate, {
          preset: this.preset,
        });
        const stabilized = this.tracker.update(reading, performance.now());
        this.callbacks.onReading?.(reading, stabilized.currentMidi);
        if (stabilized.triggeredMidi !== null && reading) {
          this.callbacks.onNoteDetected?.(stabilized.triggeredMidi, reading);
        }
        this.rafId = window.requestAnimationFrame(tick);
      };

      this.rafId = window.requestAnimationFrame(tick);
      return { ok: true };
    } catch (err) {
      this.stop();
      return { ok: false, error: mapMicErrorMessage(err) };
    }
  }

  stop(): void {
    this.startGen += 1;
    this.running = false;
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore already-disconnected node
      }
      this.sourceNode = null;
    }
    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // Ignore already-disconnected node
      }
      this.analyserNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      this.stream = null;
    }
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      void ctx.close().catch(() => {});
    }
    this.timeBuffer = null;
    this.tracker.reset();
    this.callbacks.onReading?.(null, null);
  }
}
