import { audioEngine } from './engine';

export interface ParsedMidiNoteEvent {
  type: 'noteon' | 'noteoff';
  midi: number;
  velocity: number;
  channel: number;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export interface MidiStateSnapshot {
  supported: boolean;
  connected: boolean;
  devices: MidiDeviceInfo[];
  selectedDeviceId: string;
  monitorAudio: boolean;
  activeMidis: number[];
  error: string | null;
}

interface WebMidiMessageEventLike {
  data: Uint8Array | null;
}

export type MidiNoteListener = (event: ParsedMidiNoteEvent) => void;
export type MidiStateListener = (snapshot: MidiStateSnapshot) => void;

/**
 * Pure Web MIDI byte parser.
 * - Status 0x90..0x9F with velocity > 0 => noteon
 * - Status 0x80..0x8F OR 0x90..0x9F with velocity === 0 => noteoff
 * - Ignores System Realtime (0xF8 clock, 0xFE active sensing), SysEx, CC, Pitch Bend, etc.
 */
export function parseMidiMessage(
  data: Uint8Array | ArrayLike<number> | null | undefined
): ParsedMidiNoteEvent | null {
  if (!data || data.length < 2) return null;
  const status = data[0];
  if (typeof status !== 'number' || status < 0x80 || status >= 0xf0) {
    return null;
  }

  const command = status & 0xf0;
  const channel = status & 0x0f;
  if (command !== 0x80 && command !== 0x90) {
    return null;
  }
  if (data.length < 3) return null;

  const midi = data[1];
  const velocity = data[2];
  if (
    typeof midi !== 'number' ||
    typeof velocity !== 'number' ||
    midi < 0 ||
    midi > 127 ||
    velocity < 0 ||
    velocity > 127
  ) {
    return null;
  }

  if (command === 0x90 && velocity > 0) {
    return { type: 'noteon', midi, velocity, channel };
  }
  return {
    type: 'noteoff',
    midi,
    velocity: command === 0x90 ? 0 : velocity,
    channel,
  };
}

export class MidiInputManager {
  private access: MIDIAccess | null = null;
  private connected = false;
  private selectedDeviceId = 'all';
  private monitorAudio = false;
  private error: string | null = null;
  private activeMidis = new Set<number>();
  private boundInputs = new Map<string, MIDIInput>();
  private noteListeners = new Set<MidiNoteListener>();
  private stateListeners = new Set<MidiStateListener>();

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  isSupported(): boolean {
    return MidiInputManager.isSupported();
  }

  getSnapshot(): MidiStateSnapshot {
    return {
      supported: this.isSupported(),
      connected: this.connected,
      devices: this.getDevices(),
      selectedDeviceId: this.selectedDeviceId,
      monitorAudio: this.monitorAudio,
      activeMidis: Array.from(this.activeMidis).sort((a, b) => a - b),
      error: this.error,
    };
  }

  getDevices(): MidiDeviceInfo[] {
    if (!this.access) return [];
    const list: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      if (input.state === 'disconnected') return;
      list.push({
        id: input.id,
        name: (input.name && input.name.trim()) || 'MIDI 输入设备',
        manufacturer: (input.manufacturer && input.manufacturer.trim()) || '',
        state: input.state ?? 'connected',
      });
    });
    return list;
  }

  isConnected(): boolean {
    return this.connected;
  }

  getMonitorAudio(): boolean {
    return this.monitorAudio;
  }

  setMonitorAudio(enabled: boolean): void {
    if (this.monitorAudio === enabled) return;
    this.monitorAudio = enabled;
    this.emitState();
  }

  setSelectedDevice(deviceId: string): void {
    this.selectedDeviceId = deviceId || 'all';
    this.activeMidis.clear();
    if (this.connected && this.access) {
      this.rebindInputs();
    }
    this.emitState();
  }

  subscribeNote(cb: MidiNoteListener): () => void {
    this.noteListeners.add(cb);
    return () => {
      this.noteListeners.delete(cb);
    };
  }

  subscribeState(cb: MidiStateListener): () => void {
    this.stateListeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  async connect(): Promise<{ ok: true; devices: MidiDeviceInfo[] } | { ok: false; error: string }> {
    if (!this.isSupported()) {
      const msg = '当前浏览器不支持 Web MIDI API（请使用桌面版 Chrome / Edge / Opera）';
      this.error = msg;
      this.emitState();
      return { ok: false, error: msg };
    }

    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      this.detachAllInputs();
      if (this.access) {
        this.access.onstatechange = null;
      }
      this.access = access;
      this.connected = true;
      this.error = null;
      this.activeMidis.clear();

      access.onstatechange = () => {
        if (!this.connected) return;
        const availableIds = new Set(this.getDevices().map((d) => d.id));
        if (this.selectedDeviceId !== 'all' && !availableIds.has(this.selectedDeviceId)) {
          this.selectedDeviceId = 'all';
          this.activeMidis.clear();
        }
        this.rebindInputs();
        this.emitState();
      };

      this.rebindInputs();
      this.emitState();
      return { ok: true, devices: this.getDevices() };
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      let msg = '无法连接 MIDI 设备，请检查浏览器 MIDI 权限与 USB 连接';
      if (errName === 'SecurityError' || errName === 'NotAllowedError') {
        msg = 'Web MIDI 权限被拒绝，请在浏览器地址栏允许 MIDI 设备访问后重试';
      }
      this.connected = false;
      this.error = msg;
      this.emitState();
      return { ok: false, error: msg };
    }
  }

  disconnect(): void {
    this.detachAllInputs();
    if (this.access) {
      this.access.onstatechange = null;
      this.access = null;
    }
    this.connected = false;
    this.error = null;
    this.activeMidis.clear();
    this.emitState();
  }

  private detachAllInputs(): void {
    this.boundInputs.forEach((input) => {
      input.onmidimessage = null;
    });
    this.boundInputs.clear();
  }

  private rebindInputs(): void {
    this.detachAllInputs();
    if (!this.access) return;

    this.access.inputs.forEach((input) => {
      if (input.state === 'disconnected') return;
      if (this.selectedDeviceId !== 'all' && input.id !== this.selectedDeviceId) return;
      input.onmidimessage = (ev) => this.handleMidiMessage(ev);
      this.boundInputs.set(input.id, input);
    });
  }

  private handleMidiMessage(ev: WebMidiMessageEventLike): void {
    const parsed = parseMidiMessage(ev.data);
    if (!parsed) return;

    if (parsed.type === 'noteon') {
      this.activeMidis.add(parsed.midi);
      if (this.monitorAudio) {
        const vel = Math.max(0.22, Math.min(1, parsed.velocity / 127));
        audioEngine.playPiano(parsed.midi, 0.55, vel);
      }
    } else {
      this.activeMidis.delete(parsed.midi);
    }

    this.noteListeners.forEach((cb) => cb(parsed));
    this.emitState();
  }

  private emitState(): void {
    const snap = this.getSnapshot();
    this.stateListeners.forEach((cb) => cb(snap));
  }
}
