import defaultColors from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';

/**
 * Theme-aware palettes.
 *
 * Every palette step is a CSS variable, so the existing utility classes
 * (bg-surface-950, text-white, text-amber-300, ...) work in both themes:
 * - dark (default, `html.dark`): the original Tailwind values;
 * - light (`html.light`): neutral palettes are inverted (950 <-> 50), accent
 *   palettes keep their mid tones (solid buttons stay readable) and swap their
 *   extremes (tinted backgrounds become light, pale text becomes dark).
 *   The text steps 200/300/400 map to 900/800/700 so accent text on light
 *   surfaces and 15% tints stays at or above 4.5:1 (300 -> 800 for badges).
 * `white` is the foreground "ink" and becomes near-black in light mode; use
 * `text-on-accent` for text on solid accent backgrounds.
 */
const STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const NEUTRAL_LIGHT = { 50: '950', 100: '900', 200: '800', 300: '700', 400: '600', 500: '500', 600: '400', 700: '300', 800: '200', 900: '100', 950: '50' };
const ACCENT_LIGHT = { 50: '950', 100: '900', 200: '900', 300: '800', 400: '700', 500: '500', 600: '600', 700: '700', 800: '200', 900: '100', 950: '50' };
const NEUTRAL = new Set(['surface', 'slate', 'gray', 'zinc', 'neutral', 'stone']);
const FAMILIES = ['slate', 'gray', 'zinc', 'neutral', 'stone', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'];

const palettes = {
  surface: defaultColors.slate,
  brand: defaultColors.indigo,
  ...Object.fromEntries(FAMILIES.map((name) => [name, defaultColors[name]])),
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
  const dark = { '--c-white': '255 255 255' };
  const light = { '--c-white': rgb(defaultColors.slate[900]) };
  for (const [name, palette] of Object.entries(palettes)) {
    const mapping = NEUTRAL.has(name) ? NEUTRAL_LIGHT : ACCENT_LIGHT;
    for (const step of STEPS) {
      dark[`--c-${name}-${step}`] = rgb(palette[step]);
      light[`--c-${name}-${step}`] = rgb(palette[mapping[step]]);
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
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Cascadia Code', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [themeVariables],
};
