import React, { useState } from 'react';
import { CheckCircle2, Delete, HelpCircle, Play, RotateCcw } from 'lucide-react';
import { TranscribeMiniCardDef } from '../../data/lessonTypes';
import {
  formatNoteLabel,
  getDegreeFriendlyZh,
  getMajorScaleMidis,
  isSamePitchClass,
  NoteLabelMode,
} from '../../theory';
import { PianoKeyboard } from '../../components/instruments/PianoKeyboard';
import { audioEngine } from '../../audio/engine';

export interface TranscribeMiniCardProps {
  card: TranscribeMiniCardDef;
  activeBarIndex: number;
  labelMode: NoteLabelMode;
  solved: boolean;
  onSolve: (mistakes: number) => void;
}

export const TranscribeMiniCard: React.FC<TranscribeMiniCardProps> = ({
  card,
  activeBarIndex,
  labelMode,
  solved,
  onSolve,
}) => {
  const isMelody = card.mode === 'melody-slots';
  const totalSlots = isMelody ? (card.melodyMidis?.length ?? 4) : card.barsAnswer.length;

  const [barEntries, setBarEntries] = useState<Array<string | null>>(() =>
    Array(card.barsAnswer.length).fill(null)
  );
  const [melodyEntries, setMelodyEntries] = useState<Array<number | null>>(() =>
    Array(card.melodyMidis?.length ?? 0).fill(null)
  );
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hintUsed, setHintUsed] = useState(false);

  const playMelodyPrompt = () => {
    if (!card.melodyMidis) return;
    audioEngine.playSequence(
      card.melodyMidis.map((midi, idx) => ({
        midi,
        delayMs: idx * 420,
        duration: 0.48,
        instrument: 'piano',
      }))
    );
  };

  const handleSelectBarChoice = (choice: string) => {
    if (solved) return;
    const next = [...barEntries];
    next[selectedSlot] = choice;
    setBarEntries(next);
    setFeedback(null);
    const nextEmpty = next.findIndex((v, i) => i > selectedSlot && v === null);
    if (nextEmpty !== -1) {
      setSelectedSlot(nextEmpty);
    } else {
      const firstEmpty = next.findIndex((v) => v === null);
      if (firstEmpty !== -1) setSelectedSlot(firstEmpty);
    }
  };

  const handleMelodyKeyDown = (midi: number) => {
    if (solved || !card.melodyMidis) return;
    const next = [...melodyEntries];
    next[selectedSlot] = midi;
    setMelodyEntries(next);
    setFeedback(null);
    if (selectedSlot < card.melodyMidis.length - 1) {
      setSelectedSlot(selectedSlot + 1);
    }
  };

  const handleCheck = () => {
    if (isMelody && card.melodyMidis) {
      if (melodyEntries.some((m) => m === null)) {
        setFeedback('请先填满全部旋律槽位再提交检查');
        return;
      }
      const wrongIndex = card.melodyMidis.findIndex(
        (target, idx) => !isSamePitchClass(target, melodyEntries[idx] ?? -1)
      );
      if (wrongIndex === -1) {
        setFeedback(null);
        onSolve(mistakes);
      } else {
        setMistakes((m) => m + 1);
        setSelectedSlot(wrongIndex);
        setFeedback(`第 ${wrongIndex + 1} 个音还差一点点，再点“听旋律”对照一下高低起伏！`);
      }
      return;
    }

    if (barEntries.some((v) => v === null)) {
      setFeedback('先把所有小节格子填满再提交检查哦');
      return;
    }
    const wrongIndex = card.barsAnswer.findIndex((ans, idx) => ans !== barEntries[idx]);
    if (wrongIndex === -1) {
      setFeedback(null);
      onSolve(mistakes);
    } else {
      setMistakes((m) => m + 1);
      setSelectedSlot(wrongIndex);
      setFeedback(`第 ${wrongIndex + 1} 小节不太对，试着开“只听贝斯”或“0.75x 慢速”再听听看！`);
    }
  };

  const handleHint = () => {
    setHintUsed(true);
    if (isMelody && card.melodyMidis) {
      const target = card.melodyMidis[selectedSlot];
      const next = [...melodyEntries];
      next[selectedSlot] = target;
      setMelodyEntries(next);
      audioEngine.playPiano(target);
      setFeedback(`已帮你点亮第 ${selectedSlot + 1} 个音：${formatNoteLabel(target, labelMode === 'off' ? 'cde' : labelMode, card.keyId)}`);
      if (selectedSlot < card.melodyMidis.length - 1) setSelectedSlot(selectedSlot + 1);
    } else {
      const ans = card.barsAnswer[selectedSlot];
      const next = [...barEntries];
      next[selectedSlot] = ans;
      setBarEntries(next);
      setFeedback(`提示：第 ${selectedSlot + 1} 小节是 ${ans}`);
      if (selectedSlot < card.barsAnswer.length - 1) setSelectedSlot(selectedSlot + 1);
    }
  };

  return (
    <div className="space-y-3.5">
      {isMelody && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={playMelodyPrompt}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E63973] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#D12862]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            播放目标旋律（{totalSlots} 音）
          </button>
          <button
            type="button"
            onClick={() => {
              setMelodyEntries(Array(totalSlots).fill(null));
              setSelectedSlot(0);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-3 py-2 text-xs font-semibold text-[#5A6475]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            清空重填
          </button>
        </div>
      )}

      {/* Slots grid */}
      <div className={`grid gap-2 ${totalSlots > 4 ? 'grid-cols-4' : 'grid-cols-4'}`}>
        {Array.from({ length: totalSlots }).map((_, idx) => {
          const isSelected = selectedSlot === idx;
          const isPlayingNow = !isMelody && activeBarIndex === idx;
          const val = isMelody
            ? melodyEntries[idx] !== null
              ? formatNoteLabel(
                  melodyEntries[idx]!,
                  labelMode === 'off' ? 'cde' : labelMode,
                  card.keyId
                )
              : null
            : barEntries[idx];

          const isCorrect =
            solved ||
            (isMelody && card.melodyMidis && melodyEntries[idx] !== null
              ? isSamePitchClass(card.melodyMidis[idx], melodyEntries[idx]!)
              : !isMelody && barEntries[idx] === card.barsAnswer[idx]);

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedSlot(idx)}
              className={`relative flex flex-col items-center justify-center rounded-xl border-2 px-2 py-2.5 transition ${
                solved
                  ? 'border-[#10B981] bg-[#ECFDF5]'
                  : isSelected
                    ? 'border-[#E63973] bg-[#FDF2F6]'
                    : isPlayingNow
                      ? 'border-[#D98A16] bg-[#FFFBEB]'
                      : 'border-[#E3E7F0] bg-white'
              }`}
            >
              <span className="text-[10px] font-semibold text-[#8E96A4] tabular-nums">
                {isMelody ? `音 ${idx + 1}` : `小节 ${idx + 1}`}
              </span>
              <span
                className={`mt-0.5 text-sm font-extrabold ${
                  val
                    ? solved && isCorrect
                      ? 'text-[#059669]'
                      : 'text-[#141923]'
                    : 'text-[#CBD5E1]'
                }`}
              >
                {val ?? '？'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Input area */}
      {isMelody ? (
        <div className="space-y-2">
          <PianoKeyboard
            startOctave={4}
            octaves={1}
            keyId={card.keyId}
            labelMode={labelMode === 'off' ? 'cde' : labelMode}
            scaleMidis={getMajorScaleMidis(card.keyId, 4)}
            onNoteDown={handleMelodyKeyDown}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const next = [...melodyEntries];
                next[selectedSlot] = null;
                setMelodyEntries(next);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5A6475] hover:text-[#141923]"
            >
              <Delete className="h-3.5 w-3.5" />
              清除当前槽位
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {(card.choices ?? ['I', 'IV', 'V', 'vi']).map((choice) => {
            const zh = getDegreeFriendlyZh(choice);
            return (
              <button
                key={choice}
                type="button"
                disabled={solved}
                onClick={() => handleSelectBarChoice(choice)}
                className="flex min-w-[60px] flex-1 flex-col items-center rounded-xl border border-[#CBD3E1] bg-white px-3 py-2 text-sm font-extrabold text-[#141923] shadow-2xs transition hover:border-[#E63973] hover:bg-[#FDF2F6] active:scale-95 disabled:opacity-50"
              >
                <span>{choice}</span>
                {zh && <span className="text-[10px] font-medium text-[#64748B]">{zh}</span>}
              </button>
            );
          })}
        </div>
      )}

      {feedback && (
        <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
          {feedback}
        </p>
      )}

      {!solved && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleHint}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E3E7F0] bg-white px-3 py-2 text-xs font-semibold text-[#5A6475] hover:text-[#141923]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            {hintUsed ? '再看一格提示' : '帮填当前格'}
          </button>
          <button
            type="button"
            onClick={handleCheck}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141923] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2A3346]"
          >
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            提交验证
          </button>
        </div>
      )}
    </div>
  );
};
