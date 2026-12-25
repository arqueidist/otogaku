import { afterEach, describe, expect, it, vi } from 'vitest';
import { MidiInputManager, parseMidiMessage } from '../midiInput';
import { audioEngine } from '../engine';

describe('parseMidiMessage', () => {
  it('parses Note On across MIDI channels when velocity > 0', () => {
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 100]))).toEqual({
      type: 'noteon',
      midi: 60,
      velocity: 100,
      channel: 0,
    });
    expect(parseMidiMessage(new Uint8Array([0x95, 40, 1]))).toEqual({
      type: 'noteon',
      midi: 40,
      velocity: 1,
      channel: 5,
    });
    expect(parseMidiMessage(new Uint8Array([0x9f, 127, 127]))).toEqual({
      type: 'noteon',
      midi: 127,
      velocity: 127,
      channel: 15,
    });
  });

  it('parses Note Off (0x80..0x8F) and Note On with velocity 0 as noteoff', () => {
    expect(parseMidiMessage(new Uint8Array([0x80, 60, 64]))).toEqual({
      type: 'noteoff',
      midi: 60,
      velocity: 64,
      channel: 0,
    });
    expect(parseMidiMessage(new Uint8Array([0x8a, 45, 0]))).toEqual({
      type: 'noteoff',
      midi: 45,
      velocity: 0,
      channel: 10,
    });
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 0]))).toEqual({
      type: 'noteoff',
      midi: 60,
      velocity: 0,
      channel: 0,
    });
    expect(parseMidiMessage(new Uint8Array([0x93, 28, 0]))).toEqual({
      type: 'noteoff',
      midi: 28,
      velocity: 0,
      channel: 3,
    });
  });

  it('safely ignores clock, active sensing, CC, pitch bend, SysEx, and malformed payloads', () => {
    expect(parseMidiMessage(new Uint8Array([0xf8]))).toBeNull(); // Timing clock
    expect(parseMidiMessage(new Uint8Array([0xfe]))).toBeNull(); // Active sensing
    expect(parseMidiMessage(new Uint8Array([0xf0, 0x7e, 0x7f, 0xf7]))).toBeNull(); // SysEx
    expect(parseMidiMessage(new Uint8Array([0xb0, 64, 127]))).toBeNull(); // Sustain pedal CC
    expect(parseMidiMessage(new Uint8Array([0xc0, 5]))).toBeNull(); // Program change
    expect(parseMidiMessage(new Uint8Array([0xe0, 0, 64]))).toBeNull(); // Pitch bend
    expect(parseMidiMessage(new Uint8Array([0xa0, 60, 50]))).toBeNull(); // Poly aftertouch
    expect(parseMidiMessage(new Uint8Array([]))).toBeNull();
    expect(parseMidiMessage(new Uint8Array([0x90, 60]))).toBeNull(); // Truncated
    expect(parseMidiMessage(null)).toBeNull();
    expect(parseMidiMessage(undefined)).toBeNull();
  });
});

describe('MidiInputManager', () => {
  const origRequestMidi = (navigator as Navigator & { requestMIDIAccess?: unknown }).requestMIDIAccess;

  afterEach(() => {
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: origRequestMidi,
      configurable: true,
      writable: true,
    });
    vi.restoreAllMocks();
  });

  it('returns false cleanly for isSupported() when Web MIDI is unavailable', async () => {
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    expect(MidiInputManager.isSupported()).toBe(false);
    const mgr = new MidiInputManager();
    const res = await mgr.connect();
    expect(res.ok).toBe(false);
  });

  it('connects, tracks active notes, filters devices, supports audio monitor, and cleans up on disconnect', async () => {
    type FakeInput = {
      id: string;
      name: string;
      manufacturer: string;
      state: string;
      onmidimessage: ((e: { data: Uint8Array | null }) => void) | null;
    };

    const inputA: FakeInput = {
      id: 'dev-a',
      name: 'FP-30X',
      manufacturer: 'Roland',
      state: 'connected',
      onmidimessage: null,
    };
    const inputB: FakeInput = {
      id: 'dev-b',
      name: 'MPK mini',
      manufacturer: 'Akai',
      state: 'connected',
      onmidimessage: null,
    };

    const inputs = new Map<string, FakeInput>([
      [inputA.id, inputA],
      [inputB.id, inputB],
    ]);
    const fakeAccess = {
      inputs,
      onstatechange: null as (() => void) | null,
    };

    const requestMIDIAccess = vi.fn().mockResolvedValue(fakeAccess);
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      value: requestMIDIAccess,
      configurable: true,
      writable: true,
    });

    const playPianoSpy = vi.spyOn(audioEngine, 'playPiano').mockImplementation(() => {});

    const mgr = new MidiInputManager();
    const events: Array<{ type: string; midi: number }> = [];
    const unsub = mgr.subscribeNote((ev) => events.push({ type: ev.type, midi: ev.midi }));

    const res = await mgr.connect();
    expect(res.ok).toBe(true);
    expect(requestMIDIAccess).toHaveBeenCalledWith({ sysex: false });
    expect(mgr.getDevices()).toHaveLength(2);
    expect(mgr.getMonitorAudio()).toBe(false);

    // Note on with monitor OFF -> emits event & tracks activeMidis, does NOT sound piano
    inputA.onmidimessage?.({ data: new Uint8Array([0x90, 60, 100]) });
    expect(mgr.getSnapshot().activeMidis).toEqual([60]);
    expect(playPianoSpy).not.toHaveBeenCalled();

    // Enable monitor audio -> sounds piano on noteon
    mgr.setMonitorAudio(true);
    inputB.onmidimessage?.({ data: new Uint8Array([0x90, 64, 96]) });
    expect(mgr.getSnapshot().activeMidis).toEqual([60, 64]);
    expect(playPianoSpy).toHaveBeenCalledTimes(1);
    expect(playPianoSpy).toHaveBeenCalledWith(64, 0.55, expect.any(Number));

    // Velocity 0 noteon -> noteoff
    inputA.onmidimessage?.({ data: new Uint8Array([0x90, 60, 0]) });
    expect(mgr.getSnapshot().activeMidis).toEqual([64]);

    // Select specific device -> unbinds other device
    mgr.setSelectedDevice('dev-a');
    expect(inputB.onmidimessage).toBeNull();
    expect(inputA.onmidimessage).not.toBeNull();
    expect(mgr.getSnapshot().activeMidis).toEqual([]);

    // Hot-plug disconnect of selected device resets to 'all'
    inputA.state = 'disconnected';
    fakeAccess.onstatechange?.();
    expect(mgr.getSnapshot().selectedDeviceId).toBe('all');
    expect(mgr.getDevices().map((d) => d.id)).toEqual(['dev-b']);
    expect(inputB.onmidimessage).not.toBeNull();

    // Disconnect cleans up all listeners
    mgr.disconnect();
    expect(inputA.onmidimessage).toBeNull();
    expect(inputB.onmidimessage).toBeNull();
    expect(fakeAccess.onstatechange).toBeNull();
    expect(mgr.isConnected()).toBe(false);
    expect(events).toHaveLength(3);
    unsub();
  });
});
