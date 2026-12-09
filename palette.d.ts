/** Types for palette.js (colour tokens shared by tailwind.config.js and the contrast tests). */
export type Step = '50' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900' | '950';
export type Ramp = Record<Step, string>;

export declare const SURFACE: { dark: Ramp; light: Ramp };
export declare const INK: { dark: string; light: string };
export declare const BRAND: Ramp;
export declare const TERMINAL: { background: string; text: string };
