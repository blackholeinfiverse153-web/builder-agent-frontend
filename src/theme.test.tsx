/**
 * Theme tests from origin/main (89bf44d), adapted to OUR theme design: ThemeContext's
 * initialTheme()/applyTheme(), the localStorage key 'bhiv-theme' (the earlier 'bhiv_theme' is read
 * as a fallback), the dark theme when the system has no light preference, html.dark/html.light, and
 * color-scheme from the Tailwind palette plugin. Each upstream intent is kept:
 * - first visit follows the system preference (upstream: "defaults to light mode ...", "uses system dark preference ...");
 * - a saved choice wins over the system preference ("prioritizes persisted localStorage theme ...");
 * - an accessible toggle with a sun/moon icon ("renders accessible ThemeToggle ...");
 * - the toggle sits in the top bar next to the telemetry ("includes ThemeToggle inside TopNav ...");
 * - exactly one theme class on <html> and a matching color-scheme ("updates documentElement classes and colorScheme ...").
 * Added here: the legacy key, blocked storage, the sign-in page toggle (from upstream's LoginPage) and
 * the index.html pre-paint script choosing the same theme as ThemeContext in every case.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { ThemeProvider, applyTheme, initialTheme } from './context/ThemeContext';
import { ThemeToggle } from './components/common/ThemeToggle';
import { TopNav } from './components/layout/TopNav';
import { LoginPage } from './pages/LoginPage';

const mockUseAuth = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockUseAuth() }));

const STORAGE_KEY = 'bhiv-theme';
const LEGACY_STORAGE_KEY = 'bhiv_theme';

const memoryStorage = (() => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  };
})();

type Scheme = 'light' | 'dark' | 'none';

/** matchMedia that answers per query, unlike a blanket `matches: true` mock. */
const systemPrefers = (scheme: Scheme) =>
  vi.fn((query: string) => ({
    matches: scheme !== 'none' && query === `(prefers-color-scheme: ${scheme})`,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));

/** Site storage that the browser blocks: every read throws. */
const blockedStorage = {
  getItem: (): string | null => {
    throw new Error('blocked');
  },
};

const stubWindow = (scheme: Scheme | 'unavailable', localStorage: Pick<Storage, 'getItem'> = memoryStorage) =>
  vi.stubGlobal('window', scheme === 'unavailable' ? { localStorage } : { localStorage, matchMedia: systemPrefers(scheme) });

describe('Theme selection on first visit and after a saved choice', () => {
  beforeEach(() => {
    memoryStorage.clear();
    mockUseAuth.mockReturnValue({ user: null, logout: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('follows the system preference on first visit: light only when the system prefers light', () => {
    stubWindow('light');
    expect(initialTheme()).toBe('light');
    stubWindow('dark');
    expect(initialTheme()).toBe('dark');
    // Our design keeps the original dark theme when there is no light preference or no matchMedia
    // (upstream defaulted to light here; this difference is deliberate).
    stubWindow('none');
    expect(initialTheme()).toBe('dark');
    stubWindow('unavailable');
    expect(initialTheme()).toBe('dark');
  });

  it('prefers the saved choice over the system preference and ignores unknown values', () => {
    stubWindow('dark');
    memoryStorage.setItem(STORAGE_KEY, 'light');
    expect(initialTheme()).toBe('light');

    stubWindow('light');
    memoryStorage.setItem(STORAGE_KEY, 'dark');
    expect(initialTheme()).toBe('dark');

    memoryStorage.setItem(STORAGE_KEY, 'sepia');
    expect(initialTheme()).toBe('light');
  });

  it("still applies a choice saved under the earlier upstream key 'bhiv_theme'; the current key wins", () => {
    stubWindow('dark');
    memoryStorage.setItem(LEGACY_STORAGE_KEY, 'light');
    expect(initialTheme()).toBe('light');
    memoryStorage.setItem(STORAGE_KEY, 'dark');
    expect(initialTheme()).toBe('dark');
  });

  it('falls back to the system preference when storage is blocked', () => {
    stubWindow('light', blockedStorage);
    expect(initialTheme()).toBe('light');
  });

  it('renders an accessible toggle: Sun offering light in dark mode, Moon offering dark in light mode', () => {
    stubWindow('dark');
    const dark = renderToStaticMarkup(<ThemeProvider><ThemeToggle /></ThemeProvider>);
    expect(dark).toContain('type="button"');
    expect(dark).toContain('aria-label="Switch to light theme"');
    expect(dark).toContain('title="Switch to light theme"');
    expect(dark).toContain('lucide-sun');
    // The label names the action and changes with the theme, so no aria-pressed state as well.
    expect(dark).not.toContain('aria-pressed');

    memoryStorage.setItem(STORAGE_KEY, 'light');
    const light = renderToStaticMarkup(<ThemeProvider><ThemeToggle /></ThemeProvider>);
    expect(light).toContain('aria-label="Switch to dark theme"');
    expect(light).toContain('lucide-moon');
  });

  it('shows the toggle in the top bar next to the system telemetry, also when the API is unreachable', () => {
    stubWindow('dark');
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <TopNav pageTitle="Developer Dashboard" health={null} healthLoading={false} healthError={null} onOpenMobileSidebar={() => {}} />
      </ThemeProvider>,
    );
    expect(html).toContain('Developer Dashboard');
    expect(html).toContain('API Disconnected');
    expect(html).toContain('aria-label="Switch to light theme"');
    expect(html).toContain('aria-label="Open menu"');
  });

  it('shows the toggle on the sign-in page, in a top-right corner that phones keep clear', () => {
    stubWindow('dark');
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <StaticRouter location="/login">
          <LoginPage />
        </StaticRouter>
      </ThemeProvider>,
    );
    expect(html).toMatch(/<div class="absolute top-4 right-4"><button[^>]*aria-label="Switch to light theme"/);
    // The toggle ends 46px from the top (top-4 plus its 30px). Phones reserve pt-16 (64px) above
    // the brand header, so at 320px wide on a short screen the heading cannot run into it.
    const root = html.match(/^<div class="([^"]+)"/)?.[1].split(' ') ?? [];
    expect(root).toEqual(expect.arrayContaining(['relative', 'pt-16', 'sm:pt-4']));
  });
});

describe('Applying the theme to the document', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps exactly one of html.dark / html.light', () => {
    const classes = new Set<string>(['dark']);
    vi.stubGlobal('document', {
      documentElement: {
        classList: { add: (name: string) => void classes.add(name), remove: (name: string) => void classes.delete(name) },
      },
    });
    applyTheme('light');
    expect([...classes]).toEqual(['light']);
    applyTheme('dark');
    expect([...classes]).toEqual(['dark']);
  });

  it('sets color-scheme through the palette CSS: dark on :root, light on :root.light', async () => {
    const configPath: string = '../tailwind.config.js';
    const config = (await import(/* @vite-ignore */ configPath)).default;
    let base: Record<string, Record<string, string>> = {};
    for (const plugin of config.plugins)
      plugin.handler({ addBase: (rules: Record<string, Record<string, string>>) => { base = { ...base, ...rules }; } });
    expect(base[':root'].colorScheme).toBe('dark');
    expect(base[':root.light'].colorScheme).toBe('light');
  });

  it('applies the same theme before first paint (index.html) as ThemeContext does after mounting, also for unknown saved values and blocked storage', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const prePaint = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n');
    expect(prePaint).toContain("localStorage.getItem('bhiv-theme')");
    // Saved entries per case, or 'blocked' when reading site storage throws. Before the pre-paint
    // fix, 'sepia' and blocked storage painted dark first on a light system, then switched to light.
    const cases: Array<Array<[string, string]> | 'blocked'> = [
      [],
      [[STORAGE_KEY, 'light']],
      [[STORAGE_KEY, 'dark']],
      [[LEGACY_STORAGE_KEY, 'light']],
      [[LEGACY_STORAGE_KEY, 'dark']],
      [[STORAGE_KEY, 'dark'], [LEGACY_STORAGE_KEY, 'light']],
      [[STORAGE_KEY, 'sepia']],
      [[STORAGE_KEY, 'sepia'], [LEGACY_STORAGE_KEY, 'light']],
      'blocked',
    ];
    for (const scheme of ['light', 'dark', 'none', 'unavailable'] as const)
      for (const entries of cases) {
        memoryStorage.clear();
        if (entries !== 'blocked') for (const entry of entries) memoryStorage.setItem(...entry);
        const storage = entries === 'blocked' ? blockedStorage : memoryStorage;
        const classes = new Set<string>(['dark']);
        const matchMedia = scheme === 'unavailable' ? undefined : systemPrefers(scheme);
        runInNewContext(prePaint, {
          localStorage: storage,
          window: { localStorage: storage, matchMedia },
          document: { documentElement: { classList: { add: (name: string) => void classes.add(name), remove: (name: string) => void classes.delete(name) } } },
        });
        stubWindow(scheme, storage);
        expect([...classes], `${scheme} ${JSON.stringify(entries)}`).toEqual([initialTheme()]);
      }
  });
});
