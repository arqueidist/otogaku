import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider } from './store/AppContext';
import { LiveInputProvider } from './audio/LiveInputContext';
import { AppShell, MainTab } from './components/AppShell';
import { CodexDrawer } from './components/CodexDrawer';
import { QuestMap } from './features/quest/QuestMap';
import { LessonRunner } from './features/quest/LessonRunner';
import { audioEngine } from './audio/engine';
import {
  AppRoute,
  isSameRoute,
  parseHashRoute,
  serializeHashRoute,
  StudioSubTab,
} from './utils/hashRoute';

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
  <div
    className="space-y-3 rounded-3xl border border-[#E3E7F0] bg-white p-5 shadow-2xs"
    role="status"
    aria-label="正在加载模块"
  >
    <div className="h-5 w-40 animate-pulse rounded-lg bg-[#E3E7F0]" />
    <div className="h-3.5 w-64 animate-pulse rounded-lg bg-[#F0F2F7]" />
    <div className="grid grid-cols-2 gap-3 pt-2">
      <div className="h-24 animate-pulse rounded-2xl bg-[#F5F6FA]" />
      <div className="h-24 animate-pulse rounded-2xl bg-[#F5F6FA]" />
    </div>
    <p className="sr-only">正在加载模块…</p>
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
          className="mx-auto my-8 max-w-md rounded-2xl border border-[#E3E7F0] bg-white p-6 text-center shadow-sm"
          role="alert"
        >
          <p className="text-base font-semibold text-[#141923]">模块加载失败</p>
          <p className="mt-2 text-sm text-[#5A6475]">
            可能是版本刚更新或当前网络不稳定，刷新页面即可恢复离线缓存。
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#E63973] px-4 py-2 text-sm font-medium text-white hover:bg-[#D12862]"
            >
              刷新页面
            </button>
            <button
              type="button"
              onClick={this.props.onReturnHome}
              className="rounded-xl border border-[#E3E7F0] px-4 py-2 text-sm font-medium text-[#141923] hover:bg-[#F5F6FA]"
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
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : parseHashRoute('')
  );
  const routeRef = useRef(route);
  routeRef.current = route;
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexFocusId, setCodexFocusId] = useState<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  const navigate = useCallback((next: AppRoute) => {
    audioEngine.stopLoop();
    if (isSameRoute(routeRef.current, next)) return;
    routeRef.current = next;
    setRoute(next);
    if (typeof window !== 'undefined') {
      const serialized = serializeHashRoute(next);
      if (window.location.hash !== serialized) {
        window.location.hash = serialized;
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      setRoute((prev) => {
        if (isSameRoute(prev, parsed)) return prev;
        audioEngine.stopLoop();
        return parsed;
      });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        audioEngine.stopLoop();
        setCodexFocusId(null);
        setCodexOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleTabChange = (tab: MainTab) => {
    navigate({
      tab,
      lessonId: null,
      courseId: null,
      studioSubTab: tab === 'studio' ? route.studioSubTab : 'jam',
    });
  };

  const handleSelectLesson = (lessonId: string | null) => {
    navigate({
      tab: 'quest',
      lessonId,
      courseId: null,
      studioSubTab: 'jam',
    });
  };

  const handleSelectCourse = (courseId: string | null) => {
    navigate({
      tab: 'learn',
      lessonId: null,
      courseId,
      studioSubTab: 'jam',
    });
  };

  const handleStudioSubTabChange = (studioSubTab: StudioSubTab) => {
    navigate({
      tab: 'studio',
      lessonId: null,
      courseId: null,
      studioSubTab,
    });
  };

  const openCodex = (entryId?: string) => {
    audioEngine.stopLoop();
    setCodexFocusId(entryId ?? null);
    setCodexOpen(true);
  };

  const activeTab = route.tab;

  return (
    <AppProvider>
      <LiveInputProvider>
        <AppShell
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onOpenCodex={() => openCodex()}
        >
        {activeTab === 'quest' &&
          (route.lessonId ? (
            <LessonRunner
              lessonId={route.lessonId}
              onExit={() => handleSelectLesson(null)}
              onOpenCodex={(id) => openCodex(id)}
            />
          ) : (
            <QuestMap
              onSelectLesson={(id) => handleSelectLesson(id)}
              onQuickJump={(tab) => handleTabChange(tab)}
              onOpenCodex={() => openCodex()}
            />
          ))}

        {activeTab !== 'quest' && (
          <TabErrorBoundary key={activeTab} onReturnHome={() => handleTabChange('quest')}>
            <Suspense fallback={<TabLoadingFallback />}>
              {activeTab === 'learn' && (
                <CourseHub
                  selectedCourseId={route.courseId}
                  onSelectCourse={handleSelectCourse}
                  onJumpLesson={(lessonId) => handleSelectLesson(lessonId)}
                />
              )}

              {activeTab === 'arcade' && <ArcadeHub onOpenCodex={(id) => openCodex(id)} />}

              {activeTab === 'staff' && <StaffTrainer onOpenCodex={(id) => openCodex(id)} />}

              {activeTab === 'studio' && (
                <StudioView
                  subTab={route.studioSubTab}
                  onSubTabChange={handleStudioSubTabChange}
                  onOpenCodex={(id) => openCodex(id)}
                />
              )}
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
      </LiveInputProvider>
    </AppProvider>
  );
};

export default App;
