import { describe, it, expect, vi } from 'vitest';
import { buildCacheBustUrl, forceRefreshAppCache } from '../cacheRefresh';

describe('cacheRefresh helper', () => {
  it('builds a clean cache-busted URL without duplicating _refresh parameters', () => {
    expect(buildCacheBustUrl('https://arqueidist.github.io/otogaku/', 12345)).toBe(
      'https://arqueidist.github.io/otogaku/?_refresh=12345'
    );
    expect(buildCacheBustUrl('https://arqueidist.github.io/otogaku/?_refresh=111&foo=bar#top', 99999)).toBe(
      'https://arqueidist.github.io/otogaku/?_refresh=99999&foo=bar#top'
    );
  });

  it('unregisters service workers, clears Cache Storage, never clears localStorage, and reloads', async () => {
    const clearSpy = vi.spyOn(Storage.prototype, 'clear');
    const removeSpy = vi.spyOn(Storage.prototype, 'removeItem');
    const unregister = vi.fn().mockResolvedValue(true);
    const deleteCache = vi.fn().mockResolvedValue(true);
    const navigate = vi.fn();

    const result = await forceRefreshAppCache({
      getRegistrations: async () => [{ unregister }],
      getCacheKeys: async () => ['otogaku-static-v1', 'otogaku-static-v2'],
      deleteCache,
      currentHref: 'https://arqueidist.github.io/otogaku/',
      now: () => 55555,
      navigate,
    });

    expect(result.unregisteredCount).toBe(1);
    expect(result.deletedCachesCount).toBe(2);
    expect(unregister).toHaveBeenCalledTimes(1);
    expect(deleteCache).toHaveBeenCalledWith('otogaku-static-v1');
    expect(deleteCache).toHaveBeenCalledWith('otogaku-static-v2');
    expect(navigate).toHaveBeenCalledWith('https://arqueidist.github.io/otogaku/?_refresh=55555');
    // Crucial: learning progress in localStorage MUST NOT be wiped
    expect(clearSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    clearSpy.mockRestore();
    removeSpy.mockRestore();
  });
});
