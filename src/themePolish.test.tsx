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
import { ButtonLink } from './components/common/ButtonLink';
import { Card } from './components/common/Card';
import { EmptyState } from './components/common/EmptyState';
import { StatusIndicator } from './components/common/StatusIndicator';
import { AppShell, pageTitleFor } from './components/layout/AppShell';
import { TopNav } from './components/layout/TopNav';
import { Sidebar } from './components/layout/Sidebar';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage, ThemeSelector } from './pages/SettingsPage';
import { ThemeProvider } from './context/ThemeContext';
import { editorTheme, themeSwitch } from './components/editor/CodeMirrorEditor';
import { getAiProviderStatus, getApprovalPolicyStatus } from './utils/aiWorkflow';
import type { HealthData } from './types';
import { BRAND, INK, SURFACE } from '../palette.js';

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

// brand is the register-ink ramp from palette.js; the status families stay Tailwind's defaults.
const ACCENTS = { brand: BRAND, emerald: colors.emerald, amber: colors.amber, rose: colors.rose, cyan: colors.cyan };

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
      const pill = fromVariable(variables, 'surface-900'); // top-bar pills and sheets (Card, .ide-panel)
      const translucent = blend(pill, 0.4, page); // pages that still tint with bg-surface-900/40
      for (const [where, card] of [['sheet', pill], ['page', page], ['sheet/40', translucent]] as const)
        for (const name of Object.keys(ACCENTS)) {
          const text = fromVariable(variables, `${name}-300`);
          const tint = blend(fromVariable(variables, `${name}-500`), 0.15, card); // Badge: bg-X-500/15
          expect(contrast(text, tint), `${theme} ${name} badge on ${where}`).toBeGreaterThanOrEqual(4.5);
          expect(contrast(text, card), `${theme} ${name} status text on ${where}`).toBeGreaterThanOrEqual(4.5);
        }
      for (const surface of [page, pill, translucent])
        expect(contrast(fromVariable(variables, 'surface-400'), surface), `${theme} secondary text`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('reads the surface ramps and the ink from palette.js: desk and white sheets (light), graphite (dark)', async () => {
    const { dark, light } = await paletteVariables();
    for (const step of ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] as const) {
      expect(fromVariable(dark, `surface-${step}`), `dark surface-${step}`).toEqual(fromHex(SURFACE.dark[step]));
      expect(fromVariable(light, `surface-${step}`), `light surface-${step}`).toEqual(fromHex(SURFACE.light[step]));
      // slate-* is the same neutral (index.html, the shell and .ide-terminal still name it).
      expect(fromVariable(dark, `slate-${step}`)).toEqual(fromVariable(dark, `surface-${step}`));
      expect(fromVariable(light, `slate-${step}`)).toEqual(fromVariable(light, `surface-${step}`));
    }
    expect(fromVariable(dark, 'white')).toEqual(fromHex(INK.dark));
    expect(fromVariable(light, 'white')).toEqual(fromHex(INK.light));
    expect(light['--c-surface-950']).toBe('237 240 242'); // desk #EDF0F2
    expect(light['--c-surface-900']).toBe('255 255 255'); // white sheet
    expect(dark['--c-surface-950']).toBe('21 25 29'); // graphite #15191D
  });

  it('meets the Hand to hand floors in both themes: ink, field edges, focus, links, markers and the turn band', async () => {
    for (const [theme, variables] of Object.entries(await paletteVariables())) {
      const page = fromVariable(variables, 'surface-950');
      const sheet = fromVariable(variables, 'surface-900');
      const ink = fromVariable(variables, 'white');
      const white: Rgb = [255, 255, 255];
      for (const [where, surface] of [['page', page], ['sheet', sheet]] as const) {
        const at = (label: string) => `${theme} ${label} on ${where}`;
        expect(contrast(ink, surface), at('ink')).toBeGreaterThanOrEqual(7);
        expect(contrast(fromVariable(variables, 'surface-500'), surface), at('surface-500 hint text')).toBeGreaterThanOrEqual(4.5);
        // WCAG 1.4.11: a field's edge needs 3:1 (before: 1.42:1 light, 1.95:1 dark with surface-700).
        expect(contrast(fromVariable(variables, 'surface-600'), surface), at('field edge')).toBeGreaterThanOrEqual(3);
        expect(contrast(fromVariable(variables, 'brand-400'), surface), at('focus ring')).toBeGreaterThanOrEqual(3);
        expect(contrast(fromVariable(variables, 'brand-300'), surface), at('link')).toBeGreaterThanOrEqual(4.5);
        // Route markers (non-text 3:1): your turn, sent back, outside Builder, their turn.
        expect(contrast(fromVariable(variables, 'brand-500'), surface), at('your-turn marker')).toBeGreaterThanOrEqual(3);
        expect(contrast(fromVariable(variables, 'rose-500'), surface), at('correction ring')).toBeGreaterThanOrEqual(3);
        expect(contrast(fromVariable(variables, 'surface-400'), surface), at('outside-Builder ring')).toBeGreaterThanOrEqual(3);
        expect(contrast(fromVariable(variables, 'amber-400'), surface), at('self-approval ring')).toBeGreaterThanOrEqual(3);
      }
      // Text on solid register ink (primary button, hover, marker initials, notification count).
      expect(contrast(white, fromVariable(variables, 'brand-600')), `${theme} primary label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(white, fromVariable(variables, 'brand-500')), `${theme} hover label and marker initials`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(white, fromVariable(variables, 'rose-600')), `${theme} danger label`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(white, fromVariable(variables, 'rose-700')), `${theme} danger hover label`).toBeGreaterThanOrEqual(4.5);
      // Recorded stamps: an ink check on the ink-grey disc.
      expect(contrast(ink, fromVariable(variables, 'surface-800')), `${theme} stamp check`).toBeGreaterThanOrEqual(4.5);
      // The your-turn band: register ink at 10% over the sheet, its title and body text.
      const band = blend(fromVariable(variables, 'brand-500'), 0.1, sheet);
      expect(contrast(fromVariable(variables, 'brand-200'), band), `${theme} band title`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fromVariable(variables, 'surface-200'), band), `${theme} band text`).toBeGreaterThanOrEqual(4.5);
      // The marker in the band sits on a sheet-coloured halo, so it is measured against the sheet.
      expect(contrast(fromVariable(variables, 'brand-500'), sheet), `${theme} band marker on its halo`).toBeGreaterThanOrEqual(3);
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
    // The top bar no longer pins success green for configured states (see the App shell tests):
    // a configured provider or approval policy is a setting, not a verified outcome, so the
    // helpers themselves return ink for it (never emerald), whichever page uses them.
    const configured = [providers[3], providers[4]];
    for (const value of [...configured.flatMap((p) => [p.gateTextClass, p.navTextClass]), approvals[2].textClass])
      expect(value).toMatch(/^text-surface-100\b/);
    for (const value of classes) expect(value).not.toContain('emerald');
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
      const sheet = fromVariable(variables, 'surface-900'); // .ide-panel and Card are opaque sheets
      const panel = blend(sheet, 0.6, page); // pages that still use bg-surface-900/60
      const solid = contrast(fromVariable(variables, 'surface-400'), fromVariable(variables, 'surface-800'));
      expect(solid, `${theme} solid`).toBeGreaterThanOrEqual(4.5);
      // Before: 2.3:1 (primary) and 2.6:1 (outline) in light mode.
      for (const surface of [sheet, panel, page])
        expect(contrast(fromVariable(variables, 'surface-500'), surface), `${theme} outline`).toBeGreaterThanOrEqual(3.9);
    }
  });

  it('keeps the global focus ring: no shared control removes the outline or uses a faint 50% ring', () => {
    for (const variant of ['primary', 'secondary', 'outline', 'danger', 'danger-outline', 'ghost'] as const) {
      const html = renderToStaticMarkup(<Button variant={variant}>Save plan</Button>);
      expect(html).not.toMatch(/focus:outline-none|focus:ring-brand-500\/50|focus:ring-2/);
      expect(html).toMatch(/>Save plan<\/button>$/);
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
    // Gemini configured and approval strict are settings, not verified outcomes: ink, not green.
    expect(html).toContain('AI:');
    expect(html).toContain('Gemini');
    expect(html).toContain('Approval: Strict');
    expect(html).toContain('API connected');
    expect(html).not.toContain('text-emerald-');
    expect(html).not.toMatch(/animate-(ping|pulse)/);
    expect(html).not.toContain('font-mono');
  });

  it('marks the top-bar states that need someone in amber and failed requests in rose, never green', () => {
    const off = renderToStaticMarkup(
      <TopNav
        pageTitle="Settings"
        health={{ ...health, ai_provider: 'none', require_human_approval: false }}
        healthLoading={false}
        healthError={null}
        onOpenMobileSidebar={vi.fn()}
      />,
    );
    expect(off).toMatch(/text-amber-300[^"]*">none \(clean\)</);
    expect(off).toMatch(/text-amber-300[^>]*>.*Approval: Config Off/);
    const down = renderToStaticMarkup(
      <TopNav pageTitle="Settings" health={null} healthLoading={false} healthError="Network failure" onOpenMobileSidebar={vi.fn()} />,
    );
    expect(down).toContain('API Disconnected');
    expect(down).toContain('The API did not answer: Network failure');
    expect(down).not.toContain('text-emerald-');
  });

  it('renders the sidebar and sign-in page without 10px/11px text or surface-500 copy', () => {
    // The sidebar reads the approval setting from /health (passed down by AppShell), so the
    // footer only says "Approval Enforced" when the server reports it, and never in green.
    const sidebarWith = (props: { health?: HealthData | null; healthLoading?: boolean; healthError?: string | null }) =>
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <Sidebar collapsed={false} onToggleCollapse={vi.fn()} mobileOpen={false} onCloseMobile={vi.fn()} {...props} />
        </StaticRouter>,
      );
    const sidebar = sidebarWith({ health, healthLoading: false, healthError: null });
    expect(sidebar).not.toMatch(/text-\[1[01]px\]/);
    expect(sidebar).toMatch(/class="text-sm text-surface-400[^"]*">Approval Enforced</);
    expect(sidebar).toContain('Human approval');
    expect(sidebar).not.toContain('Sandbox Guard');
    expect(sidebar).not.toContain('text-emerald-');
    expect(sidebar).not.toContain('font-mono');
    const off = sidebarWith({ health: { ...health, require_human_approval: false }, healthLoading: false, healthError: null });
    expect(off).not.toContain('Approval Enforced');
    expect(off).toMatch(/text-amber-300[^"]*">Not enforced \(server setting\)</);
    for (const unknown of [
      sidebarWith({ health: null, healthLoading: false, healthError: 'Network failure' }),
      sidebarWith({ health: null, healthLoading: true, healthError: null }),
      sidebarWith({}),
    ])
      expect(unknown).not.toContain('Approval Enforced');
    // The current page is marked by ink weight and a bar, never by the register-ink tint.
    expect(sidebar).toMatch(/aria-current="page" class="[^"]*font-semibold text-white[^"]*before:bg-current/);
    expect(sidebar).not.toMatch(/aria-current="page" class="[^"]*brand-/);
    expect(sidebar).toContain('Your work');
    expect(sidebar).toContain('Tools and records');
    const login = renderToStaticMarkup(
      <StaticRouter location="/login">
        <LoginPage />
      </StaticRouter>,
    );
    expect(login).not.toMatch(/text-\[1[01]px\]/);
    expect(login).not.toContain('placeholder-surface-600');
    expect(login.match(/placeholder:text-surface-400/g)).toHaveLength(2); // email and password
    expect(login).toMatch(/text-surface-400 hover:text-surface-200[^"]*">Create Account</);
    // Sign-in (Hand to hand): labelled fields, a real tablist, and no implementation details
    // (JWT, bcrypt) presented as assurances, no mono labels and no tracked caps.
    expect(login).toMatch(/<label for="login-email"[^>]*>Email<\/label><input id="login-email"/);
    expect(login).toMatch(/<label for="login-password"[^>]*>Password<\/label><input id="login-password"/);
    expect(login).toMatch(/role="tablist"/);
    expect(login).toMatch(/role="tab" aria-selected="true"[^>]*>Sign in<\/button>/);
    expect(login).toMatch(/role="tab" aria-selected="false"[^>]*>Create Account<\/button>/);
    expect(login).not.toMatch(/JWT|Bcrypt|font-mono|uppercase|tracking-/);
  });
});

describe('Shared components: quiet sheets, sans labels, one focus ring (Hand to hand)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseHealth.mockReturnValue({ health, loading: false, error: null, refetch: vi.fn() });
    mockUseAuth.mockReturnValue({ user: { id: 'u1', email: 'builder@example.com', role: 'builder' }, logout: vi.fn() });
  });

  it('renders Badge in the UI face with a data-badge marker, never mono', () => {
    const html = renderToStaticMarkup(<Badge variant="warning">Not registry approved</Badge>);
    expect(html).toMatch(/^<span data-badge="" class="[^"]*text-xs/);
    expect(html).not.toContain('font-mono');
    expect(html).not.toMatch(/uppercase|tracking-/);
  });

  it('renders Card as a flat sheet: no shadow, blur or gradient', () => {
    const html = renderToStaticMarkup(
      <Card title="Delivery project" subtitle="Linked to this task" footer="Updated today">
        Body
      </Card>,
    );
    expect(html).toMatch(/^<div class="rounded-lg border border-surface-800 bg-surface-900/);
    expect(html).not.toMatch(/shadow|backdrop-blur|gradient|rounded-xl/);
    expect(html).toContain('<h3 class="text-base font-semibold text-white">Delivery project</h3>');
    expect(html).not.toMatch(/text-xs|text-\[1[01]px\]/);
  });

  it('makes a link look like a button without nesting a button in a link', () => {
    const routed = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <ButtonLink to="/tasks/new">New task</ButtonLink>
      </StaticRouter>,
    );
    expect(routed).toMatch(/^<a class="[^"]*bg-brand-600[^"]*text-on-accent[^"]*" href="\/tasks\/new">New task<\/a>$/);
    expect(routed).not.toContain('<button');
    // Outside a router it is still a working link for the hash router.
    expect(renderToStaticMarkup(<ButtonLink to="/projects/new" variant="outline">New Project</ButtonLink>)).toMatch(
      /^<a href="#\/projects\/new" class="[^"]*border-surface-600[^"]*">New Project<\/a>$/,
    );
  });

  it('turns an empty list into an invitation: what is missing and the next step', () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No projects yet" description="Create a project to hold the files a task is delivered in." actionLabel="Create New Project" onAction={vi.fn()} />,
    );
    expect(html).toContain('No projects yet');
    expect(html).toMatch(/<button class="[^"]*bg-brand-600[^"]*">Create New Project<\/button>/);
    expect(html).not.toMatch(/text-center|items-center justify-center text-center|text-xs/);
    const withLink = renderToStaticMarkup(
      <StaticRouter location="/projects">
        <EmptyState title="No tasks yet" description="Start with a brief." action={<ButtonLink to="/tasks/new">New task</ButtonLink>} />
      </StaticRouter>,
    );
    expect(withLink).toContain('href="/tasks/new"');
  });

  it('shows status dots without ambient motion, and a reachable API in ink rather than success green', () => {
    for (const status of ['online', 'offline', 'warning', 'idle'] as const) {
      const html = renderToStaticMarkup(<StatusIndicator status={status} label="API connected" />);
      expect(html).not.toMatch(/animate-|emerald|shadow-\[/);
    }
  });

  it('gives each page one h1 (the top-bar title, named like its sidebar link) and a skip control that is a button', () => {
    for (const [pathname, title] of [
      ['/tasks/abc', 'Task Workspace'],
      ['/', 'Dashboard'],
      ['/projects', 'Projects'],
      ['/projects/new', 'New project'],
      ['/coding', 'Coding Runtime'],
      ['/studio', 'Builder Studio'],
      ['/settings', 'Settings'],
    ]) {
      expect(pageTitleFor(pathname)).toBe(title);
      const html = renderToStaticMarkup(
        <StaticRouter location={pathname}>
          <AppShell />
        </StaticRouter>,
      );
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
      expect(html).toMatch(/<button type="button" class="sr-only focus:not-sr-only[^"]*">Skip to main content<\/button>/);
      expect(html).toMatch(/<main tabindex="-1"/);
      // No link wraps a button anywhere in the shell.
      expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<button/);
    }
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
