/** Shared workbench classes. Palette classes follow the light/dark theme variables. */
export const fieldClass =
  'mt-1.5 block w-full rounded-lg border border-surface-700 bg-surface-950 px-3 py-2 text-sm text-white placeholder:text-surface-400 focus:outline-none focus:ring-2 focus:ring-brand-500';
export const labelClass = 'block text-sm font-medium text-surface-200';
export const hintClass = 'text-sm text-surface-400';
export const chipClass =
  'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border border-surface-700 bg-surface-900 px-2 py-0.5 text-sm text-surface-300';
export const paneTitleClass = 'text-sm font-semibold text-white';
/** Code and paths: 13px monospace. */
export const codeClass = 'font-mono text-[13px]';

export const toneText = {
  neutral: 'text-surface-300',
  success: 'text-emerald-300',
  warning: 'text-amber-300',
  error: 'text-rose-300',
} as const;
export const toneBox = {
  neutral: 'border-surface-700 bg-surface-900/60 text-surface-200',
  success: 'border-emerald-800 bg-emerald-950/40 text-emerald-200',
  warning: 'border-amber-800 bg-amber-950/30 text-amber-200',
  error: 'border-rose-800 bg-rose-950/30 text-rose-200',
} as const;
