import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileEdit,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeTapTempo,
  createLocalAudioController,
  LocalAudioController,
  normalizeLoopBounds,
} from '../../audio/localAudio';
import {
  addScratchBar,
  buildTrackId,
  formatScratchpadText,
  formatSeconds,
  removeScratchBar,
  ScratchBar,
  updateScratchBar,
} from './presets';
import { getMajorScaleMidis, KeyId, MAJOR_KEYS } from '../../theory';
import { useAppStore } from '../../store/AppContext';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { BassFretboard } from '../../components/instruments/BassFretboard';

const SPEED_OPTIONS = [0.5, 0.65, 0.75, 0.85, 1.0] as const;

export const LocalTranscriber: React.FC = () => {
  const { progress, saveTrackScratchpad, deleteTrackScratchpad, updateSettings } = useAppStore();
  const controllerRef = useRef<LocalAudioController | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [trackId, setTrackId] = useState<string | null>(null);
  const [trackName, setTrackName] = useState<string>('');
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const loadTokenRef = useRef(0);
  const draggingWaveformRef = useRef(false);
  const loopConfigRef = useRef({ enabled: false, active: false, a: null as number | null, b: null as number | null });

  const [pointA, setPointA] = useState<number | null>(null);
  const [pointB, setPointB] = useState<number | null>(null);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [speed, setSpeed] = useState<number>(1.0);
  const [bassFocus, setBassFocus] = useState(false);
  const [tapStamps, setTapStamps] = useState<number[]>([]);
  const [tappedBpm, setTappedBpm] = useState<number | null>(null);

  const [guessKey, setGuessKey] = useState<KeyId>('C');
  const [dockedInstrument, setDockedInstrument] = useState<'bass' | 'piano'>('bass');
  const [scratchBars, setScratchBars] = useState<ScratchBar[]>([]);
  const [savedListOpen, setSavedListOpen] = useState(false);
  const [expandedDraftId, setExpandedDraftId] = useState<string | null>(null);
  const [copiedDraftId, setCopiedDraftId] = useState<string | null>(null);
  const [copiedCurrent, setCopiedCurrent] = useState(false);

  const loopBounds = useMemo(
    () => normalizeLoopBounds(pointA, pointB, duration),
    [pointA, pointB, duration]
  );

  useEffect(() => {
    loopConfigRef.current = {
      enabled: loopEnabled,
      active: loopBounds.active,
      a: loopBounds.a,
      b: loopBounds.b,
    };
  }, [loopEnabled, loopBounds]);

  // Initialize local audio controller once
  useEffect(() => {
    const ctrl = createLocalAudioController();
    controllerRef.current = ctrl;
    const unsub = ctrl.onTimeUpdate((time, isPlayingNow, ended) => {
      setCurrentTime(time);
      setPlaying(isPlayingNow);
      const lc = loopConfigRef.current;
      if (ended && lc.enabled && lc.active && lc.a !== null) {
        ctrl.seek(lc.a);
        void ctrl.play();
      }
    });
    return () => {
      unsub();
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  // High-precision A-B loop watcher (~16ms via requestAnimationFrame while playing)
  useEffect(() => {
    if (!playing || !loopEnabled || !loopBounds.active || loopBounds.a === null || loopBounds.b === null) {
      return;
    }
    let rafId = 0;
    const tick = () => {
      const ctrl = controllerRef.current;
      if (ctrl && ctrl.isPlaying()) {
        const t = ctrl.getCurrentTime();
        if (t >= loopBounds.b!) {
          ctrl.seek(loopBounds.a!);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, loopEnabled, loopBounds]);

  // Persist per-song scratchpad automatically with 300ms debounce (metadata + bars ONLY, never audio bytes)
  // Flush any pending save on track switch or unmount so rapid edits within 300ms are never lost.
  const pendingSaveRef = useRef<{
    id: string;
    payload: Parameters<typeof saveTrackScratchpad>[1];
  } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const suppressNextSaveRef = useRef(false);
  const saveFnRef = useRef(saveTrackScratchpad);
  saveFnRef.current = saveTrackScratchpad;

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (pending) {
      pendingSaveRef.current = null;
      saveFnRef.current(pending.id, pending.payload);
    }
  }, []);

  useEffect(() => {
    if (!trackId || !trackName) return;
    if (suppressNextSaveRef.current) {
      suppressNextSaveRef.current = false;
      return;
    }
    if (pendingSaveRef.current && pendingSaveRef.current.id !== trackId) {
      flushPendingSave();
    }
    pendingSaveRef.current = {
      id: trackId,
      payload: {
        trackName,
        keyId: guessKey,
        bpm: tappedBpm,
        bars: scratchBars,
        updatedAt: new Date().toISOString(),
      },
    };
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      flushPendingSave();
    }, 300);
  }, [trackId, trackName, guessKey, tappedBpm, scratchBars, flushPendingSave]);

  useEffect(() => {
    const handlePageHide = () => flushPendingSave();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPendingSave();
    };
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  // Draw waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !peaks) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Draw A-B loop highlight region
    if (duration > 0 && loopBounds.a !== null && loopBounds.b !== null) {
      const x1 = (loopBounds.a / duration) * w;
      const x2 = (loopBounds.b / duration) * w;
      ctx.fillStyle = loopEnabled ? 'rgba(230, 57, 115, 0.16)' : 'rgba(37, 99, 235, 0.1)';
      ctx.fillRect(x1, 0, Math.max(2, x2 - x1), h);
    }

    const barW = w / peaks.length;
    const progressRatio = duration > 0 ? currentTime / duration : 0;
    const isDark =
      typeof document !== 'undefined' &&
      document.documentElement.dataset.resolvedTheme === 'dark';

    peaks.forEach((p, idx) => {
      const barH = Math.max(4, p * (h - 14));
      const x = idx * barW;
      const y = (h - barH) / 2;
      const played = idx / peaks.length <= progressRatio;
      ctx.fillStyle = played ? '#E63973' : isDark ? '#475569' : '#CBD5E1';
      ctx.fillRect(x, y, Math.max(1.5, barW - 1), barH);
    });

    // Playhead line
    if (duration > 0) {
      const px = progressRatio * w;
      ctx.fillStyle = isDark ? '#F8FAFC' : '#141923';
      ctx.fillRect(px - 1, 0, 2, h);
    }
  }, [peaks, currentTime, duration, loopBounds, loopEnabled, progress.settings.theme]);

  const handleFileSelected = async (file: File | null) => {
    if (!file || !controllerRef.current) return;
    const myToken = ++loadTokenRef.current;
    setLoadingFile(true);
    setFileError(null);
    setPointA(null);
    setPointB(null);
    setLoopEnabled(false);

    const id = buildTrackId(file.name, file.size);
    setTrackId(id);
    setTrackName(file.name);
    setAudioLoaded(true);

    const saved = progress.transcriberNotes[id];
    if (saved) {
      setGuessKey(saved.keyId);
      setTappedBpm(saved.bpm);
      setScratchBars(saved.bars);
    } else {
      setGuessKey('C');
      setTappedBpm(null);
      setScratchBars([
        { id: 'init-1', bass: 'IV', chord: 'IV', note: '' },
        { id: 'init-2', bass: 'V', chord: 'V', note: '' },
        { id: 'init-3', bass: 'iii', chord: 'iii', note: '' },
        { id: 'init-4', bass: 'vi', chord: 'vi', note: '' },
      ]);
    }

    const res = await controllerRef.current.loadFile(file);
    if (myToken !== loadTokenRef.current || res.stale) return;
    setDuration(res.duration);
    setPeaks(res.peaks);
    if (res.duration <= 0) {
      setFileError('浏览器无法解码该音频文件，请尝试标准 MP3 / M4A / WAV 格式。');
    }
    controllerRef.current.setPlaybackRate(speed);
    controllerRef.current.setBassFocus(bassFocus);
    setLoadingFile(false);
  };

  const togglePlay = useCallback(() => {
    const ctrl = controllerRef.current;
    if (!ctrl || !audioLoaded) return;
    if (playing) {
      ctrl.pause();
    } else {
      if (loopEnabled && loopBounds.active && loopBounds.a !== null && loopBounds.b !== null) {
        if (currentTime < loopBounds.a || currentTime >= loopBounds.b) {
          ctrl.seek(loopBounds.a);
        }
      }
      void ctrl.play();
    }
  }, [audioLoaded, currentTime, loopBounds, loopEnabled, playing]);

  const nudge = useCallback((deltaSec: number) => {
    const ctrl = controllerRef.current;
    if (!ctrl || !audioLoaded) return;
    ctrl.seek(Math.max(0, Math.min(duration, ctrl.getCurrentTime() + deltaSec)));
  }, [audioLoaded, duration]);

  const handleSetA = useCallback(() => {
    if (!audioLoaded) return;
    const t = controllerRef.current?.getCurrentTime() ?? currentTime;
    setPointA(t);
    if (pointB !== null) setLoopEnabled(true);
  }, [audioLoaded, currentTime, pointB]);

  const handleSetB = useCallback(() => {
    if (!audioLoaded) return;
    const t = controllerRef.current?.getCurrentTime() ?? currentTime;
    setPointB(t);
    if (pointA !== null) setLoopEnabled(true);
  }, [audioLoaded, currentTime, pointA]);

  useEffect(() => {
    if (!audioLoaded) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === '[') {
        e.preventDefault();
        handleSetA();
      } else if (e.key === ']') {
        e.preventDefault();
        handleSetB();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        nudge(-2);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nudge(2);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [audioLoaded, handleSetA, handleSetB, nudge, togglePlay]);

  const seekFromWaveformPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    controllerRef.current?.seek(ratio * duration);
  };

  const handleWaveformPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (duration <= 0) return;
    draggingWaveformRef.current = true;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore in environments without pointer capture support
    }
    seekFromWaveformPointer(e);
  };

  const handleWaveformPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingWaveformRef.current) return;
    seekFromWaveformPointer(e);
  };

  const handleWaveformPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingWaveformRef.current) return;
    draggingWaveformRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const handleSpeed = (r: number) => {
    setSpeed(r);
    controllerRef.current?.setPlaybackRate(r);
  };

  const handleBassFocusToggle = () => {
    const next = !bassFocus;
    setBassFocus(next);
    controllerRef.current?.setBassFocus(next);
  };

  const handleTapTempo = () => {
    const now = Date.now();
    const next = [...tapStamps.slice(-7), now];
    setTapStamps(next);
    const est = computeTapTempo(next);
    if (est !== null) setTappedBpm(est);
  };

  const scaleMidis = useMemo(() => getMajorScaleMidis(guessKey, 4), [guessKey]);

  const savedDraftEntries = useMemo(
    () =>
      Object.entries(progress.transcriberNotes).sort((a, b) =>
        (b[1].updatedAt || '').localeCompare(a[1].updatedAt || '')
      ),
    [progress.transcriberNotes]
  );

  const formatDraftTime = (iso: string) => {
    if (!iso) return '未记录时间';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
  };

  const handleCopyDraft = async (id: string) => {
    const pad = progress.transcriberNotes[id];
    if (!pad) return;
    const text = formatScratchpadText(pad);
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDraftId(id);
      window.setTimeout(() => {
        setCopiedDraftId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Do not show copied confirmation when clipboard write fails
    }
  };

  const handleCopyCurrent = async () => {
    if (scratchBars.length === 0) return;
    if (!navigator.clipboard?.writeText) return;
    const text = formatScratchpadText({
      trackName: trackName || '自由扒谱草稿',
      keyId: guessKey,
      bpm: tappedBpm,
      bars: scratchBars,
      updatedAt: new Date().toISOString(),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCurrent(true);
      window.setTimeout(() => setCopiedCurrent(false), 1800);
    } catch {
      // Ignore clipboard write failure
    }
  };

  const handleLoadDraft = (id: string) => {
    const pad = progress.transcriberNotes[id];
    if (!pad) return;
    flushPendingSave();
    suppressNextSaveRef.current = true;
    controllerRef.current?.pause();
    setAudioLoaded(false);
    setPlaying(false);
    setTrackId(id);
    setTrackName(pad.trackName);
    setGuessKey(pad.keyId);
    setTappedBpm(pad.bpm);
    setScratchBars(pad.bars.map((b) => ({ ...b })));
  };

  const handleDeleteDraft = (id: string) => {
    if (pendingSaveRef.current?.id === id) {
      pendingSaveRef.current = null;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    }
    if (trackId === id) {
      suppressNextSaveRef.current = true;
    }
    if (expandedDraftId === id) {
      setExpandedDraftId(null);
    }
    deleteTrackScratchpad(id);
  };

  return (
    <div className="space-y-4">
      {/* File Upload & Player Panel */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#141923]">本地音频扒谱台（100% 留在本机不上传）</h2>
            <p className="text-[11px] text-[#5A6475]">
              导入手机/电脑里的 MP3 / M4A / WAV，开启 0.75x 慢速 + 贝斯透视，边循环边在下方试音记谱
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#141923] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2A3346]">
            <Upload className="h-3.5 w-3.5 text-[#F472B6]" />
            {trackName ? '换一首歌' : '选择本地音频'}
            <input
              type="file"
              accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                e.target.value = '';
                void handleFileSelected(file);
              }}
              className="hidden"
            />
          </label>
        </div>

        {fileError && (
          <div className="mt-3 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
            {fileError}
          </div>
        )}

        {!audioLoaded ? (
          <div className="mt-4 rounded-2xl border-2 border-dashed border-[#CBD3E1] bg-[#F5F6FA] px-4 py-8 text-center">
            <AudioWaveform className="mx-auto h-9 w-9 text-[#8E96A4]" />
            <p className="mt-2 text-xs font-bold text-[#141923]">
              {trackName
                ? `正在纯文本编辑历史草稿「${trackName}」——如需边听边改，点上方重新导入本地音频`
                : '还没有导入歌曲——点上方“选择本地音频”选一首你想扒的 Love Live! / 坂道 / J-Rock 音频'}
            </p>
            <p className="mt-1 text-[11px] text-[#5A6475]">
              下面停靠的贝斯指板和钢琴键盘即使不导歌也可以直接弹奏试音
            </p>
          </div>
        ) : (
          <div className="mt-3.5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="truncate pr-2 text-[#141923]">🎵 {trackName}</span>
              <span className="shrink-0 tabular-nums text-[#5A6475]">
                {formatSeconds(currentTime)} / {formatSeconds(duration)}
              </span>
            </div>

            {/* Waveform Canvas OR Fallback Range Scrubber */}
            {loadingFile ? (
              <div className="rounded-xl bg-[#F5F6FA] py-6 text-center text-xs text-[#5A6475]">
                正在解析本地音频波形...
              </div>
            ) : peaks ? (
              <canvas
                ref={canvasRef}
                width={640}
                height={76}
                onPointerDown={handleWaveformPointerDown}
                onPointerMove={handleWaveformPointerMove}
                onPointerUp={handleWaveformPointerUp}
                onPointerCancel={handleWaveformPointerUp}
                className="instrument-surface h-[72px] w-full cursor-pointer touch-none rounded-xl border border-[#E3E7F0] bg-[#FAFBFD]"
              />
            ) : (
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={currentTime}
                onChange={(e) => controllerRef.current?.seek(Number(e.target.value))}
                className="w-full accent-[#E63973]"
                aria-label="播放进度条"
              />
            )}

            {/* Playback + Nudge + A-B Loop controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E63973] px-4 py-2 text-xs font-bold text-white"
              >
                {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                {playing ? '暂停' : '播放'}
              </button>

              <button
                type="button"
                onClick={() => nudge(-2)}
                className="rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-2 text-xs font-bold text-[#141923]"
              >
                -2s
              </button>
              <button
                type="button"
                onClick={() => nudge(2)}
                className="rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-2 text-xs font-bold text-[#141923]"
              >
                +2s
              </button>

              <button
                type="button"
                onClick={handleSetA}
                className={`rounded-xl px-2.5 py-2 text-xs font-bold tabular-nums ${
                  pointA !== null
                    ? 'bg-[#EFF4FF] text-[#2563EB] ring-1 ring-[#BFDBFE]'
                    : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
                }`}
              >
                设A {pointA !== null ? formatSeconds(pointA) : ''}
              </button>
              <button
                type="button"
                onClick={handleSetB}
                className={`rounded-xl px-2.5 py-2 text-xs font-bold tabular-nums ${
                  pointB !== null
                    ? 'bg-[#EFF4FF] text-[#2563EB] ring-1 ring-[#BFDBFE]'
                    : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
                }`}
              >
                设B {pointB !== null ? formatSeconds(pointB) : ''}
              </button>

              {loopBounds.active && (
                <button
                  type="button"
                  onClick={() => setLoopEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-bold ${
                    loopEnabled ? 'bg-[#10B981] text-white' : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" />
                  A-B循环
                </button>
              )}

              {(pointA !== null || pointB !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    setPointA(null);
                    setPointB(null);
                    setLoopEnabled(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2 py-2 text-xs font-semibold text-[#5A6475]"
                  title="清除 A-B 点"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Speed + Bass Focus + Tap Tempo */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F6FA] p-2.5">
              <div className="flex items-center gap-1">
                {SPEED_OPTIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleSpeed(r)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums ${
                      speed === r
                        ? 'bg-[#141923] text-white'
                        : 'bg-white text-[#5A6475] ring-1 ring-[#E3E7F0]'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleBassFocusToggle}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    bassFocus
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'border border-[#BFDBFE] bg-white text-[#2563EB]'
                  }`}
                >
                  <Activity className="h-3.5 w-3.5" />
                  {bassFocus ? '贝斯透视已开 (220Hz)' : '开启贝斯透视'}
                </button>

                <button
                  type="button"
                  onClick={handleTapTempo}
                  className="rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#141923] tabular-nums active:scale-95"
                >
                  Tap测速{tappedBpm ? ` · ${tappedBpm}` : ''}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Docked Playable Instrument with Guess-Key Scale Highlight */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#141923]">猜调高亮：</span>
            <select
              aria-label="选择猜测定调"
              value={guessKey}
              onChange={(e) => setGuessKey(e.target.value as KeyId)}
              className="rounded-xl border border-[#E3E7F0] bg-[#F5F6FA] px-2.5 py-1.5 text-xs font-bold text-[#141923]"
            >
              {MAJOR_KEYS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex rounded-xl bg-[#F5F6FA] p-0.5">
            <button
              type="button"
              onClick={() => setDockedInstrument('bass')}
              className={`rounded-lg px-3 py-1 text-xs font-bold ${
                dockedInstrument === 'bass' ? 'bg-white text-[#2563EB] shadow-2xs' : 'text-[#5A6475]'
              }`}
            >
              4弦贝斯试音
            </button>
            <button
              type="button"
              onClick={() => setDockedInstrument('piano')}
              className={`rounded-lg px-3 py-1 text-xs font-bold ${
                dockedInstrument === 'piano' ? 'bg-white text-[#E63973] shadow-2xs' : 'text-[#5A6475]'
              }`}
            >
              钢琴键盘试音
            </button>
          </div>
        </div>

        {dockedInstrument === 'bass' ? (
          <BassFretboard
            keyId={guessKey}
            labelMode={progress.settings.noteLabelMode}
            flipStrings={progress.settings.bassFlipView}
            onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
            scaleMidis={scaleMidis}
          />
        ) : (
          <PianoKeyboard
            startOctave={4}
            octaves={1}
            keyId={guessKey}
            enableQwerty={true}
            showQwertyHints={progress.settings.showQwertyHints ?? true}
            labelMode={progress.settings.noteLabelMode}
            scaleMidis={scaleMidis}
          />
        )}
      </div>

      {/* Per-song Transcription Scratchpad */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#141923]">本曲扒谱草稿栏</h3>
            <p className="text-[11px] text-[#5A6475]">
              {trackName ? '已自动按歌名保存至本机，下次导入同一首歌自动恢复' : '导入音频后可按歌曲自动保存草稿'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {scratchBars.length > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyCurrent()}
                className="inline-flex items-center gap-1 rounded-xl bg-[#EFF4FF] px-3 py-1.5 text-xs font-bold text-[#2563EB] hover:opacity-90"
              >
                {copiedCurrent ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCurrent ? '已复制' : '复制当前草稿'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setScratchBars((prev) => addScratchBar(prev, 'I', 'I'))}
              className="inline-flex items-center gap-1 rounded-xl bg-[#F5F6FA] px-3 py-1.5 text-xs font-bold text-[#141923] hover:bg-[#FDF2F6] hover:text-[#E63973]"
            >
              <Plus className="h-3.5 w-3.5" />
              加一小节
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {scratchBars.map((bar, idx) => (
            <div
              key={bar.id}
              className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold text-[#8E96A4]">
                <span>小节 {idx + 1}</span>
                <button
                  type="button"
                  onClick={() => setScratchBars((prev) => removeScratchBar(prev, bar.id))}
                  className="text-[#9CA3AF] hover:text-[#EF4444]"
                  aria-label="删除小节"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
              <input
                type="text"
                value={bar.chord}
                onChange={(e) =>
                  setScratchBars((prev) =>
                    updateScratchBar(prev, bar.id, { chord: e.target.value, bass: e.target.value })
                  )
                }
                placeholder="如 IV / Fmaj7"
                className="w-full rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-extrabold text-[#141923]"
              />
              <input
                type="text"
                value={bar.note ?? ''}
                onChange={(e) =>
                  setScratchBars((prev) => updateScratchBar(prev, bar.id, { note: e.target.value }))
                }
                placeholder="备注(如八度跳)"
                className="mt-1 w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-[#5A6475] focus:border-[#E3E7F0] focus:bg-white focus:outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Saved Track Drafts Collapsible Card (pure text metadata + bars only) */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs">
        <button
          type="button"
          onClick={() => setSavedListOpen((v) => !v)}
          aria-expanded={savedListOpen}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div>
            <h3 className="text-sm font-extrabold text-[#141923]">
              已保存曲目草稿（{savedDraftEntries.length}）
            </h3>
            <p className="text-[11px] text-[#5A6475]">
              纯文本和弦谱记录，无需重新导入音频即可随时查阅、复制或清理
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5F6FA] text-[#5A6475]">
            {savedListOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {savedListOpen && (
          <div className="mt-3 space-y-2.5 border-t border-[#E3E7F0] pt-3">
            {savedDraftEntries.length === 0 ? (
              <p className="rounded-2xl bg-[#F5F6FA] px-3 py-4 text-center text-xs text-[#5A6475]">
                暂无已保存曲目草稿。导入本地音频并记下和弦小节后会自动保存在这里。
              </p>
            ) : (
              savedDraftEntries.map(([id, pad]) => {
                const isExpanded = expandedDraftId === id;
                const preview =
                  pad.bars
                    .slice(0, 8)
                    .map((b) => b.chord || '-')
                    .join(' | ') + (pad.bars.length > 8 ? ' ...' : '');
                return (
                  <div
                    key={id}
                    className="rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-extrabold text-[#141923]">
                          {pad.trackName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5A6475]">
                          <span>{pad.keyId} 大调</span>
                          <span>·</span>
                          <span>{pad.bpm ? `${pad.bpm} BPM` : '未测速'}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatDraftTime(pad.updatedAt)}</span>
                        </div>
                        <div className="mt-1.5 truncate font-mono text-[11px] text-[#334155]">
                          {preview || '（暂无小节）'}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setExpandedDraftId(isExpanded ? null : id)}
                          className="rounded-lg border border-[#E3E7F0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#141923] hover:border-[#CBD5E1]"
                        >
                          {isExpanded ? '收起' : '展开查看'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadDraft(id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#FDF2F6] px-2.5 py-1 text-[11px] font-bold text-[#E63973] hover:opacity-90"
                        >
                          <FileEdit className="h-3 w-3" />
                          载入编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyDraft(id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#EFF4FF] px-2.5 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-[#DBEAFE]"
                        >
                          {copiedDraftId === id ? (
                            <>
                              <Check className="h-3 w-3" />
                              已复制
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              复制和弦谱
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(id)}
                          aria-label={`删除草稿 ${pad.trackName}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2 py-1 text-[11px] font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="h-3 w-3" />
                          删除
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-[#E3E7F0] pt-2.5 sm:grid-cols-4">
                        {pad.bars.map((bar, barIdx) => (
                          <div
                            key={bar.id}
                            className="rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs"
                          >
                            <div className="text-[10px] font-bold text-[#8E96A4]">小节 {barIdx + 1}</div>
                            <div className="font-extrabold text-[#141923]">{bar.chord || '-'}</div>
                            {bar.note && (
                              <div className="mt-0.5 text-[11px] text-[#5A6475]">{bar.note}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
