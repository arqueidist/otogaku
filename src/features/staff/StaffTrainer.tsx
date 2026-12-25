import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Info,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  generateStaffQuestion,
  gradeStaffAnswer,
  isBassInputAllowed,
  NOTE_BUTTONS_ACCIDENTAL,
  NOTE_BUTTONS_NATURAL,
  resolveLiveBassJudgeMidi,
  STAFF_TIERS,
  StaffAnswerPayload,
  StaffClefMode,
  StaffInputMode,
  StaffQuestion,
  StaffTier,
} from './staffQuiz';
import { StaffDisplay } from '../../components/instruments/StaffDisplay';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { BassFretboard } from '../../components/instruments/BassFretboard';
import { LiveInputBar } from '../../components/LiveInputBar';
import { useAppStore } from '../../store/AppContext';
import { audioEngine } from '../../audio/engine';
import { useLiveInput, LiveNoteEvent } from '../../audio/LiveInputContext';
import { mapDetectedMidiForBass } from '../../audio/pitchDetector';
import {
  formatNoteLabel,
  getKeyInfo,
  getMajorScaleMidis,
  isSamePitchClass,
  normalizePc,
  pitchClassName,
} from '../../theory';

export interface StaffTrainerProps {
  onOpenCodex: (codexId: string) => void;
}

const CLEF_TABS: Array<{ id: StaffClefMode; label: string; sub: string }> = [
  { id: 'treble', label: '高音谱表', sub: '钢琴右手' },
  { id: 'bass', label: '低音谱表', sub: '左手 & 贝斯' },
  { id: 'grand', label: '大谱表', sub: '钢琴双行' },
];

import { generateDrill, DrillKind } from './staffQuiz';
import '../learn/labs.css';

