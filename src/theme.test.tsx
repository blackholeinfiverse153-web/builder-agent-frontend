import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import {
  THEME_STORAGE_KEY,
  ThemeProvider,
  applyThemeToDocument,
  resolveInitialTheme,
} from './context/ThemeContext';
import { ThemeToggle } from './components/common/ThemeToggle';
import { TopNav } from './components/layout/TopNav';
import { AuthProvider } from './context/AuthContext';

const memoryStorage = (() => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
})();

describe('Theme system & Light/Dark mode toggle', () => {
  beforeEach(() => {
    memoryStorage.clear();
    vi.stubGlobal('window', {
      localStorage: memoryStorage,
      matchMedia: vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to light mode on first visit when system prefers light or matchMedia is unavailable', () => {
    expect(resolveInitialTheme()).toBe('light');

    vi.stubGlobal('window', { localStorage: memoryStorage });
    expect(resolveInitialTheme()).toBe('light');
  });

  it('uses system dark preference on first visit when no stored theme exists', () => {
    vi.stubGlobal('window', {
      localStorage: memoryStorage,
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('prioritizes persisted localStorage theme over system preference', () => {
    memoryStorage.setItem(THEME_STORAGE_KEY, 'light');
    vi.stubGlobal('window', {
      localStorage: memoryStorage,
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    expect(resolveInitialTheme()).toBe('light');

    memoryStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('renders accessible ThemeToggle with Sun in light mode and Moon in dark mode', () => {
    const lightHtml = renderToStaticMarkup(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(lightHtml).toContain('data-testid="theme-toggle"');
    expect(lightHtml).toContain('Switch to Dark mode');
    expect(lightHtml).toContain('Light');
    expect(lightHtml).toContain('aria-pressed="false"');

    memoryStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const darkHtml = renderToStaticMarkup(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(darkHtml).toContain('Switch to Light mode');
    expect(darkHtml).toContain('Dark');
    expect(darkHtml).toContain('aria-pressed="true"');
  });

  it('includes ThemeToggle inside TopNav alongside system telemetry', () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <StaticRouter location="/">
          <AuthProvider>
            <TopNav
              pageTitle="Developer Dashboard"
              health={null}
              healthLoading={false}
              healthError={null}
              onOpenMobileSidebar={() => {}}
            />
          </AuthProvider>
        </StaticRouter>
      </ThemeProvider>,
    );
    expect(html).toContain('data-testid="theme-toggle"');
    expect(html).toContain('Developer Dashboard');
  });

  it('updates documentElement classes and colorScheme via applyThemeToDocument', () => {
    const classes = new Set<string>();
    const fakeRoot = {
      classList: {
        toggle: (name: string, force?: boolean) => {
          if (force) classes.add(name);
          else classes.delete(name);
          return classes.has(name);
        },
      },
      dataset: {} as Record<string, string>,
      style: { colorScheme: '' },
    };
    vi.stubGlobal('document', { documentElement: fakeRoot });

    applyThemeToDocument('dark');
    expect(classes.has('dark')).toBe(true);
    expect(classes.has('light')).toBe(false);
    expect(fakeRoot.dataset.theme).toBe('dark');
    expect(fakeRoot.style.colorScheme).toBe('dark');

    applyThemeToDocument('light');
    expect(classes.has('light')).toBe(true);
    expect(classes.has('dark')).toBe(false);
    expect(fakeRoot.dataset.theme).toBe('light');
    expect(fakeRoot.style.colorScheme).toBe('light');
  });
});
