import * as Tone from 'tone';
import {
  compileProgressionEvents,
  GrooveStyle,
  KeyId,
  midiToNoteName,
  ResolvedChord,
  ScheduledBarEvents,
} from '../theory';

export interface StemState {
  piano: boolean;
  bass: boolean;
  drums: boolean;
}

export interface LoopOptions {
  bars: string[];
  keyId: KeyId;
  style: GrooveStyle;
  bpm: number;
  rate?: number;
  stems?: StemState;
  click?: boolean;
  loop?: boolean;
  resolveBarBpm?: (completedBars: number) => number;
  onBarChange?: (
    barIndex: number,
    chord: ResolvedChord,
    activePiano: number[],
    activeBass: number,
    completedBars?: number
  ) => void;
  onBeatChange?: (barIndex: number, beatIndex: number) => void;
  onComplete?: () => void;
}

export function scaleChordVelocity(velocity: number, noteCount: number): number {
  const safeCount = Math.max(1, noteCount);
  const clamped = Math.min(1, Math.max(0.1, velocity));
  return Number((clamped / Math.pow(safeCount, 0.45)).toFixed(3));
}

export function computeLoopBarStep(
  step: number,
  barCount: number,
  repeat: boolean
): { barIndex: number; stepInBar: number } | null {
  if (barCount <= 0) return null;
  const totalSteps = barCount * 16;
  if (!repeat && step >= totalSteps) return null;
  const wrappedStep = ((step % totalSteps) + totalSteps) % totalSteps;
  return {
    barIndex: Math.floor(wrappedStep / 16),
    stepInBar: wrappedStep % 16,
  };
}

class OtoGakuAudioEngine {
  private initialized = false;
  private ready = false;
  private muted = false;
  private masterVolume = 0.85;
  private masterGain: Tone.Gain | null = null;
  private readyListeners = new Set<(ready: boolean) => void>();
  private stopListeners = new Set<() => void>();
  private stateChangeBound = false;

  private piano: Tone.PolySynth | null = null;
  private bass: Tone.MonoSynth | null = null;
  private kick: Tone.MembraneSynth | null = null;
  private snare: Tone.NoiseSynth | null = null;
  private hat: Tone.NoiseSynth | null = null;
  private clickSynth: Tone.Synth | null = null;

  private loopEventId: number | null = null;
  private loopGen = 0;
  private seqGen = 0;
  private loopBars: ScheduledBarEvents[] = [];
  private loopStems: StemState = { piano: true, bass: true, drums: true };
  private loopClick = false;
  private loopBpm = 120;
  private loopRate = 1;
  private loopRepeat = true;
  private loopStep = 0;
  private loopResolveBarBpm?: LoopOptions['resolveBarBpm'];
  private loopOnBarChange?: LoopOptions['onBarChange'];
  private loopOnBeatChange?: LoopOptions['onBeatChange'];
  private loopOnComplete?: LoopOptions['onComplete'];
  private sequenceTimers: number[] = [];

