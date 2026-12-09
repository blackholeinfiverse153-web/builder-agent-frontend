/**
 * Builder's colour tokens ("Hand to hand", 9 Dec 2026). Plain ESM so tailwind.config.js and the
 * contrast tests read the same values.
 *
 * Step roles are the same in both themes, so one class name means one job everywhere:
 *   950 page (desk / graphite)   900 sheet and pill   800 rule, neutral chip, disabled fill
 *   700 strong rule              600 field edge (3:1 on page and sheet)
 *   500 hint text                400 secondary text  300-100 body text   50 strongest
 * `text-white` is the theme ink (INK); `text-on-accent` (#fff) is for text on solid accents.
 *
 * Light is an explicit ramp, not a mirror of dark, so sheets can be white on a cool desk grey.
 */
export const SURFACE = {
  dark: {
    50: '#F6F7F9',
    100: '#E9EDF0',
    200: '#D9DEE3',
    300: '#C1C8CF',
    400: '#A1AAB4',
    500: '#848E99',
    600: '#6A747F',
    700: '#3E464F',
    800: '#2B3138',
    900: '#1E2328',
    950: '#15191D',
  },
  light: {
    50: '#12171C',
    100: '#1B2127',
    200: '#262D35',
    300: '#353E47',
    400: '#4C5763',
    500: '#636E7A',
    600: '#7D8792',
    700: '#C5CCD3',
    800: '#DDE2E7',
    900: '#FFFFFF',
    950: '#EDF0F2',
  },
};

/** The theme ink behind `text-white`: white on graphite, graphite ink on the light desk. */
export const INK = { dark: '#FFFFFF', light: '#151A20' };

/**
 * "Register ink": the one blue, and it means "yours to do" (actions, your-turn markers, links,
 * focus). Location (current page, selected tab) uses ink weight instead. In the light theme the
 * accent text steps 200/300/400 map to 900/800/700 like every other accent family.
 */
export const BRAND = {
  50: '#EEF2FD',
  100: '#DDE5FA',
  200: '#BDCCF4',
  300: '#95ABEC',
  400: '#6E8AE2',
  500: '#4C6AD3',
  600: '#3451BE',
  700: '#2A419E',
  800: '#23367F',
  900: '#1E2D66',
  950: '#131C41',
};

/** Terminal and diff blocks stay dark in both themes. */
export const TERMINAL = { background: '#15191D', text: '#D9DEE3' };
