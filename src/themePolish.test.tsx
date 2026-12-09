import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import colors from 'tailwindcss/colors';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { history, undo, undoDepth } from '@codemirror/commands';
import { Badge } from './components/common/Badge';
import { Button } from './components/common/Button';
import { TopNav } from './components/layout/TopNav';
import { Sidebar } from './components/layout/Sidebar';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage, ThemeSelector } from './pages/SettingsPage';
import { ThemeProvider } from './context/ThemeContext';
import { editorTheme, themeSwitch } from './components/editor/CodeMirrorEditor';
import { getAiProviderStatus, getApprovalPolicyStatus } from './utils/aiWorkflow';
import type { HealthData } from './types';

const mockUseHealth = vi.fn();
const mockUseAuth = vi.fn();
vi.mock('./hooks/useHealth', () => ({ useHealth: () => mockUseHealth() }));
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockUseAuth() }));

const health: HealthData = {
  status: 'healthy',
  version: '0.1.0',
  environment: 'test',
  python_version: '3.11',
  database_url_configured: true,
  ai_provider: 'gemini',
  require_human_approval: true,
};

// ---------------------------------------------------------------- palette helpers
type Variables = Record<string, string>;
type Rgb = number[];

/** The CSS variables the Tailwind theme plugin emits for `:root` (dark) and `:root.light`. */
async function paletteVariables(): Promise<{ dark: Variables; light: Variables }> {
  const configPath: string = '../tailwind.config.js';
  const config = (await import(/* @vite-ignore */ configPath)).default;
  let base: Record<string, Variables> = {};
  for (const plugin of config.plugins)
    plugin.handler({ addBase: (rules: Record<string, Variables>) => { base = { ...base, ...rules }; } });
  return { dark: base[':root'], light: base[':root.light'] };
}
const fromVariable = (variables: Variables, token: string): Rgb => {
  const value = variables[`--c-${token}`];
  if (!value) throw new Error(`No palette variable for ${token}`);
  return value.split(' ').map(Number);
};
const fromHex = (hex: string): Rgb => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
const blend = (top: Rgb, alpha: number, bottom: Rgb): Rgb => top.map((value, index) => value * alpha + bottom[index] * (1 - alpha));
const luminance = (rgb: Rgb) => {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
};
const contrast = (a: Rgb, b: Rgb) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

/** Every element in a rendered tree (function components with no hooks can be called directly). */
function elements(node: ReactNode): ReactElement[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  return [node, ...elements((node.props as { children?: ReactNode }).children)];
}

const ACCENTS = { brand: colors.indigo, emerald: colors.emerald, amber: colors.amber, rose: colors.rose, cyan: colors.cyan };

