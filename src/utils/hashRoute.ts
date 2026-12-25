import type { MainTab } from '../components/AppShell';

export type StudioSubTab = 'jam' | 'metronome' | 'transcriber';

export interface AppRoute {
  tab: MainTab;
  lessonId: string | null;
  courseId: string | null;
  studioSubTab: StudioSubTab;
}

export const DEFAULT_ROUTE: AppRoute = {
  tab: 'quest',
  lessonId: null,
  courseId: null,
  studioSubTab: 'jam',
};

const VALID_TABS: ReadonlySet<string> = new Set(['quest', 'learn', 'arcade', 'staff', 'studio']);

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return { ...DEFAULT_ROUTE };

  const segments = cleaned.split('/').map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });

  const head = segments[0];
  if (!VALID_TABS.has(head)) {
    return { ...DEFAULT_ROUTE };
  }

  const tab = head as MainTab;
  if (tab === 'quest' && segments[1] === 'lesson' && segments[2]) {
    return { tab: 'quest', lessonId: segments[2], courseId: null, studioSubTab: 'jam' };
  }
  if (tab === 'learn' && segments[1] === 'course' && segments[2]) {
    return { tab: 'learn', lessonId: null, courseId: segments[2], studioSubTab: 'jam' };
  }
  if (tab === 'studio' && segments[1] === 'transcriber') {
    return { tab: 'studio', lessonId: null, courseId: null, studioSubTab: 'transcriber' };
  }
  if (tab === 'studio' && segments[1] === 'metronome') {
    return { tab: 'studio', lessonId: null, courseId: null, studioSubTab: 'metronome' };
  }
  return {
    tab,
    lessonId: null,
    courseId: null,
    studioSubTab: 'jam',
  };
}

export function serializeHashRoute(route: AppRoute): string {
  if (route.tab === 'quest') {
    return route.lessonId ? `#quest/lesson/${encodeURIComponent(route.lessonId)}` : '#quest';
  }
  if (route.tab === 'learn') {
    return route.courseId ? `#learn/course/${encodeURIComponent(route.courseId)}` : '#learn';
  }
  if (route.tab === 'studio') {
    if (route.studioSubTab === 'transcriber') return '#studio/transcriber';
    if (route.studioSubTab === 'metronome') return '#studio/metronome';
    return '#studio/jam';
  }
  return `#${route.tab}`;
}

export function isSameRoute(a: AppRoute, b: AppRoute): boolean {
  return (
    a.tab === b.tab &&
    a.lessonId === b.lessonId &&
    a.courseId === b.courseId &&
    a.studioSubTab === b.studioSubTab
  );
}
