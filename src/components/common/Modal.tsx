import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Layout effects need a DOM; without one (server rendering in tests) a plain effect is used. */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Open dialogs, innermost last: only the innermost answers Escape pressed outside its panel. */
const openDialogs: object[] = [];

type FocusDocument = Pick<Document, 'body' | 'documentElement' | 'contains'>;
type FocusCandidate = HTMLElement | null | undefined;

/** An element focus can go to: in the document, enabled, not inert and not the page itself. */
export function canTakeFocus(element: FocusCandidate, doc: FocusDocument): element is HTMLElement {
  return (
    !!element &&
    element !== doc.body &&
    element !== doc.documentElement &&
    typeof element.focus === 'function' &&
    doc.contains(element) &&
    !element.matches(':disabled') &&
    !element.closest('[inert]')
  );
}

/**
 * Where focus goes when a dialog closes: the element that opened it, else the first usable
 * fallback. The opener is often unusable: a button disabled while the dialog loaded (the
 * browser then moved focus to the page itself), or a form removed after a successful send.
 */
export function returnFocusTarget(opener: FocusCandidate, fallbacks: FocusCandidate[], doc: FocusDocument) {
  for (const candidate of [opener, ...fallbacks]) if (canTakeFocus(candidate, doc)) return candidate;
  return null;
}

/**
 * The dialog panel itself takes focus, so its title and description are announced, the top of
 * a long preview stays in view and no button that sends anything has focus first. An element
 * can still ask for it with `data-autofocus`.
 */
export function initialFocusTarget(panel: HTMLElement | null): HTMLElement | null {
  return panel?.querySelector<HTMLElement>('[data-autofocus]:not([disabled])') ?? panel;
}

/**
 * For confirmation buttons: a held (auto-repeating) Enter never activates them, only a new key
 * press does, so a key held since the form never confirms the preview it opened.
 */
export function preventRepeatedEnter(event: { key: string; repeat: boolean; preventDefault: () => void }) {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
}

/**
 * Makes everything beside `container` (its siblings, normally the app root under document.body)
 * inert while the dialog is open: no focus, clicks or assistive-technology reading behind it.
 * Returns the undo, which leaves elements that were inert already untouched.
 */
export function inertSiblings(container: Element | null): () => void {
  const parent = container?.parentElement;
  if (!container || !parent) return () => {};
  const changed = Array.from(parent.children).filter(
    (element) => element !== container && !element.hasAttribute('inert'),
  );
  for (const element of changed) element.setAttribute('inert', '');
  return () => {
    for (const element of changed) element.removeAttribute('inert');
  };
}

/**
 * A modal dialog (WAI-ARIA dialog pattern): labelled by its title; on open the dialog panel
 * takes focus and the rest of the page is inert; Tab stays inside; Escape closes it unless a
 * request is in flight (also when focus fell outside the panel); on close focus returns to the
 * opener or to `returnFocus`. In the browser it is portalled to document.body, above the sticky
 * top bar and any page stacking context; without a DOM (server rendering in tests) it renders
 * in place.
 */
export function Modal({
  id,
  title,
  description,
  onClose,
  busy = false,
  wide = false,
  returnFocus,
  children,
}: {
  /** Stable id prefix: the title is `${id}-title`, the description `${id}-description`. */
  id: string;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  /** While true, Escape and the close button do nothing (a request is in flight). */
  busy?: boolean;
  wide?: boolean;
  /**
   * Where focus goes on close when the element that opened the dialog cannot take it (for
   * example the button that opened it); read at close time, the first usable element wins.
   */
  returnFocus?: () => FocusCandidate | FocusCandidate[];
  children: ReactNode;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const returnRef = useRef(returnFocus);
  returnRef.current = returnFocus;

  // Before paint: remember what had focus (making the page inert would move it), then make the
  // page behind the dialog inert. The undo runs while the dialog is removed, before focus returns.
  useBrowserLayoutEffect(() => {
    opener.current = document.activeElement as HTMLElement | null;
    return inertSiblings(overlay.current);
  }, []);

  useEffect(() => {
    const token = {};
    openDialogs.push(token);
    initialFocusTarget(panel.current)?.focus({ preventScroll: true });
    if (overlay.current) overlay.current.scrollTop = 0;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Keys inside the panel are handled there; this catches Escape when focus is outside it
    // (for example on the page itself after the focused button was disabled).
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || openDialogs[openDialogs.length - 1] !== token) return;
      if (panel.current?.contains(event.target as Node)) return;
      event.preventDefault();
      if (!busyRef.current) closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const index = openDialogs.indexOf(token);
      if (index >= 0) openDialogs.splice(index, 1);
      document.body.style.overflow = overflow;
      const extra = returnRef.current?.();
      returnFocusTarget(opener.current, Array.isArray(extra) ? extra : [extra], document)?.focus();
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (!busy) closeRef.current();
      return;
    }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (item) => !item.hasAttribute('hidden') && item.offsetParent !== null,
    );
    if (!items.length) return;
    const firstItem = items[0];
    const lastItem = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === firstItem || document.activeElement === panel.current)) {
      event.preventDefault();
      lastItem.focus();
    } else if (!event.shiftKey && document.activeElement === lastItem) {
      event.preventDefault();
      firstItem.focus();
    }
  };
  // A press on the backdrop beside the panel keeps focus in the dialog instead of the page.
  const onBackdropMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) event.preventDefault();
  };
  const dialog = (
    <div
      ref={overlay}
      onMouseDown={onBackdropMouseDown}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:items-center"
    >
      <div
        ref={panel}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={description ? `${id}-description` : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        // The panel itself takes focus on open (so its title is announced); controls inside keep
        // the global focus ring.
        className={`my-auto w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} rounded-xl border border-surface-700 bg-surface-900 shadow-overlay focus:outline-none`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-surface-800 px-5 py-4">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-lg font-semibold text-white break-words">
              {title}
            </h2>
            {description && (
              <div id={`${id}-description`} className="mt-1 text-sm text-surface-400">
                {description}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={() => closeRef.current()}
            className="shrink-0 rounded-md p-1.5 text-surface-300 hover:bg-surface-800 hover:text-white disabled:cursor-not-allowed disabled:text-surface-500"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 px-5 py-4">{children}</div>
      </div>
    </div>
  );
  return typeof document !== 'undefined' && document.body ? createPortal(dialog, document.body) : dialog;
}