describe('Light-mode accent contrast (VISUAL F4)', () => {
  it('maps the light-mode accent text steps 200/300/400 to the 900/800/700 shades; dark mode keeps the original values', async () => {
    const { dark, light } = await paletteVariables();
    for (const [name, palette] of Object.entries(ACCENTS)) {
      expect(fromVariable(light, `${name}-200`)).toEqual(fromHex(palette[900]));
      expect(fromVariable(light, `${name}-300`)).toEqual(fromHex(palette[800]));
      expect(fromVariable(light, `${name}-400`)).toEqual(fromHex(palette[700]));
      // Solid button steps keep their colour, so `text-on-accent` stays readable.
      for (const step of [500, 600, 700] as const) expect(fromVariable(light, `${name}-${step}`)).toEqual(fromHex(palette[step]));
      for (const step of [200, 300, 400] as const) expect(fromVariable(dark, `${name}-${step}`)).toEqual(fromHex(palette[step]));
    }
  });

  it('keeps badge text, top-bar status text and secondary text at or above 4.5:1 in both themes', async () => {
    const themes = await paletteVariables();
    for (const [theme, variables] of Object.entries(themes)) {
      const page = fromVariable(variables, 'surface-950');
      const pill = fromVariable(variables, 'surface-900');
      const card = blend(pill, 0.4, page); // Card: bg-surface-900/40 on the page
      for (const name of Object.keys(ACCENTS)) {
        const text = fromVariable(variables, `${name}-300`);
        const tint = blend(fromVariable(variables, `${name}-500`), 0.15, card); // Badge: bg-X-500/15
        expect(contrast(text, tint), `${theme} ${name} badge`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(text, pill), `${theme} ${name} top-bar status`).toBeGreaterThanOrEqual(4.5);
      }
      for (const surface of [page, pill, card])
        expect(contrast(fromVariable(variables, 'surface-400'), surface), `${theme} secondary text`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('renders Badge text in the 300 step and never below 12px', () => {
    for (const variant of ['brand', 'success', 'warning', 'error', 'cyan'] as const)
      for (const size of ['sm', 'md'] as const) {
        const html = renderToStaticMarkup(<Badge variant={variant} size={size}>Not registry approved</Badge>);
        expect(html).toMatch(/text-(brand|emerald|amber|rose|cyan)-300/);
        expect(html).not.toMatch(/text-(brand|emerald|amber|rose|cyan)-400/);
        expect(html).toContain('text-xs');
        expect(html).not.toMatch(/text-\[1[01]px\]/);
      }
  });

  it('uses the 300 step for every accent status class in aiWorkflow', () => {
    const providers = [
      getAiProviderStatus(null, true, null),
      getAiProviderStatus(null, false, 'Network failure'),
      getAiProviderStatus({ ...health, ai_provider: 'none' }, false, null),
      getAiProviderStatus(health, false, null),
      getAiProviderStatus({ ...health, ai_provider: 'groq' }, false, null),
    ];
    const approvals = [
      getApprovalPolicyStatus(null, true, null),
      getApprovalPolicyStatus(null, false, 'Network failure'),
      getApprovalPolicyStatus(health, false, null),
      getApprovalPolicyStatus({ ...health, require_human_approval: false }, false, null),
    ];
    const classes = [...providers.flatMap((p) => [p.gateTextClass, p.navTextClass]), ...approvals.map((a) => a.textClass)];
    for (const value of classes) expect(value).not.toMatch(/text-(rose|amber|emerald|cyan)-400/);
    expect(getAiProviderStatus(health, false, null).navTextClass).toContain('text-emerald-300');
    expect(getApprovalPolicyStatus(health, false, null).textClass).toBe('text-emerald-300');
  });
});

describe('Disabled buttons stay legible (VISUAL L1)', () => {
  it('gives solid buttons a neutral disabled style instead of 50% opacity', () => {
    for (const variant of ['primary', 'danger'] as const) {
      const html = renderToStaticMarkup(<Button variant={variant} disabled>Approve plan</Button>);
      expect(html).toContain('disabled=""');
      expect(html).toContain('disabled:bg-surface-800');
      expect(html).toContain('disabled:text-surface-400');
      expect(html).not.toContain('opacity-50');
    }
    for (const variant of ['secondary', 'outline', 'ghost'] as const)
      expect(renderToStaticMarkup(<Button variant={variant} disabled>Retire</Button>)).not.toContain('opacity-50');
    // A loading button is disabled and uses the same neutral style.
    expect(renderToStaticMarkup(<Button loading>Save draft</Button>)).toContain('disabled=""');
  });

  it('keeps the disabled label contrast at or above 4.5:1 (solid) and 3:1 (outline) in both themes', async () => {
    for (const [theme, variables] of Object.entries(await paletteVariables())) {
      const page = fromVariable(variables, 'surface-950');
      const panel = blend(fromVariable(variables, 'surface-900'), 0.6, page);
      const solid = contrast(fromVariable(variables, 'surface-400'), fromVariable(variables, 'surface-800'));
      expect(solid, `${theme} solid`).toBeGreaterThanOrEqual(4.5);
      // Before: 2.3:1 (primary) and 2.6:1 (outline) in light mode.
      expect(contrast(fromVariable(variables, 'surface-500'), panel), `${theme} outline`).toBeGreaterThanOrEqual(3.9);
    }
  });
});

describe('App shell text and top bar (VISUAL L3, L4, L7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseHealth.mockReturnValue({ health, loading: false, error: null, refetch: vi.fn() });
    mockUseAuth.mockReturnValue({
      user: { id: 'u1', email: 'builder@example.com', role: 'builder' },
      logout: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      loading: false,
      error: null,
      clearError: vi.fn(),
    });
  });

  it('renders the top bar opaque with no translucent blur and the email at 14px', () => {
    const html = renderToStaticMarkup(
      <TopNav pageTitle="Task Workspace" health={health} healthLoading={false} healthError={null} onOpenMobileSidebar={vi.fn()} />,
    );
    const header = html.match(/<header class="([^"]+)"/)?.[1] ?? '';
    expect(header.split(' ')).toContain('bg-surface-950');
    expect(header).not.toMatch(/bg-surface-950\/|backdrop-blur/);
    expect(html).toMatch(/class="[^"]*text-sm[^"]*"[^>]*>builder@example.com</);
    expect(html).not.toMatch(/text-\[1[01]px\]/);
    expect(html).toContain('text-emerald-300'); // AI: Gemini and Approval: Strict
  });

  it('renders the sidebar and sign-in page without 10px/11px text or surface-500 copy', () => {
    const sidebar = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <Sidebar collapsed={false} onToggleCollapse={vi.fn()} mobileOpen={false} onCloseMobile={vi.fn()} />
      </StaticRouter>,
    );
    expect(sidebar).not.toMatch(/text-\[1[01]px\]/);
    expect(sidebar).toMatch(/class="text-sm text-surface-400[^"]*">Approval Enforced</);
    const login = renderToStaticMarkup(
      <StaticRouter location="/login">
        <LoginPage />
      </StaticRouter>,
    );
    expect(login).not.toMatch(/text-\[1[01]px\]/);
    expect(login).not.toContain('placeholder-surface-600');
    expect(login.match(/placeholder:text-surface-400/g)).toHaveLength(2); // email and password
    expect(login).toMatch(/text-surface-400 hover:text-surface-200[^"]*">Create Account</);
    expect(login).toMatch(/text-sm font-mono text-surface-400[^"]*"><span[^>]*>.*JWT Token Guard/);
  });
});

describe('Theme selector in Settings (COMPLETENESS F21)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseHealth.mockReturnValue({ health, loading: false, error: null, refetch: vi.fn() });
    mockUseAuth.mockReturnValue({ user: { id: 'u1', email: 'builder@example.com', role: 'builder' }, logout: vi.fn() });
  });

  it('shows the theme from the same context as the top-bar toggle', () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <TopNav pageTitle="Platform Settings" health={health} healthLoading={false} healthError={null} onOpenMobileSidebar={vi.fn()} />
        <SettingsPage />
      </ThemeProvider>,
    );
    // Outside a browser the provider starts in dark mode: the toggle offers light, Settings has Dark checked.
    expect(html).toContain('aria-label="Switch to light theme"');
    expect(html).toContain('Appearance');
    expect(html.match(/name="color-theme"/g)).toHaveLength(2);
    const radios = html.match(/<input[^>]*name="color-theme"[^>]*>/g) ?? [];
    expect(radios.filter((radio) => radio.includes('checked=""'))).toEqual([expect.stringContaining('value="dark"')]);
    expect(html).not.toMatch(/text-\[1[01]px\]/);
    expect(html).not.toMatch(/class="text-surface-500">/);
  });

  it('reports the chosen theme through onSelect', () => {
    const onSelect = vi.fn();
    const inputs = elements(ThemeSelector({ theme: 'dark', onSelect })).filter((element) => element.type === 'input');
    expect(inputs.map((input) => (input.props as { value: string }).value)).toEqual(['light', 'dark']);
    expect(inputs.map((input) => (input.props as { checked: boolean }).checked)).toEqual([false, true]);
    (inputs[0].props as { onChange: () => void }).onChange();
    expect(onSelect).toHaveBeenCalledWith('light');
  });
});

