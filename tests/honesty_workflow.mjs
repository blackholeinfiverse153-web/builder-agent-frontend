// WS1 Stage 1 honesty UI in a real browser against the backend's browser fixture (real HTTP,
// migrated SQLite, Git inspection). The coding model and the container runner are the backend's
// labelled offline doubles (tests/coding_browser_fixture.py): goals containing "honesty flag
// fixture" or "honesty block fixture" make the model double add a mock-word comment (FLAG
// stub_words_added) or a TODO comment (BLOCK placeholder_added). No real container runs here, so a
// green "Verified (real container run)" chip cannot appear in this suite; the unit tests
// (src/honesty.test.tsx) cover it. Accounts and tasks are synthetic fixtures.
import assert from 'node:assert/strict';
import path from 'node:path';

const PASSWORD = 'coding-fixture-password';
// The platform workflow's task: linked run accepted by a distinct reviewer (runner double).
const PLATFORM_TASK_TITLE = 'Correct the arithmetic addition';
const PLAN_TITLES = {
  task_understanding: 'Confirm the fixture needs no code change.',
  module_context: 'Synthetic honesty fixture module.',
  execution_plan: 'Record the decision; no repository change is needed.',
  risks_failure_points: 'None for this synthetic fixture.',
  what_not_to_do: 'Do not start a coding run for this task.',
  integration_notes: 'No external integration is involved.',
  ai_augmented_workflow: 'Not used for this fixture.',
};

