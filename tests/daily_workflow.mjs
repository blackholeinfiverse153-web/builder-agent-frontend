// WS4 Stage 1 Today page in a real browser: run by `npm run test:browser:daily`
// (tests/browser_smoke.mjs --daily), which starts the backend's browser fixture with
// BHIV_BROWSER_FAKE_NIYANTRAN=1. Niyantran is then the backend's in-process FakeNiyantran TEST DOUBLE
// (tests/niyantran_fixtures.py): synthetic accounts and tasks, no network, nothing real. Nothing here
// touches attendance; the progress note is posted to the double only after "Confirm and post".
import assert from 'node:assert/strict';
import path from 'node:path';

// Synthetic fixture values committed in the backend's tests/niyantran_fixtures.py (not real accounts).
const DEVELOPER = { email: 'niyantran.dev903@localhost.invalid', password: 'synthetic-developer-password-903' };
const TASK_ADD = '6b190cd6f6509e5e910625d1';
const TASK_TITLE = 'Fix arithmetic addition in the calculator module';
const NIYANTRAN_LABELS = ["Today's Progress Notes", 'Key Achievements', 'Blockers or Challenges'];
const EDITED_NOTES = 'Edited in the daily browser check: the parsing fix is in review.';

/** The Builder task an import created (the server's answer shapes, as the UI reads them). */
const importedTaskId = (value) => value?.task?.id ?? value?.builder_task?.id ?? value?.task_id ?? value?.builder_task_id ?? value?.id;

