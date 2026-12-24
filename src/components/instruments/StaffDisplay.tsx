import React, { useEffect, useRef, useState } from 'react';
import {
  Accidental,
  Formatter,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  Voice,
} from 'vexflow';
import { naturalMidi, KeyId, midiToVexKey, soundingBassToWrittenMidi } from '../../theory';

export interface StaffDisplayProps {
  clef: 'treble' | 'bass' | 'grand';
  spellings?: Record<number,string>;
  midis: number[];
  bassMidis?: number[];
  keyId?: KeyId | 'F#';
  preferFlats?: boolean;
  bass8vb?: boolean;
  highlightMidis?: number[];
  compact?: boolean;
  caption?: string;
  className?: string;
}

export function resolveStaffNotes(
  clef: 'treble' | 'bass' | 'grand',
  midis: number[],
  bassMidis?: number[]
): { treble: number[]; bass: number[] } {
  if (clef === 'treble') return { treble: midis, bass: [] };
  if (clef === 'bass') return { treble: [], bass: bassMidis !== undefined ? bassMidis : midis };
  // Grand staff: only auto-split around C4 (60) when bassMidis is omitted
  if (bassMidis !== undefined) {
    return { treble: midis, bass: bassMidis };
  }
  return {
    treble: midis.filter((m) => m >= 60),
    bass: midis.filter((m) => m < 60),
  };
}

export const StaffDisplay: React.FC<StaffDisplayProps> = ({
  clef,
  spellings,
  midis,
  bassMidis,
  keyId = 'C',
  preferFlats,
  bass8vb = false,
  highlightMidis = [],
  compact = false,
  caption,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    let timer: number | null = null;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? host.clientWidth);
      if (next <= 0) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setMeasuredWidth((prev) => (prev === next ? prev : next));
      }, 100);
    });
    observer.observe(host);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = '';

    try {
      const width = Math.max(260, Math.min(460, measuredWidth || host.clientWidth || 320));
      const height = clef === 'grand' ? (compact ? 190 : 208) : compact ? 108 : 122;

      const renderer = new Renderer(host, Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();
      ctx.setFont('sans-serif', 10);

      const staveX = 16;
      const staveWidth = width - 32;
      const highlightSet = new Set(highlightMidis);

      const renderNotesOnStave = (
        stave: Stave,
        staveClef: 'treble' | 'bass',
        noteMidis: number[]
      ) => {
        if (noteMidis.length === 0) return;
        const sorted = [...noteMidis].sort((a, b) => a - b);
        const mapped = sorted.map((raw) => {
          const written = staveClef === 'bass' && bass8vb ? soundingBassToWrittenMidi(raw) : raw;
          const name = spellings?.[raw];
          if (name) {
            const octave = (written - naturalMidi(name)) / 12 - 1;
            return { raw, written, vex: {key: name.toLowerCase() + '/' + octave} };
          }
          return { raw, written, vex: midiToVexKey(written, keyId, preferFlats) };
        });

        const staveNote = new StaveNote({
          clef: staveClef,
          keys: mapped.map((m) => m.vex.key),
          duration: 'w',
        });

        mapped.forEach((m, index) => {
          if (highlightSet.has(m.raw) || highlightSet.has(m.written)) {
            staveNote.setKeyStyle(index, { fillStyle: '#E63973', strokeStyle: '#E63973' });
          } else {
            staveNote.setKeyStyle(index, { fillStyle: '#141923', strokeStyle: '#141923' });
          }
        });

        const voice = new Voice({ num_beats: 4, beat_value: 4 });
        voice.setStrict(false);
        voice.addTickables([staveNote]);
        Accidental.applyAccidentals([voice], keyId);

        new Formatter().joinVoices([voice]).format([voice], Math.max(120, staveWidth - 95));
        voice.draw(ctx, stave);
      };

      const resolved = resolveStaffNotes(clef, midis, bassMidis);

      if (clef === 'grand') {
        const trebleStave = new Stave(staveX, 6, staveWidth);
        trebleStave.addClef('treble').addKeySignature(keyId).setContext(ctx).draw();

        const bassStave = new Stave(staveX, 82, staveWidth);
        bassStave.addClef('bass').addKeySignature(keyId).setContext(ctx).draw();

        const brace = new StaveConnector(trebleStave, bassStave);
        brace.setType(StaveConnector.type.BRACE).setContext(ctx).draw();
        const lineLeft = new StaveConnector(trebleStave, bassStave);
        lineLeft.setType(StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw();

        renderNotesOnStave(trebleStave, 'treble', resolved.treble);
        renderNotesOnStave(bassStave, 'bass', resolved.bass);
      } else {
        const singleStave = new Stave(staveX, 8, staveWidth);
        singleStave.addClef(clef).addKeySignature(keyId).setContext(ctx).draw();
        renderNotesOnStave(singleStave, clef, clef === 'bass' ? resolved.bass : resolved.treble);
      }
    } catch {
      // Safe fallback in headless/test DOM environments where SVG metrics may be absent
      host.innerHTML = `<div class="py-6 text-center text-xs text-[#5A6475]">五线谱视图 (${clef})</div>`;
    }
  }, [clef, spellings, midis, bassMidis, keyId, preferFlats, bass8vb, highlightMidis, compact, measuredWidth]);

  return (
    <div
      className={`staff-paper rounded-2xl border border-[#E3E7F0] px-2.5 py-2 shadow-xs ${className}`}
    >
      {caption && (
        <div className="mb-0.5 flex items-center justify-between px-2 text-[11px] font-medium text-[#525E75]">
          <span>{caption}</span>
          {bass8vb && clef !== 'treble' && (
            <span className="rounded bg-[#EFF4FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
              贝斯低音谱 8vb 记谱
            </span>
          )}
        </div>
      )}
      <div ref={hostRef} className="flex w-full items-center justify-center overflow-hidden" />
    </div>
  );
};
