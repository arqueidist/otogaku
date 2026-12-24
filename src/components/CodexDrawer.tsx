import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Lock, Play, Search, Square, VolumeX, X } from 'lucide-react';
import { CODEX_ENTRIES, CodexEntry } from '../data/codex';
import { useAppStore } from '../store/AppContext';
import { audioEngine } from '../audio/engine';

export interface CodexDrawerProps {
  open: boolean;
  onClose: () => void;
  focusEntryId?: string | null;
}

const CATEGORIES = ['全部', '基础手感', '贝斯律动', '日系和声', '扒谱与识谱'] as const;

export const CodexDrawer: React.FC<CodexDrawerProps> = ({ open, onClose, focusEntryId }) => {
  const { progress } = useAppStore();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('全部');
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [query, setQuery] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (open && focusEntryId) {
      setCategory('全部');
      setOnlyUnlocked(false);
      setQuery('');
      setExpandedId(focusEntryId);
    }
  }, [open, focusEntryId]);

  useEffect(() => {
    if (!open) {
      audioEngine.stopLoop();
      setPlayingId(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const unlockedSet = useMemo(() => new Set(progress.unlockedCodexIds), [progress.unlockedCodexIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CODEX_ENTRIES.filter((entry) => {
      if (category !== '全部' && entry.category !== category) return false;
      if (onlyUnlocked && !unlockedSet.has(entry.id)) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.oneLiner.toLowerCase().includes(q) ||
        entry.cheatSheet.toLowerCase().includes(q) ||
        entry.jpopVibe.toLowerCase().includes(q)
      );
    });
  }, [category, onlyUnlocked, query, unlockedSet]);

  if (!open) return null;

  const isSilent = progress.settings.silentMode;

  const playDemo = (entry: CodexEntry) => {
    if (isSilent) return;
    if (playingId === entry.id) {
      audioEngine.stopLoop();
      setPlayingId(null);
      return;
    }
    audioEngine.stopLoop();
    setPlayingId(entry.id);
    const { demo } = entry;
    if (demo.type === 'progression' && demo.bars) {
      void audioEngine.startLoop({
        bars: demo.bars,
        keyId: demo.keyId ?? 'C',
        style: demo.style ?? 'royal-drive',
        bpm: demo.bpm ?? 128,
        loop: false,
        onComplete: () => setPlayingId(null),
      });
    } else if (demo.type === 'chord' && demo.midis) {
      audioEngine.playPiano(demo.midis, 1.1);
      window.setTimeout(() => setPlayingId((curr) => (curr === entry.id ? null : curr)), 1200);
    } else if (demo.type === 'notes' && demo.midis) {
      const seq = demo.midis.map((midi, i) => ({
        midi,
        delayMs: i * 320,
        duration: 0.45,
        instrument: demo.instrument ?? 'piano',
      }));
      audioEngine.playSequence(seq);
      window.setTimeout(
        () => setPlayingId((curr) => (curr === entry.id ? null : curr)),
        demo.midis.length * 320 + 400
      );
    }
  };

  return (
    <div
      className="modal-overlay fixed inset-0 z-50 flex justify-end bg-[#0A0F1A]/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="codex-drawer-title"
        className="modal-panel flex h-full w-full max-w-md flex-col border-l border-[#E3E7F0] bg-[#F5F6FA] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E3E7F0] bg-white px-4 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#E63973]" />
              <h2 id="codex-drawer-title" className="text-base font-bold text-[#141923]">
                人话乐理图鉴
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#5A6475] tabular-nums">
              已点亮 {unlockedSet.size} / {CODEX_ENTRIES.length} 张 · 未解锁也可提前偷看试听
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#5A6475] hover:bg-[#F5F6FA]"
            aria-label="关闭乐理图鉴"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="space-y-2.5 border-b border-[#E3E7F0] bg-white px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E96A4]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜：王道、小四级、八度贝斯、五线谱..."
              aria-label="搜索乐理图鉴"
              className="w-full rounded-xl border border-[#E3E7F0] bg-[#F5F6FA] py-2 pr-3 pl-9 text-sm text-[#141923] placeholder:text-[#8E96A4] focus:border-[#E63973] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    category === cat
                      ? 'bg-[#141923] text-white'
                      : 'bg-[#F5F6FA] text-[#5A6475] hover:bg-[#E8ECF4]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={onlyUnlocked}
              onClick={() => setOnlyUnlocked((v) => !v)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                onlyUnlocked
                  ? 'bg-[#ECFDF5] text-[#059669] ring-1 ring-[#10B981]/35'
                  : 'border border-[#E3E7F0] bg-white text-[#5A6475]'
              }`}
            >
              仅已点亮
            </button>
          </div>
          {isSilent && (
            <div className="flex items-center gap-1.5 rounded-xl bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#5A6475]">
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
              <span>当前处于静音模式，可随时查阅图鉴文字，试听需先关闭静音</span>
            </div>
          )}
        </div>

        {/* Entries list */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 pb-safe">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E3E7F0] bg-white p-6 text-center">
              <p className="text-xs font-bold text-[#141923]">没有找到匹配的乐理词条</p>
              <button
                type="button"
                onClick={() => {
                  setCategory('全部');
                  setOnlyUnlocked(false);
                  setQuery('');
                }}
                className="mt-2.5 rounded-xl bg-[#141923] px-3 py-1.5 text-xs font-bold text-white"
              >
                重置筛选
              </button>
            </div>
          ) : (
            filtered.map((entry) => {
              const unlocked = unlockedSet.has(entry.id);
              const isExpanded = expandedId === entry.id;
              const isPlaying = playingId === entry.id;

              return (
                <div
                  key={entry.id}
                  className={`rounded-2xl border bg-white p-3.5 transition ${
                    isExpanded ? 'border-[#E63973] shadow-sm' : 'border-[#E3E7F0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        {unlocked ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                        )}
                        <span className="text-sm font-bold text-[#141923]">{entry.title}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#5A6475]">{entry.oneLiner}</p>
                    </button>

                    <button
                      type="button"
                      disabled={isSilent}
                      onClick={() => playDemo(entry)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-45 ${
                        isPlaying
                          ? 'bg-[#E63973] text-white'
                          : 'bg-[#F5F6FA] text-[#141923] hover:bg-[#FDE4EE] hover:text-[#E63973]'
                      }`}
                    >
                      {isPlaying ? (
                        <Square className="h-3 w-3 fill-current" />
                      ) : (
                        <Play className="h-3 w-3 fill-current" />
                      )}
                      {isPlaying ? '停止' : '试听'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-2 border-t border-[#F0F2F7] pt-3 text-xs leading-relaxed">
                      <div className="rounded-xl bg-[#FDF2F6] p-2.5 text-[#374151]">
                        <span className="font-bold text-[#E63973]">日系歌里怎么听：</span>
                        {entry.jpopVibe}
                      </div>
                      <div className="rounded-xl bg-[#EFF4FF] p-2.5 text-[#374151]">
                        <span className="font-bold text-[#2563EB]">扒谱实战小抄：</span>
                        {entry.cheatSheet}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
