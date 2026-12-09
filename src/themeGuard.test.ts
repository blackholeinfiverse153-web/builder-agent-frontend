/**
 * Guards the palette-inversion theme design against classes from origin/main's token theme
 * (89bf44d). Our tailwind.config.js replaces `theme.colors`, so its tokens (bg-canvas, text-ink,
 * border-line, ...) generate no CSS at all, and `dark:` variants double-invert our palette
 * (e.g. light-mode `bg-brand-50` becomes the 950 shade). `text-white` is the theme ink, so text on
 * a solid accent must use `text-on-accent`.
 *
 * It also rejects the usual light-default Tailwind colours. `white` is the ink (near-black in the
 * light theme) and `black` never inverts, so `bg-white`, `bg-white/80`, `border-white`,
 * `ring-white` or `text-black` render inverted in one of the themes: use the palette steps
 * (bg-surface-950, border-surface-800, text-white, ...). The `bg-black/60` modal overlays stay
 * allowed. The guard reads class names as text: a class assembled at runtime (`bg-${tone}-500`)
 * is not checked.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = fileURLToPath(new URL('.', import.meta.url));
const root = join(src, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}
const files = [...sourceFiles(src), join(root, 'index.html')];

const DARK_VARIANT = /(?<![\w-])dark:[\w![-]/;
const FOREIGN_TOKEN =
  /(?<![\w-])(?:[\w-]+:)*(?:bg|text|border|ring|divide|placeholder|from|via|to|outline|fill|stroke|shadow|caret|decoration)-(?:canvas|panel|elevated|subtle|line-strong|line|ink-secondary|ink-muted|ink-faint|ink|accent)(?![\w-])/;
const LIGHT_DEFAULT_COLOUR =
  /(?<![\w-])(?:[\w-]+:)*(?:bg|border(?:-[xytrblse])?|ring-offset|ring|divide|outline|from|via|to|fill|stroke)-white(?![\w-])|(?<![\w-])(?:[\w-]+:)*text-black(?![\w-])/;
const SOLID_ACCENT = /(?<![\w:-])bg-(?:brand|indigo|violet|purple|blue|sky|cyan|teal|emerald|green|amber|orange|red|rose|pink)-(?:500|600|700)(?![\w/])/;
const INK_TEXT = /(?<![\w:-])text-white(?![\w/-])/;
const classStrings = (text: string) => text.match(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g) ?? [];

describe('Theme class guard (palette inversion design)', () => {
  it('uses no dark: variants, none of the token-theme colour names and no light-default white or black colours', () => {
    const offenders = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, index) => ({ line, at: `${relative(root, file)}:${index + 1}` }))
        .filter(({ line }) => DARK_VARIANT.test(line) || FOREIGN_TOKEN.test(line) || LIGHT_DEFAULT_COLOUR.test(line))
        .map(({ at, line }) => `${at}: ${line.trim().slice(0, 140)}`),
    );
    expect(offenders).toEqual([]);
  });

  it('recognises the light-default colour classes it rejects, and allows the ink and overlay classes', () => {
    const rejected = [
      'rounded-xl bg-white text-slate-900 border border-slate-200',
      'bg-white/80 backdrop-blur',
      'text-black',
      'border-white ring-white',
      'hover:bg-white',
      'border-t-white',
      'ring-2 ring-offset-white',
      'from-white to-slate-100',
    ];
    const allowed = [
      'text-white',
      'hover:text-white',
      'bg-black/60 p-4',
      'bg-surface-950 border-surface-800',
      'ring-offset-2 ring-offset-surface-900',
      'text-on-accent',
      'whitespace-nowrap',
    ];
    expect(rejected.filter((value) => !LIGHT_DEFAULT_COLOUR.test(value))).toEqual([]);
    expect(allowed.filter((value) => LIGHT_DEFAULT_COLOUR.test(value))).toEqual([]);
  });

  it('puts text-on-accent, not the theme ink text-white, on solid accent backgrounds', () => {
    const offenders = files.flatMap((file) =>
      classStrings(readFileSync(file, 'utf8'))
        .filter((value) => SOLID_ACCENT.test(value) && INK_TEXT.test(value))
        .map((value) => `${relative(root, file)}: ${value.slice(0, 140)}`),
    );
    expect(offenders).toEqual([]);
  });
});