export async function runHonestyWorkflow({ page, click, waitText, textVisible, until, uiBase, apiBase, evidenceDir, results }) {
  const accounts = {};
  const account = async (role) => {
    if (!accounts[role]) {
      const response = await fetch(apiBase + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: `coding-${role}-fixture@example.com`, password: PASSWORD }),
      });
      assert.equal(response.status, 200, `fixture login: ${role}`);
      const body = await response.json();
      accounts[role] = { token: body.access_token, id: body.user.id };
    }
    return accounts[role];
  };
  const api = async (role, endpoint, options = {}) => {
    const { token } = await account(role);
    const response = await fetch(apiBase + endpoint, {
      ...options,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...options.headers },
    });
    const body = await response.text();
    assert.ok(response.ok, `API ${options.method || 'GET'} ${endpoint}: ${response.status} ${body.slice(0, 300)}`);
    return body ? JSON.parse(body) : null;
  };
  // Account switching replaces the session token, then boots the app afresh at the route.
  let views = 0;
  const open = async (role, route, ready) => {
    const { token } = await account(role);
    await page.evaluate((value) => sessionStorage.setItem('bhiv_auth_token', value), token);
    await page.goto(`${uiBase}/?honesty=${++views}#${route}`);
    await waitText(ready);
  };
  const buttonState = (label) =>
    page.evaluate((text) => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
      return button ? (button.disabled ? 'disabled' : 'enabled') : 'missing';
    }, label);
  const press = async (label) => {
    await until(async () => (await buttonState(label)) === 'enabled', 'button ready: ' + label);
    await click(label);
  };
  // React-controlled fields: native value setter, then the event React listens to.
  const field = (label, value) =>
    page.evaluate(
      (name, next) => {
        const el = [...document.querySelectorAll('label')]
          .find((item) => item.firstChild?.textContent?.trim() === name)
          ?.querySelector('input,textarea,select');
        if (!el) throw new Error('Missing field: ' + name);
        const prototype =
          el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, next);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      },
      label,
      value,
    );
  const deadline = () => {
    const value = new Date(Date.now() + 3600000);
    value.setMinutes(value.getMinutes() - value.getTimezoneOffset());
    return value.toISOString().slice(0, 16);
  };
  const runText = (text) =>
    page.evaluate((value) => !!document.querySelector('[aria-label="Selected coding run"]')?.innerText.includes(value), text);
  const waitRun = (text) => until(() => runText(text), 'selected run shows: ' + text, 30000);
  const intake = async (reference, goal) => {
    await page.evaluate(() => {
      const form = document.querySelector('aside[aria-label="Coding runs"] details');
      if (form && !form.open) form.querySelector('summary').click();
    });
    await field('Manual test reference', reference);
    await field('Approved repository', 'arithmetic');
    await field('Server model profile', 'gemini');
    await field('Assignment', goal);
    await field('Acceptance criteria', 'The unchanged tests verify arithmetic addition.');
    await field('Deadline (your local time)', deadline());
    await press('Inspect approved repository');
    await until(
      () =>
        page.evaluate(
          (ref) => document.querySelector('[aria-label="Selected coding run"] h2')?.textContent === ref && !document.querySelector('p[role="status"]'),
          reference,
        ),
      'inspected run ' + reference,
    );
    await waitRun('Repository inspected');
  };
  const chip = () =>
    page.evaluate(() => {
      const el = document.querySelector('[aria-label="Selected coding run"] [data-testid="completion-chip"]');
      return el ? { text: el.textContent, tone: el.getAttribute('data-tone'), status: el.getAttribute('data-status'), emerald: /emerald/.test(el.className) } : null;
    });
  const approveState = () =>
    page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Approve this plan and file scope');
      if (!button) return null;
      const ids = (button.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      return { disabled: button.disabled, reasons: ids.map((id) => document.getElementById(id)?.textContent?.trim() || `(missing #${id})`) };
    });

  await page.setViewport({ width: 1440, height: 1050 });

  // ---- 1. Flags: Approve stays disabled, with the reason announced, until each flag is ticked ----
  await open('owner', '/coding', 'Available capabilities');
  await intake('browser:honesty-flag', 'Correct the addition functions; honesty flag fixture for the offline browser contract test.');
  await press('Generate implementation plan');
  await waitRun('Plan approval required');
  await waitRun('Flags (read each one before approving)');
  const flagCount = await page.$$eval('[aria-label="Selected coding run"] input[type=checkbox][id^="coding-honesty-flag-"]', (boxes) => boxes.length);
  assert.ok(flagCount >= 1, 'the flag fixture raises at least one flag');
  assert.equal(await runText('Stub, mock or fake-data words added (stub_words_added)'), true, 'the stub-word flag is listed');
  let state = await approveState();
  assert.equal(state?.disabled, true, 'Approve is disabled while a flag is unticked');
  assert.ok(state.reasons.includes('Tick “I have read this flag” for every flag before approving.'), `reason announced: ${JSON.stringify(state.reasons)}`);
  // "Show the honesty checks" moves focus to the first unticked flag.
  await press('Show the honesty checks');
  await until(() => page.evaluate(() => document.activeElement?.id === 'coding-honesty-flag-0'), 'focus on the first unticked flag');
  for (let index = 0; index < flagCount; index += 1) {
    if (index === flagCount - 1) {
      state = await approveState();
      assert.equal(state.disabled, true, 'Approve stays disabled until the last flag is ticked');
    }
    await page.click(`#coding-honesty-flag-${index}`);
  }
  await until(async () => (await approveState())?.disabled === false, 'Approve enabled once every flag is ticked');
  assert.deepEqual((await approveState()).reasons, [], 'no reason is announced once every flag is ticked');
  await press('Approve this plan and file scope');
  await waitRun('Plan approved');
  const flagged = (await api('owner', '/coding/runs')).find((item) => item.task_ref === 'browser:honesty-flag');
  const flaggedDetail = await api('owner', `/coding/runs/${flagged.id}`);
  assert.ok(flaggedDetail.details.plan_approval.acknowledged_flags.includes('stub_words_added'), 'the acknowledged flag codes are recorded with the approval');
  results.push('honesty: Approve stays disabled until each flag is ticked');

  // ---- 2. Completion chips: a test double's verified result is labelled and never green ----
  await press('Run approved changes and tests');
  await waitRun('Tests passed · review required');
  await until(async () => (await chip())?.status === 'verified', 'completion chip after execution');
  let shown = await chip();
  assert.equal(shown.text, 'Verified by a test double — not real execution');
  assert.equal(shown.tone, 'neutral');
  assert.equal(shown.emerald, false, 'a test double is never green');
  assert.equal(
    await page.evaluate(() => !![...document.querySelectorAll('[aria-label="Selected coding run"] [data-testid="completion-chip"]')].find((el) => el.textContent === 'Verified (real container run)')),
    false,
    'no real-container chip for a runner double',
  );
  await page.screenshot({ path: path.join(evidenceDir, 'honesty-completion-double.png') });
  // A block at proposal validation: Builder refuses the plan; nothing ran, so the chip says "Not run".
  await intake('browser:honesty-block', 'Correct the addition functions; honesty block fixture for the offline browser contract test.');
  await press('Generate implementation plan');
  await waitRun('Blocks (Builder refuses this plan)');
  assert.equal(await runText('Placeholder added'), true, 'the placeholder block is named');
  await until(async () => (await chip())?.text === 'Not run', 'not-run chip on the blocked run');
  shown = await chip();
  assert.equal(shown.tone, 'neutral');
  assert.equal(shown.emerald, false);
  assert.equal(await buttonState('Approve this plan and file scope'), 'missing', 'a blocked plan offers no approval');
  results.push('honesty: completion chip texts, only the real container run green');

  // ---- 3. The done dialog offers only the grounds the server allows ----
  const radioValues = () => page.$$eval('#mark-done-dialog input[type=radio]', (inputs) => inputs.map((input) => input.value));
  const openBrief = () => page.evaluate(() => { const details = document.querySelector('details'); if (details) details.open = true; });
  const chooseDone = async () => {
    await openBrief();
    await page.waitForSelector('#task-status');
    await page.$eval('#task-status', (el) => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, 'done');
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await press('Save task');
    await page.waitForSelector('#mark-done-dialog');
    await until(async () => !(await textVisible('Loading the grounds the server allows…')), 'done options loaded');
  };
  // (a) The platform task: an accepted run verified by the runner double, on a repository that is not
  // verification-ready. "Done without coding" is withheld because the task has a coding run.
  const platformTask = (await api('owner', '/tasks?archived=false&offset=0&limit=50')).find((item) => item.title === PLATFORM_TASK_TITLE);
  assert.ok(platformTask, 'the platform workflow task exists');
  const platformOptions = await api('owner', `/tasks/${platformTask.id}/done-options`);
  const allowed = platformOptions.grounds.filter((item) => item.available).map((item) => item.ground);
  await open('owner', `/tasks/${platformTask.id}`, PLATFORM_TASK_TITLE);
  await chooseDone();
  assert.deepEqual(await radioValues(), allowed, 'the dialog offers exactly the grounds the server allows');
  assert.ok(!allowed.includes('done_without_coding'), 'a task with a coding run is never "done without coding"');
  if (allowed.includes('verified_run'))
    assert.equal(await textVisible('verified by a test double — not real execution'), true, 'the verified run names its double origin');
  await page.screenshot({ path: path.join(evidenceDir, 'honesty-done-dialog.png') });
  await press('Cancel');
  await until(async () => !(await page.$('#mark-done-dialog')), 'dialog closed');
  assert.equal(await page.$eval('#task-status', (el) => el.value), platformTask.status, 'Cancel restores the saved status');
  assert.equal((await api('owner', `/tasks/${platformTask.id}`)).status, platformTask.status, 'Cancel saves nothing');
  // (b) A task without coding runs: only "Done without coding (reason)", recorded with its reason.
  const created = await api('owner', '/tasks', {
    method: 'POST',
    body: JSON.stringify({ title: 'Honesty done fixture', description: 'Synthetic task that needs no code change.', owner: 'Fixture builder', module_ids: ['builder-workflow'] }),
  });
  const planned = await api('owner', `/tasks/${created.id}/plan`, {
    method: 'PATCH',
    body: JSON.stringify({ expected_revision: created.revision, plan: { schema_version: 'builder-guidance/1.0', ...PLAN_TITLES } }),
  });
  await api('owner', `/tasks/${created.id}/review`, {
    method: 'POST',
    body: JSON.stringify({ expected_revision: planned.revision, decision: 'approved', comment: 'Synthetic self-approval for the done-dialog fixture.' }),
  });
  await open('owner', `/tasks/${created.id}`, 'Honesty done fixture');
  await chooseDone();
  assert.deepEqual(await radioValues(), ['done_without_coding']);
  assert.equal(await buttonState('Mark done'), 'disabled', 'a reason is required first');
  await page.$eval('#mark-done-dialog textarea', (el, value) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, 'No code change was needed for this synthetic fixture task.');
  await press('Mark done');
  await until(async () => !(await page.$('#mark-done-dialog')), 'dialog closed after Mark done');
  await until(
    () => page.evaluate(() => document.querySelector('[data-testid="done-ground-chip"]')?.textContent === 'Done without coding'),
    'done chip on the task page',
  );
  const done = await api('owner', `/tasks/${created.id}`);
  assert.equal(done.status, 'done');
  assert.equal(done.done_ground, 'done_without_coding');
  assert.equal(done.done_reason, 'No code change was needed for this synthetic fixture task.');
  results.push('honesty: done dialog offers only allowed grounds');

  // ---- 4. Builder Studio shows the base rules read-only ----
  const baseLayer = await api('owner', '/agent/base-layer');
  const agents = await api('owner', '/agents');
  assert.ok(agents.length, 'an agent exists (the platform workflow created them)');
  await open('owner', `/studio?agent=${agents[0].id}`, agents[0].name);
  await page.waitForSelector('#studio-tab-editor');
  await page.click('#studio-tab-editor');
  await waitText('Builder base rules (cannot be changed here)');
  const rules = await page.evaluate(() => {
    const section = document.querySelector('[data-testid="builder-base-rules"]');
    const text = section?.querySelector('pre[aria-label="Builder base rules text"]');
    return {
      fields: section ? section.querySelectorAll('input,textarea,select,[contenteditable="true"]').length : -1,
      editable: text ? text.isContentEditable : null,
      text: text?.textContent ?? '',
      digest: section?.querySelector('[data-digest]')?.getAttribute('data-digest') ?? '',
      beforeInstruction: !!section && !!document.querySelector('textarea[aria-label="Instruction text"]') &&
        !!(section.compareDocumentPosition(document.querySelector('textarea[aria-label="Instruction text"]')) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  });
  assert.equal(rules.fields, 0, 'no editable field in the base rules block');
  assert.equal(rules.editable, false);
  assert.equal(rules.text, baseLayer.text, 'the block shows the server text word for word');
  assert.equal(rules.digest, baseLayer.sha256, 'the digest matches the server');
  assert.equal(rules.beforeInstruction, true, 'the base rules come before the instruction');
  await page.screenshot({ path: path.join(evidenceDir, 'honesty-studio-base-rules.png') });
  results.push('honesty: Studio shows the base rules read-only');
}