const drills = ['四级阶梯', '调号速读与按调识谱', '五线谱音程辨识'];
export const StaffTrainer: React.FC<StaffTrainerProps> = (props) => {
  const [mode, setMode] = useState(0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#E3E7F0] bg-white p-1.5 shadow-2xs">
        {drills.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={mode === i}
            onClick={() => setMode(i)}
            className={`rounded-xl px-2 py-2.5 text-xs font-extrabold transition ${
              mode === i
                ? 'bg-[#141923] text-white shadow-xs'
                : 'text-[#5A6475] hover:bg-[#F5F6FA]'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      {mode === 0 && <Ladder {...props} />}
      {mode !== 0 && <StaffDrill key={mode} interval={mode === 2} />}
    </div>
  );
};

function StaffDrill({interval}:{interval:boolean}) {
  const { progress, recordStaffAttempt } = useAppStore();
  const kinds: DrillKind[] = interval ? ['interval'] : ['major','pitch','minor','pitch'];
  const [round,setRound] = useState(0);
  const [q,setQ] = useState(()=>generateDrill('treble',kinds[0]));
  const [picked,setPicked] = useState('');
  const [streak,setStreak] = useState(0);

  const bucketKey = `drill:${interval ? 'interval' : 'keysig'}:${q.clef}`;
  const stat = progress.staffStats?.[bucketKey] ?? { attempts: 0, correct: 0, bestSprint: 0 };
  const accuracyPct = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0;

  const playDrillAudio = (item = q) => {
    if (progress.settings.silentMode) return;
    if (item.midis.length === 2) {
      const [low, high] = item.midis;
      audioEngine.playSequence?.([
        { midi: low, delayMs: 0, duration: 0.45, instrument: 'piano' },
        { midi: high, delayMs: 360, duration: 0.45, instrument: 'piano' },
        { midi: [low, high], delayMs: 760, duration: 0.8, instrument: 'piano' },
      ]);
    } else if (item.midis.length === 1) {
      audioEngine.playPiano?.(item.midis[0], 0.65);
    } else {
      const scale = getMajorScaleMidis(item.keyId, 4);
      const triad = item.answer.endsWith('m')
        ? [scale[5] - 12, scale[0], scale[2]]
        : [scale[0], scale[2], scale[4]];
      audioEngine.playPiano?.(triad, 0.75);
    }
  };

  function next(clef: 'treble'|'bass', n:number) {
    setRound(n);
    setPicked('');
    setQ(generateDrill(clef,kinds[n%kinds.length]));
  }

  function handlePick(choice: string) {
    if (picked) return;
    const ok = choice === q.answer;
    setPicked(choice);
    setStreak((prev) => (ok ? prev + 1 : 0));
    recordStaffAttempt?.(bucketKey, ok);
    playDrillAudio(q);
  }

  return (
    <section className="space-y-3.5 rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
        <div className="inline-flex rounded-xl bg-[#F5F6FA] p-1">
          {(['treble', 'bass'] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={q.clef === c}
              onClick={() => next(c, round)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                q.clef === c
                  ? 'bg-[#141923] text-white shadow-2xs'
                  : 'text-[#5A6475] hover:text-[#141923]'
              }`}
            >
              {c === 'bass' ? '贝斯低音谱' : '高音谱'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[#5A6475]">
          <span>
            历史正确率 <strong className="text-[#141923]">{accuracyPct}%</strong>
            {stat.attempts > 0 ? ` (${stat.correct}/${stat.attempts})` : ''}
          </span>
          {streak > 0 && (
            <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[#059669]">连对 {streak}</span>
          )}
          {!progress.settings.silentMode && (
            <button
              type="button"
              onClick={() => playDrillAudio(q)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E3E7F0] bg-[#F5F6FA] px-2.5 py-1 text-[11px] text-[#141923]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#E63973]" />
              听音
            </button>
          )}
        </div>
      </div>

      <h4 className="text-base font-extrabold text-[#141923]">{q.prompt}</h4>

      <StaffDisplay
        clef={q.clef}
        midis={q.midis}
        spellings={q.spellings}
        keyId={q.keyId}
        bass8vb={false}
      />

      {interval && (
        <p className="rounded-xl bg-[#F5F6FA] px-3 py-2 text-xs leading-relaxed text-[#5A6475]">
          线到线、间到间看三、五、七度。线到间或间到线看二、四、六、八度。再数半音定性质。
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {q.choices.map((s) => {
          const isPicked = picked === s;
          const isRight = s === q.answer;
          return (
            <button
              key={s}
              type="button"
              disabled={!!picked}
              aria-pressed={isPicked}
              onClick={() => handlePick(s)}
              className={`min-h-11 rounded-xl border-2 px-3 py-2 text-sm font-extrabold transition ${
                picked && isRight
                  ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
                  : isPicked && !isRight
                    ? 'border-[#EF4444] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#E3E7F0] bg-white text-[#141923] hover:border-[#E63973] disabled:opacity-60'
              }`}
            >
              {s}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="space-y-2.5">
          <div
            role="status"
            className={`rounded-2xl p-3.5 text-xs leading-relaxed ${
              picked === q.answer
                ? 'bg-[#ECFDF5] text-[#065F46]'
                : 'bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            <strong className="text-sm font-extrabold">
              {picked === q.answer ? '答对了' : '正确答案'} · {q.answer}
            </strong>
            <p className="mt-1">{q.explanation}</p>
          </div>
          <button
            type="button"
            onClick={() => next(q.clef, round + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141923] px-4 py-2 text-xs font-bold text-white hover:bg-[#2A3346]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            下一题
          </button>
        </div>
      )}
    </section>
  );
}

const Ladder: React.FC<StaffTrainerProps> = ({ onOpenCodex }) => {
  const { progress, recordStaffAttempt, updateSettings } = useAppStore();
  const { isAnyInputActive, liveActiveMidis, midiActiveMidis, subscribeNoteOn } = useLiveInput();

  const [clef, setClef] = useState<StaffClefMode>('treble');
  const [tier, setTier] = useState<StaffTier>(1);
  const [inputMode, setInputMode] = useState<StaffInputMode>('piano');
  const [playMode, setPlayMode] = useState<'practice' | 'sprint'>('practice');
  const [smartOctave, setSmartOctave] = useState(true);

  const [question, setQuestion] = useState<StaffQuestion>(() => generateStaffQuestion('treble', 1));
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [streak, setStreak] = useState(0);

  // Tier 4 state
  const [pickedChord, setPickedChord] = useState<string | null>(null);
  const [pickedInv, setPickedInv] = useState<'root' | 'inv' | null>(null);
  const [pianoChordNotes, setPianoChordNotes] = useState<number[]>([]);
  const chordBufferRef = useRef<number[]>([]);
  const lastChordNoteTimeRef = useRef<number>(0);

  // 2-minute Sprint state
  const [sprintActive, setSprintActive] = useState(false);
  const [sprintDone, setSprintDone] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintCorrect, setSprintCorrect] = useState(0);
  const [sprintTotal, setSprintTotal] = useState(0);
  const sprintNextTimerRef = useRef<number | null>(null);

  const clearSprintNextTimer = () => {
    if (sprintNextTimerRef.current !== null) {
      window.clearTimeout(sprintNextTimerRef.current);
      sprintNextTimerRef.current = null;
    }
  };

  const bassAllowed = isBassInputAllowed(clef, tier);
  const bucketKey = `${clef}:t${tier}`;
  const stat = progress.staffStats[bucketKey] ?? { attempts: 0, correct: 0, bestSprint: 0 };

  // Auto-guard Bass fretboard input when switching away from Bass Clef Tier 1-3
  useEffect(() => {
    if (!bassAllowed && inputMode === 'bass') {
      setInputMode('piano');
    }
  }, [bassAllowed, inputMode]);

  const loadNextQuestion = (nextClef = clef, nextTier = tier) => {
    setQuestion(generateStaffQuestion(nextClef, nextTier));
    setFeedback(null);
    setPickedChord(null);
    setPickedInv(null);
    setPianoChordNotes([]);
    chordBufferRef.current = [];
  };

  useEffect(() => {
    clearSprintNextTimer();
    loadNextQuestion(clef, tier);
    return clearSprintNextTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clef, tier]);

  // Sprint countdown timer
  useEffect(() => {
    if (!sprintActive) {
      clearSprintNextTimer();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          clearSprintNextTimer();
          setSprintActive(false);
          setSprintDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      window.clearInterval(timer);
      clearSprintNextTimer();
    };
  }, [sprintActive]);

  const startSprint = () => {
    setPlayMode('sprint');
    setSprintActive(true);
    setSprintDone(false);
    setSecondsLeft(120);
    setSprintScore(0);
    setSprintCorrect(0);
    setSprintTotal(0);
    setStreak(0);
    loadNextQuestion(clef, tier);
  };

  const playTargetAudio = () => {
    if (question.tier === 4) {
      audioEngine.playPiano(question.writtenMidis, 0.9);
    } else if (inputMode === 'bass' && question.activeStave === 'bass') {
      audioEngine.playBass(question.soundingMidis[0], 0.65);
    } else {
      audioEngine.playPiano(question.writtenMidis[0], 0.65);
    }
  };

  const submitAnswer = (payload: StaffAnswerPayload, modeOverride?: StaffInputMode) => {
    if (playMode === 'sprint' && !sprintActive) return;
    const effectiveMode = modeOverride ?? inputMode;
    const ok = gradeStaffAnswer(question, effectiveMode, payload);

    if (ok) {
      const nextStreak = streak + 1;
      const nextScore = sprintScore + 10 + Math.min(20, (nextStreak - 1) * 2);
      setStreak(nextStreak);
      playTargetAudio();
      if (playMode === 'sprint') {
        setSprintScore(nextScore);
        setSprintCorrect((c) => c + 1);
        setSprintTotal((t) => t + 1);
        recordStaffAttempt(bucketKey, true, nextScore);
        setFeedback({ ok: true, text: `命中 ${question.answerLabel}！` });
        clearSprintNextTimer();
        sprintNextTimerRef.current = window.setTimeout(() => loadNextQuestion(clef, tier), 380);
      } else {
        recordStaffAttempt(bucketKey, true);
        setFeedback({ ok: true, text: `正确！这就是 ${question.answerLabel} · ${question.mnemonic}` });
      }
    } else {
      setStreak(0);
      if (playMode === 'sprint') {
        setSprintTotal((t) => t + 1);
        recordStaffAttempt(bucketKey, false, sprintScore);
        setFeedback({ ok: false, text: `正确答案是 ${question.answerLabel}` });
        clearSprintNextTimer();
        sprintNextTimerRef.current = window.setTimeout(() => loadNextQuestion(clef, tier), 700);
      } else {
        recordStaffAttempt(bucketKey, false);
        playTargetAudio();
        setFeedback({ ok: false, text: `再看一眼：正确答案是 ${question.answerLabel}（已高亮提示）。${question.mnemonic}` });
      }
    }
  };

  const handlePianoTier4Tap = (midi: number) => {
    if (question.tier !== 4) {
      submitAnswer(midi);
      return;
    }
    const next = [...pianoChordNotes, midi];
    setPianoChordNotes(next);
    chordBufferRef.current = next;
    if (next.length >= question.writtenMidis.length) {
      submitAnswer(next, 'piano');
      setPianoChordNotes([]);
      chordBufferRef.current = [];
    }
  };

  // Real-time Web MIDI & Microphone judging
  const liveHandlerRef = useRef<(ev: LiveNoteEvent) => void>(() => {});
  liveHandlerRef.current = (ev: LiveNoteEvent) => {
    if (sprintDone) return;
    if (playMode === 'sprint' && (!sprintActive || feedback !== null)) return;
    if (playMode === 'practice' && feedback?.ok) return;

    if (question.tier === 4) {
      const now = Date.now();
      const heldSet = ev.source === 'midi' ? midiActiveMidis : [];
      const recentBuffer =
        now - lastChordNoteTimeRef.current <= 1800 ? chordBufferRef.current : [];
      const base = [...recentBuffer, ...heldSet, ev.midi];
      lastChordNoteTimeRef.current = now;

      // Deduplicate by pitch class so octave doubling on MIDI doesn't inflate chord note count
      const uniqueByPc: number[] = [];
      const seenPc = new Set<number>();
      for (const m of base) {
        const pc = normalizePc(m);
        if (!seenPc.has(pc)) {
          seenPc.add(pc);
          uniqueByPc.push(m);
        }
      }

      chordBufferRef.current = uniqueByPc;
      setPianoChordNotes(uniqueByPc);

      if (uniqueByPc.length >= question.writtenMidis.length) {
        submitAnswer(uniqueByPc, 'piano');
        chordBufferRef.current = [];
        setPianoChordNotes([]);
      }
      return;
    }

    const targetWritten = question.writtenMidis[0];
    const targetSounding = question.soundingMidis[0];

    if (inputMode === 'bass' && bassAllowed) {
      const judgedMidi = resolveLiveBassJudgeMidi(ev.midi, targetSounding, smartOctave);
      submitAnswer(judgedMidi, 'bass');
      return;
    }

    if (inputMode === 'buttons') {
      const noteName = pitchClassName(ev.midi, getKeyInfo(question.keyId).preferFlats);
      submitAnswer(noteName, 'buttons');
      return;
    }

    // Piano mode (Tier 1-3)
    const judgedMidi =
      smartOctave && question.tier === 3 && isSamePitchClass(ev.midi, targetWritten)
        ? targetWritten
        : ev.midi;
    submitAnswer(judgedMidi, 'piano');
  };

  useEffect(() => {
    return subscribeNoteOn((ev) => {
      liveHandlerRef.current(ev);
    });
  }, [subscribeNoteOn]);

  const liveMappedBassMidis = liveActiveMidis.map((m) => mapDetectedMidiForBass(m));
  const mergedPianoActiveMidis =
    liveActiveMidis.length > 0
      ? Array.from(new Set([...pianoChordNotes, ...liveActiveMidis]))
      : pianoChordNotes;

  const handleChordButtonPick = (chordLabel: string | null, inv: 'root' | 'inv' | null) => {
    const nextChord = chordLabel ?? pickedChord;
    const nextInv = inv ?? pickedInv;
    setPickedChord(nextChord);
    setPickedInv(nextInv);
    if (nextChord && nextInv) {
      submitAnswer({ chordLabel: nextChord, inversion: nextInv });
    }
  };

  // Auto-frame mobile 1-octave piano cleanly for Tier 1-2 & Tier 4
  const pianoStartOctave = (() => {
    const base = question.writtenMidis[0] ?? 60;
    const naturalOct = Math.max(2, Math.min(5, Math.floor(base / 12) - 1));
    if (tier <= 2 || tier === 4) return naturalOct;
    return question.activeStave === 'bass' ? 2 : 4;
  })();

  const accuracyPct = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : 0;
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      {/* Header & Mode controls */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-[#141923]">五线谱支线 · 每天 2 分钟无痛识谱</h1>
            <p className="mt-0.5 text-xs text-[#5A6475]">
              当前档位正确率 <span className="font-bold text-[#141923] tabular-nums">{accuracyPct}%</span>
              {stat.bestSprint > 0 && (
                <> · 冲刺最高 <span className="font-bold text-[#D98A16] tabular-nums">{stat.bestSprint} 分</span></>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCodex('staff-clefs-8vb')}
            className="inline-flex items-center gap-1 rounded-full bg-[#EFF4FF] px-3 py-1 text-xs font-bold text-[#2563EB]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            谱号与 8vb 图鉴
          </button>
        </div>

        {/* Clef selector */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {CLEF_TABS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSprintActive(false);
                setSprintDone(false);
                setClef(c.id);
              }}
              className={`rounded-2xl border px-2.5 py-2 text-left transition ${
                clef === c.id
                  ? 'border-[#141923] bg-[#141923] text-white'
                  : 'border-[#E3E7F0] bg-[#F5F6FA] text-[#141923] hover:bg-white'
              }`}
            >
              <div className="text-xs font-extrabold">{c.label}</div>
              <div className={`text-[10px] ${clef === c.id ? 'text-[#CBD5E1]' : 'text-[#5A6475]'}`}>
                {c.sub}
              </div>
            </button>
          ))}
        </div>

        {/* 4-tier progressive ladder */}
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STAFF_TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSprintActive(false);
                setSprintDone(false);
                setTier(t.id);
              }}
              className={`rounded-xl border p-2 text-left transition ${
                tier === t.id
                  ? 'border-[#E63973] bg-[#FDF2F6]'
                  : 'border-[#E3E7F0] bg-white hover:bg-[#FAFBFD]'
              }`}
            >
              <div className="text-xs font-bold text-[#141923]">{t.title}</div>
              <div className="mt-0.5 line-clamp-1 text-[10px] text-[#5A6475]">{t.desc}</div>
            </button>
          ))}
        </div>

        {/* Practice vs 2-min Sprint toggle */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2F7] pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlayMode('practice');
                setSprintActive(false);
                setSprintDone(false);
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                playMode === 'practice'
                  ? 'bg-[#10B981] text-white'
                  : 'bg-[#F5F6FA] text-[#5A6475]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              无压力练习
            </button>
            <button
              type="button"
              onClick={startSprint}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                playMode === 'sprint'
                  ? 'bg-[#E63973] text-white'
                  : 'bg-[#F5F6FA] text-[#5A6475]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              2 分钟冲刺
            </button>
          </div>

          <div className="flex items-center gap-1">
            {(['piano', 'bass', 'buttons'] as StaffInputMode[]).map((m) => {
              const disabled = m === 'bass' && !bassAllowed;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={disabled}
                  onClick={() => setInputMode(m)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    inputMode === m
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[#E3E7F0] bg-white text-[#5A6475] disabled:opacity-40'
                  }`}
                >
                  {m === 'piano' ? '钢琴作答' : m === 'bass' ? '贝斯作答' : '按钮作答'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sprint Finish Summary */}
      {sprintDone ? (
        <div className="rounded-3xl border border-[#E3E7F0] bg-white p-6 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFBEB]">
            <Trophy className="h-8 w-8 text-[#D98A16]" />
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-[#141923]">2 分钟识谱冲刺完成！</h2>
          <div className="mt-4 flex justify-center gap-6 tabular-nums">
            <div>
              <div className="text-2xl font-extrabold text-[#E63973]">{sprintScore}</div>
              <div className="text-xs text-[#5A6475]">本次得分</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#10B981]">
                {sprintCorrect}/{sprintTotal}
              </div>
              <div className="text-xs text-[#5A6475]">命中题数</div>
            </div>
          </div>
          <button
            type="button"
            onClick={startSprint}
            className="mt-5 inline-flex items-center gap-1.5 rounded-2xl bg-[#E63973] px-6 py-2.5 text-sm font-bold text-white"
          >
            <RotateCcw className="h-4 w-4" />
            再来一轮 2 分钟
          </button>
        </div>
      ) : (
        /* Active Quiz Surface */
        <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-xs sm:p-5">
          <LiveInputBar
            compact
            defaultPreset={inputMode === 'bass' ? 'bass' : 'piano'}
            listeningLabel="真手实弹实时判分中"
            className="mb-3"
          />

          {/* Status line */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
            <span className="text-[#5A6475]">
              调号：{getKeyInfo(question.keyId).label}
              {tier === 3 && inputMode === 'piano' && !smartOctave && ' · 需按准精确八度'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {isAnyInputActive && tier <= 3 && (
                <button
                  type="button"
                  aria-pressed={smartOctave}
                  onClick={() => setSmartOctave((v) => !v)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition ${
                    smartOctave
                      ? 'bg-[#EFF4FF] text-[#2563EB] ring-1 ring-[#BFDBFE]'
                      : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
                  }`}
                >
                  {smartOctave ? '智能八度匹配' : '严格八度判分'}
                </button>
              )}
              {playMode === 'sprint' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F6] px-2.5 py-0.5 text-[#E63973]">
                  <Clock className="h-3.5 w-3.5" />
                  {mins}:{secs} · {sprintScore}分
                </span>
              )}
              {streak > 0 && (
                <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[#059669]">
                  连对 {streak}
                </span>
              )}
              <button
                type="button"
                onClick={playTargetAudio}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E3E7F0] bg-[#F5F6FA] px-2 py-1 text-[11px] text-[#141923]"
                title="听这个音的声音"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#E63973]" />
                听音高
              </button>
            </div>
          </div>

          {inputMode === 'bass' && (
            <div className="mb-2.5 flex items-center gap-1.5 rounded-xl bg-[#EFF4FF] px-3 py-1.5 text-[11px] font-medium text-[#1D4ED8]">
              <Info className="h-3.5 w-3.5 shrink-0" />
              电贝斯实音比低音谱表低八度（8vb），相同实音的不同品位（如 E 弦 5 品 = 空弦 A）均算对！
            </div>
          )}

          {/* VexFlow Staff */}
          <StaffDisplay
            clef={clef}
            midis={question.activeStave === 'treble' || clef !== 'grand' ? question.writtenMidis : []}
            bassMidis={
              clef === 'grand'
                ? question.activeStave === 'bass'
                  ? question.writtenMidis
                  : []
                : undefined
            }
            keyId={question.keyId}
            bass8vb={false}
            highlightMidis={question.writtenMidis}
          />

          {/* Feedback banner */}
          {feedback && (
            <div
              className={`mt-3 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
                feedback.ok ? 'bg-[#ECFDF5] text-[#065F46]' : 'bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <div className="flex items-start gap-1.5">
                {feedback.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                )}
                <span>{feedback.text}</span>
              </div>
              {playMode === 'practice' && (
                <button
                  type="button"
                  onClick={() => loadNextQuestion(clef, tier)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#141923] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Play className="h-3 w-3 fill-current" />
                  下一题
                </button>
              )}
            </div>
          )}

          {/* Answer Input Area */}
          <div className="mt-4">
            {tier === 4 && question.chordMeta && inputMode === 'buttons' ? (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 text-xs font-bold text-[#5A6475]">1. 选出和弦名称</div>
                  <div className="grid grid-cols-4 gap-2">
                    {question.chordMeta.choices.map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => handleChordButtonPick(sym, null)}
                        className={`rounded-xl border-2 py-2.5 text-sm font-extrabold transition ${
                          pickedChord === sym
                            ? 'border-[#E63973] bg-[#FDF2F6] text-[#E63973]'
                            : 'border-[#E3E7F0] bg-white text-[#141923]'
                        }`}
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-xs font-bold text-[#5A6475]">2. 选出形状（原位 vs 转位）</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'root' as const, label: '原位（均匀雪人三连叠）' },
                      { id: 'inv' as const, label: '转位（上方有宽缝隙）' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChordButtonPick(null, opt.id)}
                        className={`rounded-xl border-2 py-2.5 text-xs font-bold transition ${
                          pickedInv === opt.id
                            ? 'border-[#2563EB] bg-[#EFF4FF] text-[#2563EB]'
                            : 'border-[#E3E7F0] bg-white text-[#141923]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : inputMode === 'buttons' ? (
              <div className="space-y-2">
                <div className="grid grid-cols-7 gap-1.5">
                  {NOTE_BUTTONS_NATURAL.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => submitAnswer(btn.id)}
                      className="flex flex-col items-center rounded-xl border border-[#CBD3E1] bg-white py-3 text-sm font-extrabold text-[#141923] hover:border-[#E63973] hover:bg-[#FDF2F6] active:scale-95"
                    >
                      <span>{btn.label}</span>
                      <span className="text-[10px] font-medium text-[#8E96A4]">{btn.solfege}</span>
                    </button>
                  ))}
                </div>
                {tier === 3 && (
                  <div className="grid grid-cols-5 gap-1.5">
                    {NOTE_BUTTONS_ACCIDENTAL.map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() =>
                          submitAnswer(getKeyInfo(question.keyId).preferFlats ? btn.alt : btn.id)
                        }
                        className="rounded-xl border border-[#1E2430] bg-[#1E2430] py-2 text-xs font-bold text-white hover:bg-[#E63973] active:scale-95"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : inputMode === 'bass' && bassAllowed ? (
              <BassFretboard
                keyId={question.keyId}
                labelMode={playMode === 'sprint' ? 'off' : progress.settings.noteLabelMode}
                flipStrings={progress.settings.bassFlipView}
                onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
                activeMidis={liveMappedBassMidis}
                targetMidis={feedback && !feedback.ok ? question.soundingMidis : []}
                onNoteDown={(midi) => submitAnswer(midi)}
              />
            ) : (
              <div className="space-y-2">
                {tier === 4 && (
                  <div className="flex items-center justify-between text-xs text-[#5A6475]">
                    <span>
                      已按组成音（{pianoChordNotes.length}/3）：
                      {pianoChordNotes
                        .map((m) => formatNoteLabel(m, 'cde', question.keyId))
                        .join(' - ') || '请依次按下或用 MIDI 同时弹出 3 个音'}
                    </span>
                    {pianoChordNotes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPianoChordNotes([]);
                          chordBufferRef.current = [];
                        }}
                        className="font-bold text-[#E63973]"
                      >
                        清空
                      </button>
                    )}
                  </div>
                )}
                <PianoKeyboard
                  startOctave={pianoStartOctave}
                  octaves={1}
                  allowOctaveShift={tier === 3}
                  keyId={question.keyId}
                  labelMode={playMode === 'sprint' ? 'off' : progress.settings.noteLabelMode}
                  activeMidis={mergedPianoActiveMidis}
                  targetMidis={feedback && !feedback.ok ? question.writtenMidis : []}
                  onNoteDown={handlePianoTier4Tap}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
