import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MidiDeviceInfo, MidiInputManager, MidiStateSnapshot } from './midiInput';
import {
  MicPitchEngine,
  PitchDetectionResult,
  PitchRangePreset,
} from './pitchDetector';

export interface LiveNoteEvent {
  midi: number;
  source: 'midi' | 'mic';
  velocity: number;
  cents?: number;
  timestamp: number;
}

export interface LiveNoteOffEvent {
  midi: number;
  source: 'midi' | 'mic';
}

export interface LiveInputContextValue {
  // MIDI
  midiSupported: boolean;
  midiConnected: boolean;
  midiDevices: MidiDeviceInfo[];
  selectedMidiDeviceId: string;
  midiMonitorAudio: boolean;
  midiActiveMidis: number[];
  midiError: string | null;
  connectMidi: () => Promise<void>;
  disconnectMidi: () => void;
  selectMidiDevice: (deviceId: string) => void;
  setMidiMonitorAudio: (enabled: boolean) => void;

  // Mic
  micSupported: boolean;
  micActive: boolean;
  micPreset: PitchRangePreset;
  micReading: PitchDetectionResult | null;
  micCurrentMidi: number | null;
  micError: string | null;
  startMic: (presetOverride?: PitchRangePreset) => Promise<void>;
  stopMic: () => void;
  setMicPreset: (preset: PitchRangePreset) => void;

  // Unified
  isAnyInputActive: boolean;
  lastNote: LiveNoteEvent | null;
  liveActiveMidis: number[];
  subscribeNoteOn: (cb: (event: LiveNoteEvent) => void) => () => void;
  subscribeNoteOff: (cb: (event: LiveNoteOffEvent) => void) => () => void;
}

const noop = () => {};
const asyncNoop = async () => {};

const DEFAULT_LIVE_INPUT_CONTEXT: LiveInputContextValue = {
  midiSupported: false,
  midiConnected: false,
  midiDevices: [],
  selectedMidiDeviceId: 'all',
  midiMonitorAudio: false,
  midiActiveMidis: [],
  midiError: null,
  connectMidi: asyncNoop,
  disconnectMidi: noop,
  selectMidiDevice: noop,
  setMidiMonitorAudio: noop,

  micSupported: false,
  micActive: false,
  micPreset: 'bass',
  micReading: null,
  micCurrentMidi: null,
  micError: null,
  startMic: asyncNoop,
  stopMic: noop,
  setMicPreset: noop,

  isAnyInputActive: false,
  lastNote: null,
  liveActiveMidis: [],
  subscribeNoteOn: () => noop,
  subscribeNoteOff: () => noop,
};

const LiveInputContext = createContext<LiveInputContextValue>(DEFAULT_LIVE_INPUT_CONTEXT);

