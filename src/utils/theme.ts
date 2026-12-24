export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'otogaku_color_scheme';

export const LIGHT_THEME_COLOR = '#F3F5FA';
export const DARK_THEME_COLOR = '#0D111A';

export function isThemePreference(val: unknown): val is ThemePreference {
  return val === 'system' || val === 'light' || val === 'dark';
}

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? getSystemTheme() : pref;
}

export function readStoredThemePreference(
  storage?: Pick<Storage, 'getItem'>
): ThemePreference {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    const raw = target?.getItem(THEME_STORAGE_KEY) ?? null;
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // Ignore storage access errors in restricted modes
  }
  return 'system';
}

export function persistThemePreference(
  pref: ThemePreference,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>
): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!target) return;
    if (pref === 'system') {
      target.removeItem(THEME_STORAGE_KEY);
    } else {
      target.setItem(THEME_STORAGE_KEY, pref);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function applyThemeToDocument(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof document === 'undefined') return resolved;

  const metaContent = pref === 'system' ? 'light dark' : pref;
  let colorSchemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!colorSchemeMeta) {
    colorSchemeMeta = document.createElement('meta');
    colorSchemeMeta.name = 'color-scheme';
    document.head.appendChild(colorSchemeMeta);
  }
  colorSchemeMeta.content = metaContent;

  const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.content = resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  }

  document.documentElement.dataset.themePref = pref;
  document.documentElement.dataset.resolvedTheme = resolved;
  return resolved;
}

/**
 * Compute next two-state toggle target per Modern Web Guidance:
 * toggles to the opposite of currently rendered scheme; if that matches OS,
 * reverts to 'system' instead of pinning against future OS changes.
 */
export function computeQuickToggleTheme(
  currentPref: ThemePreference,
  systemTheme: ResolvedTheme = getSystemTheme()
): ThemePreference {
  const currentRendered: ResolvedTheme = currentPref === 'system' ? systemTheme : currentPref;
  const target: ResolvedTheme = currentRendered === 'dark' ? 'light' : 'dark';
  return target === systemTheme ? 'system' : target;
}
