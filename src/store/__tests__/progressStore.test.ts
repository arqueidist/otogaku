import { describe, it, expect } from 'vitest';
import {
  createDefaultProgress,
  loadProgress,
  saveProgress,
  recordActivity,
  exportBackupCode,
  importBackupCode,
  getRankTitle,
} from '../progressStore';

describe('progressStore', () => {
  it('returns default progress on empty or corrupted localStorage without throwing', () => {
    const empty = loadProgress({ getItem: () => null });
    expect(empty.version).toBe(1);
    expect(empty.xp).toBe(0);

    const broken = loadProgress({ getItem: () => '{bad json!!!' });
    expect(broken.version).toBe(1);
    expect(broken.settings.noteLabelMode).toBe('both');
  });

  it('tracks daily streaks accurately across same day, next day, and gaps', () => {
    let s = createDefaultProgress();
    s = recordActivity(s, '2026-12-17', 50);
    expect(s.streakDays).toBe(1);
    expect(s.xp).toBe(50);

    // Same day adds XP, does not double-count streak
    s = recordActivity(s, '2026-12-17', 30);
    expect(s.streakDays).toBe(1);
    expect(s.xp).toBe(80);

    // Consecutive day increments streak
    s = recordActivity(s, '2026-12-18', 20);
    expect(s.streakDays).toBe(2);

    // Gap resets streak to 1
    s = recordActivity(s, '2026-12-21', 40);
    expect(s.streakDays).toBe(1);
  });

  it('exports and imports backup codes cleanly and rejects malformed payloads', () => {
    const storeMap = new Map<string, string>();
    const s = recordActivity(createDefaultProgress(), '2026-12-17', 260);
    s.completedLessons['1-1'] = { stars: 3, bestScore: 100 };
    s.unlockedCodexIds.push('octave-bass');
    saveProgress(s, { setItem: (k, v) => storeMap.set(k, v) });

    const loaded = loadProgress({ getItem: (k) => storeMap.get(k) ?? null });
    expect(loaded.completedLessons['1-1'].stars).toBe(3);

    const code = exportBackupCode(loaded);
    const restored = importBackupCode(code);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state.xp).toBe(260);
      expect(restored.state.unlockedCodexIds).toContain('octave-bass');
    }

    const bad = importBackupCode('not-valid-base64-$$$');
    expect(bad.ok).toBe(false);

    const futureVer = btoa(JSON.stringify({ version: 99, xp: 10 }));
    expect(importBackupCode(futureVer).ok).toBe(false);
  });

  it('computes rank titles from XP', () => {
    expect(getRankTitle(0).level).toBe(1);
    expect(getRankTitle(500).level).toBeGreaterThan(1);
  });
});