export const LiveInputProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const midiManagerRef = useRef<MidiInputManager | null>(null);
  const micEngineRef = useRef<MicPitchEngine | null>(null);

  if (!midiManagerRef.current) {
    midiManagerRef.current = new MidiInputManager();
  }
  if (!micEngineRef.current) {
    micEngineRef.current = new MicPitchEngine();
  }

  const [midiState, setMidiState] = useState<MidiStateSnapshot>(() =>
    midiManagerRef.current!.getSnapshot()
  );

  const [micActive, setMicActive] = useState(false);
  const [micPreset, setMicPresetState] = useState<PitchRangePreset>('bass');
  const [micReading, setMicReading] = useState<PitchDetectionResult | null>(null);
  const [micCurrentMidi, setMicCurrentMidi] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [lastNote, setLastNote] = useState<LiveNoteEvent | null>(null);

  const noteOnListenersRef = useRef(new Set<(event: LiveNoteEvent) => void>());
  const noteOffListenersRef = useRef(new Set<(event: LiveNoteOffEvent) => void>());
  const lastUiReadingPushRef = useRef(0);
  const prevMicMidiRef = useRef<number | null>(null);

  const emitNoteOn = useCallback((event: LiveNoteEvent) => {
    setLastNote(event);
    noteOnListenersRef.current.forEach((cb) => cb(event));
  }, []);

  const emitNoteOff = useCallback((event: LiveNoteOffEvent) => {
    noteOffListenersRef.current.forEach((cb) => cb(event));
  }, []);

  useEffect(() => {
    const manager = midiManagerRef.current!;
    const mic = micEngineRef.current!;

    const unsubState = manager.subscribeState((snap) => {
      setMidiState(snap);
    });
    const unsubNote = manager.subscribeNote((ev) => {
      if (ev.type === 'noteon') {
        emitNoteOn({
          midi: ev.midi,
          source: 'midi',
          velocity: ev.velocity,
          timestamp: Date.now(),
        });
      } else {
        emitNoteOff({ midi: ev.midi, source: 'midi' });
      }
    });

    return () => {
      unsubState();
      unsubNote();
      manager.disconnect();
      mic.stop();
    };
  }, [emitNoteOn, emitNoteOff]);

  const connectMidi = useCallback(async () => {
    await midiManagerRef.current!.connect();
  }, []);

  const disconnectMidi = useCallback(() => {
    midiManagerRef.current!.disconnect();
  }, []);

  const selectMidiDevice = useCallback((deviceId: string) => {
    midiManagerRef.current!.setSelectedDevice(deviceId);
  }, []);

  const setMidiMonitorAudio = useCallback((enabled: boolean) => {
    midiManagerRef.current!.setMonitorAudio(enabled);
  }, []);

  const stopMic = useCallback(() => {
    const prevMidi = prevMicMidiRef.current;
    micEngineRef.current!.stop();
    prevMicMidiRef.current = null;
    setMicActive(false);
    setMicReading(null);
    setMicCurrentMidi(null);
    if (prevMidi !== null) {
      emitNoteOff({ midi: prevMidi, source: 'mic' });
    }
  }, [emitNoteOff]);

  const startMic = useCallback(
    async (presetOverride?: PitchRangePreset) => {
      const targetPreset = presetOverride ?? micPreset;
      if (presetOverride) {
        setMicPresetState(presetOverride);
      }
      setMicError(null);
      const res = await micEngineRef.current!.start({
        preset: targetPreset,
        onReading: (reading, currentMidi) => {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (currentMidi !== prevMicMidiRef.current) {
            if (prevMicMidiRef.current !== null && currentMidi === null) {
              emitNoteOff({ midi: prevMicMidiRef.current, source: 'mic' });
            }
            prevMicMidiRef.current = currentMidi;
            setMicCurrentMidi(currentMidi);
          }
          // Throttle tuner bar updates (~20fps) to keep React rendering smooth
          if (now - lastUiReadingPushRef.current >= 48 || reading === null) {
            lastUiReadingPushRef.current = now;
            setMicReading(reading);
          }
        },
        onNoteDetected: (midi, reading) => {
          emitNoteOn({
            midi,
            source: 'mic',
            velocity: Math.min(127, Math.max(40, Math.round(reading.rms * 650))),
            cents: reading.cents,
            timestamp: Date.now(),
          });
        },
      });
      if (res.ok) {
        setMicActive(true);
        setMicError(null);
      } else {
        setMicActive(false);
        setMicError(res.error);
      }
    },
    [emitNoteOff, emitNoteOn, micPreset]
  );

  const setMicPreset = useCallback((preset: PitchRangePreset) => {
    setMicPresetState(preset);
    micEngineRef.current!.setPreset(preset);
  }, []);

  const subscribeNoteOn = useCallback((cb: (event: LiveNoteEvent) => void) => {
    noteOnListenersRef.current.add(cb);
    return () => {
      noteOnListenersRef.current.delete(cb);
    };
  }, []);

  const subscribeNoteOff = useCallback((cb: (event: LiveNoteOffEvent) => void) => {
    noteOffListenersRef.current.add(cb);
    return () => {
      noteOffListenersRef.current.delete(cb);
    };
  }, []);

  const liveActiveMidis = useMemo(() => {
    if (micCurrentMidi === null) return midiState.activeMidis;
    if (midiState.activeMidis.includes(micCurrentMidi)) return midiState.activeMidis;
    return [...midiState.activeMidis, micCurrentMidi].sort((a, b) => a - b);
  }, [midiState.activeMidis, micCurrentMidi]);

  const value = useMemo<LiveInputContextValue>(
    () => ({
      midiSupported: midiState.supported,
      midiConnected: midiState.connected,
      midiDevices: midiState.devices,
      selectedMidiDeviceId: midiState.selectedDeviceId,
      midiMonitorAudio: midiState.monitorAudio,
      midiActiveMidis: midiState.activeMidis,
      midiError: midiState.error,
      connectMidi,
      disconnectMidi,
      selectMidiDevice,
      setMidiMonitorAudio,

      micSupported: MicPitchEngine.isSupported(),
      micActive,
      micPreset,
      micReading,
      micCurrentMidi,
      micError,
      startMic,
      stopMic,
      setMicPreset,

      isAnyInputActive: midiState.connected || micActive,
      lastNote,
      liveActiveMidis,
      subscribeNoteOn,
      subscribeNoteOff,
    }),
    [
      midiState,
      connectMidi,
      disconnectMidi,
      selectMidiDevice,
      setMidiMonitorAudio,
      micActive,
      micPreset,
      micReading,
      micCurrentMidi,
      micError,
      startMic,
      stopMic,
      setMicPreset,
      lastNote,
      liveActiveMidis,
      subscribeNoteOn,
      subscribeNoteOff,
    ]
  );

  return <LiveInputContext.Provider value={value}>{children}</LiveInputContext.Provider>;
};

export function useLiveInput(): LiveInputContextValue {
  return useContext(LiveInputContext);
}
