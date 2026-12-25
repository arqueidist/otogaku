import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Unlock,
} from 'lucide-react';
import {
  BassSprintTarget,
  checkBassSprintHit,
  checkLiveChordHit,
  computeMetronomeStats,
  computeProgressiveTempo,
  formatCountdown,
  generateBassSprintTarget,
  LiveChordHitResult,
  LiveChordJudgeMode,
  METRONOME_PRESETS,
  MetronomePreset,
} from './metronomeLogic';
import { audioEngine, StemState } from '../../audio/engine';
import { useLiveInput } from '../../audio/LiveInputContext';
import { mapDetectedMidiForBass } from '../../audio/pitchDetector';
import { LiveInputBar } from '../../components/LiveInputBar';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { BassFretboard } from '../../components/instruments/BassFretboard';
import { useAppStore } from '../../store/AppContext';
import { getTodayIso } from '../../store/progressStore';
import {
  getMajorScaleMidis,
  GROOVE_STYLE_META,
  GrooveStyle,
  KeyId,
  MAJOR_KEYS,
  midiToNoteName,
  parseDegreeChord,
} from '../../theory';

export interface ProgressiveMetronomeProps {
  onOpenCodex: (codexId: string) => void;
}

const DURATION_PRESETS = [
  { minutes: 5, label: '5 分钟' },
  { minutes: 10, label: '10 分钟' },
  { minutes: 15, label: '15 分钟' },
] as const;

