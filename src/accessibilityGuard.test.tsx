// Source and render checks for two WCAG 2.2 criteria the standards checklist lists for the frontend
// (FE-06 dragging movements, FE-10 accessible authentication). They are automated evidence only:
// the human review the checklist asks for is still pending.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { LoginPage } from './pages/LoginPage';

vi.mock('./context/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false, error: null, login: vi.fn(), register: vi.fn(), clearError: vi.fn(), logout: vi.fn() }),
}));

const src = fileURLToPath(new URL('.', import.meta.url));
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('WCAG 2.2 checks the frontend can automate', () => {
  it('needs no dragging: no component uses drag and drop or pointer capture', () => {
    // Text selection and the browser's own textarea resizing can be dragged, but each has a
    // keyboard or single-pointer alternative; no Builder control works only by dragging.
    const DRAG = /\bdraggable\b|\bonDrag\w*|\bonDrop\b|['"](?:dragstart|dragover|dragend|drop)['"]|setPointerCapture/;
    const offenders = sourceFiles(src).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, index) => ({ line, at: `${relative(src, file)}:${index + 1}` }))
        .filter(({ line }) => DRAG.test(line))
        .map(({ at }) => at),
    );
    expect(offenders).toEqual([]);
  });

  it('signs in without a memory or puzzle test: labelled fields a password manager can fill', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/login">
        <LoginPage />
      </StaticRouter>,
    );
    expect(html).toMatch(/<label for="login-email"[^>]*>Email<\/label>/);
    expect(html).toMatch(/<input id="login-email" type="email" autoComplete="email"/);
    expect(html).toMatch(/<label for="login-password"[^>]*>Password<\/label>/);
    expect(html).toMatch(/<input id="login-password" type="password" autoComplete="current-password"/);
    // Nothing blocks pasting from a password manager, and there is no challenge to solve.
    expect(html).not.toMatch(/onpaste|captcha|puzzle|transcribe/i);
    const source = readFileSync(join(src, 'pages/LoginPage.tsx'), 'utf8');
    expect(source).not.toMatch(/onPaste|onCopy|captcha/i);
  });
});
