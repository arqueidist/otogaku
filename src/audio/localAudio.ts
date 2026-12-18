export interface LoopBounds {
  a: number | null;
  b: number | null;
  active: boolean;
}

export function normalizeLoopBounds(
  rawA: number | null,
  rawB: number | null,
  duration: number
): LoopBounds {
  if (duration <= 0 || rawA === null || rawB === null) {
    return { a: rawA, b: rawB, active: false };
  }
  const clamp = (v: number) => Math.max(0, Math.min(duration, v));
  let a = clamp(rawA);
  let b = clamp(rawB);
  if (b < a) {
    const tmp = a;
    a = b;
    b = tmp;
  }
  if (b - a < 0.3) {
    return { a, b, active: false };
  }
  return { a, b, active: true };
}

export function computeTapTempo(timestampsMs: number[]): number | null {
  if (timestampsMs.length < 2) return null;
  // Keep only the contiguous trailing cluster with gaps <= 2500ms
  const cluster: number[] = [timestampsMs[timestampsMs.length - 1]];
  for (let i = timestampsMs.length - 2; i >= 0; i -= 1) {
    if (cluster[0] - timestampsMs[i] <= 2500) {
      cluster.unshift(timestampsMs[i]);
    } else {
      break;
    }
  }
  if (cluster.length < 2) return null;
  let totalDelta = 0;
  for (let i = 1; i < cluster.length; i += 1) {
    totalDelta += cluster[i] - cluster[i - 1];
  }
  const avgMs = totalDelta / (cluster.length - 1);
  if (avgMs <= 0) return null;
  const bpm = Math.round(60000 / avgMs);
  return Math.max(40, Math.min(220, bpm));
}

export function downsamplePeaks(channelData: Float32Array, buckets = 240): number[] {
  const count = Math.max(1, buckets);
  if (channelData.length === 0) return Array(count).fill(0);
  const blockSize = Math.max(1, Math.floor(channelData.length / count));
  const raw: number[] = [];
  let maxPeak = 0;
  for (let i = 0; i < count; i += 1) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j += 1) {
      const v = Math.abs(channelData[j]);
      if (v > peak) peak = v;
    }
    raw.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  if (maxPeak === 0) return raw;
  return raw.map((v) => v / maxPeak);
}

export interface LocalAudioController {
  loadFile: (file: File) => Promise<{ duration: number; peaks: number[] | null; stale?: boolean }>;
  play: () => Promise<void>;
  pause: () => void;
  seek: (seconds: number) => void;
  setPlaybackRate: (rate: number) => void;
  setBassFocus: (enabled: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  isPlaying: () => boolean;
  onTimeUpdate: (cb: (time: number, playing: boolean, ended: boolean) => void) => () => void;
  dispose: () => void;
}

export function createLocalAudioController(): LocalAudioController {
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.crossOrigin = 'anonymous';

  const applyPreservesPitch = () => {
    const el = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if ('preservesPitch' in el) el.preservesPitch = true;
    if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
    if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
  };
  applyPreservesPitch();

  let objectUrl: string | null = null;
  let ctx: AudioContext | null = null;
  let sourceNode: MediaElementAudioSourceNode | null = null;
  let lowpass: BiquadFilterNode | null = null;
  let bassBoost: BiquadFilterNode | null = null;
  let bassFocusEnabled = false;
  let loadToken = 0;
  const listeners = new Set<(time: number, playing: boolean, ended: boolean) => void>();

  const ensureDspGraph = () => {
    if (ctx || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      sourceNode = ctx.createMediaElementSource(audio);
      lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = bassFocusEnabled ? 220 : 20000;
      lowpass.Q.value = bassFocusEnabled ? 1.15 : 0.7;

      bassBoost = ctx.createBiquadFilter();
      bassBoost.type = 'lowshelf';
      bassBoost.frequency.value = 140;
      bassBoost.gain.value = bassFocusEnabled ? 5.5 : 0;

      sourceNode.connect(lowpass);
      lowpass.connect(bassBoost);
      bassBoost.connect(ctx.destination);
    } catch {
      // Fallback: let HTMLAudioElement play directly without Web Audio routing
      ctx = null;
    }
  };

  const emit = () => {
    const t = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const playing = !audio.paused && !audio.ended;
    listeners.forEach((cb) => cb(t, playing, audio.ended));
  };

  audio.addEventListener('timeupdate', emit);
  audio.addEventListener('play', emit);
  audio.addEventListener('pause', emit);
  audio.addEventListener('ended', emit);

  return {
    async loadFile(file: File) {
      const myToken = ++loadToken;
      audio.pause();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      objectUrl = URL.createObjectURL(file);
      audio.src = objectUrl;
      audio.load();
      applyPreservesPitch();

      const duration = await new Promise<number>((resolve) => {
        const done = () => {
          audio.removeEventListener('loadedmetadata', done);
          audio.removeEventListener('error', done);
          resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
        };
        if (audio.readyState >= 1 && Number.isFinite(audio.duration)) {
          resolve(audio.duration);
          return;
        }
        audio.addEventListener('loadedmetadata', done);
        audio.addEventListener('error', done);
      });

      if (myToken !== loadToken) {
        return { duration: 0, peaks: null, stale: true };
      }

      // Attempt waveform peak decode with safe fallback for exotic/large mobile formats
      let peaks: number[] | null = null;
      try {
        if (duration > 0 && file.size <= 45 * 1024 * 1024 && typeof window !== 'undefined') {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const tempCtx = new AudioCtx();
            try {
              const buffer = await file.arrayBuffer();
              if (myToken !== loadToken) {
                return { duration: 0, peaks: null, stale: true };
              }
              const decoded = await tempCtx.decodeAudioData(buffer);
              peaks = downsamplePeaks(decoded.getChannelData(0), 220);
            } finally {
              await tempCtx.close().catch(() => undefined);
            }
          }
        }
      } catch {
        peaks = null;
      }

      if (myToken !== loadToken) {
        return { duration: 0, peaks: null, stale: true };
      }

      emit();
      return { duration, peaks };
    },

    async play() {
      ensureDspGraph();
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }
      applyPreservesPitch();
      await audio.play().catch(() => undefined);
      emit();
    },

    pause() {
      audio.pause();
      emit();
    },

    seek(seconds: number) {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      audio.currentTime = Math.max(0, Math.min(dur || seconds, seconds));
      emit();
    },

    setPlaybackRate(rate: number) {
      audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
      applyPreservesPitch();
    },

    setBassFocus(enabled: boolean) {
      bassFocusEnabled = enabled;
      if (lowpass && bassBoost && ctx) {
        const now = ctx.currentTime;
        lowpass.frequency.setTargetAtTime(enabled ? 220 : 20000, now, 0.03);
        lowpass.Q.setTargetAtTime(enabled ? 1.15 : 0.7, now, 0.03);
        bassBoost.gain.setTargetAtTime(enabled ? 5.5 : 0, now, 0.03);
      }
    },

    getCurrentTime() {
      return Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    },

    getDuration() {
      return Number.isFinite(audio.duration) ? audio.duration : 0;
    },

    isPlaying() {
      return !audio.paused && !audio.ended;
    },

    onTimeUpdate(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },

    dispose() {
      audio.pause();
      listeners.clear();
      audio.removeEventListener('timeupdate', emit);
      audio.removeEventListener('play', emit);
      audio.removeEventListener('pause', emit);
      audio.removeEventListener('ended', emit);
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      if (ctx) {
        ctx.close().catch(() => undefined);
        ctx = null;
      }
    },
  };
}
