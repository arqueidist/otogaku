import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNoteLabel, KeyId, midiToNoteName, normalizePc, NoteLabelMode } from '../../theory';
import { audioEngine } from '../../audio/engine';

export interface PianoKeyboardProps {
  startOctave?: number;
  octaves?: 1 | 2;
  allowOctaveShift?: boolean;
  activeMidis?: number[];
  scaleMidis?: number[];
  chordMidis?: number[];
  targetMidis?: number[];
  labelMode?: NoteLabelMode;
  keyId?: KeyId;
  playSound?: boolean;
  enableQwerty?: boolean;
  showQwertyHints?: boolean;
  onNoteDown?: (midi: number) => void;
  onNoteUp?: (midi: number) => void;
  className?: string;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_AFTER_WHITE: Record<number, number> = {
  0: 1, // C#
  2: 3, // D#
  5: 6, // F#
  7: 8, // G#
  9: 10, // A#
};

const QWERTY_OFFSETS: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  o: 13,
  l: 14,
};

const OFFSET_TO_QWERTY: Record<number, string> = Object.fromEntries(
  Object.entries(QWERTY_OFFSETS).map(([k, v]) => [v, k.toUpperCase()])
);

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  startOctave = 4,
  octaves = 1,
  allowOctaveShift = true,
  activeMidis = [],
  scaleMidis = [],
  chordMidis = [],
  targetMidis = [],
  labelMode = 'cde',
  keyId = 'C',
  playSound = true,
  enableQwerty = false,
  showQwertyHints = true,
  onNoteDown,
  onNoteUp,
  className = '',
}) => {
  const [octave, setOctave] = useState(startOctave);
  const [pressed, setPressed] = useState<Set<number>>(new Set());

  useEffect(() => {
    setOctave(startOctave);
  }, [startOctave]);

  const baseMidi = (octave + 1) * 12;

  const whiteKeys = useMemo(() => {
    const keys: number[] = [];
    for (let o = 0; o < octaves; o += 1) {
      for (const offset of WHITE_OFFSETS) {
        keys.push(baseMidi + o * 12 + offset);
      }
    }
    // Include top C so a 1-octave keyboard spans a full C..C scale cleanly
    keys.push(baseMidi + octaves * 12);
    return keys;
  }, [baseMidi, octaves]);

  const activeSet = useMemo(() => new Set(activeMidis), [activeMidis]);
  const scalePcSet = useMemo(() => new Set(scaleMidis.map(normalizePc)), [scaleMidis]);
  const chordPcSet = useMemo(() => new Set(chordMidis.map(normalizePc)), [chordMidis]);
  const targetSet = useMemo(() => new Set(targetMidis), [targetMidis]);

  const onNoteDownRef = useRef(onNoteDown);
  const onNoteUpRef = useRef(onNoteUp);
  onNoteDownRef.current = onNoteDown;
  onNoteUpRef.current = onNoteUp;

  const triggerDown = useCallback((midi: number) => {
    setPressed((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });
    if (playSound) {
      audioEngine.playPiano(midi);
    }
    onNoteDownRef.current?.(midi);
  }, [playSound]);

  const triggerUp = useCallback((midi: number) => {
    setPressed((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
    onNoteUpRef.current?.(midi);
  }, []);

  useEffect(() => {
    if (!enableQwerty) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const offset = QWERTY_OFFSETS[e.key.toLowerCase()];
      if (offset !== undefined) {
        triggerDown(baseMidi + offset);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const offset = QWERTY_OFFSETS[e.key.toLowerCase()];
      if (offset !== undefined) {
        triggerUp(baseMidi + offset);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [enableQwerty, baseMidi, triggerDown, triggerUp]);

  const whiteCount = whiteKeys.length;

  return (
    <div className={`w-full ${className}`}>
      {allowOctaveShift && (
        <div className="mb-2 flex items-center justify-between px-0.5 text-xs text-[#5A6475]">
          <div className="flex items-center gap-2">
            <span className="font-medium tabular-nums">
              钢琴键盘 · {midiToNoteName(whiteKeys[0])} – {midiToNoteName(whiteKeys[whiteKeys.length - 1])}
            </span>
            {enableQwerty && showQwertyHints && (
              <span className="hidden rounded-md border border-[#E3E7F0] bg-[#F5F6FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#5A6475] md:inline">
                键盘 A–L 可直弹
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setOctave((o) => Math.max(2, o - 1))}
              disabled={octave <= 2}
              className="inline-flex items-center gap-0.5 rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-medium text-[#141923] hover:bg-[#F5F6FA] disabled:opacity-40"
              aria-label="降低八度"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              八度
            </button>
            <button
              type="button"
              onClick={() => setOctave((o) => Math.min(5, o + 1))}
              disabled={octave >= 5}
              className="inline-flex items-center gap-0.5 rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-medium text-[#141923] hover:bg-[#F5F6FA] disabled:opacity-40"
              aria-label="升高八度"
            >
              八度
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        className="instrument-surface relative flex h-40 w-full overflow-hidden rounded-xl border border-[#CBD3E1] bg-[#1E2430] p-1 shadow-sm sm:h-44"
        role="group"
        aria-label="钢琴键盘"
      >
        {whiteKeys.map((midi, idx) => {
          const pc = normalizePc(midi);
          const isPressed = pressed.has(midi) || activeSet.has(midi);
          const isTarget = targetSet.has(midi);
          const isChord = chordPcSet.has(pc);
          const isScale = scalePcSet.has(pc);
          const label = formatNoteLabel(midi, labelMode, keyId);
          const isMiddleC = midi === 60;

          const blackOffset = idx < whiteCount - 1 ? BLACK_AFTER_WHITE[pc] : undefined;
          const blackMidi = blackOffset !== undefined ? midi + 1 : null;
          const whiteKeyCap =
            enableQwerty && showQwertyHints ? OFFSET_TO_QWERTY[midi - baseMidi] : undefined;
          const blackKeyCap =
            enableQwerty && showQwertyHints && blackMidi !== null
              ? OFFSET_TO_QWERTY[blackMidi - baseMidi]
              : undefined;

          return (
            <div key={midi} className="relative flex-1 min-w-[32px] sm:min-w-[38px]">
              <button
                type="button"
                data-testid={`piano-key-${midi}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerDown(midi);
                }}
                onPointerUp={() => triggerUp(midi)}
                onPointerLeave={() => triggerUp(midi)}
                onPointerCancel={() => triggerUp(midi)}
                className={`relative flex h-full w-full flex-col items-center justify-end rounded-b-lg border-r border-[#D6DCE8] pb-2 transition-transform duration-75 ${
                  isPressed
                    ? 'translate-y-[2px] bg-[#FDE4EE] shadow-inner'
                    : isTarget
                      ? 'bg-[#ECFDF5] ring-2 ring-inset ring-[#10B981]'
                      : isChord
                        ? 'bg-[#FEF6E6]'
                        : 'bg-white hover:bg-[#FAFBFD]'
                }`}
              >
                {whiteKeyCap && (
                  <span
                    aria-hidden="true"
                    className="mb-auto mt-1.5 hidden rounded border border-[#D6DCE8] bg-[#F5F6FA] px-1 py-0.2 text-[9px] font-bold text-[#64748B] md:inline-block"
                  >
                    {whiteKeyCap}
                  </span>
                )}
                {isTarget && (
                  <span className="mb-1 h-2.5 w-2.5 rounded-full bg-[#10B981]" aria-hidden="true" />
                )}
                {!isTarget && isChord && (
                  <span className="mb-1 h-2 w-2 rounded-full bg-[#D98A16]" aria-hidden="true" />
                )}
                {!isTarget && !isChord && isScale && (
                  <span className="mb-1 h-1.5 w-1.5 rounded-full bg-[#2563EB]/60" aria-hidden="true" />
                )}
                {label && (
                  label.includes('/') ? (
                    <span className="flex flex-col items-center leading-tight">
                      <span
                        className={`text-[11px] font-extrabold ${
                          isPressed || isMiddleC ? 'text-[#E63973]' : 'text-[#141923]'
                        }`}
                      >
                        {label.split('/')[0]}
                      </span>
                      <span className="text-[9px] font-semibold text-[#64748B]">
                        {label.split('/')[1]}
                      </span>
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] font-semibold leading-none ${
                        isPressed
                          ? 'text-[#E63973]'
                          : isMiddleC
                            ? 'text-[#E63973]'
                            : 'text-[#4B5565]'
                      }`}
                    >
                      {label}
                    </span>
                  )
                )}
                {isMiddleC && labelMode !== 'both' && (
                  <span className="mt-0.5 text-[9px] font-medium text-[#E63973]/80">C4</span>
                )}
              </button>

              {blackMidi !== null && (
                <button
                  type="button"
                  data-testid={`piano-key-${blackMidi}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerDown(blackMidi);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    triggerUp(blackMidi);
                  }}
                  onPointerLeave={() => triggerUp(blackMidi)}
                  onPointerCancel={() => triggerUp(blackMidi)}
                  className={`absolute top-0 -right-[32%] z-20 flex h-[60%] w-[64%] flex-col items-center justify-end rounded-b-md border border-[#141923] pb-1.5 shadow-md transition-transform duration-75 ${
                    pressed.has(blackMidi) || activeSet.has(blackMidi)
                      ? 'translate-y-[2px] bg-[#E63973] text-white'
                      : targetSet.has(blackMidi)
                        ? 'bg-[#059669] text-white ring-2 ring-[#34D399]'
                        : chordPcSet.has(normalizePc(blackMidi))
                          ? 'bg-[#8F590A] text-[#FEF3C7]'
                          : 'bg-[#1D2432] text-[#CBD5E1] hover:bg-[#2A3346]'
                  }`}
                >
                  {blackKeyCap && (
                    <span
                      aria-hidden="true"
                      className="mb-auto mt-1 hidden rounded bg-white/15 px-1 text-[8px] font-bold text-[#E2E8F0] md:inline-block"
                    >
                      {blackKeyCap}
                    </span>
                  )}
                  {scalePcSet.has(normalizePc(blackMidi)) && !targetSet.has(blackMidi) && (
                    <span className="mb-0.5 h-1.5 w-1.5 rounded-full bg-[#60A5FA]" aria-hidden="true" />
                  )}
                  {labelMode !== 'off' && (
                    <span className="text-[9px] font-semibold leading-none">
                      {formatNoteLabel(blackMidi, labelMode, keyId)}
                    </span>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
