import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  Square,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ARCADE_MODES,
  ArcadeModeId,
  ArcadeQuestion,
  Difficulty,
  generateArcadeRound,
  gradeArcadeAnswer,
  normalizeMidisToOctave,
} from './generators';
import { audioEngine } from '../../audio/engine';
import { LiveNoteEvent, useLiveInput } from '../../audio/LiveInputContext';
import { mapDetectedMidiForBass } from '../../audio/pitchDetector';
import { useAppStore } from '../../store/AppContext';
import { formatNoteLabel, getMajorScaleMidis, isSamePitchClass } from '../../theory';
import { BassFretboard } from '../../components/instruments/BassFretboard';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { LiveInputBar } from '../../components/LiveInputBar';
import { AhaCard } from '../../components/AhaCard';

export interface ArcadeGameSessionProps {
  mode: ArcadeModeId;
  difficulty: Difficulty;
  onExit: () => void;
  onOpenCodex: (codexId: string) => void;
}

export const ArcadeGameSession: React.FC<ArcadeGameSessionProps> = ({
  mode,
  difficulty,
  onExit,
  onOpenCodex,
}) => {
  const { progress, recordArcadeScore, updateSettings } = useAppStore();
  const { liveActiveMidis, subscribeNoteOn } = useLiveInput();
  const modeMeta = ARCADE_MODES.find((m) => m.id === mode)!;

  const [questions, setQuestions] = useState<ArcadeQuestion[]>(() =>
    generateArcadeRound(mode, difficulty, 8)
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [answered, setAnswered] = useState<'correct' | 'wrong' | null>(null);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [motifInput, setMotifInput] = useState<number[]>([]);
  const [builderSelected, setBuilderSelected] = useState<number[]>([]);
  const [isPlayingLoop, setIsPlayingLoop] = useState(false);
  const [bassSolo, setBassSolo] = useState(false);
  const [wrongList, setWrongList] = useState<ArcadeQuestion[]>([]);
  const [isWrongRetry, setIsWrongRetry] = useState(false);
  const [finished, setFinished] = useState(false);
  const previewTimerRef = useRef<number | null>(null);
  const builderSelectedRef = useRef<number[]>([]);
  builderSelectedRef.current = builderSelected;

  const q = questions[idx];
  const isInstrumentMode = Boolean(
    q &&
      (q.mode === 'bass-root' ||
        q.mode === 'fret-key-flash' ||
        q.mode === 'chord-builder' ||
        q.mode === 'interval-motif')
  );

  const previewButton = (item: ArcadeQuestion, reveal: boolean) => {
    const notes = item.preview;
    if (!notes || progress.settings.silentMode || (!reveal && item.mode !== 'interval-sprint')) return null;
    return (
      <button type="button" className="mt-2 shrink-0 rounded-xl bg-[#EFF4FF] px-3 py-2 text-xs font-bold text-[#2563EB]"
        onClick={() => audioEngine.playSequence(notes.map((midi, i) => ({
          midi, delayMs: i * 650, duration: 0.6,
        })))}>
        {item.mode === 'interval-sprint' ? '试听两音' : '试听答案'}
      </button>
    );
  };

  const clearPreviewTimer = () => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  };

  useEffect(() => {
    const unsubStop = audioEngine.subscribeLoopStop(() => {
      clearPreviewTimer();
      setIsPlayingLoop(false);
    });
    return unsubStop;
  }, []);

  useEffect(() => {
    clearPreviewTimer();
    audioEngine.stopLoop();
    setIsPlayingLoop(false);
    setBassSolo(false);
    setAnswered(null);
    setPickedOption(null);
    setMotifInput([]);
    setBuilderSelected([]);
    return () => {
      clearPreviewTimer();
      audioEngine.stopLoop();
    };
  }, [idx, questions]);

  const playQuestionAudio = (customSolo?: boolean) => {
    if (!q) return;
    const useSolo = customSolo ?? bassSolo;
    clearPreviewTimer();
    audioEngine.stopLoop();

    if (q.bars && q.style && q.bpm) {
      setIsPlayingLoop(true);
      const startGroove = () => {
        previewTimerRef.current = null;
        void audioEngine.startLoop({
          bars: q.bars!,
          keyId: q.keyId,
          style: q.style!,
          bpm: q.bpm!,
          stems: useSolo
            ? { piano: false, bass: true, drums: false }
            : { piano: true, bass: true, drums: true },
          loop: true,
        });
      };
      if (q.mode === 'progression' && q.tonicMidis) {
        audioEngine.playPiano(q.tonicMidis, 0.7);
        previewTimerRef.current = window.setTimeout(startGroove, 750);
      } else {
        startGroove();
      }
      return;
    }

    if (q.chordMidis) {
      audioEngine.playPiano(q.chordMidis, 1.15);
      return;
    }

    if (q.motifMidis) {
      const seq: Array<{ midi: number | number[]; delayMs: number; duration?: number }> = [];
      if (q.tonicMidis) {
        seq.push({ midi: q.tonicMidis, delayMs: 0, duration: 0.65 });
      }
      q.motifMidis.forEach((m, i) => {
        seq.push({ midi: m, delayMs: 850 + i * 420, duration: 0.45 });
      });
      audioEngine.playSequence(seq);
    }
  };

  const togglePlay = () => {
    if (isPlayingLoop) {
      audioEngine.stopLoop();
      setIsPlayingLoop(false);
    } else {
      playQuestionAudio();
    }
  };

  const toggleBassSolo = () => {
    const next = !bassSolo;
    setBassSolo(next);
    if (isPlayingLoop) {
      audioEngine.updateLoopOptions({
        stems: next ? { piano: false, bass: true, drums: false } : { piano: true, bass: true, drums: true },
      });
    }
  };

  const commitAnswer = (answer: unknown, optionId?: string) => {
    if (answered || !q) return;
    audioEngine.stopLoop();
    setIsPlayingLoop(false);
    if (optionId) setPickedOption(optionId);

    const ok = gradeArcadeAnswer(q, answer);
    if (ok) {
      const nextCombo = combo + 1;
      const gain = 100 + (nextCombo - 1) * 20;
      setCombo(nextCombo);
      setScore((s) => s + gain);
      setAnswered('correct');
    } else {
      setCombo(0);
      setAnswered('wrong');
      setWrongList((prev) => [...prev, q]);
    }
  };

  const handleMotifTap = (midi: number) => {
    if (answered || !q?.motifMidis) return;
    const next = [...motifInput, midi];
    setMotifInput(next);
    if (next.length >= q.motifMidis.length) {
      commitAnswer(next);
    }
  };

  const handleBuilderToggleKey = (midi: number) => {
    if (answered) return;
    setBuilderSelected((prev) =>
      prev.includes(midi) ? prev.filter((m) => m !== midi) : [...prev, midi]
    );
  };

  // Wire live Web MIDI / Mic input into interactive instrument modes
  const liveArcadeHandlerRef = useRef<(ev: LiveNoteEvent) => void>(() => {});
  liveArcadeHandlerRef.current = (ev: LiveNoteEvent) => {
    if (finished || answered || !q || !isInstrumentMode) return;
    if (q.mode === 'bass-root') {
      commitAnswer(mapDetectedMidiForBass(ev.midi));
      return;
    }
    if (q.mode === 'fret-key-flash') {
      commitAnswer(q.targetInstrument === 'bass' ? mapDetectedMidiForBass(ev.midi) : ev.midi);
      return;
    }
    if (q.mode === 'interval-motif') {
      handleMotifTap(ev.midi);
      return;
    }
    if (q.mode === 'chord-builder' && q.builderTargetMidis) {
      const normalized = normalizeMidisToOctave([ev.midi], 4)[0];
      const curr = builderSelectedRef.current;
      const alreadyHasPc = curr.some((m) => isSamePitchClass(m, normalized));
      if (!alreadyHasPc) {
        const next = [...curr, normalized];
        builderSelectedRef.current = next;
        handleBuilderToggleKey(normalized);
        if (gradeArcadeAnswer(q, next)) {
          commitAnswer(next);
        }
      }
    }
  };

  useEffect(() => {
    return subscribeNoteOn((ev) => {
      liveArcadeHandlerRef.current(ev);
    });
  }, [subscribeNoteOn]);

  const liveMappedBassMidis = liveActiveMidis.map((m) => mapDetectedMidiForBass(m));
  const liveNormalizedPianoMidis = normalizeMidisToOctave(liveActiveMidis, 4);

  const handleNext = () => {
    if (idx + 1 < questions.length) {
      setIdx((i) => i + 1);
    } else {
      if (!isWrongRetry) {
        const xp = Math.max(20, Math.round(score / 15));
        recordArcadeScore(`${mode}:${difficulty}`, score, xp);
      }
      setFinished(true);
    }
  };

  const restart = () => {
    setQuestions(generateArcadeRound(mode, difficulty, 8));
    setIdx(0);
    setScore(0);
    setCombo(0);
    setWrongList([]);
    setIsWrongRetry(false);
    setFinished(false);
  };

  const retryWrongOnly = () => {
    if (wrongList.length === 0) return;
    audioEngine.stopLoop();
    setQuestions([...wrongList]);
    setIdx(0);
    setScore(0);
    setCombo(0);
    setWrongList([]);
    setIsWrongRetry(true);
    setFinished(false);
  };

  if (finished) {
    const correctCount = questions.length - wrongList.length;
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-[#E3E7F0] bg-white p-5 shadow-xs">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFBEB]">
            <Trophy className="h-8 w-8 text-[#D98A16]" />
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-[#141923]">{modeMeta.title} · 本局结算</h2>
          <div className="mt-3 flex justify-center gap-6 tabular-nums">
            <div>
              <div className="text-2xl font-extrabold text-[#E63973]">{score}</div>
              <div className="text-xs text-[#5A6475]">本局得分</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#10B981]">
                {correctCount}/{questions.length}
              </div>
              <div className="text-xs text-[#5A6475]">命中题数</div>
            </div>
          </div>
        </div>

        {wrongList.length > 0 && (
          <div className="rounded-2xl bg-[#F5F6FA] p-3.5">
            <h3 className="text-xs font-bold text-[#141923]">错题回放复盘（{wrongList.length} 题）</h3>
            <div className="mt-2 space-y-2">
              {wrongList.map((wq) => (
                <div
                  key={wq.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-xs ring-1 ring-[#E3E7F0]"
                >
                  <div>
                    <p>{wq.prompt}</p>
                    <div className="font-bold text-[#141923]">答案：{wq.correctLabel}</div>
                    <div className="text-[#5A6475]">{wq.aha.summary}</div>
                  </div>
                  {previewButton(wq, true)}
                  {!wq.silentFriendly && (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.stopLoop();
                        if (wq.bars && wq.style && wq.bpm) {
                          void audioEngine.startLoop({
                            bars: wq.bars,
                            keyId: wq.keyId,
                            style: wq.style,
                            bpm: wq.bpm,
                            loop: false,
                          });
                        } else if (wq.chordMidis) {
                          audioEngine.playPiano(wq.chordMidis, 1);
                        } else if (wq.motifMidis) {
                          audioEngine.playSequence(
                            wq.motifMidis.map((m, i) => ({ midi: m, delayMs: i * 380 }))
                          );
                        }
                      }}
                      className="shrink-0 rounded-lg bg-[#FDF2F6] px-2.5 py-1.5 font-bold text-[#E63973]"
                    >
                      重听
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExit}
            className="flex-1 rounded-2xl border border-[#E3E7F0] bg-white py-2.5 text-sm font-bold text-[#141923]"
          >
            返回大厅
          </button>
          {wrongList.length > 0 && (
            <button
              type="button"
              onClick={retryWrongOnly}
              className="flex-1 rounded-2xl bg-[#141923] px-3 py-2.5 text-sm font-bold text-white hover:bg-[#2A3346]"
            >
              只练本局错题
            </button>
          )}
          <button
            type="button"
            onClick={restart}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#E63973] py-2.5 text-sm font-bold text-white"
          >
            <RotateCcw className="h-4 w-4" />
            再来一局
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            audioEngine.stopLoop();
            onExit();
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-3 py-1.5 text-xs font-bold text-[#141923]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          退出
        </button>

        <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
          <span className="text-[#5A6475]">
            第 {idx + 1}/{questions.length} 题
          </span>
          <span className="rounded-full bg-[#FDF2F6] px-2.5 py-1 text-[#E63973]">{score} 分</span>
          {combo > 1 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF7ED] px-2 py-1 text-[#EA580C]">
              <Flame className="h-3.5 w-3.5 fill-current" />
              {combo}x
            </span>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-xs sm:p-5">
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${modeMeta.accent}`}>
          {modeMeta.title}{q.mode !== 'scale-builder' && q.mode !== 'interval-sprint' && q.mode !== 'diatonic-transpose' && <> · {q.keyId} 大调</>}
        </span>
        <p className="mt-2 text-sm font-bold text-[#141923]">{q.prompt}</p>
        {previewButton(q, Boolean(answered))}

        {/* Playback strip (only for audio-based modes) */}
        {!q.silentFriendly && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[#F5F6FA] p-2.5">
            <button
              type="button"
              onClick={togglePlay}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white ${
                isPlayingLoop ? 'bg-[#141923]' : 'bg-[#E63973] hover:bg-[#D12862]'
              }`}
            >
              {isPlayingLoop ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              {isPlayingLoop ? '停止' : '播放题目音频'}
            </button>

            {q.mode === 'bass-root' && (
              <button
                type="button"
                onClick={toggleBassSolo}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  bassSolo
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-[#E3E7F0] bg-white text-[#2563EB]'
                }`}
              >
                {bassSolo ? '已独奏贝斯' : '求助：独奏贝斯'}
              </button>
            )}
          </div>
        )}

        {/* Mode-specific Answer Surface */}
        {isInstrumentMode && (
          <LiveInputBar
            compact
            defaultPreset={
              q.mode === 'bass-root' || (q.mode === 'fret-key-flash' && q.targetInstrument === 'bass')
                ? 'bass'
                : 'piano'
            }
            listeningLabel={answered ? undefined : '真手实弹实时判分中'}
            className="mt-3"
          />
        )}

        <div className="mt-4">
          {q.mode === 'bass-root' && (
            <BassFretboard
              keyId={q.keyId}
              labelMode={progress.settings.noteLabelMode}
              flipStrings={progress.settings.bassFlipView}
              onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
              activeMidis={liveMappedBassMidis}
              targetMidis={answered ? [q.targetBassMidi!] : []}
              onNoteDown={(midi) => commitAnswer(midi)}
            />
          )}

          {q.mode === 'fret-key-flash' && q.targetInstrument === 'bass' && (
            <BassFretboard
              keyId={q.keyId}
              labelMode={answered ? 'cde' : 'off'}
              flipStrings={progress.settings.bassFlipView}
              onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
              activeMidis={liveMappedBassMidis}
              targetMidis={answered && q.targetNoteMidi !== undefined ? [q.targetNoteMidi] : []}
              onNoteDown={(midi) => commitAnswer(midi)}
            />
          )}

          {q.mode === 'fret-key-flash' && q.targetInstrument === 'piano' && (
            <PianoKeyboard
              startOctave={4}
              octaves={1}
              allowOctaveShift={false}
              keyId={q.keyId}
              labelMode={answered ? 'cde' : 'off'}
              activeMidis={liveNormalizedPianoMidis}
              targetMidis={answered && q.targetNoteMidi !== undefined ? [q.targetNoteMidi] : []}
              onNoteDown={(midi) => commitAnswer(midi)}
            />
          )}

          {q.mode === 'chord-builder' && q.builderTargetMidis && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F6FA] px-3 py-2 text-xs">
                <div className="font-bold text-[#141923]">
                  已点亮（{builderSelected.length} / {q.builderNoteCount}）：
                  <span className="ml-1 text-[#E63973]">
                    {builderSelected.length > 0
                      ? builderSelected.map((m) => formatNoteLabel(m, 'cde', q.keyId)).join(' · ')
                      : '点击下方琴键或用 MIDI 键盘弹响组成音'}
                  </span>
                </div>
                {!answered && builderSelected.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBuilderSelected([])}
                    className="font-bold text-[#5A6475] hover:text-[#141923]"
                  >
                    清空重选
                  </button>
                )}
              </div>

              <PianoKeyboard
                startOctave={4}
                octaves={1}
                allowOctaveShift={false}
                keyId={q.keyId}
                labelMode={answered || q.builderShowLabels ? 'cde' : 'off'}
                activeMidis={Array.from(new Set([...builderSelected, ...liveNormalizedPianoMidis]))}
                targetMidis={answered ? q.builderTargetMidis : []}
                onNoteDown={handleBuilderToggleKey}
              />

              {!answered && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={builderSelected.length < (q.builderNoteCount ?? 3)}
                    onClick={() => commitAnswer(builderSelected)}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-[#141923] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2A3346] disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
                    验证和弦拼图
                  </button>
                </div>
              )}
            </div>
          )}

          {q.mode === 'interval-motif' && q.motifMidis && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {q.motifMidis.map((_, slotIdx) => (
                  <div
                    key={slotIdx}
                    className={`flex h-11 flex-1 items-center justify-center rounded-xl border-2 text-sm font-extrabold ${
                      motifInput[slotIdx] !== undefined
                        ? 'border-[#141923] bg-[#F5F6FA] text-[#141923]'
                        : 'border-dashed border-[#CBD3E1] text-[#9CA3AF]'
                    }`}
                  >
                    {motifInput[slotIdx] !== undefined
                      ? formatNoteLabel(
                          motifInput[slotIdx],
                          progress.settings.noteLabelMode === 'off' ? 'cde' : progress.settings.noteLabelMode,
                          q.keyId
                        )
                      : `音 ${slotIdx + 1}`}
                  </div>
                ))}
                {!answered && motifInput.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMotifInput([])}
                    className="rounded-xl border border-[#E3E7F0] px-2.5 py-2 text-xs font-semibold text-[#5A6475]"
                  >
                    重按
                  </button>
                )}
              </div>
              <PianoKeyboard
                startOctave={4}
                octaves={1}
                keyId={q.keyId}
                labelMode={progress.settings.noteLabelMode}
                activeMidis={liveNormalizedPianoMidis}
                scaleMidis={getMajorScaleMidis(q.keyId, 4)}
                targetMidis={answered ? normalizeMidisToOctave(q.motifMidis, 4) : []}
                onNoteDown={handleMotifTap}
              />
            </div>
          )}

          {q.options && (
            <div role="group" aria-label="答案选项" className="grid gap-2.5 sm:grid-cols-2">
              {q.options.map((opt) => {
                const isCorrectOpt = opt.id === q.correctId;
                const isPicked = pickedOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(answered)}
                    onClick={() => commitAnswer(opt.id, opt.id)}
                    className={`rounded-2xl border-2 p-3.5 text-left transition ${
                      answered && isCorrectOpt
                        ? 'border-[#10B981] bg-[#ECFDF5]'
                        : answered && isPicked && !isCorrectOpt
                          ? 'border-[#EF4444] bg-[#FEF2F2]'
                          : 'border-[#E3E7F0] bg-white hover:border-[#E63973]'
                    }`}
                  >
                    <div className="text-sm font-extrabold text-[#141923]">{opt.label}</div>
                    {opt.sub && <div className="mt-0.5 text-xs text-[#5A6475]">{opt.sub}</div>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Result & Instant Aha! Card */}
        {answered && (
          <div className="mt-4 space-y-3">
            <div
              className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-bold ${
                answered === 'correct'
                  ? 'bg-[#ECFDF5] text-[#065F46]'
                  : 'bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {answered === 'correct' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" />
              ) : (
                <XCircle className="h-5 w-5 shrink-0 text-[#EF4444]" />
              )}
              <span>
                {answered === 'correct' ? `漂亮！命中 ${q.correctLabel}` : `正确答案：${q.correctLabel}`}
              </span>
            </div>

            <AhaCard
              title={q.silentFriendly ? "💡 解题思路" : "💡 听音小贴士"}
              summary={q.aha.summary}
              jpopTip={q.aha.jpopTip}
              codexId={q.aha.codexId}
              onOpenCodex={onOpenCodex}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#141923] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2A3346]"
              >
                {idx + 1 < questions.length ? '下一题' : '查看结算'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
