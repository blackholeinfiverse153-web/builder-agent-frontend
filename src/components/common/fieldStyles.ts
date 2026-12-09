/**
 * The one field style for text inputs, selects and textareas: a 3:1 field edge (surface-600 on
 * the page and on sheets, both themes), a 6px radius and the global 2px focus ring from
 * index.css (no focus:outline-none, no faint ring). Add sizing (for example `py-2.5 text-base`)
 * at the call site; vertical padding is left out so it never conflicts.
 */
export const FIELD_CLASS =
  'block w-full rounded-md border border-surface-600 bg-surface-950 px-3 text-sm text-white placeholder:text-surface-400 disabled:cursor-not-allowed disabled:border-surface-700 disabled:bg-surface-900 disabled:text-surface-300';

/** A field label: 14px, medium weight, body ink. */
export const FIELD_LABEL_CLASS = 'block text-sm font-medium text-surface-200';

/** Help or a disabled control's reason, next to the control (link it with aria-describedby). */
export const FIELD_HINT_CLASS = 'text-sm text-surface-400';
