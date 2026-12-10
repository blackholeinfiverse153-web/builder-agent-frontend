import { FIELD_CLASS, FIELD_LABEL_CLASS, FIELD_HINT_CLASS } from '../common/fieldStyles';

/** Shared workbench classes. Palette classes follow the light/dark theme variables. */
// The shared field: a 3:1 edge and the global 2px focus outline (no focus:outline-none).
export const fieldClass = `mt-1.5 ${FIELD_CLASS} py-2`;
export const labelClass = FIELD_LABEL_CLASS;
export const hintClass = FIELD_HINT_CLASS;
export const chipClass =
  'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded border border-surface-700 bg-surface-900 px-2 py-0.5 text-sm text-surface-300';
export const paneTitleClass = 'text-sm font-semibold text-white';
/** Code, paths, IDs and digests: 13px monospace (machine text only, never UI labels). */
export const codeClass = 'font-mono text-[13px]';
/** A muted label before its value ("Task", "Source", "Agent"). */
export const factLabelClass = 'text-surface-400';

// Colour is earned: success only for a container run's pass or a distinct reviewer's acceptance,
// warning when a named person must act, error when something stopped.
export const toneText = {
  neutral: 'text-surface-300',
  success: 'text-emerald-300',
  warning: 'text-amber-300',
  error: 'text-rose-300',
} as const;
export const toneBox = {
  neutral: 'border-surface-700 bg-surface-800/50 text-surface-200',
  success: 'border-emerald-800 bg-emerald-950/40 text-emerald-200',
  warning: 'border-amber-800 bg-amber-950/30 text-amber-200',
  error: 'border-rose-800 bg-rose-950/30 text-rose-200',
} as const;
/**
 * A status chip (completion of a run, the ground of a done task): the Badge tints at 14px.
 * Green only for an actual container run; amber when a person must act or the work is not
 * verified; rose when a container run failed.
 */
export const statusChipClass = 'inline-flex max-w-full items-center rounded border px-2 py-0.5 text-sm font-semibold';
export const chipTone = {
  neutral: 'border-surface-700 bg-surface-800 text-surface-200',
  success: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  warning: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  error: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
} as const;
