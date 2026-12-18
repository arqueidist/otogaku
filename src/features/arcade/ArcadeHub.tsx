import React, { useState } from 'react';
import { Play, Trophy } from 'lucide-react';
import { ARCADE_MODES, ArcadeModeId, Difficulty } from './generators';
import { ArcadeGameSession } from './ArcadeGameSession';
import { useAppStore } from '../../store/AppContext';

export interface ArcadeHubProps {
  onOpenCodex: (codexId: string) => void;
}

const DIFFS: Array<{ id: Difficulty; label: string; desc: string }> = [
  { id: 'easy', label: '入门', desc: 'C/G 调 · 核心套路' },
  { id: 'normal', label: '进阶', desc: '4 个常见调 · 全套路' },
  { id: 'jpop-hell', label: '日系硬核', desc: '7 调随机 · 含借用/七和弦' },
];

export const ArcadeHub: React.FC<ArcadeHubProps> = ({ onOpenCodex }) => {
  const { progress } = useAppStore();
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [activeMode, setActiveMode] = useState<ArcadeModeId | null>(null);

  if (activeMode) {
    return (
      <ArcadeGameSession
        mode={activeMode}
        difficulty={difficulty}
        onExit={() => setActiveMode(null)}
        onOpenCodex={onOpenCodex}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <h1 className="text-lg font-extrabold text-[#141923]">街机练耳区 · 碎片时间刷手感</h1>
        <p className="mt-1 text-xs text-[#5A6475]">
          每局 8 题约 2 分钟，答完即刻揭晓人话提示，局末自动汇总错题可一键重听。
        </p>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {DIFFS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDifficulty(d.id)}
              className={`rounded-2xl border p-2.5 text-left transition ${
                difficulty === d.id
                  ? 'border-[#E63973] bg-[#FDF2F6]'
                  : 'border-[#E3E7F0] bg-[#F5F6FA] hover:bg-white'
              }`}
            >
              <div className="text-xs font-extrabold text-[#141923]">{d.label}</div>
              <div className="mt-0.5 text-[10px] text-[#5A6475]">{d.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {ARCADE_MODES.map((m) => {
          const best = progress.arcadeHighScores[`${m.id}:${difficulty}`] ?? 0;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMode(m.id)}
              className="flex flex-col justify-between rounded-3xl border border-[#E3E7F0] bg-white p-4 text-left shadow-2xs transition hover:border-[#E63973] hover:shadow-sm active:scale-[0.99]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${m.accent}`}>
                    {m.badge}
                  </span>
                  {best > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D98A16] tabular-nums">
                      <Trophy className="h-3.5 w-3.5" />
                      最高 {best}
                    </span>
                  )}
                </div>
                <h2 className="mt-2.5 text-base font-extrabold text-[#141923]">{m.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6475]">{m.subtitle}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#E63973]">
                <Play className="h-3.5 w-3.5 fill-current" />
                立即开局
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
