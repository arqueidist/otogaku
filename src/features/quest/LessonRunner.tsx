import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Play,
  Square,
  Star,
  Trophy,
} from 'lucide-react';
import { getLessonById } from '../../data/lessons';
import { CODEX_ENTRIES } from '../../data/codex';
import { audioEngine, StemState } from '../../audio/engine';
import { useAppStore } from '../../store/AppContext';
import { getMajorScaleMidis, isSamePitchClass, isSameSoundingPitch } from '../../theory';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { BassFretboard } from '../../components/instruments/BassFretboard';
import { StaffDisplay } from '../../components/instruments/StaffDisplay';
import { AhaCard } from '../../components/AhaCard';
import { TranscribeMiniCard } from './TranscribeMiniCard';

export interface LessonRunnerProps {
  lessonId: string;
  onExit: () => void;
  onOpenCodex: (codexId: string) => void;
}

export function shouldRevealLiveHint(
  cardType: 'listen-discover' | 'play-along' | 'ear-quiz' | 'transcribe-mini',
  solved: boolean
): boolean {
  return cardType === 'listen-discover' || cardType === 'play-along' || solved;
}

export const LessonRunner: React.FC<LessonRunnerProps> = ({
  lessonId,
  onExit,
  onOpenCodex,
}) => {
  const lesson = getLessonById(lessonId);
  const { progress, completeLesson, updateSettings } = useAppStore();

  const [cardIdx, setCardIdx] = useState(0);
  const [solved, setSolved] = useState(false);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showStaff, setShowStaff] = useState(false);

  // Audio playback state
  const [isLooping, setIsLooping] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const [stems, setStems] = useState<StemState>({ piano: true, bass: true, drums: true });
  const [activeBarIndex, setActiveBarIndex] = useState(-1);
  const [livePianoMidis, setLivePianoMidis] = useState<number[]>([]);
  const [liveBassMidi, setLiveBassMidi] = useState<number | null>(null);
  const [liveChordSymbol, setLiveChordSymbol] = useState<string>('');

  // Interactive step state
  const [playAlongStep, setPlayAlongStep] = useState(0);
  const [playedSet, setPlayedSet] = useState<Set<number>>(new Set());
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);

  const card = lesson?.cards[cardIdx];

  useEffect(() => {
    const unsubStop = audioEngine.subscribeLoopStop(() => {
      setIsLooping(false);
      setActiveBarIndex(-1);
    });
    return unsubStop;
  }, []);

  useEffect(() => {
    audioEngine.stopLoop();
    setIsLooping(false);
    setActiveBarIndex(-1);
    setLivePianoMidis([]);
    setLiveBassMidi(null);
    setLiveChordSymbol('');
    setPlayAlongStep(0);
    setPlayedSet(new Set());
    setSelectedOption(null);
    setWrongMsg(null);
    setSolved(card?.type === 'listen-discover');
    return () => {
      audioEngine.stopLoop();
    };
  }, [cardIdx, lessonId, card?.type]);

  if (!lesson || !card) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center">
        <p className="text-sm text-[#5A6475]">未找到该关卡</p>
        <button type="button" onClick={onExit} className="mt-3 rounded-xl bg-[#141923] px-4 py-2 text-xs font-bold text-white">
          返回关卡地图
        </button>
      </div>
    );
  }

  const toggleLoop = () => {
    if (!card.loop) return;
    if (isLooping) {
      audioEngine.stopLoop();
      setIsLooping(false);
      setActiveBarIndex(-1);
      return;
    }
    setIsLooping(true);
    void audioEngine.startLoop({
      ...card.loop,
      rate: slowMode ? 0.75 : 1,
      stems,
      onBarChange: (barIndex, chord, pianoMidis, bassMidi) => {
        setActiveBarIndex(barIndex);
        setLivePianoMidis(pianoMidis);
        setLiveBassMidi(bassMidi);
        setLiveChordSymbol(`${chord.degreeLabel} (${chord.symbol})`);
      },
    });
  };

  const applyRate = (nextSlow: boolean) => {
    setSlowMode(nextSlow);
    if (isLooping) audioEngine.updateLoopOptions({ rate: nextSlow ? 0.75 : 1 });
  };

  const toggleStem = (key: keyof StemState) => {
    const next = { ...stems, [key]: !stems[key] };
    setStems(next);
    if (isLooping) audioEngine.updateLoopOptions({ stems: next });
  };

  const soloBass = () => {
    const isAlreadySolo = stems.bass && !stems.piano && !stems.drums;
    const next: StemState = isAlreadySolo
      ? { piano: true, bass: true, drums: true }
      : { piano: false, bass: true, drums: false };
    setStems(next);
    if (isLooping) audioEngine.updateLoopOptions({ stems: next });
  };

  const playCardDemo = () => {
    if (card.loop) {
      toggleLoop();
      return;
    }
    if (card.type === 'listen-discover' && card.demoNotes) {
      audioEngine.playSequence(
        card.demoNotes.map((midi, i) => ({
          midi,
          delayMs: i * 380,
          duration: 0.48,
          instrument: card.instrument === 'bass' ? 'bass' : 'piano',
        })),
        (idx) => {
          const m = card.demoNotes![idx];
          if (card.instrument === 'bass') setLiveBassMidi(m);
          else setLivePianoMidis([m]);
        }
      );
    } else if (card.type === 'ear-quiz') {
      if (card.playChord) {
        audioEngine.playPiano(card.playChord, 1.1);
        setLivePianoMidis(card.playChord);
      } else if (card.playNotes) {
        audioEngine.playSequence(
          card.playNotes.map((midi, i) => ({
            midi,
            delayMs: i * 360,
            duration: 0.45,
            instrument: card.instrument === 'bass' ? 'bass' : 'piano',
          }))
        );
      }
    }
  };

  const handleInstrumentHit = (midi: number) => {
    if (card.type === 'play-along' || card.type === 'ear-quiz') {
      if (card.instrument === 'bass') setLiveBassMidi(midi);
      else setLivePianoMidis([midi]);
    } else {
      if (midi < 52) setLiveBassMidi(midi);
      else setLivePianoMidis([midi]);
    }

    if (solved) return;

    if (card.type === 'play-along') {
      const matcher = card.acceptPitchClass ? isSamePitchClass : isSameSoundingPitch;
      if (card.ordered) {
        const expected = card.targetMidis[playAlongStep];
        if (matcher(midi, expected)) {
          setWrongMsg(null);
          if (playAlongStep + 1 >= card.targetMidis.length) {
            setSolved(true);
          } else {
            setPlayAlongStep((s) => s + 1);
          }
        } else {
          setWrongMsg('差了一点，按绿框高亮提示的那一颗键/品位试试！');
        }
      } else {
        const hit = card.targetMidis.find((t) => matcher(midi, t));
        if (hit !== undefined) {
          const next = new Set(playedSet);
          next.add(hit);
          setPlayedSet(next);
          setWrongMsg(null);
          if (next.size >= card.targetMidis.length) {
            setSolved(true);
          }
        }
      }
    } else if (card.type === 'ear-quiz' && card.inputKind !== 'options' && card.correctMidi !== undefined) {
      const matcher = card.acceptPitchClass ? isSamePitchClass : isSameSoundingPitch;
      if (matcher(midi, card.correctMidi)) {
        setWrongMsg(null);
        setSolved(true);
      } else {
        setTotalMistakes((m) => m + 1);
        setWrongMsg('这个音高不太对，再听一遍提示音试试看！');
      }
    }
  };

  const handleOptionPick = (optId: string) => {
    if (solved || card.type !== 'ear-quiz') return;
    setSelectedOption(optId);
    if (optId === card.correctOptionId) {
      setWrongMsg(null);
      setSolved(true);
    } else {
      setTotalMistakes((m) => m + 1);
      setWrongMsg('还不太对，再听一遍音频里的细节试试！');
    }
  };

  const handleNext = () => {
    audioEngine.stopLoop();
    if (cardIdx + 1 < lesson.cards.length) {
      setCardIdx((i) => i + 1);
    } else {
      const stars: 1 | 2 | 3 = totalMistakes === 0 ? 3 : totalMistakes <= 2 ? 2 : 1;
      const score = Math.max(60, 100 - totalMistakes * 10);
      completeLesson(lesson.id, stars, score, lesson.codexIds);
      setFinished(true);
    }
  };

  if (finished) {
    const stars = totalMistakes === 0 ? 3 : totalMistakes <= 2 ? 2 : 1;
    const unlockedEntries = CODEX_ENTRIES.filter((c) => lesson.codexIds.includes(c.id));
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#E3E7F0] bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFBEB]">
          <Trophy className="h-8 w-8 text-[#D98A16]" />
        </div>
        <h2 className="mt-3 text-xl font-extrabold text-[#141923]">通关成功！</h2>
        <p className="mt-1 text-sm text-[#5A6475]">{lesson.title}</p>

        <div className="mt-4 flex justify-center gap-2">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={`h-8 w-8 ${
                n <= stars ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#E3E7F0]'
              }`}
            />
          ))}
        </div>

        <div className="mt-5 rounded-2xl bg-[#F5F6FA] p-4 text-left">
          <div className="text-xs font-bold text-[#5A6475]">本次点亮的乐理图鉴：</div>
          <div className="mt-2 space-y-2">
            {unlockedEntries.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => onOpenCodex(e.id)}
                className="flex w-full items-center justify-between rounded-xl bg-white px-3 py-2 text-left text-xs font-bold text-[#141923] ring-1 ring-[#E3E7F0] hover:ring-[#E63973]"
              >
                <span>📖 {e.title}</span>
                <span className="text-[#E63973]">查看</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="mt-6 w-full rounded-2xl bg-[#141923] py-3 text-sm font-bold text-white hover:bg-[#2A3346]"
        >
          返回闯关地图
        </button>
      </div>
    );
  }

  const revealLive = shouldRevealLiveHint(card.type, solved);

  const targetMidisForPlayAlong =
    card.type === 'play-along'
      ? card.ordered
        ? [card.targetMidis[playAlongStep]].filter((v): v is number => v !== undefined)
        : card.targetMidis.filter((m) => !playedSet.has(m))
      : card.type === 'listen-discover'
        ? (card.highlightMidis ?? [])
        : [];

  return (
    <div className="space-y-4">
      {/* Lesson Top Bar */}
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
          地图
        </button>

        <div className="flex flex-1 items-center gap-1.5 px-2">
          {lesson.cards.map((c, idx) => (
            <div
              key={c.id}
              className={`h-2 flex-1 rounded-full transition ${
                idx < cardIdx
                  ? 'bg-[#10B981]'
                  : idx === cardIdx
                    ? 'bg-[#E63973]'
                    : 'bg-[#E3E7F0]'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowStaff((s) => !s)}
          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
            showStaff
              ? 'border-[#2563EB] bg-[#EFF4FF] text-[#2563EB]'
              : 'border-[#E3E7F0] bg-white text-[#5A6475]'
          }`}
        >
          {showStaff ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          五线谱
        </button>
      </div>

      {/* Main Card Container */}
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-1 flex items-center justify-between">
          <span className="rounded-full bg-[#F5F6FA] px-2.5 py-0.5 text-[11px] font-bold text-[#5A6475]">
            {lesson.id} · 第 {cardIdx + 1}/{lesson.cards.length} 步
          </span>
          {revealLive && liveChordSymbol && isLooping && (
            <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-extrabold text-[#B45309]">
              当前：{liveChordSymbol}
            </span>
          )}
        </div>

        <h2 className="mt-1.5 text-lg font-extrabold text-[#141923]">{card.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#4B5565]">
          {card.type === 'listen-discover' ? card.body : card.prompt}
        </p>

        {/* Playback & Stem Controls */}
        {(card.loop ||
          (card.type === 'listen-discover' && card.demoNotes) ||
          (card.type === 'ear-quiz' && (card.playNotes || card.playChord))) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-2xl bg-[#F5F6FA] p-2.5">
            <button
              type="button"
              onClick={playCardDemo}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition ${
                isLooping ? 'bg-[#141923]' : 'bg-[#E63973] hover:bg-[#D12862]'
              }`}
            >
              {isLooping ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  停止播放
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {card.loop ? '播放示范循环' : '试听音频'}
                </>
              )}
            </button>

            {card.loop && (
              <>
                <button
                  type="button"
                  onClick={() => applyRate(!slowMode)}
                  className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                    slowMode
                      ? 'bg-[#D98A16] text-white'
                      : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
                  }`}
                >
                  0.75x 慢速
                </button>
                <button
                  type="button"
                  onClick={soloBass}
                  className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                    stems.bass && !stems.piano && !stems.drums
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[#E3E7F0] bg-white text-[#2563EB]'
                  }`}
                >
                  只听贝斯
                </button>
                <div className="ml-auto flex items-center gap-1">
                  {(['piano', 'bass', 'drums'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleStem(s)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        stems[s] ? 'bg-white text-[#141923] ring-1 ring-[#CBD3E1]' : 'text-[#9CA3AF] line-through'
                      }`}
                    >
                      {s === 'piano' ? '钢' : s === 'bass' ? '贝' : '鼓'}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Collapsible Live Synchronized VexFlow Staff */}
        {showStaff && (
          <div className="mt-3">
            {(() => {
              const isBassCard = card.type !== 'transcribe-mini' && card.instrument === 'bass';
              const shownPiano = revealLive ? livePianoMidis : [];
              const shownBass = revealLive && liveBassMidi !== null ? [liveBassMidi] : [];
              return (
                <StaffDisplay
                  clef={isBassCard ? 'bass' : 'grand'}
                  midis={isBassCard ? shownBass : shownPiano}
                  bassMidis={isBassCard ? undefined : shownBass}
                  keyId={card.keyId}
                  bass8vb={true}
                  compact={true}
                  caption={`实时同步五线谱 · ${card.keyId} 大调${!revealLive ? '（答题后显示答案音符）' : ''}`}
                />
              );
            })()}
          </div>
        )}

        {/* Interactive Body per Card Type */}
        <div className="mt-4">
          {card.type === 'transcribe-mini' ? (
            <TranscribeMiniCard
              key={card.id}
              card={card}
              activeBarIndex={activeBarIndex}
              labelMode={progress.settings.noteLabelMode}
              solved={solved}
              onSolve={(m) => {
                setTotalMistakes((prev) => prev + m);
                setSolved(true);
              }}
            />
          ) : card.type === 'ear-quiz' && card.inputKind === 'options' ? (
            <div className="space-y-2.5">
              {card.options?.map((opt) => {
                const picked = selectedOption === opt.id;
                const isRight = solved && opt.id === card.correctOptionId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleOptionPick(opt.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition ${
                      isRight
                        ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
                        : picked && !solved
                          ? 'border-[#EF4444] bg-[#FEF2F2] text-[#991B1B]'
                          : 'border-[#E3E7F0] bg-white text-[#141923] hover:border-[#E63973]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isRight && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {((card.type === 'listen-discover' && card.instrument !== 'bass') ||
                (card.type === 'play-along' && card.instrument === 'piano') ||
                (card.type === 'ear-quiz' && card.inputKind === 'piano')) && (
                <PianoKeyboard
                  startOctave={4}
                  octaves={1}
                  keyId={card.keyId}
                  labelMode={progress.settings.noteLabelMode}
                  activeMidis={revealLive ? livePianoMidis : []}
                  scaleMidis={getMajorScaleMidis(card.keyId, 4)}
                  targetMidis={targetMidisForPlayAlong}
                  onNoteDown={handleInstrumentHit}
                />
              )}

              {((card.type === 'listen-discover' && card.instrument !== 'piano') ||
                (card.type === 'play-along' && card.instrument === 'bass') ||
                (card.type === 'ear-quiz' && card.inputKind === 'bass')) && (
                <BassFretboard
                  keyId={card.keyId}
                  labelMode={progress.settings.noteLabelMode}
                  flipStrings={progress.settings.bassFlipView}
                  onToggleFlip={() => updateSettings({ bassFlipView: !progress.settings.bassFlipView })}
                  activeMidis={revealLive && liveBassMidi !== null ? [liveBassMidi] : []}
                  targetMidis={targetMidisForPlayAlong}
                  onNoteDown={handleInstrumentHit}
                />
              )}
            </div>
          )}
        </div>

        {wrongMsg && (
          <p className="mt-3 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
            {wrongMsg}
          </p>
        )}

        {/* Instant Plain-Chinese Aha! Card on completion */}
        {solved && card.aha && (
          <AhaCard
            className="mt-4"
            title={card.aha.title ?? '💡 刚刚这是啥？'}
            summary={card.aha.summary}
            jpopTip={card.aha.jpopTip}
            codexId={card.aha.codexId}
            onOpenCodex={onOpenCodex}
          />
        )}

        {/* Next Step CTA */}
        {solved && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#E63973] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#D12862]"
            >
              {cardIdx + 1 < lesson.cards.length ? '下一张卡' : '完成本关结算'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