describe('CodeMirror theme switch (FE-LOGIC FE-7)', () => {
  it('reconfigures the theme compartment in place, keeping the document, selection and undo history', () => {
    const compartment = new Compartment();
    let state = EditorState.create({ doc: 'print(1)', extensions: [history(), compartment.of(editorTheme(false))] });
    expect(state.facet(EditorView.darkTheme)).toBe(true);

    state = state.update({ changes: { from: 8, insert: '\nprint(2)' }, selection: { anchor: 17 } }).state;
    expect(undoDepth(state)).toBe(1);

    state = state.update(themeSwitch(compartment, true)).state;
    expect(state.facet(EditorView.darkTheme)).toBe(false);
    expect(state.doc.toString()).toBe('print(1)\nprint(2)');
    expect(state.selection.main.head).toBe(17);
    expect(undoDepth(state)).toBe(1);

    let undone = state;
    expect(undo({ state, dispatch: (transaction) => { undone = transaction.state; } })).toBe(true);
    expect(undone.doc.toString()).toBe('print(1)');

    expect(state.update(themeSwitch(compartment, false)).state.facet(EditorView.darkTheme)).toBe(true);
  });
});

describe('Editor line numbers (theme merge review F1)', () => {
  /**
   * The value CodeMirror applies for a gutter property. Its theme rules all have the same
   * specificity, and the view mounts the style modules so that the one that comes first in the
   * styleModule facet wins, so the first declaration found in facet order counts.
   */
  const applied = (light: boolean) => {
    const modules = EditorState.create({ extensions: editorTheme(light) }).facet(EditorView.styleModule);
    return (selector: string, property: string): string | undefined => {
      for (const module of modules)
        for (const rule of module.getRules().split('\n')) {
          const match = rule.match(/^\S+ (\.cm-[\w-]+) \{(.*)\}$/);
          if (match?.[1] !== selector) continue;
          const value = match[2].match(new RegExp(`(?:^|; )${property}: (#[0-9a-f]{6})`, 'i'))?.[1];
          if (value) return value;
        }
      return undefined;
    };
  };

  it('keeps the 13px line numbers at or above 4.5:1 in both themes, on the active line too', () => {
    for (const light of [true, false]) {
      const theme = light ? 'light' : 'dark';
      const value = applied(light);
      const text = value('.cm-gutters', 'color');
      const background = value('.cm-gutters', 'background-color');
      const activeText = value('.cm-activeLineGutter', 'color') ?? text; // inherited from the gutter
      const activeBackground = value('.cm-activeLineGutter', 'background-color');
      // Light: the upstream light editor colours (CodeMirror's default light gutter is 2.7-2.9:1 with
      // the old #8c959f). Dark: One Dark's own #7d8799 numbers are 3.9:1, so ours must take precedence.
      expect({ text, background, activeText, activeBackground }, theme).toEqual(
        light
          ? { text: '#64748b', background: '#f8fafc', activeText: '#0f172a', activeBackground: '#e2e8f0' }
          : { text: '#94a3b8', background: '#282c34', activeText: '#94a3b8', activeBackground: '#2c313a' },
      );
      expect(contrast(fromHex(text!), fromHex(background!)), `${theme} line numbers`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fromHex(activeText!), fromHex(activeBackground!)), `${theme} active line number`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
