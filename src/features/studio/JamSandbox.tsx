import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Eye, EyeOff, Play, RotateCcw, Square } from 'lucide-react';
import { functionBadge, EDITABLE_CHORD_TOKENS, JAM_PRESETS, JamPreset } from './presets';
import {
  exploreMode,
  getMajorScaleMidis,
  GROOVE_STYLE_META,
  GrooveStyle,
  KeyId,
  MAJOR_KEYS,
  parseDegreeChord,
} from '../../theory';
import { audioEngine, StemState } from '../../audio/engine';
import { useLiveInput } from '../../audio/LiveInputContext';
import { mapDetectedMidiForBass } from '../../audio/pitchDetector';
import { useAppStore } from '../../store/AppContext';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { BassFretboard } from '../../components/instruments/BassFretboard';
import { StaffDisplay } from '../../components/instruments/StaffDisplay';
import { LiveInputBar } from '../../components/LiveInputBar';

export interface JamSandboxProps {
  onOpenCodex: (codexId: string) => void;
}

export const JamSandbox: React.FC<JamSandboxProps> = ({ onOpenCodex }) => {
  const { progress, updateSettings } = useAppStore();
  const { liveActiveMidis } = useLiveInput();

  const [preset, setPreset] = useState<JamPreset>(JAM_PRESETS[0]);
  const [bars, setBars] = useState<string[]>(JAM_PRESETS[0].bars);
  const [keyId, setKeyId] = useState<KeyId>(JAM_PRESETS[0].defaultKey);
  const [style, setStyle] = useState<GrooveStyle>(JAM_PRESETS[0].style);
  const [bpm, setBpm] = useState<number>(JAM_PRESETS[0].bpm);
  const [stems, setStems] = useState<StemState>({ piano: true, bass: true, drums: true });

  const [isPlaying, setIsPlaying] = useState(false);
  const [activeBarIdx, setActiveBarIdx] = useState(-1);
  const [activeBeatIdx, setActiveBeatIdx] = useState(-1);
  const [editingBarIdx, setEditingBarIdx] = useState<number | null>(null);
  const [copiedProg, setCopiedProg] = useState(false);
  const [mobileInstrument, setMobileInstrument] = useState<'piano' | 'bass'>('piano');
  const [showStaff, setShowStaff] = useState(true);

  const [livePianoMidis, setLivePianoMidis] = useState<number[]>([]);
  const [liveBassMidi, setLiveBassMidi] = useState<number | null>(null);

  const resolvedBars = useMemo(() => bars.map((b) => parseDegreeChord(b, keyId)), [bars, keyId]);
  const currentChord = resolvedBars[activeBarIdx] ?? resolvedBars[0];
  const scaleMidis = useMemo(() => preset.minor
    ? exploreMode(keyId,'harmonic').notes.map(n=>n.midi)
    : getMajorScaleMidis(keyId, 4), [keyId,preset.minor]);

  useEffect(() => {
    const unsubStop = audioEngine.subscribeLoopStop(() => {
      setIsPlaying(false);
      setActiveBarIdx(-1);
      setActiveBeatIdx(-1);
    });
    return () => {
      unsubStop();
      audioEngine.stopLoop();
    };
  }, []);

  const isModifiedFromPreset = useMemo(() => {
    if (bars.length !== preset.bars.length) return true;
    return bars.some((b, i) => b !== preset.bars[i]);
  }, [bars, preset.bars]);

  const applyPreset = (p: JamPreset) => {
    setActiveBarIdx(-1);
    setActiveBeatIdx(-1);
    setLivePianoMidis([]);
    setLiveBassMidi(null);
    setPreset(p);
    setBars([...p.bars]);
    setKeyId(p.defaultKey);
    setStyle(p.style);
    setBpm(p.bpm);
    setEditingBarIdx(null);
    if (isPlaying) {
      audioEngine.updateLoopOptions({
        bars: p.bars,
        keyId: p.defaultKey,
        style: p.style,
        bpm: p.bpm,
      });
    }
  };

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      audioEngine.stopLoop();
      setIsPlaying(false);
      setActiveBarIdx(-1);
      setActiveBeatIdx(-1);
      return;
    }
    setIsPlaying(true);
    void audioEngine.startLoop({
      bars,
      keyId,
      style,
      bpm,
      stems,
      onBarChange: (barIdx, _chord, pianoMidis, bassMidi) => {
        setActiveBarIdx(barIdx);
        setLivePianoMidis(pianoMidis);
        setLiveBassMidi(bassMidi);
      },
      onBeatChange: (_barIdx, beatIdx) => {
        setActiveBeatIdx(beatIdx);
      },
    });
  }, [bars, bpm, isPlaying, keyId, stems, style]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay]);

  const handleCopyProgression = async () => {
    const line = resolvedBars.map((c) => `${c.token}(${c.symbol})`).join(' | ');
    const text = `${preset.title} (${keyId}${preset.minor ? ' 和声小调' : ' 大调'} · ${bpm} BPM)\n${line}`;
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedProg(true);
      window.setTimeout(() => setCopiedProg(false), 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const handleKeyChange = (nextKey: KeyId) => {
    setLivePianoMidis([]);
    setLiveBassMidi(null);
    setKeyId(nextKey);
    if (isPlaying) {
      audioEngine.updateLoopOptions({ bars, keyId: nextKey, style });
    }
  };

  const handleStyleChange = (nextStyle: GrooveStyle) => {
    setStyle(nextStyle);
    if (isPlaying) {
      audioEngine.updateLoopOptions({ bars, keyId, style: nextStyle });
    }
  };

  const handleBpmChange = (nextBpm: number) => {
    setBpm(nextBpm);
    if (isPlaying) {
      audioEngine.updateLoopOptions({ bpm: nextBpm });
    }
  };

  const toggleStem = (k: keyof StemState) => {
    const next = { ...stems, [k]: !stems[k] };
    setStems(next);
    if (isPlaying) {
      audioEngine.updateLoopOptions({ stems: next });
    }
  };

  const replaceBarChord = (idx: number, token: string) => {
    const next = bars.map((b, i) => (i === idx ? token : b));
    setBars(next);
    setEditingBarIdx(null);
    if (isPlaying) {
      audioEngine.updateLoopOptions({ bars: next, keyId, style });
    }
  };

  return (
    <div className="space-y-4">
      {/* Preset Carousel */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#141923]">日系和弦伴奏模板</h2>
            <p className="text-[11px] text-[#5A6475]">点选模板即刻循环伴奏，也可点下方任意小节自由改和弦</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCodex(preset.codexId)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-bold text-[#9A5B06] ring-1 ring-[#F3D9A4]"
          >
            <BookOpen className="h-3 w-3" />
            💡 这是啥？
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {JAM_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`min-w-[155px] shrink-0 rounded-2xl border p-2.5 text-left transition ${
                preset.id === p.id
                  ? 'border-[#E63973] bg-[#FDF2F6]'
                  : 'border-[#E3E7F0] bg-[#F5F6FA] hover:bg-white'
              }`}
            >
              <span className="inline-block rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#E63973]">
                {p.tag}
              </span>
              <div className="mt-1 text-xs font-extrabold text-[#141923]">{p.title}</div>
            </button>
          ))}
        </div>

        <p className="mt-2 text-xs leading-5 text-slate-600">{preset.description}</p>
        {/* Transport + Key + BPM + Stems */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-2xl bg-[#F5F6FA] p-2.5">
          <button
            type="button"
            onClick={togglePlay}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs ${
              isPlaying ? 'bg-[#141923]' : 'bg-[#E63973] hover:bg-[#D12862]'
            }`}
          >
            {isPlaying ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            {isPlaying ? '停止循环' : '播放伴奏'}
          </button>

          <select
            aria-label="选择调性"
            value={keyId}
            onChange={(e) => handleKeyChange(e.target.value as KeyId)}
            className="rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-2 text-xs font-bold text-[#141923]"
          >
            {MAJOR_KEYS.map((k) => (
              <option key={k.id} value={k.id}>
                {preset.minor ? k.id+' 和声小调' : k.label}
              </option>
            ))}
          </select>

          <select
            aria-label="选择节奏律动"
            value={style}
            onChange={(e) => handleStyleChange(e.target.value as GrooveStyle)}
            className="rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-2 text-xs font-bold text-[#141923]"
          >
            {(Object.keys(GROOVE_STYLE_META) as GrooveStyle[]).map((s) => (
              <option key={s} value={s}>
                {GROOVE_STYLE_META[s].label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums">
            <span className="text-[#5A6475]">BPM</span>
            <input
              type="range"
              min={60}
              max={180}
              value={bpm}
              onChange={(e) => handleBpmChange(Number(e.target.value))}
              className="w-20 accent-[#E63973]"
              aria-label="BPM 速度"
            />
            <span className="w-7 text-right">{bpm}</span>
          </div>

          {/* 4-Beat live indicator */}
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5"
            aria-label="四拍节拍指示"
          >
            {[0, 1, 2, 3].map((beat) => {
              const lit = isPlaying && activeBeatIdx === beat;
              return (
                <span
                  key={beat}
                  className={`h-2.5 w-2.5 rounded-full transition ${
                    lit
                      ? beat === 0
                        ? 'scale-110 bg-[#E63973]'
                        : 'scale-110 bg-[#D98A16]'
                      : 'bg-[#E3E7F0]'
                  }`}
                />
              );
            })}
          </div>

          <div className="ml-auto flex items-center gap-1">
            {(['piano', 'bass', 'drums'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleStem(s)}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                  stems[s]
                    ? 'bg-white text-[#141923] ring-1 ring-[#CBD3E1]'
                    : 'bg-transparent text-[#9CA3AF] line-through'
                }`}
              >
                {s === 'piano' ? '钢琴' : s === 'bass' ? '贝斯' : '鼓组'}
              </button>
            ))}
          </div>
        </div>

        {/* Progression action bar */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#5A6475]">点击下方任意小节可替换和弦级数 · 桌面按 Space 播/停</span>
          <div className="flex items-center gap-1.5">
            {isModifiedFromPreset && (
              <button
                type="button"
                onClick={() => {
                  const next = [...preset.bars];
                  setBars(next);
                  setEditingBarIdx(null);
                  if (isPlaying) audioEngine.updateLoopOptions({ bars: next, keyId, style });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 font-bold text-[#5A6475] hover:text-[#141923]"
              >
                <RotateCcw className="h-3 w-3" />
                恢复模板
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopyProgression()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#EFF4FF] px-2.5 py-1 font-bold text-[#2563EB] hover:opacity-90"
            >
              {copiedProg ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedProg ? '已复制进行' : '复制和弦进行'}
            </button>
          </div>
        </div>

        {/* Editable Progression Grid */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {resolvedBars.map((chord, idx) => {
            const active = activeBarIdx === idx;
            const badge = functionBadge(chord.token,preset.minor);
            const editing = editingBarIdx === idx;
            return (
              <button
                key={`${idx}-${chord.token}`}
                type="button"
                onClick={() => setEditingBarIdx(editing ? null : idx)}
                className={`flex flex-col items-center rounded-xl border-2 px-2 py-2 transition ${
                  active
                    ? 'border-[#E63973] bg-[#FDF2F6] shadow-2xs'
                    : editing
                      ? 'border-[#2563EB] bg-[#EFF4FF]'
                      : 'border-[#E3E7F0] bg-white hover:border-[#CBD3E1]'
                }`}
              >
                <span className="text-[10px] font-semibold text-[#8E96A4] tabular-nums">
                  {idx + 1} 小节
                </span>
                <span className="text-sm font-extrabold text-[#141923]">{chord.token}</span>
                <span className="text-[11px] font-semibold text-[#92400E]">{chord.symbol}</span>
                <span className={`mt-1 rounded-md px-1 text-[10px] font-bold ${badge.style}`}>{badge.label}</span>
              </button>
            );
          })}
        </div>

        {editingBarIdx !== null && (
          <div className="mt-2.5 rounded-2xl border border-[#BFDBFE] bg-[#EFF4FF] p-3">
            <div className="mb-2 text-xs font-bold text-[#1D4ED8]">
              修改第 {editingBarIdx + 1} 小节和弦级数：
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EDITABLE_CHORD_TOKENS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => replaceBarChord(editingBarIdx, tok)}
                  className="rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-[#141923] ring-1 ring-[#BFDBFE] hover:bg-[#2563EB] hover:text-white"
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Synced Staff + Instruments */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <LiveInputBar compact defaultPreset="all" className="mb-3" />

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-[#B45309]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D98A16]" />
              当前和弦内音
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB]">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
              调内音阶
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex rounded-xl bg-[#F5F6FA] p-0.5 md:hidden">
              <button
                type="button"
                onClick={() => setMobileInstrument('piano')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  mobileInstrument === 'piano' ? 'bg-white text-[#141923] shadow-2xs' : 'text-[#5A6475]'
                }`}
              >
                钢琴
              </button>
              <button
                type="button"
                onClick={() => setMobileInstrument('bass')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  mobileInstrument === 'bass' ? 'bg-white text-[#2563EB] shadow-2xs' : 'text-[#5A6475]'
                }`}
              >
                4弦贝斯
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowStaff((s) => !s)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] px-2.5 py-1 text-xs font-bold text-[#5A6475]"
            >
              {showStaff ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              五线谱
            </button>
          </div>
        </div>

        {showStaff && (
          <StaffDisplay
            className="mb-3"
            clef="grand"
            midis={livePianoMidis.length > 0 ? livePianoMidis : currentChord.pianoMidis}
            bassMidis={[liveBassMidi ?? currentChord.bassMidi]}
            keyId={keyId}
            preferFlats={
              currentChord.token.startsWith('b') || currentChord.token.includes('IVm')
                ? true
                : undefined
            }
            bass8vb={true}
            compact={true}
            caption={`实时同步谱面 · ${currentChord.token} (${currentChord.symbol})`}
          />
        )}

        <div className="space-y-4">
          <div className={mobileInstrument === 'piano' ? 'block' : 'hidden md:block'}>
            <PianoKeyboard
              startOctave={4}
              octaves={1}
              keyId={keyId}
              enableQwerty={true}
              showQwertyHints={progress.settings.showQwertyHints ?? true}
              labelMode={progress.settings.noteLabelMode}
              activeMidis={Array.from(new Set([...livePianoMidis, ...liveActiveMidis]))}
              chordMidis={currentChord.pianoMidis}
              scaleMidis={scaleMidis}
              onNoteDown={(midi) => setLivePianoMidis([midi])}
            />
          </div>

          <div className={mobileInstrument === 'bass' ? 'block' : 'hidden md:block'}>
            <BassFretboard
              keyId={keyId}
              labelMode={progress.settings.noteLabelMode}
              flipStrings={progress.settings.bassFlipView}
              onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
              activeMidis={Array.from(
                new Set([
                  ...(liveBassMidi !== null ? [liveBassMidi] : []),
                  ...liveActiveMidis.map((m) => mapDetectedMidiForBass(m)),
                ])
              )}
              chordMidis={[currentChord.bassMidi, ...currentChord.pianoMidis]}
              scaleMidis={scaleMidis}
              onNoteDown={(midi) => setLiveBassMidi(midi)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