  private ensureInstruments() {
    if (this.initialized) return;
    this.initialized = true;

    this.masterGain = new Tone.Gain(this.masterVolume).toDestination();
    const masterLimiter = new Tone.Limiter(-4).connect(this.masterGain);
    const masterComp = new Tone.Compressor({
      threshold: -18,
      ratio: 2.5,
      attack: 0.012,
      release: 0.18,
    }).connect(masterLimiter);
    const pianoHighpass = new Tone.Filter({ type: 'highpass', frequency: 85, Q: 0.5 }).connect(masterComp);
    const pianoFilter = new Tone.Filter({ type: 'lowpass', frequency: 2600, Q: 0.5 }).connect(pianoHighpass);

    // Clean, warm 1-oscillator-per-voice electric/acoustic piano (mobile-speaker safe:
    // avoids ConvolverNode Reverb underruns and 3x fatsine phase-peak clipping)
    this.piano = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'custom',
        partials: [1, 0.3, 0.1, 0.03],
      },
      envelope: {
        attack: 0.014,
        decay: 0.65,
        sustain: 0.2,
        release: 0.55,
      },
      volume: -11,
    }).connect(pianoFilter);
    this.piano.maxPolyphony = 10;

    // Punchy J-Rock / Idol electric bass (with sub-rumble protection for phone speakers)
    const bassHighpass = new Tone.Filter({ type: 'highpass', frequency: 50, Q: 0.5 }).connect(masterComp);
    const bassComp = new Tone.Compressor({ threshold: -18, ratio: 3.2 }).connect(bassHighpass);
    this.bass = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { type: 'lowpass', Q: 1.2, rolloff: -24 },
      envelope: {
        attack: 0.008,
        decay: 0.35,
        sustain: 0.5,
        release: 0.22,
      },
      filterEnvelope: {
        attack: 0.006,
        decay: 0.18,
        sustain: 0.22,
        release: 0.15,
        baseFrequency: 170,
        octaves: 2.4,
      },
      volume: -8,
    }).connect(bassComp);

    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.045,
      octaves: 5,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.26, sustain: 0, release: 0.2 },
      volume: -5,
    }).connect(masterLimiter);

    const snareFilter = new Tone.Filter({ type: 'bandpass', frequency: 1900, Q: 0.9 }).connect(masterLimiter);
    this.snare = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.14, sustain: 0, release: 0.05 },
      volume: -10,
    }).connect(snareFilter);

    const hatFilter = new Tone.Filter({ type: 'highpass', frequency: 7200 }).connect(masterLimiter);
    this.hat = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
      volume: -16,
    }).connect(hatFilter);

    // Crisp woodblock-like metronome click locked to Tone.js Transport
    this.clickSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.032, sustain: 0, release: 0.015 },
      volume: -4,
    }).connect(masterLimiter);

    if (!this.stateChangeBound) {
      this.stateChangeBound = true;
      try {
        const raw = Tone.getContext().rawContext;
        if (raw && typeof raw.addEventListener === 'function') {
          raw.addEventListener('statechange', () => {
            this.setReady(raw.state === 'running');
          });
        }
      } catch {
        // Ignore in headless/test environments
      }
    }
  }

  private setReady(val: boolean) {
    if (this.ready === val) return;
    this.ready = val;
    this.readyListeners.forEach((cb) => cb(val));
  }

  isReady(): boolean {
    return this.ready && Tone.getContext().state === 'running';
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopLoop();
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  setMasterVolume(volume: number): void {
    const safe = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0.85;
    this.masterVolume = safe;
    if (this.masterGain) {
      try {
        this.masterGain.gain.value = safe;
      } catch {
        // Ignore in headless/test environments
      }
    }
  }

  subscribeReady(cb: (ready: boolean) => void): () => void {
    this.readyListeners.add(cb);
    cb(this.isReady());
    return () => {
      this.readyListeners.delete(cb);
    };
  }

  subscribeLoopStop(cb: () => void): () => void {
    this.stopListeners.add(cb);
    return () => {
      this.stopListeners.delete(cb);
    };
  }

  async unlock(): Promise<boolean> {
    try {
      this.ensureInstruments();
      await Tone.start();
      const running = Tone.getContext().state === 'running';
      this.setReady(running);
      return running;
    } catch {
      return false;
    }
  }

  private triggerPianoNow(midi: number | number[], duration: number, velocity: number): void {
    if (!this.piano || this.muted) return;
    const list = Array.isArray(midi) ? midi : [midi];
    const names = list.map((m) => midiToNoteName(m));
    const scaledVel = scaleChordVelocity(velocity, list.length);
    try {
      this.piano.triggerAttackRelease(names, duration, Tone.now() + 0.005, scaledVel);
    } catch {
      // Ignore overlapping voice contention safely
    }
  }

  private triggerBassNow(midi: number, duration: number, velocity: number): void {
    if (!this.bass || this.muted) return;
    try {
      this.bass.triggerAttackRelease(midiToNoteName(midi), duration, Tone.now() + 0.005, velocity);
    } catch {
      // Ignore rapid mono re-trigger overlap safely
    }
  }

  playPiano(midi: number | number[], duration = 0.55, velocity = 0.72): void {
    if (this.muted) return;
    if (this.isReady() && this.piano) {
      this.triggerPianoNow(midi, duration, velocity);
      return;
    }
    void this.unlock().then((ok) => {
      if (!ok) return;
      this.triggerPianoNow(midi, duration, velocity);
    });
  }

  playBass(midi: number, duration = 0.5, velocity = 0.82): void {
    if (this.muted) return;
    if (this.isReady() && this.bass) {
      this.triggerBassNow(midi, duration, velocity);
      return;
    }
    void this.unlock().then((ok) => {
      if (!ok) return;
      this.triggerBassNow(midi, duration, velocity);
    });
  }

  playMetronomeClick(accent: boolean, time?: number): void {
    if (this.muted) return;
    const note = accent ? 'C6' : 'G5';
    const velocity = accent ? 0.92 : 0.6;
    if (time !== undefined) {
      if (!this.clickSynth) return;
      try {
        this.clickSynth.triggerAttackRelease(note, 0.028, time, velocity);
      } catch {
        // Ignore rapid trigger overlap safely
      }
      return;
    }
    if (this.isReady() && this.clickSynth) {
      try {
        this.clickSynth.triggerAttackRelease(note, 0.028, Tone.now() + 0.005, velocity);
      } catch {
        // Ignore rapid trigger overlap safely
      }
      return;
    }
    void this.unlock().then((ok) => {
      if (!ok || !this.clickSynth || this.muted) return;
      try {
        this.clickSynth.triggerAttackRelease(note, 0.028, Tone.now() + 0.005, velocity);
      } catch {
        // Ignore rapid trigger overlap safely
      }
    });
  }

  playSequence(
    notes: Array<{ midi: number | number[]; delayMs: number; duration?: number; instrument?: 'piano' | 'bass' }>,
    onStep?: (index: number) => void
  ): void {
    this.clearSequenceTimers();
    if (this.muted) return;
    const mySeqGen = ++this.seqGen;
    void this.unlock().then((ok) => {
      if (!ok || mySeqGen !== this.seqGen || this.muted) return;
      notes.forEach((item, idx) => {
        const timer = window.setTimeout(() => {
          if (mySeqGen !== this.seqGen) return;
          if (item.instrument === 'bass' && typeof item.midi === 'number') {
            this.playBass(item.midi, item.duration ?? 0.45);
          } else {
            this.playPiano(item.midi, item.duration ?? 0.5);
          }
          onStep?.(idx);
        }, item.delayMs);
        this.sequenceTimers.push(timer);
      });
    });
  }

  private clearSequenceTimers() {
    this.seqGen += 1;
    this.sequenceTimers.forEach((id) => window.clearTimeout(id));
    this.sequenceTimers = [];
  }

  async startLoop(opts: LoopOptions): Promise<void> {
    this.stopLoop();
    if (this.muted) return;
    const myLoopGen = ++this.loopGen;
    const ok = await this.unlock();
    if (!ok || myLoopGen !== this.loopGen || this.muted) return;

    this.loopBars = compileProgressionEvents(opts.bars, opts.keyId, opts.style);
    this.loopBpm = opts.bpm;
    this.loopRate = opts.rate ?? 1;
    this.loopStems = opts.stems ?? { piano: true, bass: true, drums: true };
    this.loopClick = opts.click ?? false;
    this.loopRepeat = opts.loop ?? true;
    this.loopStep = 0;
    this.loopResolveBarBpm = opts.resolveBarBpm;
    this.loopOnBarChange = opts.onBarChange;
    this.loopOnBeatChange = opts.onBeatChange;
    this.loopOnComplete = opts.onComplete;

    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel();
    transport.bpm.value = Math.max(40, Math.round(this.loopBpm * this.loopRate));

    this.loopEventId = transport.scheduleRepeat((time) => {
      const pos = computeLoopBarStep(this.loopStep, this.loopBars.length, this.loopRepeat);
      if (!pos) {
        Tone.getDraw().schedule(() => {
          this.stopLoop();
          this.loopOnComplete?.();
        }, time);
        return;
      }

      const { barIndex, stepInBar } = pos;
      const completedBars = Math.floor(this.loopStep / 16);
      const beat = stepInBar * 0.25;
      const bar = this.loopBars[barIndex];
      if (!bar) return;

      if (stepInBar === 0 && this.loopResolveBarBpm) {
        const nextBpm = this.loopResolveBarBpm(completedBars);
        if (Number.isFinite(nextBpm) && nextBpm >= 40) {
          this.loopBpm = nextBpm;
          transport.bpm.value = Math.max(40, Math.round(this.loopBpm * this.loopRate));
        }
      }

      const secPerBeat = 60 / transport.bpm.value;

      if (stepInBar === 0 && this.loopOnBarChange) {
        Tone.getDraw().schedule(() => {
          this.loopOnBarChange?.(barIndex, bar.chord, bar.chord.pianoMidis, bar.chord.bassMidi, completedBars);
        }, time);
      }

      if (stepInBar % 4 === 0) {
        const beatIndex = Math.floor(stepInBar / 4);
        if (this.loopClick) {
          this.playMetronomeClick(beatIndex === 0, time);
        }
        if (this.loopOnBeatChange) {
          Tone.getDraw().schedule(() => {
            this.loopOnBeatChange?.(barIndex, beatIndex);
          }, time);
        }
      }

      if (this.loopStems.piano && this.piano) {
        for (const ev of bar.pianoEvents) {
          if (Math.abs(ev.beat - beat) < 0.01) {
            const names = ev.midis.map((m) => midiToNoteName(m));
            const scaledVel = scaleChordVelocity(ev.velocity, names.length);
            this.piano.triggerAttackRelease(names, Math.max(0.08, ev.durationBeats * secPerBeat), time, scaledVel);
          }
        }
      }

      if (this.loopStems.bass && this.bass) {
        for (const ev of bar.bassEvents) {
          if (Math.abs(ev.beat - beat) < 0.01) {
            this.bass.triggerAttackRelease(
              midiToNoteName(ev.midi),
              Math.max(0.08, ev.durationBeats * secPerBeat),
              time,
              ev.velocity
            );
          }
        }
      }

      if (this.loopStems.drums) {
        for (const ev of bar.drumEvents) {
          if (Math.abs(ev.beat - beat) < 0.01) {
            if (ev.piece === 'kick' && this.kick) {
              this.kick.triggerAttackRelease('C1', '8n', time, ev.velocity);
            } else if (ev.piece === 'snare' && this.snare) {
              this.snare.triggerAttackRelease('16n', time, ev.velocity);
            } else if (ev.piece === 'hat' && this.hat) {
              this.hat.triggerAttackRelease('32n', time, ev.velocity);
            }
          }
        }
      }

      this.loopStep += 1;
    }, '16n');

    transport.start();
  }

  updateLoopOptions(opts: Partial<{ bpm: number; rate: number; stems: StemState; click: boolean; bars: string[]; keyId: KeyId; style: GrooveStyle }>): void {
    if (opts.bpm !== undefined) this.loopBpm = opts.bpm;
    if (opts.rate !== undefined) this.loopRate = opts.rate;
    if (opts.stems !== undefined) this.loopStems = opts.stems;
    if (opts.click !== undefined) this.loopClick = opts.click;
    if (opts.bars && opts.keyId && opts.style) {
      const prevLen = this.loopBars.length;
      this.loopBars = compileProgressionEvents(opts.bars, opts.keyId, opts.style);
      if (this.loopBars.length > 0 && this.loopBars.length !== prevLen) {
        this.loopStep = this.loopStep % (this.loopBars.length * 16);
      }
    }
    try {
      Tone.getTransport().bpm.value = Math.max(40, Math.round(this.loopBpm * this.loopRate));
    } catch {
      // Ignore if transport not initialized yet
    }
  }

  stopLoop(): void {
    this.loopGen += 1;
    this.clearSequenceTimers();
    try {
      const transport = Tone.getTransport();
      if (this.loopEventId !== null) {
        transport.clear(this.loopEventId);
        this.loopEventId = null;
      }
      transport.stop();
      transport.cancel();
    } catch {
      // Safe no-op in non-audio/test environments
    }
    this.stopListeners.forEach((cb) => cb());
  }
}

export const audioEngine = new OtoGakuAudioEngine();
