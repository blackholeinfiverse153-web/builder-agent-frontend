import defaultColors from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';
import { BRAND, INK, SURFACE } from './palette.js';

/**
 * Theme-aware palettes.
 *
 * Every palette step is a CSS variable, so the existing utility classes
 * (bg-surface-950, text-white, text-amber-300, ...) work in both themes:
 * - `surface` (and `slate`, its alias) has an explicit dark and light ramp (palette.js), so the
 *   light theme is white sheets on a cool desk grey rather than a mirror of the dark theme;
 * - accent palettes (brand and the Tailwind families) keep their mid tones in the light theme
 *   (solid buttons stay readable) and swap their extremes (tinted backgrounds become light,
 *   pale text becomes dark). The text steps 200/300/400 map to 900/800/700 so accent text on
 *   light surfaces and 15% tints stays at or above 4.5:1 (300 -> 800 for badges);
 * - the other neutral families are inverted (950 <-> 50).
 * `white` is the foreground "ink" and becomes graphite in light mode; use `text-on-accent` for
 * text on solid accent backgrounds. No `dark:` variants: html.dark / html.light switch the values.
 */
const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const NEUTRAL_LIGHT = { 50: '950', 100: '900', 200: '800', 300: '700', 400: '600', 500: '500', 600: '400', 700: '300', 800: '200', 900: '100', 950: '50' };
const ACCENT_LIGHT = { 50: '950', 100: '900', 200: '900', 300: '800', 400: '700', 500: '500', 600: '600', 700: '700', 800: '200', 900: '100', 950: '50' };
const NEUTRAL = new Set(['surface', 'slate', 'gray', 'zinc', 'neutral', 'stone']);
const FAMILIES = ['slate', 'gray', 'zinc', 'neutral', 'stone', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'];

const palettes = {
  surface: SURFACE,
  // One neutral: index.html, the shell and .ide-terminal still name slate-*.
  slate: SURFACE,
  brand: BRAND,
  ...Object.fromEntries(FAMILIES.filter((name) => name !== 'slate').map((name) => [name, defaultColors[name]])),
};

const rgb = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)).join(' ');
const variable = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

const colors = {
  transparent: 'transparent',
  current: 'currentColor',
  inherit: 'inherit',
  black: '#000000',
  white: variable('white'),
  'on-accent': '#ffffff',
  ...Object.fromEntries(
    Object.keys(palettes).map((name) => [name, Object.fromEntries(STEPS.map((step) => [step, variable(`${name}-${step}`)]))]),
  ),
};

const themeVariables = plugin(({ addBase }) => {
  const dark = { '--c-white': rgb(INK.dark) };
  const light = { '--c-white': rgb(INK.light) };
  for (const [name, palette] of Object.entries(palettes)) {
    const mapping = NEUTRAL.has(name) ? NEUTRAL_LIGHT : ACCENT_LIGHT;
    for (const step of STEPS) {
      if (palette.dark && palette.light) {
        // An explicit ramp per theme (surface, slate).
        dark[`--c-${name}-${step}`] = rgb(palette.dark[step]);
        light[`--c-${name}-${step}`] = rgb(palette.light[step]);
      } else {
        dark[`--c-${name}-${step}`] = rgb(palette[step]);
        light[`--c-${name}-${step}`] = rgb(palette[mapping[step]]);
      }
    }
  }
  addBase({ ':root': { ...dark, colorScheme: 'dark' }, ':root.light': { ...light, colorScheme: 'light' } });
});

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    colors,
    extend: {
      fontFamily: {
        // Self-hosted (src/main.tsx). Atkinson keeps 0/O, 1/l/I and 5/S apart, which matters
        // when people compare plan digests, run IDs and task IDs by eye.
        sans: ['"Atkinson Hyperlegible Next Variable"', 'system-ui', '"Segoe UI"', 'Roboto', 'sans-serif', '"Segoe UI Emoji"', '"Apple Color Emoji"'],
        // Machine text only: code, diffs, terminal output, paths, digests, IDs and commands.
        mono: ['"Atkinson Hyperlegible Mono Variable"', 'ui-monospace', '"Cascadia Mono"', 'Consolas', 'monospace'],
      },
      keyframes: {
        // Plays once when the viewer's own action records a route station.
        stamp: {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        stamp: 'stamp 200ms ease-out 1',
      },
    },
  },
  plugins: [themeVariables],
};
