/**
 * Opens the one command palette (mounted in AppShell) from anywhere: the TopNav "Commands" button,
 * Ctrl+K / Cmd+K, or /help typed in a message box. A window event keeps the callers decoupled from
 * the shell; without a window (static rendering in tests) nothing happens.
 */
export const OPEN_PALETTE_EVENT = 'bhiv:open-command-palette';
/** The TopNav "Commands" button: focus returns there when a dialog opened from the palette closes. */
export const COMMANDS_BUTTON_ID = 'topnav-commands';

export interface OpenPaletteDetail {
  /** Text to put in the palette's search field (for example the command named after /help). */
  query?: string;
  /** Show the help view (what /help does). */
  help?: boolean;
}

export function openCommandPalette(detail: OpenPaletteDetail = {}) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  window.dispatchEvent(new CustomEvent<OpenPaletteDetail>(OPEN_PALETTE_EVENT, { detail }));
}

/** Subscribes to open requests; returns the unsubscribe. */
export function onOpenCommandPalette(handler: (detail: OpenPaletteDetail) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => handler((event as CustomEvent<OpenPaletteDetail>).detail ?? {});
  window.addEventListener(OPEN_PALETTE_EVENT, listener);
  return () => window.removeEventListener(OPEN_PALETTE_EVENT, listener);
}

/**
 * Whether a key press is the palette shortcut: Ctrl+K or Cmd+K with no other modifier, not a held
 * repeat, and not already handled by the focused control (for example CodeMirror's macOS Ctrl+K,
 * "delete to line end", which calls preventDefault first).
 */
export function isPaletteShortcut(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'repeat' | 'defaultPrevented'>) {
  return (
    !event.defaultPrevented &&
    !event.repeat &&
    !event.altKey &&
    !event.shiftKey &&
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === 'k'
  );
}