export const ProgressiveMetronome: React.FC<ProgressiveMetronomeProps> = ({ onOpenCodex }) => {
  const { progress, recordMetronomeSession, updateSettings } = useAppStore();
  const { isAnyInputActive, liveActiveMidis, subscribeNoteOn } = useLiveInput();

  const [preset, setPreset] = useState<MetronomePreset>(METRONOME_PRESETS[0]);
  const [keyId, setKeyId] = useState<KeyId>(METRONOME_PRESETS[0].defaultKey);
  const [style, setStyle] = useState<GrooveStyle>(METRONOME_PRESETS[0].style);

  // Progressive tempo parameters
  const [startBpm, setStartBpm] = useState<number>(METRONOME_PRESETS[0].startBpm);
  const [targetBpm, setTargetBpm] = useState<number>(METRONOME_PRESETS[0].targetBpm);
  const [stepBpm, setStepBpm] = useState<number>(METRONOME_PRESETS[0].stepBpm);
  const [barsPerStep, setBarsPerStep] = useState<number>(METRONOME_PRESETS[0].barsPerStep);
  const [manualOffsetBpm, setManualOffsetBpm] = useState(0);
  const [speedLocked, setSpeedLocked] = useState(false);

  // Playback & bar tracking
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeBarIdx, setActiveBarIdx] = useState(0);
  const [activeBeatIdx, setActiveBeatIdx] = useState(-1);
  const [completedBars, setCompletedBars] = useState(0);
  const [rampBarsCount, setRampBarsCount] = useState(0);
  const [maxBpmReached, setMaxBpmReached] = useState(METRONOME_PRESETS[0].startBpm);

  // Stems & click
  const [clickEnabled, setClickEnabled] = useState(true);
  const [stems, setStems] = useState<StemState>({ piano: true, bass: true, drums: false });

  // 10-minute session timer
  const [durationMinutes, setDurationMinutes] = useState<number>(10);
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionLoggedNotice, setSessionLoggedNotice] = useState<string | null>(null);
  const completedSessionLoggedRef = useRef(false);

  // Live judging state
  const [judgeMode, setJudgeMode] = useState<LiveChordJudgeMode>('bass-root');
  const [lastHitFeedback, setLastHitFeedback] = useState<{
    hit: boolean;
    label: string;
    playedName: string;
  } | null>(null);
  const [hitCount, setHitCount] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);

  // Bass Fretboard Sprint state
  const [bassTarget, setBassTarget] = useState<BassSprintTarget>(() => generateBassSprintTarget());
  const [bassTargetHitThisBar, setBassTargetHitThisBar] = useState(false);
  const [bassSprintStrictOctave, setBassSprintStrictOctave] = useState(false);

  const [mobileInstrument, setMobileInstrument] = useState<'piano' | 'bass'>('bass');

  const keySelectId = useId();
  const styleSelectId = useId();
  const startBpmInputId = useId();
  const targetBpmInputId = useId();

  const resolvedBars = useMemo(
    () => preset.bars.map((tok) => parseDegreeChord(tok, keyId)),
    [preset.bars, keyId]
  );
  const currentChord = resolvedBars[activeBarIdx % Math.max(1, resolvedBars.length)] ?? resolvedBars[0];
  const nextBarIdx = (activeBarIdx + 1) % Math.max(1, resolvedBars.length);
  const scaleMidis = useMemo(() => getMajorScaleMidis(keyId, 4), [keyId]);

  const tempoState = useMemo(
    () =>
      computeProgressiveTempo({
        startBpm,
        targetBpm,
        stepBpm,
        barsPerStep,
        completedBars: rampBarsCount,
        manualOffsetBpm,
      }),
    [startBpm, targetBpm, stepBpm, barsPerStep, rampBarsCount, manualOffsetBpm]
  );

  const todayIso = getTodayIso();
  const stats = useMemo(
    () => computeMetronomeStats(progress.metronomeSessions, todayIso),
    [progress.metronomeSessions, todayIso]
  );

  // Refs synced for sample-accurate Tone.js Transport scheduling
  const tempoConfigRef = useRef({
    startBpm,
    targetBpm,
    stepBpm,
    barsPerStep,
    manualOffsetBpm,
    speedLocked,
    rampBarsCount,
    lastCompletedBars: -1,
  });
  tempoConfigRef.current.startBpm = startBpm;
  tempoConfigRef.current.targetBpm = targetBpm;
  tempoConfigRef.current.stepBpm = stepBpm;
  tempoConfigRef.current.barsPerStep = barsPerStep;
  tempoConfigRef.current.manualOffsetBpm = manualOffsetBpm;
  tempoConfigRef.current.speedLocked = speedLocked;

  const silentClockRef = useRef<number | null>(null);
  const silentClockGenRef = useRef(0);
  const silentNextTickRef = useRef<(() => void) | null>(null);
  const startingLoopRef = useRef(false);
  const startGenRef = useRef(0);

  const clearSilentClock = useCallback(() => {
    silentClockGenRef.current += 1;
    silentNextTickRef.current = null;
    if (silentClockRef.current !== null) {
      window.clearTimeout(silentClockRef.current);
      silentClockRef.current = null;
    }
  }, []);

  const getLiveConfiguredBpm = useCallback((): number => {
    const cfg = tempoConfigRef.current;
    return computeProgressiveTempo({
      startBpm: cfg.startBpm,
      targetBpm: cfg.targetBpm,
      stepBpm: cfg.stepBpm,
      barsPerStep: cfg.barsPerStep,
      completedBars: cfg.rampBarsCount,
      manualOffsetBpm: cfg.manualOffsetBpm,
    }).currentBpm;
  }, []);

  const currentBpmRef = useRef(tempoState.currentBpm);
  currentBpmRef.current = tempoState.currentBpm;

  useEffect(() => {
    setMaxBpmReached((prev) => Math.max(prev, tempoState.currentBpm));
  }, [tempoState.currentBpm]);

  useEffect(() => {
    const unsubStop = audioEngine.subscribeLoopStop(() => {
      if (startingLoopRef.current) return;
      startGenRef.current += 1;
      clearSilentClock();
      setIsPlaying(false);
      setActiveBeatIdx(-1);
      setTimerRunning(false);
    });
    return () => {
      unsubStop();
      startGenRef.current += 1;
      startingLoopRef.current = false;
      clearSilentClock();
      audioEngine.stopLoop();
    };
  }, [clearSilentClock]);

  // 10-minute session countdown
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          if (!completedSessionLoggedRef.current) {
            completedSessionLoggedRef.current = true;
            recordMetronomeSession?.({
              minutes: durationMinutes,
              presetId: preset.id,
              maxBpm: Math.max(maxBpmReached, currentBpmRef.current),
            });
            setSessionLoggedNotice(
              `太棒了！已完成今日 ${durationMinutes} 分钟渐进训练（最高 ${Math.max(maxBpmReached, currentBpmRef.current)} BPM），已自动打卡！`
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [durationMinutes, maxBpmReached, preset.id, recordMetronomeSession, timerRunning]);

  const stopPlayback = useCallback(() => {
    startGenRef.current += 1;
    startingLoopRef.current = false;
    clearSilentClock();
    audioEngine.stopLoop();
    setIsPlaying(false);
    setActiveBeatIdx(-1);
    setTimerRunning(false);
  }, [clearSilentClock]);

  const applyPreset = (nextPreset: MetronomePreset) => {
    stopPlayback();
    setPreset(nextPreset);
    setKeyId(nextPreset.defaultKey);
    setStyle(nextPreset.style);
    setStartBpm(nextPreset.startBpm);
    setTargetBpm(nextPreset.targetBpm);
    setStepBpm(nextPreset.stepBpm);
    setBarsPerStep(nextPreset.barsPerStep);
    setManualOffsetBpm(0);
    setSpeedLocked(false);
    setActiveBarIdx(0);
    setCompletedBars(0);
    setRampBarsCount(0);
    tempoConfigRef.current.rampBarsCount = 0;
    tempoConfigRef.current.lastCompletedBars = -1;
    setMaxBpmReached(nextPreset.startBpm);
    setLastHitFeedback(null);
    setHitCount(0);
    setAttemptCount(0);
    if (nextPreset.kind === 'bass-fretboard') {
      setStems({ piano: false, bass: false, drums: false });
      setClickEnabled(true);
      setBassTarget(generateBassSprintTarget());
      setBassTargetHitThisBar(false);
      setMobileInstrument('bass');
    } else {
      setStems({ piano: true, bass: true, drums: false });
    }
  };

  const handleResetTimer = (mins = durationMinutes) => {
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    completedSessionLoggedRef.current = false;
    setSessionLoggedNotice(null);
  };

  const handleManualLogSession = () => {
    const elapsedSec = durationMinutes * 60 - secondsLeft;
    const mins = Math.max(1, Math.round(elapsedSec / 60));
    completedSessionLoggedRef.current = true;
    recordMetronomeSession?.({
      minutes: mins,
      presetId: preset.id,
      maxBpm: Math.max(maxBpmReached, tempoState.currentBpm),
    });
    setSessionLoggedNotice(
      `已打卡记录本次 ${mins} 分钟训练（${preset.shortTitle} · 最高 ${Math.max(maxBpmReached, tempoState.currentBpm)} BPM）！`
    );
  };

  const resolveNextBarBpm = useCallback((barsDone: number): number => {
    const cfg = tempoConfigRef.current;
    if (barsDone !== cfg.lastCompletedBars) {
      if (cfg.lastCompletedBars >= 0 && !cfg.speedLocked) {
        cfg.rampBarsCount += 1;
      }
      cfg.lastCompletedBars = barsDone;
    }
    const calc = computeProgressiveTempo({
      startBpm: cfg.startBpm,
      targetBpm: cfg.targetBpm,
      stepBpm: cfg.stepBpm,
      barsPerStep: cfg.barsPerStep,
      completedBars: cfg.rampBarsCount,
      manualOffsetBpm: cfg.manualOffsetBpm,
    });
    return calc.currentBpm;
  }, []);

  const startPlayback = useCallback(() => {
    clearSilentClock();
    setSessionLoggedNotice(null);
    tempoConfigRef.current.lastCompletedBars = -1;

    if (progress.settings.silentMode) {
      // Visual-only fallback metronome in Silent Mode using recursive setTimeout
      // so progressive +5 BPM ramps and manual BPM changes reschedule beats dynamically.
      const myClockGen = ++silentClockGenRef.current;
      let stepBeat = 0;

      const scheduleNextBeat = () => {
        if (silentClockGenRef.current !== myClockGen) return;
        const liveBpm = getLiveConfiguredBpm();
        const beatMs = Math.max(150, Math.round(60000 / Math.max(40, liveBpm)));
        silentClockRef.current = window.setTimeout(() => {
          if (silentClockGenRef.current !== myClockGen) return;
          tickVisual();
        }, beatMs);
      };

      const tickVisual = () => {
        if (silentClockGenRef.current !== myClockGen) return;
        const beatInBar = stepBeat % 4;
        const barsDone = Math.floor(stepBeat / 4);
        const barIdx = barsDone % Math.max(1, preset.bars.length);
        setActiveBeatIdx(beatInBar);
        if (beatInBar === 0) {
          resolveNextBarBpm(barsDone);
          setActiveBarIdx(barIdx);
          setCompletedBars(barsDone);
          setRampBarsCount(tempoConfigRef.current.rampBarsCount);
          if (preset.kind === 'bass-fretboard' && barsDone > 0) {
            setBassTarget((prev) => generateBassSprintTarget(prev.midi));
            setBassTargetHitThisBar(false);
          }
        }
        stepBeat += 1;
        scheduleNextBeat();
      };

      silentNextTickRef.current = tickVisual;
      setIsPlaying(true);
      setTimerRunning(true);
      tickVisual();
      return;
    }

    const activeStems: StemState =
      preset.kind === 'bass-fretboard' ? { piano: false, bass: false, drums: false } : stems;

    const myStartGen = ++startGenRef.current;
    startingLoopRef.current = true;
    let startPromise: Promise<void> | undefined;
    try {
      startPromise = audioEngine.startLoop({
        bars: preset.bars,
        keyId,
        style,
        bpm: tempoState.currentBpm,
        stems: activeStems,
        click: clickEnabled,
        loop: true,
        resolveBarBpm: resolveNextBarBpm,
        onBarChange: (barIdx, _chord, _piano, _bass, barsDone) => {
          setActiveBarIdx(barIdx);
          if (barsDone !== undefined) {
            setCompletedBars(barsDone);
            setRampBarsCount(tempoConfigRef.current.rampBarsCount);
            if (preset.kind === 'bass-fretboard' && barsDone > 0) {
              setBassTarget((prev) => generateBassSprintTarget(prev.midi));
              setBassTargetHitThisBar(false);
            }
          }
        },
        onBeatChange: (_barIdx, beatIdx) => {
          setActiveBeatIdx(beatIdx);
        },
      });
    } catch {
      startingLoopRef.current = false;
      setIsPlaying(false);
      setActiveBeatIdx(-1);
      setTimerRunning(false);
      return;
    } finally {
      startingLoopRef.current = false;
    }

    setIsPlaying(true);
    setTimerRunning(true);

    if (startPromise && typeof startPromise.catch === 'function') {
      void startPromise.catch(() => {
        if (startGenRef.current !== myStartGen) return;
        setIsPlaying(false);
        setActiveBeatIdx(-1);
        setTimerRunning(false);
      });
    }
  }, [
    clearSilentClock,
    clickEnabled,
    getLiveConfiguredBpm,
    keyId,
    preset.bars,
    preset.kind,
    progress.settings.silentMode,
    resolveNextBarBpm,
    stems,
    style,
    tempoState.currentBpm,
  ]);

  const togglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  };

  const rescheduleSilentClock = (nextBpm: number) => {
    if (!silentNextTickRef.current) return;
    const tick = silentNextTickRef.current;
    if (silentClockRef.current !== null) {
      window.clearTimeout(silentClockRef.current);
      silentClockRef.current = null;
    }
    const beatMs = Math.max(150, Math.round(60000 / Math.max(40, nextBpm)));
    const expectedGen = silentClockGenRef.current;
    silentClockRef.current = window.setTimeout(() => {
      if (silentClockGenRef.current !== expectedGen) return;
      tick();
    }, beatMs);
  };

  const adjustManualBpm = (delta: number) => {
    const nextOffset = manualOffsetBpm + delta;
    setManualOffsetBpm(nextOffset);
    tempoConfigRef.current.manualOffsetBpm = nextOffset;
    const nextCalc = computeProgressiveTempo({
      startBpm,
      targetBpm,
      stepBpm,
      barsPerStep,
      completedBars: rampBarsCount,
      manualOffsetBpm: nextOffset,
    });
    if (isPlaying) {
      if (progress.settings.silentMode) {
        rescheduleSilentClock(nextCalc.currentBpm);
      } else {
        audioEngine.updateLoopOptions({ bpm: nextCalc.currentBpm });
      }
    }
  };

  const resetProgressBars = () => {
    setCompletedBars(0);
    setRampBarsCount(0);
    setManualOffsetBpm(0);
    tempoConfigRef.current.rampBarsCount = 0;
    tempoConfigRef.current.manualOffsetBpm = 0;
    tempoConfigRef.current.lastCompletedBars = -1;
    setActiveBarIdx(0);
    if (isPlaying) {
      if (progress.settings.silentMode) {
        rescheduleSilentClock(startBpm);
      } else {
        audioEngine.updateLoopOptions({ bpm: startBpm });
      }
    }
  };

  const toggleStem = (key: keyof StemState) => {
    const next = { ...stems, [key]: !stems[key] };
    setStems(next);
    if (isPlaying && preset.kind !== 'bass-fretboard') {
      audioEngine.updateLoopOptions({ stems: next });
    }
  };

  const toggleClick = () => {
    const next = !clickEnabled;
    setClickEnabled(next);
    if (isPlaying) {
      audioEngine.updateLoopOptions({ click: next });
    }
  };

  // Real-time live judging from MIDI / Mic
  const evaluateLiveNote = useCallback(
    (midi: number) => {
      const playedName = midiToNoteName(midi);
      if (preset.kind === 'bass-fretboard') {
        const hit = checkBassSprintHit(midi, bassTarget, bassSprintStrictOctave);
        setAttemptCount((c) => c + 1);
        if (hit) {
          setHitCount((c) => c + 1);
          setBassTargetHitThisBar(true);
          setLastHitFeedback({
            hit: true,
            label: `✓ 命中 ${bassTarget.noteName}（${bassTarget.stringName} 弦 ${bassTarget.fret} 品）`,
            playedName,
          });
        } else {
          setLastHitFeedback({
            hit: false,
            label: `刚弹了 ${playedName}，目标是 ${bassTarget.noteName}`,
            playedName,
          });
        }
        return;
      }

      if (!currentChord) return;
      const result: LiveChordHitResult = checkLiveChordHit(midi, currentChord, judgeMode);
      setAttemptCount((c) => c + 1);
      if (result.hit) setHitCount((c) => c + 1);
      setLastHitFeedback({
        hit: result.hit,
        label: result.label,
        playedName,
      });
    },
    [bassSprintStrictOctave, bassTarget, currentChord, judgeMode, preset.kind]
  );

  useEffect(() => {
    return subscribeNoteOn((ev) => {
      evaluateLiveNote(ev.midi);
    });
  }, [evaluateLiveNote, subscribeNoteOn]);

  const mappedBassLiveMidis = useMemo(
    () => liveActiveMidis.map((m) => mapDetectedMidiForBass(m)),
    [liveActiveMidis]
  );

  const accuracyPct = attemptCount > 0 ? Math.round((hitCount / attemptCount) * 100) : 0;
  const elapsedSeconds = durationMinutes * 60 - secondsLeft;

  return (
    <div className="space-y-4">
      {/* Daily 10-Minute Timer & Streak Header */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#141923]">每日 10 分钟渐进加速节拍器</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#9A5B06] ring-1 ring-[#F3D9A4]">
                <Flame className="h-3 w-3 text-[#D98A16]" aria-hidden="true" />
                连续 {stats.streakDays} 天 · 今日 {stats.todaySessions} 次 ({stats.todayMinutes} 分)
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5A6475]">
              慢速练准手型，每 {barsPerStep} 小节自动 +{stepBpm} BPM，10 分钟拉满日系和弦与贝斯指板肌肉记忆
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenCodex(preset.codexId)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EFF4FF] px-3 py-1 text-xs font-bold text-[#2563EB]"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            相关乐理图鉴
          </button>
        </div>

        {/* Countdown Row */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F5F6FA] p-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 ring-1 ring-[#E3E7F0]">
              <Clock className="h-4 w-4 text-[#E63973]" aria-hidden="true" />
              <span className="text-xl font-extrabold tracking-tight text-[#141923] tabular-nums">
                {formatCountdown(secondsLeft)}
              </span>
            </div>

            <div className="flex items-center gap-1">
              {DURATION_PRESETS.map((d) => (
                <button
                  key={d.minutes}
                  type="button"
                  aria-pressed={durationMinutes === d.minutes}
                  onClick={() => handleResetTimer(d.minutes)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    durationMinutes === d.minutes
                      ? 'bg-[#141923] text-white'
                      : 'bg-white text-[#5A6475] ring-1 ring-[#E3E7F0] hover:text-[#141923]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#141923] hover:bg-[#FAFBFD]"
            >
              {timerRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  暂停计时
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  继续计时
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleResetTimer(durationMinutes)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5A6475] hover:text-[#141923]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              重置计时
            </button>
            {elapsedSeconds >= 60 && !completedSessionLoggedRef.current && (
              <button
                type="button"
                onClick={handleManualLogSession}
                className="inline-flex items-center gap-1 rounded-xl bg-[#10B981] px-2.5 py-1.5 text-xs font-bold text-white"
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                提前打卡
              </button>
            )}
          </div>
        </div>

        {sessionLoggedNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-2.5 flex items-center gap-2 rounded-2xl bg-[#ECFDF5] px-3.5 py-2 text-xs font-bold text-[#065F46]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>{sessionLoggedNotice}</span>
          </div>
        )}

        {/* Preset Cards */}
        <div className="mt-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {METRONOME_PRESETS.map((p) => {
            const active = preset.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(p)}
                className={`rounded-2xl border p-2.5 text-left transition ${
                  active
                    ? 'border-[#E63973] bg-[#FDF2F6] shadow-2xs'
                    : 'border-[#E3E7F0] bg-[#FAFBFD] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#E63973] ring-1 ring-[#F9C6D8]">
                    {p.tag}
                  </span>
                  <span className="text-[10px] font-bold text-[#5A6475] tabular-nums">
                    {p.startBpm}→{p.targetBpm}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-extrabold text-[#141923]">{p.shortTitle}</div>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#5A6475]">{preset.description}</p>
      </div>

      {/* Main Progressive BPM & Pulse LED Deck */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        {progress.settings.silentMode && (
          <div
            role="status"
            className="mb-3 rounded-xl bg-[#FFFBEB] px-3 py-2 text-xs font-bold text-[#9A5B06]"
          >
            当前处于「静音模式」：节拍器视觉灯效正常运行，如需听到咔嗒声与伴奏请在右上角设置关闭静音。
          </div>
        )}

        {/* Top BPM Readout + 4 Large Beat Pulse LEDs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-baseline gap-3 tabular-nums">
            <div>
              <div className="text-[11px] font-bold text-[#5A6475]">当前速度</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl font-black tracking-tight text-[#141923]">
                  {tempoState.currentBpm}
                </span>
                <span className="text-sm font-extrabold text-[#E63973]">BPM</span>
                <span className="text-xs font-bold text-[#8E96A4]">/ 目标 {targetBpm}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                  speedLocked
                    ? 'bg-[#EFF4FF] text-[#2563EB]'
                    : tempoState.reachedTarget
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : 'bg-[#FDF2F6] text-[#E63973]'
                }`}
              >
                {speedLocked
                  ? '已锁定当前速度（暂不提速）'
                  : tempoState.reachedTarget
                    ? '已达目标冲刺速度！'
                    : `距下次 +${stepBpm} BPM 还剩 ${tempoState.barsUntilNextRamp} 小节`}
              </span>
              <span className="text-[11px] font-semibold text-[#5A6475]">
                已完成 {completedBars} 小节 · 本轮最高 {maxBpmReached} BPM
              </span>
            </div>
          </div>

          {/* 4-Beat Large Pulse LEDs */}
          <div
            className="flex items-center gap-2.5 rounded-2xl border border-[#E3E7F0] bg-[#FAFBFD] px-4 py-2.5"
            aria-label="四拍强弱大灯珠指示"
          >
            {[0, 1, 2, 3].map((beat) => {
              const lit = isPlaying && activeBeatIdx === beat;
              const isDownbeat = beat === 0;
              return (
                <div key={beat} className="flex flex-col items-center gap-1">
                  <span
                    className={`h-6 w-6 rounded-full border-2 transition-transform duration-75 ${
                      lit
                        ? isDownbeat
                          ? 'scale-115 border-[#E63973] bg-[#E63973] shadow-[0_0_14px_rgba(230,57,115,0.65)]'
                          : 'scale-110 border-[#D98A16] bg-[#D98A16] shadow-[0_0_12px_rgba(217,138,22,0.55)]'
                        : 'border-[#CBD3E1] bg-[#E3E7F0]'
                    }`}
                  />
                  <span
                    className={`text-[10px] font-extrabold tabular-nums ${
                      lit ? (isDownbeat ? 'text-[#E63973]' : 'text-[#D98A16]') : 'text-[#8E96A4]'
                    }`}
                  >
                    {beat + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Target BPM Progress Bar */}
        <div className="mt-3">
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F2F7]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#E63973] to-[#D98A16] transition-[width] duration-300"
              style={{ width: `${tempoState.progressPercent}%` }}
            />
          </div>
        </div>

        {/* Transport & Speed Controls */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-2xl bg-[#F5F6FA] p-2.5">
          <button
            type="button"
            onClick={togglePlay}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-xs transition ${
              isPlaying ? 'bg-[#141923]' : 'bg-[#E63973] hover:bg-[#D12862]'
            }`}
          >
            {isPlaying ? (
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
            {isPlaying ? '停止训练' : '开始渐进训练'}
          </button>

          <button
            type="button"
            onClick={() => adjustManualBpm(-5)}
            aria-label="速度减 5 BPM"
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#141923] hover:border-[#E63973]"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />5 BPM
          </button>
          <button
            type="button"
            onClick={() => adjustManualBpm(5)}
            aria-label="速度加 5 BPM"
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#141923] hover:border-[#E63973]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />5 BPM
          </button>

          <button
            type="button"
            aria-pressed={speedLocked}
            onClick={() => setSpeedLocked((v) => !v)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              speedLocked
                ? 'bg-[#2563EB] text-white'
                : 'border border-[#E3E7F0] bg-white text-[#141923] hover:border-[#2563EB]'
            }`}
          >
            {speedLocked ? (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {speedLocked ? '已锁定当前速度' : '锁定当前速度（暂不提速）'}
          </button>

          <button
            type="button"
            onClick={resetProgressBars}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5A6475] hover:text-[#141923]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            回到起始 {startBpm}
          </button>

          {/* Stems + Click */}
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <button
              type="button"
              aria-pressed={clickEnabled}
              onClick={toggleClick}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                clickEnabled
                  ? 'bg-[#141923] text-white'
                  : 'bg-white text-[#9CA3AF] line-through ring-1 ring-[#E3E7F0]'
              }`}
            >
              节拍器
            </button>
            {preset.kind === 'progression' &&
              (['piano', 'bass', 'drums'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={stems[s]}
                  onClick={() => toggleStem(s)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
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

        {/* Fine-tune Key / Groove / Start & Target BPM */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs">
          {preset.kind === 'progression' && (
            <>
              <div className="flex items-center gap-1.5">
                <label htmlFor={keySelectId} className="font-bold text-[#5A6475]">
                  调性
                </label>
                <select
                  id={keySelectId}
                  value={keyId}
                  onChange={(e) => {
                    const nextKey = e.target.value as KeyId;
                    setKeyId(nextKey);
                    if (isPlaying) {
                      audioEngine.updateLoopOptions({ bars: preset.bars, keyId: nextKey, style });
                    }
                  }}
                  className="rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-bold text-[#141923]"
                >
                  {MAJOR_KEYS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor={styleSelectId} className="font-bold text-[#5A6475]">
                  律动
                </label>
                <select
                  id={styleSelectId}
                  value={style}
                  onChange={(e) => {
                    const nextStyle = e.target.value as GrooveStyle;
                    setStyle(nextStyle);
                    if (isPlaying) {
                      audioEngine.updateLoopOptions({ bars: preset.bars, keyId, style: nextStyle });
                    }
                  }}
                  className="rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-bold text-[#141923]"
                >
                  {(Object.keys(GROOVE_STYLE_META) as GrooveStyle[]).map((s) => (
                    <option key={s} value={s}>
                      {GROOVE_STYLE_META[s].label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5 tabular-nums">
            <label htmlFor={startBpmInputId} className="font-bold text-[#5A6475]">
              起速
            </label>
            <input
              id={startBpmInputId}
              type="number"
              min={40}
              max={200}
              step={5}
              value={startBpm}
              onChange={(e) => {
                const v = Math.max(40, Math.min(200, Number(e.target.value) || 60));
                setStartBpm(v);
                if (v > targetBpm) setTargetBpm(v);
              }}
              className="w-16 rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-bold text-[#141923]"
            />
          </div>

          <div className="flex items-center gap-1.5 tabular-nums">
            <label htmlFor={targetBpmInputId} className="font-bold text-[#5A6475]">
              目标
            </label>
            <input
              id={targetBpmInputId}
              type="number"
              min={startBpm}
              max={220}
              step={5}
              value={targetBpm}
              onChange={(e) => {
                const v = Math.max(startBpm, Math.min(220, Number(e.target.value) || 140));
                setTargetBpm(v);
              }}
              className="w-16 rounded-lg border border-[#E3E7F0] bg-white px-2 py-1 text-xs font-bold text-[#141923]"
            />
          </div>
        </div>

        {/* Chord Grid OR Bass Fretboard Sprint Stage */}
        {preset.kind === 'progression' ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {resolvedBars.map((chord, idx) => {
                const isCurrent = idx === activeBarIdx % resolvedBars.length;
                const isNext = idx === nextBarIdx && resolvedBars.length > 1;
                return (
                  <button
                    key={`${idx}-${chord.token}`}
                    type="button"
                    onClick={() => {
                      setActiveBarIdx(idx);
                      audioEngine.playPiano(chord.pianoMidis, 0.7);
                      audioEngine.playBass(chord.bassMidi, 0.7);
                    }}
                    className={`relative flex flex-col items-center rounded-2xl border-2 px-3 py-3 transition ${
                      isCurrent
                        ? 'border-[#E63973] bg-[#FDF2F6] shadow-xs'
                        : isNext
                          ? 'border-[#D98A16] bg-[#FFFBEB]'
                          : 'border-[#E3E7F0] bg-white hover:border-[#CBD3E1]'
                    }`}
                  >
                    {isCurrent && (
                      <span className="absolute top-1.5 right-2 rounded-full bg-[#E63973] px-1.5 py-0.5 text-[9px] font-black text-white">
                        NOW
                      </span>
                    )}
                    {isNext && !isCurrent && (
                      <span className="absolute top-1.5 right-2 rounded-full bg-[#D98A16] px-1.5 py-0.5 text-[9px] font-black text-white">
                        NEXT
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-[#8E96A4] tabular-nums">
                      第 {idx + 1} 小节
                    </span>
                    <span className="mt-0.5 text-lg font-black text-[#141923]">{chord.symbol}</span>
                    <span className="text-xs font-bold text-[#92400E]">{chord.token}</span>
                    <span className="mt-1 text-[10px] font-semibold text-[#5A6475]">
                      根音 {midiToNoteName(chord.bassMidi)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Voicing & Bass Tips */}
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                <strong className="font-extrabold">钢琴指法提示：</strong>
                {preset.pianoTip}
              </div>
              <div className="rounded-xl bg-[#EFF4FF] px-3 py-2 text-xs text-[#1D4ED8]">
                <strong className="font-extrabold">贝斯根音提示：</strong>
                {preset.bassTip}
              </div>
            </div>
          </div>
        ) : (
          /* Bass Fretboard 10-Min Sprint Target Card */
          <div className="mt-4 rounded-2xl border-2 border-[#2563EB] bg-[#EFF4FF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#1D4ED8]">本小节目标指板音（每小节自动切换）</div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="text-3xl font-black text-[#141923] tabular-nums">
                    {bassTarget.noteName}
                  </span>
                  <span className="rounded-xl bg-white px-2.5 py-1 text-sm font-extrabold text-[#2563EB] ring-1 ring-[#BFDBFE]">
                    {bassTarget.stringName} 弦 {bassTarget.fret} 品
                  </span>
                  {bassTargetHitThisBar && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-extrabold text-[#059669]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      本小节已击中！
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={bassSprintStrictOctave}
                  onClick={() => setBassSprintStrictOctave((v) => !v)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    bassSprintStrictOctave
                      ? 'bg-[#141923] text-white'
                      : 'bg-white text-[#5A6475] ring-1 ring-[#BFDBFE]'
                  }`}
                >
                  {bassSprintStrictOctave ? '严格八度匹配' : '同名音均算中'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBassTarget((prev) => generateBassSprintTarget(prev.midi));
                    setBassTargetHitThisBar(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#2563EB] ring-1 ring-[#BFDBFE] hover:bg-[#FAFBFD]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  换一个音
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-[#1D4ED8]">{preset.bassTip}</p>
          </div>
        )}
      </div>

      {/* Hardware Input + Live Judging Feedback + Synced Instruments */}
      <div className="space-y-3 rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <LiveInputBar
          defaultPreset={preset.kind === 'bass-fretboard' ? 'bass' : 'all'}
          listeningLabel={
            preset.kind === 'bass-fretboard'
              ? '真贝斯指板实时判分中'
              : `实时判分：${judgeMode === 'bass-root' ? '判断根音' : '判断和弦内音'}`
          }
        />

        {/* Real-time hit badge & accuracy strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F6FA] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {preset.kind === 'progression' && (
              <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-[#E3E7F0]">
                {([
                  { id: 'bass-root' as const, label: '判根音' },
                  { id: 'chord-tone' as const, label: '判和弦音' },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={judgeMode === opt.id}
                    onClick={() => setJudgeMode(opt.id)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                      judgeMode === opt.id
                        ? 'bg-[#141923] text-white'
                        : 'text-[#5A6475] hover:text-[#141923]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-extrabold ${
                lastHitFeedback
                  ? lastHitFeedback.hit
                    ? 'bg-[#ECFDF5] text-[#059669]'
                    : 'bg-[#FEF2F2] text-[#991B1B]'
                  : 'bg-white text-[#5A6475]'
              }`}
            >
              {lastHitFeedback
                ? `${lastHitFeedback.label} (${lastHitFeedback.playedName})`
                : isAnyInputActive
                  ? '已连接硬件：请跟随节拍实弹验证！'
                  : '连接 MIDI / 麦克风或点击下方琴键/指板即可实时判分'}
            </span>
          </div>

          <div className="flex items-center gap-2 font-bold text-[#5A6475] tabular-nums">
            <span>
              实弹命中 <strong className="text-[#141923]">{hitCount}/{attemptCount}</strong>
              {attemptCount > 0 && ` (${accuracyPct}%)`}
            </span>
            {attemptCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHitCount(0);
                  setAttemptCount(0);
                  setLastHitFeedback(null);
                }}
                className="text-[11px] font-bold text-[#E63973] hover:underline"
              >
                清零
              </button>
            )}
          </div>
        </div>

        {/* Mobile instrument switch for progressions */}
        {preset.kind === 'progression' && (
          <div className="flex items-center justify-between md:hidden">
            <span className="text-xs font-bold text-[#5A6475]">实时同步乐器</span>
            <div className="flex rounded-xl bg-[#F5F6FA] p-0.5">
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
          </div>
        )}

        <div className="space-y-4">
          {preset.kind === 'progression' && (
            <div className={mobileInstrument === 'piano' ? 'block' : 'hidden md:block'}>
              <PianoKeyboard
                startOctave={4}
                octaves={1}
                keyId={keyId}
                labelMode={progress.settings.noteLabelMode}
                activeMidis={liveActiveMidis}
                chordMidis={currentChord?.pianoMidis ?? []}
                scaleMidis={scaleMidis}
                onNoteDown={(midi) => evaluateLiveNote(midi)}
              />
            </div>
          )}

          <div
            className={
              preset.kind === 'bass-fretboard' || mobileInstrument === 'bass'
                ? 'block'
                : 'hidden md:block'
            }
          >
            <BassFretboard
              keyId={keyId}
              initialWindow={preset.kind === 'bass-fretboard' ? 'all' : '0-5'}
              labelMode={progress.settings.noteLabelMode}
              flipStrings={progress.settings.bassFlipView}
              onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
              activeMidis={mappedBassLiveMidis}
              targetMidis={
                preset.kind === 'bass-fretboard'
                  ? [bassTarget.midi]
                  : currentChord
                    ? [currentChord.bassMidi]
                    : []
              }
              chordMidis={
                preset.kind === 'progression' && currentChord
                  ? [currentChord.bassMidi, ...currentChord.pianoMidis]
                  : []
              }
              scaleMidis={preset.kind === 'progression' ? scaleMidis : []}
              onNoteDown={(midi) => evaluateLiveNote(midi)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
