import React, { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import {
  BASS_STRINGS,
  formatNoteLabel,
  getBassMidi,
  KeyId,
  normalizePc,
  NoteLabelMode,
} from '../../theory';
import { audioEngine } from '../../audio/engine';

export interface BassFretboardProps {
  activeMidis?: number[];
  scaleMidis?: number[];
  chordMidis?: number[];
  targetMidis?: number[];
  initialWindow?: '0-5' | '5-9' | '8-12' | 'all';
  noteLabels?: Record<number, string>;
  labelMode?: NoteLabelMode;
  keyId?: KeyId;
  flipStrings?: boolean;
  onToggleFlip?: () => void;
  playSound?: boolean;
  onNoteDown?: (midi: number) => void;
  className?: string;
}

const FRET_WINDOWS = [
  { id: '0-5', label: '0–5 品', frets: [1, 2, 3, 4, 5] },
  { id: '5-9', label: '5–9 品', frets: [5, 6, 7, 8, 9] },
  { id: '8-12', label: '8–12 品', frets: [8, 9, 10, 11, 12] },
  { id: 'all', label: '全 12 品', frets: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
] as const;

const SINGLE_DOT_FRETS = new Set([3, 5, 7, 9]);

export const BassFretboard: React.FC<BassFretboardProps> = ({
  activeMidis = [],
  scaleMidis = [],
  chordMidis = [],
  targetMidis = [],
  initialWindow = '0-5',
  noteLabels,
  labelMode = 'cde',
  keyId = 'C',
  flipStrings = false,
  onToggleFlip,
  playSound = true,
  onNoteDown,
  className = '',
}) => {
  const [windowId, setWindowId] = useState<(typeof FRET_WINDOWS)[number]['id']>(initialWindow);
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const visibleFrets = useMemo(() => {
    return FRET_WINDOWS.find((w) => w.id === windowId)?.frets ?? [1, 2, 3, 4, 5];
  }, [windowId]);

  // Default: standard TAB / pitch-up orientation (G string top -> E string bottom)
  const orderedStrings = useMemo(() => {
    const list = [...BASS_STRINGS];
    return flipStrings ? list : list.reverse();
  }, [flipStrings]);

  const activeSet = useMemo(() => new Set(activeMidis), [activeMidis]);
  const activePcSet = useMemo(() => new Set(activeMidis.map(normalizePc)), [activeMidis]);
  const scalePcSet = useMemo(() => new Set(scaleMidis.map(normalizePc)), [scaleMidis]);
  const chordPcSet = useMemo(() => new Set(chordMidis.map(normalizePc)), [chordMidis]);
  const targetSet = useMemo(() => new Set(targetMidis), [targetMidis]);

  const triggerFret = (stringIndex: 0 | 1 | 2 | 3, fret: number) => {
    const midi = getBassMidi(stringIndex, fret);
    const id = `${stringIndex}-${fret}`;
    setPressedKey(id);
    window.setTimeout(() => {
      setPressedKey((curr) => (curr === id ? null : curr));
    }, 220);
    if (playSound) {
      audioEngine.playBass(midi);
    }
    onNoteDown?.(midi);
  };

  return (
    <div className={`w-full ${className}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6475]">
        <div className="flex items-center gap-1.5">
          <span className="font-medium text-[#141923]">4 弦电贝斯指板</span>
          <span className="rounded bg-[#EFF4FF] px-1.5 py-0.5 text-[11px] font-medium text-[#2563EB]">
            {flipStrings ? '低头视角 (E在上)' : '标准TAB (G在上)'}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {FRET_WINDOWS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWindowId(w.id)}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                windowId === w.id
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E3E7F0] bg-white text-[#5A6475] hover:bg-[#F5F6FA]'
              } ${w.id === 'all' ? 'hidden sm:inline-flex' : ''}`}
            >
              {w.label}
            </button>
          ))}
          {onToggleFlip && (
            <button
              type="button"
              onClick={onToggleFlip}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-[11px] font-medium text-[#141923] hover:bg-[#F5F6FA]"
              title="翻转弦序视角"
            >
              <ArrowUpDown className="h-3 w-3" />
              翻转
            </button>
          )}
        </div>
      </div>

      <div
        className="instrument-surface overflow-hidden rounded-xl border border-[#45312D] bg-gradient-to-b from-[#33221F] to-[#261816] shadow-sm"
        role="group"
        aria-label="4弦贝斯指板"
      >
        {/* Fret number header */}
        <div className="flex border-b border-[#4A3531] bg-[#1F1412] text-[10px] font-semibold text-[#C8B9A6] tabular-nums">
          <div className="w-12 shrink-0 border-r-4 border-[#E9DEC9] py-1 text-center">0品</div>
          {visibleFrets.map((fret) => (
            <div key={fret} className="flex-1 py-1 text-center">
              {fret}
              {SINGLE_DOT_FRETS.has(fret) && (
                <span className="ml-0.5 inline-block h-1 w-1 rounded-full bg-[#E9DEC9]" />
              )}
              {fret === 12 && (
                <span className="ml-0.5 inline-block h-1 w-1 rounded-full bg-[#E69B19]" />
              )}
            </div>
          ))}
        </div>

        {/* 4 Strings */}
        <div className="divide-y divide-[#422E2A]/60">
          {orderedStrings.map((str) => (
            <div
              key={str.name}
              data-bass-string={str.name}
              className="relative flex h-11 items-center"
            >
              {/* Metallic string wire running horizontally */}
              <div
                className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 bg-gradient-to-b from-[#E5E7EB] via-[#9CA3AF] to-[#6B7280] opacity-75"
                style={{ height: `${str.gaugePx}px` }}
              />

              {/* Open string nut (fret 0) */}
              {(() => {
                const midi = getBassMidi(str.index, 0);
                const isPressed = pressedKey === `${str.index}-0` || activeSet.has(midi);
                const isTarget = targetSet.has(midi);
                const isChord = chordPcSet.has(normalizePc(midi));
                const isScale = scalePcSet.has(normalizePc(midi));
                const label = (noteLabels?.[normalizePc(midi)] ?? formatNoteLabel(midi, labelMode, keyId)) || str.name;
                return (
                  <button
                    type="button"
                    data-testid={`bass-fret-${str.index}-0`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      triggerFret(str.index, 0);
                    }}
                    className="relative z-10 flex h-full w-12 shrink-0 items-center justify-center border-r-4 border-[#E9DEC9] bg-[#221614]/85"
                  >
                    <span
                      className={`flex h-8 w-10 flex-col items-center justify-center rounded-md text-[11px] font-bold leading-none transition ${
                        isPressed
                          ? 'scale-95 bg-[#E63973] text-white shadow'
                          : isTarget
                            ? 'bg-[#10B981] text-white ring-2 ring-[#6EE7B7]'
                            : isChord
                              ? 'bg-[#D98A16] text-white'
                              : isScale
                                ? 'bg-[#2563EB]/85 text-white'
                                : 'bg-[#3D2B27] text-[#F3EAE0]'
                      }`}
                    >
                      {label.includes('/') ? (
                        <>
                          <span>{label.split('/')[0]}</span>
                          <span className="mt-0.5 text-[8px] font-medium opacity-80">{label.split('/')[1]}</span>
                        </>
                      ) : (
                        label
                      )}
                    </span>
                  </button>
                );
              })()}

              {/* Fretted positions */}
              {visibleFrets.map((fret) => {
                const midi = getBassMidi(str.index, fret);
                const pc = normalizePc(midi);
                const isPressed = pressedKey === `${str.index}-${fret}` || activeSet.has(midi);
                const isActivePc = activePcSet.has(pc) && activeSet.size > 0;
                const isTarget = targetSet.has(midi);
                const isChord = chordPcSet.has(pc);
                const isScale = scalePcSet.has(pc);
                const label = (noteLabels?.[normalizePc(midi)] ?? formatNoteLabel(midi, labelMode, keyId));

                return (
                  <button
                    key={fret}
                    type="button"
                    data-testid={`bass-fret-${str.index}-${fret}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      triggerFret(str.index, fret);
                    }}
                    className="relative z-10 flex h-full flex-1 items-center justify-center border-r border-[#8E96A4]/45 active:bg-white/10"
                  >
                    {(isPressed || isTarget || isChord || isScale || isActivePc) && (
                      <span
                        className={`flex h-8 min-w-[30px] flex-col items-center justify-center rounded-full px-1.5 text-[10px] font-bold leading-none shadow transition ${
                          isPressed
                            ? 'scale-105 bg-[#E63973] text-white'
                            : isTarget
                              ? 'bg-[#10B981] text-white ring-2 ring-[#A7F3D0]'
                              : isChord
                                ? 'bg-[#D98A16] text-white'
                                : isActivePc
                                  ? 'bg-[#E63973]/75 text-white'
                                  : 'bg-[#2563EB]/85 text-white'
                        }`}
                      >
                        {label.includes('/') ? (
                          <>
                            <span>{label.split('/')[0]}</span>
                            <span className="mt-0.5 text-[8px] font-medium opacity-90">{label.split('/')[1]}</span>
                          </>
                        ) : (
                          label || '●'
                        )}
                      </span>
                    )}
                    {!isPressed && !isTarget && !isChord && !isScale && !isActivePc && label && (
                      <span className="flex flex-col items-center rounded bg-[#1F1412]/75 px-1 py-0.5 text-[9px] font-medium leading-tight text-[#D6C7B5]/80">
                        {label.includes('/') ? (
                          <>
                            <span>{label.split('/')[0]}</span>
                            <span className="text-[7px] opacity-75">{label.split('/')[1]}</span>
                          </>
                        ) : (
                          label
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
