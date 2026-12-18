export interface CacheRefreshDeps {
  getRegistrations?: () => Promise<readonly { unregister: () => Promise<boolean> }[]>;
  getCacheKeys?: () => Promise<readonly string[]>;
  deleteCache?: (key: string) => Promise<boolean>;
  currentHref?: string;
  now?: () => number;
  navigate?: (url: string) => void;
}

export function buildCacheBustUrl(href: string, nowMs: number): string {
  try {
    const url = new URL(href);
    url.searchParams.set('_refresh', String(nowMs));
    return url.toString();
  } catch {
    const sep = href.includes('?') ? '&' : '?';
    return `${href}${sep}_refresh=${nowMs}`;
  }
}

/**
 * Unregisters all Service Workers, clears Cache Storage, and triggers a cache-busted reload.
 * Intentionally preserves localStorage so user XP, stars, streak, and scratchpads are never lost.
 */
export async function forceRefreshAppCache(
  deps: CacheRefreshDeps = {}
): Promise<{ unregisteredCount: number; deletedCachesCount: number }> {
  let unregisteredCount = 0;
  let deletedCachesCount = 0;

  try {
    const getRegs =
      deps.getRegistrations ??
      (typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? () => navigator.serviceWorker.getRegistrations()
        : undefined);
    if (getRegs) {
      const regs = await getRegs();
      const results = await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      unregisteredCount = results.filter(Boolean).length;
    }
  } catch {
    // Ignore SW unregister errors on restricted origins
  }

  try {
    const getKeys =
      deps.getCacheKeys ??
      (typeof caches !== 'undefined' ? () => caches.keys() : undefined);
    const delCache =
      deps.deleteCache ??
      (typeof caches !== 'undefined' ? (key: string) => caches.delete(key) : undefined);

    if (getKeys && delCache) {
      const keys = await getKeys();
      const results = await Promise.all(keys.map((k) => delCache(k).catch(() => false)));
      deletedCachesCount = results.filter(Boolean).length;
    }
  } catch {
    // Ignore Cache Storage errors in private browsing modes
  }

  const href = deps.currentHref ?? (typeof window !== 'undefined' ? window.location.href : './');
  const nextUrl = buildCacheBustUrl(href, (deps.now ?? Date.now)());
  const nav =
    deps.navigate ??
    ((url: string) => {
      if (typeof window !== 'undefined') {
        window.location.replace(url);
      }
    });
  nav(nextUrl);

  return { unregisteredCount, deletedCachesCount };
}