export async function runDailyWorkflow({ page, api, click, waitText, textVisible, until, uiBase, token, evidenceDir, results }) {
  let views = 0;
  const open = async (route, ready) => {
    await page.evaluate((value) => sessionStorage.setItem('bhiv_auth_token', value), token);
    await page.goto(`${uiBase}/?daily=${++views}#${route}`);
    if (ready) await waitText(ready);
  };
  const buttonEnabled = (label) =>
    page.evaluate((text) => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
      return !!button && !button.disabled;
    }, label);
  const field = (selector, value) =>
    page.evaluate(
      (target, next) => {
        const element = document.querySelector(target);
        if (!element) throw new Error('Missing field: ' + target);
        const prototype = element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, next);
        element.dispatchEvent(new Event('input', { bubbles: true }));
      },
      selector,
      value,
    );
  const sent = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') sent.push({ url: request.url(), body: request.postData() ?? '' });
  });
  const posts = (suffix) => sent.filter((item) => item.url.endsWith(suffix));

  // ------------------------------------------------------------------ set-up through the API (synthetic)
  await api('/integrations/niyantran/link', { method: 'POST', body: JSON.stringify(DEVELOPER) });
  const imported = await api(`/integrations/niyantran/tasks/${TASK_ADD}/import`, {
    method: 'POST',
    headers: { 'Idempotency-Key': `daily-browser-import-${Date.now()}` },
    body: JSON.stringify({ module_ids: ['builder-workflow'], project: null }),
  });
  const taskId = importedTaskId(imported);
  assert.ok(taskId, 'the import returned the Builder task');

  // ------------------------------------------------------------------ Start today: AIM preview and confirm
  await open(`/tasks/${taskId}`, 'Commands for this task');
  await until(() => buttonEnabled('Start today'), 'Start today enabled');
  await waitText('Does not start or end your Niyantran attendance day');
  await click('Start today');
  await waitText('Preview your Niyantran aim');
  await waitText('Anyone signed in to Niyantran can read this.');
  assert.equal(posts('/integrations/niyantran/aim/confirm').length, 0, 'nothing is posted before the confirmation');
  await until(() => buttonEnabled('Confirm and post to Niyantran'), 'AIM confirm enabled');
  await page.screenshot({ path: path.join(evidenceDir, 'daily-aim-preview.png') });
  await click('Confirm and post to Niyantran');
  await waitText('Posted 1 line to your Niyantran aim');
  assert.equal(posts('/integrations/niyantran/aim/confirm').length, 1);
  const afterAim = await api('/daily/today');
  assert.equal(afterAim.tasks.find((task) => task.task_id === taskId)?.aim_line?.state, 'sent');
  await page.keyboard.press('Escape');
  results.push('today: Start today posts the AIM line to the Niyantran double only after Confirm and post');

  // ------------------------------------------------------------------ Stop for today and the Dashboard reminder
  await api('/daily/preferences', { method: 'PATCH', body: JSON.stringify({ eod_reminder_enabled: true, eod_reminder_time: '00:00' }) });
  const notificationsBefore = (await api('/notifications?limit=50')).length;
  await until(() => buttonEnabled('Stop for today'), 'Stop for today enabled');
  await click('Stop for today');
  await until(() => page.evaluate(() => location.hash.startsWith('#/today')), 'Today opened');
  await waitText('End of day');
  await open('/', 'What needs you');
  await waitText('End of day not done');
  assert.equal((await api('/notifications?limit=50')).length, notificationsBefore, 'the reminder creates no notification');
  await page.screenshot({ path: path.join(evidenceDir, 'daily-dashboard-reminder.png') });
  results.push('today: dashboard shows End of day not done and creates no notification');

  // ------------------------------------------------------------------ End of day: pre-filled card, preview, confirm
  await open('/today#end-of-day', 'End of day');
  const prefix = `#eod-${taskId}`;
  await page.waitForSelector(`${prefix}-notes`);
  const card = await page.evaluate((id) => {
    const section = document.querySelector(`[data-eod-task="${id}"]`);
    const labels = [...section.querySelectorAll('form label')].map((label) => label.firstChild?.textContent?.trim());
    return {
      title: section.querySelector('h3')?.textContent,
      labels,
      notes: document.getElementById(`eod-${id}-notes`)?.value ?? '',
      achievements: document.getElementById(`eod-${id}-achievements`)?.value ?? '',
      percentage: document.getElementById(`eod-${id}-percentage`)?.value ?? '',
    };
  }, taskId);
  assert.equal(card.title, TASK_TITLE);
  assert.deepEqual(card.labels.slice(1), NIYANTRAN_LABELS, 'the card uses Niyantran’s own labels');
  assert.ok(card.notes.trim() && card.achievements.trim(), 'the card is pre-filled from Builder’s draft');
  assert.ok(Number(card.percentage) <= 90, 'the suggestion never exceeds 90%');
  results.push('today: labels match Niyantran');

  await field(`${prefix}-notes`, EDITED_NOTES);
  await field(`${prefix}-percentage`, '40');
  await page.click(`${prefix}-preview`);
  await waitText('Confirm progress note');
  results.push('today: end-of-day card is pre-filled; edit, choose a percentage, preview');
  const dialog = await page.evaluate(() => {
    const panel = document.getElementById('niyantran-progress-preview');
    return {
      terms: [...panel.querySelectorAll('dl dt')].map((term) => term.textContent),
      values: [...panel.querySelectorAll('dl dd')].map((value) => value.textContent),
    };
  });
  assert.deepEqual(dialog.terms, ['Niyantran task', 'Progress', ...NIYANTRAN_LABELS]);
  assert.equal(dialog.values[1], '40%');
  assert.equal(dialog.values[2], EDITED_NOTES);
  assert.equal(posts(`/integrations/niyantran/tasks/${taskId}/progress`).length, 0, 'nothing posts before Confirm and post');
  await page.screenshot({ path: path.join(evidenceDir, 'daily-progress-preview.png') });
  await click('Confirm and post');
  await waitText('Progress note posted to Niyantran (40%).');
  const progress = posts(`/integrations/niyantran/tasks/${taskId}/progress`);
  assert.equal(progress.length, 1, 'one confirmed progress note');
  assert.deepEqual(JSON.parse(progress[0].body), {
    progress_percentage: 40,
    notes: EDITED_NOTES,
    achievements: card.achievements.trim(),
    blockers: JSON.parse(progress[0].body).blockers,
    confirm: true,
  });
  assert.equal(await textVisible('Posted to Niyantran from Builder today.'), true);
  results.push('today: the dialog lists exactly the fields and nothing posts before Confirm and post');
  await page.screenshot({ path: path.join(evidenceDir, 'daily-today-posted.png'), fullPage: true });
}
