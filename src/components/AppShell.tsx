import React, { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Compass,
  Flame,
  Gamepad2,
  Moon,
  Music,
  Settings,
  Sliders,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAppStore } from '../store/AppContext';
import { getRankTitle } from '../store/progressStore';
import { audioEngine } from '../audio/engine';
import { SettingsModal } from './SettingsModal';
import { computeQuickToggleTheme, resolveTheme } from '../utils/theme';

export type MainTab = 'quest' | 'learn' | 'arcade' | 'staff' | 'studio';

export interface AppShellProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  onOpenCodex: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: MainTab; label: string; sub: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'quest', label: '闯关', sub: '32关实战主线', icon: Compass },
  { id: 'learn', label: '课堂', sub: '图文乐理精讲', icon: BookMarked },
  { id: 'arcade', label: '练耳', sub: '听音与静音街机', icon: Gamepad2 },
  { id: 'staff', label: '五线谱', sub: '双谱表识谱', icon: Music },
  { id: 'studio', label: '工坊', sub: '实验台与扒谱', icon: Sliders },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  onOpenCodex,
  children,
}) => {
  const { progress, updateSettings } = useAppStore();
  const [audioReady, setAudioReady] = useState(() => audioEngine.isReady());
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    return audioEngine.subscribeReady(setAudioReady);
  }, []);

  const rank = getRankTitle(progress.xp);
  const isSilent = progress.settings.silentMode;
  const themePref = progress.settings.theme ?? 'system';
  const resolvedTheme = resolveTheme(themePref);
  const completedLessonsCount = Object.keys(progress.completedLessons).length;
  const readCoursesCount = progress.readCourseIds.length;

  const handleToggleSilent = () => {
    const nextSilent = !isSilent;
    updateSettings({ silentMode: nextSilent });
    if (!nextSilent) {
      void audioEngine.unlock().then((ok) => {
        if (ok) {
          audioEngine.setMuted(false);
          audioEngine.playPiano([60, 64, 67], 0.3, 0.45);
        }
      });
    }
  };

  const handleUnlockAudio = () => {
    void audioEngine.unlock().then((ok) => {
      if (ok) {
        audioEngine.playPiano([60, 64, 67], 0.35, 0.5);
      }
    });
  };

  const handleQuickThemeToggle = () => {
    updateSettings({ theme: computeQuickToggleTheme(themePref) });
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab);

  return (
    <div className="min-h-screen bg-[var(--studio-bg)] text-[var(--studio-ink)] md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E3E7F0] bg-white p-4 md:sticky md:top-0 md:flex md:h-screen">
        <div className="mb-6 flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#141923] text-white shadow-sm ring-1 ring-white/10">
            <Music className="h-5 w-5 text-[#F472B6]" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[#141923]">OtoGaku</div>
            <div className="text-[11px] font-medium text-[#5A6475]">钢琴·贝斯日系扒谱工坊</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onTabChange(item.id)}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition ${
                  active
                    ? 'bg-[#141923] text-white shadow-xs'
                    : 'text-[#4B5565] hover:bg-[#F5F6FA]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#F472B6]' : 'text-[#5A6475]'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold leading-tight">{item.label}</div>
                  <div className={`text-[11px] ${active ? 'text-[#CBD5E1]' : 'text-[#8E96A4]'}`}>
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 space-y-2.5 border-t border-[#E3E7F0] pt-4">
          <div className="rounded-2xl bg-[#F5F6FA] p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Lv.{rank.level} {rank.title}</span>
              <span className="tabular-nums text-[#D98A16]">{progress.xp} XP</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E3E7F0]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E63973] to-[#D98A16]"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-[#5A6475] tabular-nums">
              <span>闯关 {completedLessonsCount}/32</span>
              <span>课堂 {readCoursesCount}/15</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCodex}
            className="flex w-full items-center justify-between rounded-xl border border-[#E3E7F0] bg-white px-3 py-2 text-xs font-bold text-[#141923] hover:border-[#E63973] hover:text-[#E63973]"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#E63973]" />
              人话乐理图鉴
            </span>
            <kbd className="rounded border border-[#E3E7F0] bg-[#F5F6FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#5A6475]">
              Ctrl K
            </kbd>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-1 flex-col">
        {/* Top Status Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E3E7F0] bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5">
            <div className="flex items-center gap-2 md:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#141923] text-white">
                <Music className="h-4 w-4 text-[#F472B6]" />
              </div>
              <div>
                <div className="text-sm font-extrabold leading-none text-[#141923]">OtoGaku</div>
                <div className="mt-0.5 text-[10px] font-medium text-[#5A6475]">
                  Lv.{rank.level} {rank.title}
                </div>
              </div>
            </div>

            <div className="hidden items-baseline gap-2 md:flex">
              <span className="text-sm font-extrabold text-[#141923]">{activeNav?.label}</span>
              <span className="text-xs text-[#8E96A4]">{activeNav?.sub}</span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {isSilent ? (
                <button
                  type="button"
                  onClick={handleToggleSilent}
                  className="inline-flex items-center gap-1 rounded-full bg-[#1E293B] px-2.5 py-1 text-xs font-bold text-white shadow-2xs"
                  title="当前为静音学习模式，点此恢复声音"
                >
                  <VolumeX className="h-3.5 w-3.5 text-[#94A3B8]" />
                  静音中
                </button>
              ) : (
                <>
                  {!audioReady ? (
                    <button
                      type="button"
                      onClick={handleUnlockAudio}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F6] px-2.5 py-1 text-xs font-bold text-[#E63973] ring-1 ring-[#F9C6D8]"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      点我开声
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleToggleSilent}
                      className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#059669] hover:opacity-90"
                      title="点击切换为静音学习模式"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">有声</span>
                    </button>
                  )}
                  {!audioReady && (
                    <button
                      type="button"
                      onClick={handleToggleSilent}
                      className="rounded-full border border-[#E3E7F0] bg-white p-1.5 text-[#5A6475] hover:bg-[#F5F6FA]"
                      aria-label="切换静音模式"
                      title="切为静音通勤模式"
                    >
                      <VolumeX className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              )}

              <div
                className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2.5 py-1 text-xs font-bold text-[#C2410C] tabular-nums"
                title="连续学习天数"
              >
                <Flame className="h-3.5 w-3.5 fill-[#F97316] text-[#F97316]" />
                {progress.streakDays}
              </div>

              <button
                type="button"
                onClick={handleQuickThemeToggle}
                className="rounded-full border border-[#E3E7F0] bg-white p-1.5 text-[#5A6475] hover:bg-[#F5F6FA] hover:text-[#141923]"
                aria-label={resolvedTheme === 'dark' ? '切换浅色外观' : '切换护眼深色外观'}
                title={resolvedTheme === 'dark' ? '切换为浅色模式' : '切换为护眼深色模式'}
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[#FBBF24]" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenCodex}
                className="inline-flex items-center gap-1 rounded-full border border-[#E3E7F0] bg-white px-2.5 py-1 text-xs font-bold text-[#141923] hover:border-[#E63973] hover:text-[#E63973]"
                aria-label="乐理图鉴"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#E63973]" />
                <span className="hidden sm:inline">图鉴</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-full border border-[#E3E7F0] bg-white p-1.5 text-[#5A6475] hover:bg-[#F5F6FA] hover:text-[#141923]"
                aria-label="打开设置"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="mx-auto w-full max-w-4xl flex-1 px-3.5 pt-4 pb-24 sm:px-5 md:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E3E7F0] bg-white/95 backdrop-blur-md md:hidden"
          aria-label="底部导航"
        >
          <div className="grid grid-cols-5 px-1 pt-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onTabChange(item.id)}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-bold transition ${
                    active ? 'text-[#E63973]' : 'text-[#5A6475]'
                  }`}
                >
                  <span
                    className={`mb-0.5 flex h-7 w-10 items-center justify-center rounded-full transition ${
                      active ? 'bg-[#FDF2F6]' : ''
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};
