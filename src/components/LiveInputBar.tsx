import React, { useEffect, useId, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Keyboard,
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLiveInput } from '../audio/LiveInputContext';
import { PITCH_RANGE_PRESETS, PitchRangePreset } from '../audio/pitchDetector';
import { midiToNoteName } from '../theory';

export interface LiveInputBarProps {
  compact?: boolean;
  listeningLabel?: string;
  defaultPreset?: PitchRangePreset;
  className?: string;
}

export const LiveInputBar: React.FC<LiveInputBarProps> = ({
  compact = false,
  listeningLabel,
  defaultPreset,
  className = '',
}) => {
  const {
    midiSupported,
    midiConnected,
    midiDevices,
    selectedMidiDeviceId,
    midiMonitorAudio,
    midiActiveMidis,
    midiError,
    connectMidi,
    disconnectMidi,
    selectMidiDevice,
    setMidiMonitorAudio,

    micSupported,
    micActive,
    micPreset,
    micReading,
    micError,
    startMic,
    stopMic,
    setMicPreset,

    isAnyInputActive,
    lastNote,
  } = useLiveInput();

  const [expanded, setExpanded] = useState(!compact);
  const midiDeviceSelectId = useId();
  const micPresetSelectId = useId();
  const panelId = useId();

  useEffect(() => {
    if (defaultPreset && !micActive) {
      setMicPreset(defaultPreset);
    }
  }, [defaultPreset, micActive, setMicPreset]);

  useEffect(() => {
    if (micActive || midiError || micError) {
      setExpanded(true);
    }
  }, [micActive, midiError, micError]);

  const cents = micReading ? micReading.cents : 0;
  const clampedCents = Math.max(-50, Math.min(50, cents));
  const needlePct = 50 + clampedCents; // 0% (-50c) .. 50% (0c) .. 100% (+50c)
  const inTune = Boolean(micReading && Math.abs(micReading.cents) <= 10);
  const rmsPct = micReading ? Math.min(100, Math.round(micReading.rms * 380)) : 0;

  const liveNotesLabel =
    midiActiveMidis.length > 0
      ? midiActiveMidis.map((m) => midiToNoteName(m)).join(' + ')
      : micReading
        ? `${micReading.noteName} (${micReading.cents >= 0 ? '+' : ''}${micReading.cents}¢)`
        : lastNote && Date.now() - lastNote.timestamp < 2500
          ? midiToNoteName(lastNote.midi)
          : null;

  return (
    <section
      aria-label="外接真乐器与 MIDI 输入控制条"
      className={`rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-2.5 shadow-2xs transition ${className}`}
    >
      {/* Top compact hardware toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* MIDI Connect / Disconnect */}
          <button
            type="button"
            aria-pressed={midiConnected}
            onClick={() => {
              if (midiConnected) {
                disconnectMidi();
              } else {
                void connectMidi();
              }
            }}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
              midiConnected
                ? 'bg-[#2563EB] text-white shadow-2xs'
                : 'border border-[#E3E7F0] bg-white text-[#141923] hover:border-[#2563EB]'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{midiConnected ? `MIDI 已连 (${midiDevices.length})` : '连接 MIDI 键盘'}</span>
          </button>

          {/* Mic Start / Stop */}
          <button
            type="button"
            aria-pressed={micActive}
            onClick={() => {
              if (micActive) {
                stopMic();
              } else {
                void startMic(defaultPreset);
              }
            }}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold transition ${
              micActive
                ? 'bg-[#E63973] text-white shadow-2xs'
                : 'border border-[#E3E7F0] bg-white text-[#141923] hover:border-[#E63973]'
            }`}
          >
            {micActive ? (
              <MicOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{micActive ? '关闭麦克风' : '麦克风收音'}</span>
          </button>

          {/* Active real-time judging pill */}
          {listeningLabel && isAnyInputActive && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-extrabold text-[#059669]"
            >
              <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
              {listeningLabel}
            </span>
          )}

          {/* Live played note pill */}
          {liveNotesLabel && isAnyInputActive && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F6] px-2.5 py-1 text-[11px] font-extrabold text-[#E63973] tabular-nums"
            >
              实弹：{liveNotesLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2 py-1 text-[11px] font-bold text-[#5A6475] hover:text-[#141923]"
        >
          <span>{expanded ? '收起调音/设备' : '调音表与设备'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible Detail Panel */}
      {expanded && (
        <div id={panelId} className="mt-2.5 space-y-2.5 border-t border-[#E3E7F0] pt-2.5">
          {/* Errors */}
          {midiError && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]"
            >
              MIDI 提示：{midiError}
            </div>
          )}
          {micError && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B]"
            >
              麦克风提示：{micError}
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            {/* MIDI Settings Block */}
            <div className="rounded-xl border border-[#E3E7F0] bg-white p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={midiDeviceSelectId}
                  className="text-[11px] font-extrabold text-[#141923]"
                >
                  Web MIDI 设备
                </label>
                <button
                  type="button"
                  aria-pressed={midiMonitorAudio}
                  onClick={() => setMidiMonitorAudio(!midiMonitorAudio)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                    midiMonitorAudio
                      ? 'bg-[#EFF4FF] text-[#2563EB] ring-1 ring-[#BFDBFE]'
                      : 'bg-[#F5F6FA] text-[#5A6475]'
                  }`}
                >
                  {midiMonitorAudio ? (
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-3 w-3" aria-hidden="true" />
                  )}
                  {midiMonitorAudio ? '浏览器发声：开' : '电钢自带音色（监听关）'}
                </button>
              </div>

              <div className="mt-1.5">
                <select
                  id={midiDeviceSelectId}
                  value={selectedMidiDeviceId}
                  disabled={!midiConnected}
                  onChange={(e) => selectMidiDevice(e.target.value)}
                  className="w-full rounded-lg border border-[#E3E7F0] bg-[#FAFBFD] px-2 py-1.5 text-xs font-bold text-[#141923] disabled:opacity-60"
                >
                  <option value="all">
                    {midiConnected
                      ? midiDevices.length > 0
                        ? `全部 MIDI 输入 (${midiDevices.length} 台)`
                        : '已授权（请插上 USB MIDI 设备）'
                      : midiSupported
                        ? '点击「连接 MIDI 键盘」授权'
                        : '当前浏览器不支持 Web MIDI'}
                  </option>
                  {midiDevices.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      {dev.name}
                      {dev.manufacturer ? ` · ${dev.manufacturer}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mic Settings & Chromatic Tuner Block */}
            <div className="rounded-xl border border-[#E3E7F0] bg-white p-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={micPresetSelectId}
                  className="text-[11px] font-extrabold text-[#141923]"
                >
                  麦克风音域预设（仅本机内存处理）
                </label>
                {micActive && (
                  <span className="text-[10px] font-bold text-[#059669]">收音中</span>
                )}
              </div>

              <div className="mt-1.5 flex items-center gap-2">
                <select
                  id={micPresetSelectId}
                  value={micPreset}
                  disabled={!micSupported && !micActive}
                  onChange={(e) => setMicPreset(e.target.value as PitchRangePreset)}
                  className="flex-1 rounded-lg border border-[#E3E7F0] bg-[#FAFBFD] px-2 py-1.5 text-xs font-bold text-[#141923] disabled:opacity-60"
                >
                  {(Object.keys(PITCH_RANGE_PRESETS) as PitchRangePreset[]).map((key) => (
                    <option key={key} value={key}>
                      {PITCH_RANGE_PRESETS[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Live Chromatic Tuner + RMS Meter */}
          <div className="rounded-xl border border-[#E3E7F0] bg-white p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 tabular-nums">
                <span className="font-extrabold text-[#5A6475]">实时调音表</span>
                <span
                  role="status"
                  aria-live="polite"
                  className={`rounded-lg px-2 py-0.5 text-sm font-extrabold ${
                    micReading
                      ? inTune
                        ? 'bg-[#ECFDF5] text-[#059669]'
                        : 'bg-[#FFFBEB] text-[#B45309]'
                      : 'bg-[#F5F6FA] text-[#8E96A4]'
                  }`}
                >
                  {micReading ? micReading.noteName : '--'}
                </span>
                <span className="text-[11px] font-bold text-[#5A6475]">
                  {micReading
                    ? `${micReading.frequency.toFixed(1)} Hz · ${micReading.cents >= 0 ? '+' : ''}${micReading.cents}¢`
                    : micActive
                      ? '请拨响贝斯弦或弹响钢琴…'
                      : '开启麦克风可实时测音高与音准'}
                </span>
              </div>

              {/* RMS Level Meter */}
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#5A6475]">
                <span>电平</span>
                <div
                  className="h-2 w-16 overflow-hidden rounded-full bg-[#E3E7F0]"
                  aria-label="麦克风输入音量电平"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-75 ${
                      rmsPct > 75 ? 'bg-[#E63973]' : 'bg-[#10B981]'
                    }`}
                    style={{ width: `${rmsPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Cents scale (-50¢ .. 0 .. +50¢) */}
            <div className="mt-2">
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                {/* In-tune green center zone (-10c .. +10c => 40%..60%) */}
                <div
                  className="absolute inset-y-0 left-[40%] w-[20%] bg-[#10B981]/25"
                  aria-hidden="true"
                />
                {/* Center 0¢ tick */}
                <div
                  className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-[#059669]"
                  aria-hidden="true"
                />
                {/* Live pitch needle */}
                {micReading && (
                  <div
                    className={`absolute top-0.5 bottom-0.5 w-2.5 -translate-x-1/2 rounded-full transition-[left] duration-75 ${
                      inTune ? 'bg-[#10B981]' : 'bg-[#E63973]'
                    }`}
                    style={{ left: `${needlePct}%` }}
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="mt-1 flex justify-between text-[10px] font-semibold text-[#8E96A4] tabular-nums">
                <span>-50¢ 偏低</span>
                <span className={inTune ? 'font-extrabold text-[#059669]' : ''}>0¢ 准音</span>
                <span>+50¢ 偏高</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
