import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from '../audio/engine';
import {
  applyThemeToDocument,
  persistThemePreference,
  readStoredThemePreference,
  THEME_STORAGE_KEY,
  ThemePreference,
} from '../utils/theme';
import {
  exportBackupCode,
  getTodayIso,
  importBackupCode,
  loadProgress,
  MetronomeSessionRecord,
  ProgressState,
  recordActivity,
  saveProgress,
  TrackScratchpad,
  UserSettings,
} from './progressStore';

interface AppContextValue {
  progress: ProgressState;
  completeLesson: (lessonId: string, stars: 1 | 2 | 3, score: number, codexIds: string[]) => void;
  markCourseRead: (courseId: string) => void;
  unlockCodex: (codexIds: string[]) => void;
  recordArcadeScore: (modeKey: string, score: number, xpGain: number) => void;
  recordStaffAttempt: (bucketKey: string, isCorrect: boolean, sprintScore?: number) => void;
  recordMetronomeSession?: (session: Omit<MetronomeSessionRecord, 'date'> & { date?: string }) => void;
  saveTrackScratchpad: (trackId: string, pad: TrackScratchpad) => void;
  deleteTrackScratchpad: (trackId: string) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  exportCode: () => string;
  importCode: (code: string) => { ok: true } | { ok: false; error: string };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useState<ProgressState>(() => {
    const loaded = loadProgress();
    const storedTheme = readStoredThemePreference();
    const effectiveTheme: ThemePreference =
      storedTheme !== 'system' ? storedTheme : (loaded.settings.theme ?? 'system');
    return {
      ...loaded,
      settings: {
        ...loaded.settings,
        theme: effectiveTheme,
      },
    };
  });
  const isFirstMount = useRef(true);

  useEffect(() => {
    audioEngine.setMuted(progress.settings.silentMode);
  }, [progress.settings.silentMode]);

  useEffect(() => {
    audioEngine.setMasterVolume?.(progress.settings.masterVolume ?? 0.85);
  }, [progress.settings.masterVolume]);

  useEffect(() => {
    const pref: ThemePreference = progress.settings.theme ?? 'system';
    applyThemeToDocument(pref);
    persistThemePreference(pref);

    if (typeof window === 'undefined') return;
    const mq = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

    const handleSystemChange = () => {
      if (pref === 'system') {
        applyThemeToDocument('system');
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return;
      const next = readStoredThemePreference();
      setProgress((prev) =>
        (prev.settings.theme ?? 'system') === next
          ? prev
          : { ...prev, settings: { ...prev.settings, theme: next } }
      );
    };

    mq?.addEventListener?.('change', handleSystemChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mq?.removeEventListener?.('change', handleSystemChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [progress.settings.theme]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    saveProgress(progress);
  }, [progress]);

  const completeLesson = useCallback(
    (lessonId: string, stars: 1 | 2 | 3, score: number, codexIds: string[]) => {
      setProgress((prev) => {
        const existing = prev.completedLessons[lessonId];
        const bestStars = existing ? (Math.max(existing.stars, stars) as 1 | 2 | 3) : stars;
        const bestScore = existing ? Math.max(existing.bestScore, score) : score;
        const xpGain = existing ? 20 : 60 + stars * 15;
        const withActivity = recordActivity(prev, getTodayIso(), xpGain);
        return {
          ...withActivity,
          completedLessons: {
            ...withActivity.completedLessons,
            [lessonId]: { stars: bestStars, bestScore },
          },
          unlockedCodexIds: Array.from(new Set([...withActivity.unlockedCodexIds, ...codexIds])),
        };
      });
    },
    []
  );

  const markCourseRead = useCallback((courseId: string) => {
    setProgress((prev) => {
      const already = prev.readCourseIds.includes(courseId);
      const withActivity = recordActivity(prev, getTodayIso(), already ? 5 : 35);
      return {
        ...withActivity,
        readCourseIds: already ? withActivity.readCourseIds : [...withActivity.readCourseIds, courseId],
      };
    });
  }, []);

  const unlockCodex = useCallback((codexIds: string[]) => {
    setProgress((prev) => ({
      ...prev,
      unlockedCodexIds: Array.from(new Set([...prev.unlockedCodexIds, ...codexIds])),
    }));
  }, []);

  const recordArcadeScore = useCallback((modeKey: string, score: number, xpGain: number) => {
    setProgress((prev) => {
      const withActivity = recordActivity(prev, getTodayIso(), xpGain);
      const best = Math.max(withActivity.arcadeHighScores[modeKey] ?? 0, score);
      return {
        ...withActivity,
        arcadeHighScores: {
          ...withActivity.arcadeHighScores,
          [modeKey]: best,
        },
      };
    });
  }, []);

  const recordStaffAttempt = useCallback((bucketKey: string, isCorrect: boolean, sprintScore?: number) => {
    setProgress((prev) => {
      const curr = prev.staffStats[bucketKey] ?? { attempts: 0, correct: 0, bestSprint: 0 };
      const withActivity = recordActivity(prev, getTodayIso(), isCorrect ? 6 : 2);
      return {
        ...withActivity,
        staffStats: {
          ...withActivity.staffStats,
          [bucketKey]: {
            attempts: curr.attempts + 1,
            correct: curr.correct + (isCorrect ? 1 : 0),
            bestSprint:
              sprintScore !== undefined ? Math.max(curr.bestSprint, sprintScore) : curr.bestSprint,
          },
        },
      };
    });
  }, []);

  const recordMetronomeSession = useCallback(
    (session: Omit<MetronomeSessionRecord, 'date'> & { date?: string }) => {
      const date = session.date ?? getTodayIso();
      setProgress((prev) => {
        const xpGain = Math.max(15, Math.round(session.minutes * 4));
        const withActivity = recordActivity(prev, date, xpGain);
        const existing = withActivity.metronomeSessions ?? [];
        return {
          ...withActivity,
          metronomeSessions: [
            ...existing,
            {
              date,
              minutes: Math.max(1, Math.round(session.minutes)),
              presetId: session.presetId,
              maxBpm: Math.max(40, Math.round(session.maxBpm)),
            },
          ].slice(-200),
        };
      });
    },
    []
  );

  const saveTrackScratchpad = useCallback((trackId: string, pad: TrackScratchpad) => {
    setProgress((prev) => ({
      ...prev,
      transcriberNotes: {
        ...prev.transcriberNotes,
        [trackId]: pad,
      },
    }));
  }, []);

  const deleteTrackScratchpad = useCallback((trackId: string) => {
    setProgress((prev) => {
      if (!(trackId in prev.transcriberNotes)) return prev;
      const next = { ...prev.transcriberNotes };
      delete next[trackId];
      return {
        ...prev,
        transcriberNotes: next,
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const exportCode = useCallback(() => exportBackupCode(progress), [progress]);

  const importCode = useCallback((code: string): { ok: true } | { ok: false; error: string } => {
    const res = importBackupCode(code);
    if (!res.ok) return res;
    setProgress(res.state);
    return { ok: true };
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      progress,
      completeLesson,
      markCourseRead,
      unlockCodex,
      recordArcadeScore,
      recordStaffAttempt,
      recordMetronomeSession,
      saveTrackScratchpad,
      deleteTrackScratchpad,
      updateSettings,
      exportCode,
      importCode,
    }),
    [
      progress,
      completeLesson,
      markCourseRead,
      unlockCodex,
      recordArcadeScore,
      recordStaffAttempt,
      recordMetronomeSession,
      saveTrackScratchpad,
      deleteTrackScratchpad,
      updateSettings,
      exportCode,
      importCode,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}
