// Browser checks for the Niyantran UI, shared by the opt-in local-stack check
// (tests/niyantran_workflow.mjs) and offline runs against the backend's FakeNiyantran test
// double. Each one asserts and throws on failure. They read no password value out of the page
// (only whether a field is empty), so a failure never prints one.
import assert from 'node:assert/strict';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Builder's progress-note route (POST /integrations/niyantran/tasks/{id}/progress). */
export const PROGRESS_ROUTE = /\/integrations\/niyantran\/tasks\/[^/?#]+\/progress(?:[?#]|$)/;
const LINK_FORM = 'form[aria-label="Link a Niyantran account"]';

/**
 * Presses the link form's button and checks the password field at once, while the link request
 * is still in flight and the form is still shown: the field must be there and already empty
 * (the password is sent once and kept nowhere). Resolves before the link answer arrives.
 */
export async function linkClearsPassword(page, label) {
  const field = await page.evaluate(
    async (text, form) => {
      const button = [...(document.querySelector(form)?.querySelectorAll('button') ?? [])].find(
        (item) => item.textContent.trim() === text,
      );
      if (!button || button.disabled) return { error: `Button unavailable: ${text}` };
      button.click();
      // React applies the cleared field within a task or two; the request takes far longer.
      let held = false;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const input = document.querySelector(`${form} input[type="password"]`);
        if (!input) return { present: false, empty: false, held };
        if (input.value === '') return { present: true, empty: true, held: false };
        held = true;
      }
      return { present: true, empty: false, held };
    },
    label,
    LINK_FORM,
  );
  assert.ok(!field.error, field.error);
  // A field that still held the typed password fails, even if the form is gone by now.
  assert.ok(!field.held, 'The password field is empty as soon as the link request is sent');
  assert.ok(field.present, 'The password field is still shown while the link request is in flight');
  assert.ok(field.empty, 'The password field is empty as soon as the link request is sent');
  return { present: field.present, empty: field.empty };
}

/**
 * A quick double Enter in the filled progress form opens the preview and sends nothing: the
 * preview dialog takes focus itself (not "Confirm and post"), so the second Enter confirms
 * nothing. Leaves the preview open; returns what it observed.
 */
export async function doubleEnterSendsNothing(
  page,
  { form, dialog = '#niyantran-progress-preview', gapMs = 150, settleMs = 2000 },
) {
  const posts = [];
  const watch = (request) => {
    if (request.method() === 'POST' && PROGRESS_ROUTE.test(request.url())) posts.push(Date.now());
  };
  page.on('request', watch);
  try {
    await page.focus(`${form} input[type="number"]`);
    await page.keyboard.press('Enter');
    await delay(gapMs);
    await page.keyboard.press('Enter');
    await delay(settleMs);
    const state = await page.evaluate((selector) => {
      const element = document.querySelector(selector);
      const active = document.activeElement;
      return {
        open: !!element,
        focusOnDialog: !!element && active === element,
        focused: active ? `${active.tagName} ${(active.textContent ?? '').trim().slice(0, 40)}` : null,
      };
    }, dialog);
    const result = { posts: posts.length, ...state };
    assert.equal(result.posts, 0, 'A double Enter in the progress form sends no progress note');
    assert.ok(result.open, 'The progress preview stays open after a double Enter');
    assert.ok(result.focusOnDialog, `The preview dialog itself has focus (found: ${result.focused})`);
    return result;
  } finally {
    page.off('request', watch);
  }
}
