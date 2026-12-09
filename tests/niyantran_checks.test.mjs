// Unit tests of the shared browser checks (tests/niyantran_checks.mjs) against a scripted page.
// A check is only useful if it fails when the UI regresses, so each one is also run against a
// broken page (final review, 9 December 2026: F8 and F4).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROGRESS_ROUTE, doubleEnterSendsNothing, linkClearsPassword } from './niyantran_checks.mjs';

afterEach(() => vi.unstubAllGlobals());

/** A page whose evaluate() runs the callback here, against `doc` as the global document. */
function scriptedPage(doc, press = () => {}) {
  const listeners = new Set();
  return {
    evaluate: async (callback, ...args) => {
      vi.stubGlobal('document', doc);
      return callback(...args);
    },
    on: (event, listener) => event === 'request' && listeners.add(listener),
    off: (_event, listener) => listeners.delete(listener),
    focus: async () => {},
    keyboard: { press: async (key) => press(key, (request) => listeners.forEach((listener) => listener(request))) },
  };
}

const FORM = 'form[aria-label="Link a Niyantran account"]';
/**
 * Settings with the link form; pressing Link clears the field, removes the form at once, or
 * neither; `removedAfter` removes the form after that many field checks (a fast link answer).
 */
function linkPage({ clears = true, removesForm = false, removedAfter = Infinity } = {}) {
  const field = { value: 'typed-test-password' };
  let shown = true;
  let checks = 0;
  const button = {
    textContent: 'Link Niyantran account',
    disabled: false,
    click() {
      if (clears) field.value = '';
      if (removesForm) shown = false;
    },
  };
  const doc = {
    querySelector(selector) {
      if (!shown) return null;
      if (selector === FORM) return { querySelectorAll: () => [button] };
      if (selector === `${FORM} input[type="password"]`) {
        checks += 1;
        if (checks > removedAfter) shown = false;
        return shown ? field : null;
      }
      return null;
    },
  };
  return scriptedPage(doc);
}

describe('linkClearsPassword (F8)', () => {
  it('passes when the field is emptied as the request is sent', async () => {
    await expect(linkClearsPassword(linkPage(), 'Link Niyantran account')).resolves.toEqual({ present: true, empty: true });
  });

  it('fails when the password stays in the field', async () => {
    await expect(linkClearsPassword(linkPage({ clears: false }), 'Link Niyantran account')).rejects.toThrow(
      'The password field is empty as soon as the link request is sent',
    );
  });

  it('fails when the field held the password until a fast answer removed the form (the old check passed then)', async () => {
    await expect(
      linkClearsPassword(linkPage({ clears: false, removedAfter: 2 }), 'Link Niyantran account'),
    ).rejects.toThrow('The password field is empty as soon as the link request is sent');
  });

  it('fails when there is no field to check (the old check silently passed then)', async () => {
    await expect(linkClearsPassword(linkPage({ removesForm: true }), 'Link Niyantran account')).rejects.toThrow(
      'The password field is still shown while the link request is in flight',
    );
  });
});

/** The progress form: the first Enter opens the preview; focus goes to the dialog or to Confirm. */
function progressPage({ focusConfirm }) {
  const dialog = { tagName: 'DIV', textContent: 'Confirm progress note' };
  const confirm = { tagName: 'BUTTON', textContent: 'Confirm and post' };
  let open = false;
  let active = null;
  const doc = {
    querySelector: (selector) => (open && selector === '#niyantran-progress-preview' ? dialog : null),
    get activeElement() {
      return active;
    },
  };
  return scriptedPage(doc, (key, emit) => {
    if (key !== 'Enter') return;
    if (!open) {
      open = true;
      active = focusConfirm ? confirm : dialog;
    } else if (active === confirm) {
      emit({ method: () => 'POST', url: () => 'http://127.0.0.1:8000/api/v1/integrations/niyantran/tasks/t-1/progress' });
      open = false;
    }
  });
}

describe('doubleEnterSendsNothing (F4)', () => {
  const options = { form: 'form[aria-label="Progress note for Niyantran"]', gapMs: 0, settleMs: 0 };

  it('passes when the preview takes focus itself', async () => {
    await expect(doubleEnterSendsNothing(progressPage({ focusConfirm: false }), options)).resolves.toMatchObject({
      posts: 0,
      open: true,
      focusOnDialog: true,
    });
  });

  it('fails when Confirm has focus and the second Enter posts the note', async () => {
    await expect(doubleEnterSendsNothing(progressPage({ focusConfirm: true }), options)).rejects.toThrow(
      'A double Enter in the progress form sends no progress note',
    );
  });

  it('matches only the progress route', () => {
    expect(PROGRESS_ROUTE.test('http://127.0.0.1:8000/api/v1/integrations/niyantran/tasks/abc/progress')).toBe(true);
    expect(PROGRESS_ROUTE.test('http://127.0.0.1:8000/api/v1/integrations/niyantran/tasks/abc/submit')).toBe(false);
  });
});
