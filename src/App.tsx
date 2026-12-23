import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import { AppProvider } from './store/AppContext';
import { AppShell, MainTab } from './components/AppShell';
import { CodexDrawer } from './components/CodexDrawer';
import { QuestMap } from './features/quest/QuestMap';
import { LessonRunner } from './features/quest/LessonRunner';
import { audioEngine } from './audio/engine';

const CourseHub = lazy(() =>
  import('./features/learn/CourseHub').then((m) => ({ default: m.CourseHub }))
);
const ArcadeHub = lazy(() =>
  import('./features/arcade/ArcadeHub').then((m) => ({ default: m.ArcadeHub }))
);
const StaffTrainer = lazy(() =>
  import('./features/staff/StaffTrainer').then((m) => ({ default: m.StaffTrainer }))
);
const StudioView = lazy(() =>
  import('./features/studio/StudioView').then((m) => ({ default: m.StudioView }))
);

const TabLoadingFallback: React.FC = () => (
  <div className="flex min-h-[240px] items-center justify-center text-sm text-slate-500" role="status">
    正在加载模块…
  </div>
);

interface TabErrorBoundaryProps {
  onReturnHome: () => void;
  children: React.ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
}

class TabErrorBoundary extends Component<TabErrorBoundaryProps, TabErrorBoundaryState> {
  state: TabErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): TabErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="mx-auto my-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"
          role="alert"
        >
          <p className="text-base font-semibold text-slate-800">模块加载失败</p>
          <p className="mt-2 text-sm text-slate-500">
            可能是版本刚更新或当前网络不稳定，刷新页面即可恢复离线缓存。
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              刷新页面
            </button>
            <button
              type="button"
              onClick={this.props.onReturnHome}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              返回闯关
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>('quest');
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexFocusId, setCodexFocusId] = useState<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
    if (!sw || !sw.controller) return;
    const handleControllerChange = () => {
      setUpdateAvailable(true);
    };
    sw.addEventListener('controllerchange', handleControllerChange);
    return () => {
      sw.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  const handleTabChange = (tab: MainTab) => {
    audioEngine.stopLoop();
    setActiveLessonId(null);
    setActiveTab(tab);
  };

  const openCodex = (entryId?: string) => {
    audioEngine.stopLoop();
    setCodexFocusId(entryId ?? null);
    setCodexOpen(true);
  };

  return (
    <AppProvider>
      <AppShell
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenCodex={() => openCodex()}
      >
        {activeTab === 'quest' &&
          (activeLessonId ? (
            <LessonRunner
              lessonId={activeLessonId}
              onExit={() => setActiveLessonId(null)}
              onOpenCodex={(id) => openCodex(id)}
            />
          ) : (
            <QuestMap
              onSelectLesson={(id) => setActiveLessonId(id)}
              onQuickJump={(tab) => handleTabChange(tab)}
            />
          ))}

        {activeTab !== 'quest' && (
          <TabErrorBoundary key={activeTab} onReturnHome={() => handleTabChange('quest')}>
            <Suspense fallback={<TabLoadingFallback />}>
              {activeTab === 'learn' && (
                <CourseHub
                  onJumpLesson={(lessonId) => {
                    audioEngine.stopLoop();
                    setActiveTab('quest');
                    setActiveLessonId(lessonId);
                  }}
                />
              )}

              {activeTab === 'arcade' && <ArcadeHub onOpenCodex={(id) => openCodex(id)} />}

              {activeTab === 'staff' && <StaffTrainer onOpenCodex={(id) => openCodex(id)} />}

              {activeTab === 'studio' && <StudioView onOpenCodex={(id) => openCodex(id)} />}
            </Suspense>
          </TabErrorBoundary>
        )}
      </AppShell>

      <CodexDrawer
        open={codexOpen}
        onClose={() => setCodexOpen(false)}
        focusEntryId={codexFocusId}
      />

      {updateAvailable && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-20 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border border-[#E3E7F0] bg-[#141923] px-3.5 py-2.5 text-xs font-bold text-white shadow-lg md:bottom-5"
        >
          <span>检测到新版本，点击刷新生效</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="shrink-0 rounded-lg bg-[#E63973] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#D12862]"
          >
            刷新
          </button>
          <button
            type="button"
            onClick={() => setUpdateAvailable(false)}
            aria-label="关闭更新提示"
            className="shrink-0 rounded-lg bg-white/10 px-2 py-1 text-xs font-bold text-slate-200 hover:bg-white/20"
          >
            关闭
          </button>
        </div>
      )}
    </AppProvider>
  );
};

export default App;
