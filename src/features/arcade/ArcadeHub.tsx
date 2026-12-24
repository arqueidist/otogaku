import React, { useEffect, useState } from 'react';
import { Headphones, Play, Trophy, VolumeX } from 'lucide-react';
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

const visualCount = ARCADE_MODES.filter(m => m.silentFriendly).length;

type ArcadeFilter = 'all' | 'silent' | 'audio';

export const ArcadeHub: React.FC<ArcadeHubProps> = ({ onOpenCodex }) => {
  const { progress } = useAppStore();
  const isSilent = progress.settings.silentMode;
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [filter, setFilter] = useState<ArcadeFilter>(() => (isSilent ? 'silent' : 'all'));
  const [activeMode, setActiveMode] = useState<ArcadeModeId | null>(null);

  useEffect(() => {
    if (isSilent) {
      setFilter('silent');
    } else {
      setFilter('all');
    }
  }, [isSilent]);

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

  const visibleModes = ARCADE_MODES.filter((m) => {
    if (filter === 'silent') return m.silentFriendly;
    if (filter === 'audio') return !m.silentFriendly;
    return true;
  });

  const playedModesAtDiff = ARCADE_MODES.filter(
    (m) => (progress.arcadeHighScores[`${m.id}:${difficulty}`] ?? 0) > 0
  ).length;
  const totalScoreAtDiff = ARCADE_MODES.reduce(
    (sum, m) => sum + (progress.arcadeHighScores[`${m.id}:${difficulty}`] ?? 0),
    0
  );

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-[#E3E7F0] bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-[#141923]">街机练耳 & 静音脑力区</h1>
            <p className="mt-0.5 text-xs text-[#5A6475]">
              每局 8 题约 2 分钟，有耳机刷听音练耳，没耳机切「🔇 静音可刷」一样天天涨功力。
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-[#FFFBEB] px-3 py-1.5 text-xs font-bold text-[#9A5B06] tabular-nums">
            <Trophy className="h-3.5 w-3.5 text-[#D98A16]" />
            <span>
              本难度已破 {playedModesAtDiff}/{ARCADE_MODES.length} · 总分 {totalScoreAtDiff}
            </span>
          </div>
        </div>

        {/* Audio vs Silent filter strip */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[
            { id: 'all' as const, label: `全部玩法 (${ARCADE_MODES.length})` },
            { id: 'silent' as const, label: `🔇 静音通勤可刷 (${visualCount})` },
            { id: 'audio' as const, label: `🎧 听音练耳 (${ARCADE_MODES.length - visualCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-[#141923] text-white'
                  : 'bg-[#F5F6FA] text-[#5A6475] hover:bg-[#E8ECF4]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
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

      {isSilent && filter === 'silent' && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155]">
          <VolumeX className="h-4 w-4 shrink-0 text-[#475569]" />
          <span>当前为静音模式：这 {visualCount} 个玩法 + 底部「五线谱」和「图鉴」均全程零出声可刷！</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {visibleModes.map((m) => {
          const best = progress.arcadeHighScores[`${m.id}:${difficulty}`] ?? 0;
          const mutedAudioWarn = isSilent && !m.silentFriendly;

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMode(m.id)}
              className={`flex flex-col justify-between rounded-3xl border bg-white p-4 text-left shadow-2xs transition hover:border-[#E63973] hover:shadow-sm active:scale-[0.99] ${
                mutedAudioWarn ? 'border-[#E3E7F0] opacity-75' : 'border-[#E3E7F0]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${m.accent}`}>
                      {m.silentFriendly ? (
                        <VolumeX className="h-3 w-3" />
                      ) : (
                        <Headphones className="h-3 w-3" />
                      )}
                      {m.badge}
                    </span>
                  </div>
                  {best > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D98A16] tabular-nums">
                      <Trophy className="h-3.5 w-3.5" />
                      最高 {best}
                    </span>
                  )}
                </div>
                <h2 className="mt-2.5 text-base font-extrabold text-[#141923]">{m.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#5A6475]">{m.subtitle}</p>
                {mutedAudioWarn && (
                  <p className="mt-1.5 text-[11px] font-semibold text-[#D98A16]">
                    提示：当前处于静音中，玩听音题需先点顶部“静音中”恢复声音
                  </p>
                )}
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
