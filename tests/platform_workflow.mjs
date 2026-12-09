// Real browser, loopback HTTP, migrated SQLite and Git inspection for the platform flows:
// task -> reviewed plan -> delivery project -> linked coding run, Builder Studio's version
// lifecycle and kill switch, the Builder Workspace on a short laptop screen and the theme toggle.
// The coding model, container runner and Builder Workspace provider are the backend's explicit
// offline doubles (tests/browser_server.py, tests/coding_browser_fixture.py). Accounts are
// synthetic fixtures. Approvals and reviews here are automated UI actions by distinct fixture
// accounts: not independent human acceptance, live inference or BHIV Registry approval.
import assert from 'node:assert/strict';
import path from 'node:path';

const PASSWORD = 'coding-fixture-password';
const TASK_TITLE = 'Correct the arithmetic addition';
const TASK_SCOPE =
  'The add functions in calculator.py, calculator.js and calculator.ts return the sum of both inputs. Synthetic fixture task; no production access.';
const PROJECT_NAME = 'Arithmetic delivery fixture';
const PLAN = {
  'Task Understanding': 'add() must return the sum of both inputs in Python, JavaScript and TypeScript.',
  'Module Context': 'Synthetic arithmetic repository served by the offline browser fixture.',
  'Execution Plan':
    'Correct add() in calculator.py, calculator.js and calculator.ts. Keep every test file unchanged.',
  'Risks / Failure Points': 'Editing the tests would hide a failure.',
  'What NOT to do': 'Do not edit, skip or delete the tests.',
  'Integration Notes': 'No external integration is involved.',
  'Suggested AI-Augmented Workflow':
    'Plan, approve the exact diff, run the fixed tests, then ask a distinct reviewer.',
};
const AGENT = { name: 'Browser fixture agent', slug: 'browser-fixture-agent', role: 'qa' };
const SECOND_AGENT = { name: 'Second fixture agent', slug: 'second-fixture-agent', role: 'qa' };
const SAFETY_CLAUSES = ['Return only JSON', 'Only change exact permitted write_paths'];
// Builder Studio opens a note field only after Approve, Suspend or Retire is chosen.
const APPROVAL_NOTE = 'Approval note (required)';
const SUSPEND_REASON = 'Reason for suspending (required)';
// html.dark / html.light palette values (palette.js via tailwind.config.js): body bg-surface-950
// (graphite #15191D / desk #EDF0F2), ink text-white (#FFFFFF / #151A20).
const DARK = { light: false, dark: true, background: 'rgb(21, 25, 29)', ink: 'rgb(255, 255, 255)' };
const LIGHT = { light: true, dark: false, background: 'rgb(237, 240, 242)', ink: 'rgb(21, 26, 32)' };

/** In the viewport, inside every clipping ancestor and the topmost element at its centre. */
function reachable(target) {
  const el = target.startsWith('text=')
    ? [...document.querySelectorAll('button,a')].find((x) => x.textContent.trim() === target.slice(5))
    : document.querySelector(target);
  if (!el) return { ok: false, why: 'missing' };
  const r = el.getBoundingClientRect();
  const inView =
    r.height > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
  let clippedBy = '';
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    const style = getComputedStyle(a);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const b = a.getBoundingClientRect();
    if (r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5 || r.left < b.left - 0.5 || r.right > b.right + 0.5) {
      clippedBy = `${a.getAttribute('data-testid') || a.tagName.toLowerCase()} ${Math.round(b.top)}..${Math.round(b.bottom)}`;
      break;
    }
  }
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return {
    ok: inView && !clippedBy && !!hit && (hit === el || el.contains(hit)),
    why: `rect ${Math.round(r.top)}..${Math.round(r.bottom)} of ${innerHeight}${clippedBy ? `, clipped by ${clippedBy}` : ''}`,
  };
}

export async function runPlatformWorkflow({
  page,
  click,
  waitText,
  textVisible,
  until,
  uiBase,
  apiBase,
  evidenceDir,
  results,
}) {
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const accounts = {};
  // No confirm/beforeunload prompt is expected anywhere in these flows.
  const dialogs = [];
  const onDialog = (dialog) => {
    dialogs.push(`${dialog.type()}: ${dialog.message()}`);
    void dialog.accept();
  };
  page.on('dialog', onDialog);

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
  // Account switching replaces the session token, then boots the app afresh at the route.
  // A unique query string forces a full document load (the HashRouter ignores it); a
  // hash-only navigation would let the previous session's router redirect first.
  let views = 0;
  const open = async (role, route, ready) => {
    const { token } = await account(role);
    await page.evaluate((value) => sessionStorage.setItem('bhiv_auth_token', value), token);
    await page.goto(`${uiBase}/?view=${++views}#${route}`);
    await waitText(ready);
  };
  // API reads verify server state; the flows themselves go through the UI.
  const api = async (role, endpoint) => {
    const { token } = await account(role);
    const response = await fetch(apiBase + endpoint, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const text = await response.text();
    assert.ok(response.ok, `API ${endpoint}: ${response.status} ${text.slice(0, 300)}`);
    return JSON.parse(text);
  };
  // React-controlled fields: native value setter, then the event React listens to.
  const setValue = (selector, value) =>
    page.$eval(
      selector,
      (el, next) => {
        const prototype =
          el.tagName === 'SELECT'
            ? HTMLSelectElement.prototype
            : el.tagName === 'TEXTAREA'
              ? HTMLTextAreaElement.prototype
              : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, next);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      },
      value,
    );
  const fieldState = (label) =>
    page.evaluate((name) => {
      const el = [...document.querySelectorAll('label')]
        .find((item) => item.firstChild?.textContent?.trim() === name)
        ?.querySelector('input,textarea,select');
      return el ? { value: el.value, readOnly: !!el.readOnly, disabled: !!el.disabled } : null;
    }, label);
  const field = (label, value) =>
    page.evaluate(
      (name, next) => {
        const el = [...document.querySelectorAll('label')]
          .find((item) => item.firstChild?.textContent?.trim() === name)
          ?.querySelector('input,textarea,select');
        if (!el) throw new Error('Missing field: ' + name);
        if (el.disabled || el.readOnly) throw new Error('Field is not editable: ' + name);
        const prototype =
          el.tagName === 'SELECT'
            ? HTMLSelectElement.prototype
            : el.tagName === 'TEXTAREA'
              ? HTMLTextAreaElement.prototype
              : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, next);
        if (el.value !== next) throw new Error(`Value unavailable for ${name}: ${next}`);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      },
      label,
      value,
    );
  const buttonState = (label) =>
    page.evaluate((text) => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
      return button ? (button.disabled ? 'disabled' : 'enabled') : 'missing';
    }, label);
  const press = async (label) => {
    await until(async () => (await buttonState(label)) === 'enabled', 'button ready: ' + label);
    await click(label);
  };
  // People pickers are comboboxes: type to search the account directory, then choose the option.
  const chooseAccount = async (label, email) => {
    const inputId = await page.evaluate(
      (text) => [...document.querySelectorAll('label[for]')].find((l) => l.textContent.trim() === text)?.htmlFor,
      label,
    );
    assert.ok(inputId, `Account field missing: ${label}`);
    const input = await page.$(`[id="${inputId}"]`);
    await until(() => input.evaluate((el) => !el.disabled), `account field ready: ${label}`);
    await input.click();
    await input.evaluate((el) => el.select());
    await input.press('Backspace');
    await input.type(email);
    const listbox = await input.evaluate((el) => el.getAttribute('aria-controls'));
    const option = await page.waitForFunction(
      (list, text) =>
        [...document.querySelectorAll(`[id="${list}"] [role="option"]`)].find(
          (o) => o.textContent.includes(text) && o.getAttribute('aria-disabled') !== 'true',
        ),
      { timeout: 20000 },
      listbox,
      email,
    );
    await option.asElement().click();
    await option.dispose();
    await until(
      () => input.evaluate((el, text) => el.value.includes(text) && el.getAttribute('aria-expanded') === 'false', email),
      `account chosen: ${email}`,
    );
    await input.dispose();
  };
  // Builder Studio checkbox choices are identified by their monospace id or operation name.
  const choose = (legend, name) =>
    page.evaluate(
      (legendText, wanted) => {
        const fieldset = [...document.querySelectorAll('fieldset')].find(
          (item) => item.querySelector('legend')?.textContent.trim() === legendText,
        );
        const box = [...(fieldset?.querySelectorAll('label') || [])]
          .find((label) => label.querySelector('.font-mono')?.textContent.trim() === wanted)
          ?.querySelector('input[type=checkbox]');
        if (!box || box.disabled) throw new Error(`Choice unavailable: ${legendText} ${wanted}`);
        if (!box.checked) box.click();
      },
      legend,
      name,
    );
  const deadline = () => {
    const value = new Date(Date.now() + 3600000);
    value.setMinutes(value.getMinutes() - value.getTimezoneOffset());
    return value.toISOString().slice(0, 16);
  };
  const runText = (text) =>
    page.evaluate(
      (value) => !!document.querySelector('[aria-label="Selected coding run"]')?.innerText.includes(value),
      text,
    );
  const waitRun = (text) => until(() => runText(text), 'selected run shows: ' + text, 30000);
  const created = (reference) =>
    until(
      () =>
        page.evaluate(
          (ref) =>
            document.querySelector('[aria-label="Selected coding run"] h2')?.textContent === ref &&
            !document.querySelector('p[role="status"]'),
          reference,
        ),
      'inspected run ' + reference,
    );
  const selectRun = async (reference) => {
    await until(
      () =>
        page.evaluate(
          (name) =>
            [...document.querySelectorAll('aside button')].some(
              (b) => b.querySelector('span')?.textContent === name,
            ),
          reference,
        ),
      'run listed ' + reference,
    );
    await page.evaluate(
      (name) =>
        [...document.querySelectorAll('aside button')]
          .find((b) => b.querySelector('span')?.textContent === name)
          .click(),
      reference,
    );
    await until(
      () =>
        page.evaluate(
          (ref) =>
            document.querySelector('[aria-label="Selected coding run"] h2')?.textContent === ref &&
            !document.body.innerText.includes('Reloading run…'),
          reference,
        ),
      'selected run ' + reference,
    );
  };
  const openIntake = () =>
    page.evaluate(() => {
      const details = document.querySelector('aside[aria-label="Coding runs"] details');
      if (details && !details.open) details.querySelector('summary').click();
    });
  const stepError = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[aria-label="Selected coding run"] [role="alert"]')]
        .map((el) => el.textContent)
        .join(' | '),
    );

  try {
    // ---- 1. Task -> plan approved by the assigned mentor -> delivery project -> coding ----
    await page.setViewport({ width: 1440, height: 1000 });
    const owner = await account('owner');
    const reviewer = await account('reviewer');
    await open('owner', '/tasks/new', 'Start with a clear brief.');
    await page.waitForSelector('input[type=checkbox]');
    await field('Task title', TASK_TITLE);
    await field('Scope and context', TASK_SCOPE);
    await field('Owner', 'Coding fixture owner');
    await page.click('input[type=checkbox]');
    await press('Create task');
    await waitText('No plan saved yet.');
    const taskId = decodeURIComponent(new URL(page.url()).hash.split('/').at(-1));
    assert.ok(taskId && taskId !== 'new', 'task id in the address');
    await page.waitForSelector('#start-coding-blockers');
    const blockers = await page.$eval('#start-coding-blockers', (el) => el.innerText);
    assert.match(blockers, /Approve the plan first/);
    assert.match(blockers, /Link or create a delivery project first/);
    // Request review: the creator assigns another builder fixture account as mentor.
    await chooseAccount('Mentor', 'coding-reviewer-fixture@example.com');
    await press('Update assignment');
    await waitText('Assignment saved.');
    for (const [title, text] of Object.entries(PLAN)) {
      await setValue(`textarea[aria-label="${title}"]`, text);
    }
    await press('Save plan');
    await waitText('Plan saved for human review.');
    let task = await api('owner', `/tasks/${taskId}`);
    assert.equal(task.review_status, 'pending_review');
    assert.equal(task.mentor_id, reviewer.id);
    assert.equal(task.plan.execution_plan, PLAN['Execution Plan']);

    await open('reviewer', `/tasks/${taskId}`, 'A plan you can inspect and edit');
    assert.equal(
      await page.$eval('textarea[aria-label="Execution Plan"]', (el) => el.readOnly),
      true,
      'the mentor reviews but cannot edit the plan',
    );
    // The task route puts the turn on Mentor sign-off, in the mentor's hands.
    await until(
      () =>
        page.evaluate(() => {
          const band = document.querySelector('[data-turn="yours"]');
          const current = document.querySelector('ol[aria-label="Task route"] li[aria-current="step"]');
          return !!band?.textContent.includes('Your turn') && !!current?.textContent.includes('Mentor sign-off');
        }),
      'task route: the mentor signs off',
    );
    assert.equal(await textVisible('The task owner or assigned builder links one.'), true);
    await field(
      'Review comment',
      'Automated review by the assigned mentor fixture account (a distinct builder). Not independent human acceptance.',
    );
    await press('Approve plan');
    await waitText('Plan review saved: approved.');
    await until(
      () =>
        page.evaluate(() =>
          document
            .querySelector('[data-testid="plan-review-provenance"]')
            ?.innerText.includes('(assigned mentor)'),
        ),
      'mentor review provenance',
    );
    assert.equal(
      await page.evaluate(() => !!document.querySelector('[data-testid="plan-review-provenance"] [role="note"]')),
      false,
      'a mentor approval carries no self-approval warning',
    );
    assert.equal((await api('owner', `/tasks/${taskId}`)).review_status, 'approved');
    results.push(
      'task created in the browser; manual seven-section plan approved by the assigned mentor (a distinct builder fixture account)',
    );

    await open('owner', `/tasks/${taskId}`, 'Delivery project');
    const createForm = 'form[aria-labelledby="create-project-title"]';
    await page.waitForSelector(`${createForm} input`);
    assert.equal(await page.$eval(`${createForm} input`, (el) => el.value), TASK_TITLE);
    assert.equal(await page.$eval(`${createForm} textarea`, (el) => el.value), TASK_SCOPE);
    await setValue(`${createForm} input`, PROJECT_NAME);
    await press('Create and link project');
    await waitText('Project created from this task and linked.');
    // The route moves on: the owner's turn is to start a coding run from the delivery project.
    await until(
      () =>
        page.evaluate(
          () =>
            !!document
              .querySelector('[data-turn="yours"]')
              ?.textContent.includes('Start a coding run from the delivery project.'),
        ),
      'task route: the owner starts coding',
    );
    task = await api('owner', `/tasks/${taskId}`);
    const projectId = task.project_id;
    assert.ok(projectId, 'task linked to the created project');
    assert.equal(task.review_status, 'approved', 'linking keeps the plan approval');
    const linkedEvent = (await api('owner', `/tasks/${taskId}/events`)).find(
      (item) => item.action === 'project_linked',
    );
    assert.equal(linkedEvent?.data.created, true);
    assert.equal(linkedEvent?.data.project_name, PROJECT_NAME);
    const workspaceLink = `[data-testid="linked-project"] a[href="#/workspace?project=${projectId}"]`;
    await page.waitForSelector(workspaceLink);
    await until(
      () =>
        page.evaluate(
          (name) => document.querySelector('[data-testid="linked-project"]')?.innerText.includes(name),
          PROJECT_NAME,
        ),
      'linked project name',
    );
    const startCoding = `a[href="#/coding?task=${taskId}"]`;
    await page.waitForSelector(startCoding);
    assert.equal(await page.$('#start-coding-blockers'), null);
    await page.screenshot({ path: path.join(evidenceDir, 'platform-task-project.png'), fullPage: true });

    await page.goto(uiBase + '/#/projects');
    const taskLink = `[data-testid="linked-tasks"] a[href="#/tasks/${taskId}"]`;
    await page.waitForSelector(taskLink);
    const listing = await page.$eval(taskLink, (link) => {
      const box = link.closest('[data-testid="linked-tasks"]');
      let card = box.parentElement;
      while (card && !card.querySelector('[title="Delete project"]')) card = card.parentElement;
      return {
        box: box.innerText,
        title: link.textContent,
        status: link.nextElementSibling?.textContent,
        card: card?.innerText || '',
      };
    });
    assert.match(listing.box, /\b1 linked task\b/);
    assert.equal(listing.title, TASK_TITLE);
    assert.equal(listing.status, 'approved');
    assert.ok(listing.card.includes(PROJECT_NAME), 'the linked task is listed on its project card');
    results.push(
      'delivery project created from the task: panel shows the project with its workspace link; Projects page lists the linked task on that card',
    );

    await page.goto(uiBase + `/#/tasks/${taskId}`);
    await page.waitForSelector(startCoding);
    await page.click(startCoding);
    await until(
      () => page.evaluate((id) => location.hash === `#/coding?task=${id}`, taskId),
      'Start coding opens /coding?task=<id>',
    );
    await waitText('Linked to an approved task');
    const reference = `task:${taskId}@r${task.revision}`;
    assert.deepEqual(await fieldState('Linked task reference'), {
      value: reference,
      readOnly: true,
      disabled: false,
    });
    assert.ok((await fieldState('Assignment')).value.includes(PLAN['Execution Plan']));
    assert.equal((await fieldState('Acceptance criteria')).value, TASK_SCOPE);
    assert.equal((await fieldState('Out of scope')).value, PLAN['What NOT to do']);
    await field('Approved repository', 'arithmetic');
    await field('Server model profile', 'gemini');
    await field('Deadline (your local time)', deadline());
    assert.equal((await fieldState('Distinct reviewer account')).value, reviewer.id);
    await press('Inspect approved repository');
    await created(reference);
    await waitRun('Repository inspected');
    const linkedRun = (await api('owner', '/coding/runs')).find((run) => run.task_ref === reference);
    assert.ok(linkedRun, 'linked run listed');
    assert.equal(linkedRun.task_id, taskId);
    assert.equal(linkedRun.project_id, projectId);
    const linkedDetail = await api('owner', `/coding/runs/${linkedRun.id}`);
    assert.equal(linkedDetail.details.assignment.task_id, taskId);
    assert.equal(linkedDetail.details.assignment.project_id, projectId);
    assert.ok(
      (await api('owner', `/tasks/${taskId}/events`)).some(
        (item) => item.action === 'coding_run_started' && item.data.run_id === linkedRun.id,
      ),
      'task history records the coding run',
    );
    await page.waitForSelector(`[aria-label="Run context"] a[href="#/tasks/${taskId}"]`);
    await until(
      () =>
        page.evaluate(
          (id, name) =>
            !!document
              .querySelector(`[aria-label="Run context"] a[href="#/workspace?project=${id}"]`)
              ?.textContent.includes(name),
          projectId,
          PROJECT_NAME,
        ),
      'project chip on the run',
    );
    results.push(
      'Start coding opens /coding?task=<id> with read-only reference task:<id>@r<rev>; the created run carries task_id/project_id (API) and links back',
    );

    await press('Generate implementation plan');
    await waitRun('Plan approval required');
    await press('Approve this plan and file scope');
    await waitRun('Plan approved');
    await press('Run approved changes and tests');
    await waitRun('Tests passed · review required');
    await open('reviewer', '/coding', 'Available capabilities');
    await selectRun(reference);
    await waitRun('Reviewer decision');
    await field(
      'Review feedback',
      'Automated distinct-account review of the task-linked run; not independent human acceptance.',
    );
    await press('Accept local result');
    await waitRun('Accepted in local review');
    const accepted = await api('reviewer', `/coding/runs/${linkedRun.id}`);
    assert.equal(accepted.status, 'accepted_local_review');
    assert.equal(accepted.details.review.actor_id, reviewer.id);
    results.push(
      'task-linked run: model-double plan, exact-plan approval, runner-double tests, then distinct reviewer acceptance',
    );

    // ---- 2. Builder Studio lifecycle, a pinned coding run and the kill switch ----
    await open('owner', '/studio', 'Local development stand-in — not BHIV Agent Builder/Registry approved');
    await press('New agent');
    await page.waitForSelector('form[aria-label="Create agent"]');
    await field('Name', AGENT.name);
    await field('Slug', AGENT.slug);
    await field('Role', AGENT.role);
    await press('Create agent');
    await waitText(`Agent ${AGENT.slug} created with draft v1.`);
    const agentId = (await api('owner', '/agents')).find((item) => item.slug === AGENT.slug)?.id;
    assert.ok(agentId, 'agent listed');
    await until(
      () => page.evaluate((id) => location.hash.includes(`agent=${id}`), agentId),
      'studio address selects the new agent',
    );
    const instructionBox = 'textarea[aria-label="Instruction text"]';
    await page.waitForSelector(instructionBox);
    const defaultInstruction = await page.$eval(instructionBox, (el) => el.value);
    for (const clause of SAFETY_CLAUSES) assert.ok(defaultInstruction.includes(clause), clause);
    const instruction =
      defaultInstruction.trimEnd() +
      '\nBrowser fixture agent: keep each arithmetic fix minimal and leave the tests unchanged.\n';
    await setValue(instructionBox, instruction);
    await choose('Model profiles', '(gemini)');
    await choose('Repositories', '(arithmetic)');
    await choose('Operations', 'write');
    await choose('Operations', 'execute');
    await waitText('No local problems found.');
    await press('Save draft');
    await waitText('Draft saved.');
    await waitText('All edits saved');
    let version = (await api('owner', `/agents/${agentId}`)).versions[0];
    assert.equal(version.status, 'draft');
    assert.equal(version.instruction_text, instruction);
    assert.deepEqual(version.model_profile_ids, ['gemini']);
    assert.deepEqual(version.repository_ids, ['arithmetic']);
    assert.deepEqual([...version.operations].sort(), ['execute', 'propose', 'read', 'write']);

    await press('Run server checks');
    await waitText('Server checks recorded.');
    await page.waitForSelector('ul[aria-label="Checks"]');
    version = (await api('owner', `/agents/${agentId}`)).versions[0];
    assert.equal(version.status, 'tested');
    assert.equal(version.test_evidence.result, 'passed');
    assert.equal(version.test_evidence.live_model_check, 'not_run');
    assert.ok(version.test_evidence.checks.every((item) => item.outcome === 'passed'));
    await waitText('You authored v1, so approval is not offered to you.');
    assert.equal(await buttonState('Approve'), 'missing', 'the author is not offered approval');

    await open('reviewer', `/studio?agent=${agentId}`, AGENT.name);
    await page.waitForSelector('[aria-label="Actions for version 1"]');
    assert.equal(await fieldState(APPROVAL_NOTE), null, 'the note field opens only once Approve is chosen');
    await press('Approve');
    await field(
      APPROVAL_NOTE,
      'Reviewed the v1 instruction and the passing server checks (automated distinct fixture account).',
    );
    await press('Approve v1');
    await waitText('Version approved.');
    assert.equal(await fieldState(APPROVAL_NOTE), null, 'the note field closes after approval');
    await waitText("Only the agent's creator can activate v1, because no supervisor is assigned.");
    assert.equal(await buttonState('Activate'), 'missing', 'only the creator may activate');

    await open('owner', `/studio?agent=${agentId}`, AGENT.name);
    await press('Activate');
    await waitText('Version activated.');
    version = (await api('owner', `/agents/${agentId}`)).versions[0];
    assert.equal(version.status, 'active');
    assert.equal(version.approved_by, reviewer.id);
    assert.equal(version.activated_by, owner.id);
    await page.screenshot({ path: path.join(evidenceDir, 'platform-studio-active.png'), fullPage: true });
    results.push(
      'Builder Studio: owner creates and edits draft v1 (safety clauses kept; fixture model profile, repository, read/propose/write/execute); server checks pass; a different builder approves with a note; the creator activates',
    );

    // First screen on a laptop: a one-line banner that keeps the registry wording, no note
    // field until an action needs it, the account ID in the Overview facts, and the tab bar
    // plus some tab content above the fold.
    await page.setViewport({ width: 1366, height: 768 });
    await open('owner', `/studio?agent=${agentId}`, AGENT.name);
    await page.waitForSelector('[aria-label="Actions for version 1"]');
    await waitText('Your account ID');
    const firstScreen = await page.evaluate(() => {
      const banner = document.querySelector('[role="note"][aria-label="Registry status"]');
      const tabs = document.querySelector('[aria-label="Agent detail"] [role="tablist"]');
      return {
        bannerText: banner?.innerText ?? '',
        bannerHeight: banner?.getBoundingClientRect().height ?? Infinity,
        tabsBottom: tabs?.getBoundingClientRect().bottom ?? Infinity,
        headerText: document.querySelector('main header')?.innerText ?? '',
        noteFields: document.querySelectorAll('[aria-label="Actions for version 1"] textarea').length,
        tab: document.querySelector('[role="tab"][aria-selected="true"]')?.id,
      };
    });
    assert.ok(firstScreen.bannerText.includes('not BHIV Agent Builder/Registry approved'), 'registry wording visible');
    assert.ok(firstScreen.bannerHeight <= 60, `one-line registry banner (${Math.round(firstScreen.bannerHeight)}px)`);
    assert.equal(firstScreen.noteFields, 0, 'no note field before Approve, Suspend or Retire is chosen');
    assert.equal(firstScreen.tab, 'studio-tab-overview');
    assert.ok(
      firstScreen.tabsBottom <= 768 - 120,
      `tab bar and tab content on the 1366x768 first screen (tabs end at ${Math.round(firstScreen.tabsBottom)}px)`,
    );
    assert.ok(!firstScreen.headerText.includes('account ID'), 'the account ID left the page header');
    assert.ok(await textVisible(owner.id), 'the Overview facts show the full account ID');
    await page.screenshot({ path: path.join(evidenceDir, 'platform-studio-1366x768.png') });
    await page.setViewport({ width: 1440, height: 1000 });
    results.push(
      'Builder Studio at 1366x768: one-line banner keeps "not BHIV Agent Builder/Registry approved"; no note field until an action needs it; account ID in the Overview facts; tab bar and tab content on the first screen',
    );

    // "Keep my edits over the latest" rebases only the field the user edited onto a
    // concurrent save of other fields, instead of resending the whole stale form.
    const send = async (role, method, endpoint, body) => {
      const { token } = await account(role);
      const response = await fetch(apiBase + endpoint, {
        method,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await response.text();
      assert.ok(response.ok, `API ${method} ${endpoint}: ${response.status} ${text.slice(0, 300)}`);
      return JSON.parse(text);
    };
    const second = await send('owner', 'POST', '/agents', SECOND_AGENT);
    const secondVersion = second.versions[0];
    await open('owner', `/studio?agent=${second.id}`, SECOND_AGENT.name);
    await page.waitForSelector('#studio-tab-editor');
    await page.click('#studio-tab-editor');
    await page.waitForSelector(instructionBox);
    const editedInstruction =
      (await page.$eval(instructionBox, (el) => el.value)).trimEnd() +
      '\nSecond fixture agent: prefer small, reviewed diffs.\n';
    await setValue(instructionBox, editedInstruction);
    await waitText('Unsaved edits');
    // Another session saves the grants on the same draft meanwhile.
    await send('owner', 'PATCH', `/agents/${second.id}/versions/${secondVersion.id}`, {
      expected_revision: secondVersion.revision,
      model_profile_ids: ['gemini'],
      repository_ids: ['arithmetic'],
    });
    await press('Reload');
    await waitText(
      `This draft changed elsewhere (revision ${secondVersion.revision} → ${secondVersion.revision + 1})`,
    );
    await press('Keep my edits over the latest');
    await press('Save draft');
    await waitText('Draft saved.');
    await waitText('All edits saved');
    const rebased = (await api('owner', `/agents/${second.id}`)).versions[0];
    assert.equal(rebased.instruction_text, editedInstruction, 'the edited instruction is saved');
    assert.deepEqual(rebased.model_profile_ids, ['gemini'], 'the concurrent model profile change survives');
    assert.deepEqual(rebased.repository_ids, ['arithmetic'], 'the concurrent repository change survives');
    results.push(
      'Builder Studio: "Keep my edits over the latest" saves the edited instruction and keeps a concurrent grant change (API)',
    );

    // An action that finishes after the user switched agents posts a short notice and
    // refreshes the list, but neither shows its busy state on nor changes the agent on screen.
    let held = null;
    let released = false;
    const holdChecks = (request) => {
      if (
        !held &&
        request.method() === 'POST' &&
        request.url().endsWith(`/agents/${second.id}/versions/${secondVersion.id}/test`)
      ) {
        held = request;
        return;
      }
      void request.continue();
    };
    await page.setRequestInterception(true);
    page.on('request', holdChecks);
    try {
      await press('Run server checks');
      await until(async () => held !== null, 'server checks request in flight');
      await page.evaluate(
        (name) =>
          [...document.querySelectorAll('aside[aria-label="Agents"] li button')]
            .find((item) => item.textContent.includes(name))
            .click(),
        AGENT.name,
      );
      await until(
        () =>
          page.evaluate(
            (name) =>
              document.querySelector('[aria-label="Agent detail"] h2')?.textContent === name &&
              !!document.querySelector('[aria-label="Actions for version 1"]'),
            AGENT.name,
          ),
        'switched to the first agent',
      );
      const shown = () =>
        page.evaluate(() => ({
          heading: document.querySelector('[aria-label="Agent detail"] h2')?.textContent,
          statuses: [...document.querySelectorAll('[role="status"]')].map((el) => el.textContent).join(' | '),
          reloadDisabled: [...document.querySelectorAll('[aria-label="Agent detail"] button')].find(
            (item) => item.textContent.trim() === 'Reload',
          )?.disabled,
          tab: document.querySelector('[role="tab"][aria-selected="true"]')?.id,
          hash: location.hash,
        }));
      const during = await shown();
      assert.ok(!during.statuses.includes('Running server checks'), `busy state leaked: ${during.statuses}`);
      assert.equal(during.reloadDisabled, false, 'the agent on screen stays usable');
      assert.equal(during.tab, 'studio-tab-overview');
      released = true;
      void held.continue();
      await waitText(`For “${SECOND_AGENT.name}”: Server checks recorded.`);
      const after = await shown();
      assert.equal(after.heading, AGENT.name, 'the agent on screen is unchanged');
      assert.equal(after.tab, 'studio-tab-overview', 'its tab is unchanged');
      assert.ok(after.hash.includes(`agent=${agentId}`), 'its address is unchanged');
      await until(
        () =>
          page.evaluate(
            (name) =>
              !![...document.querySelectorAll('aside[aria-label="Agents"] li button')]
                .find((item) => item.textContent.includes(name))
                ?.innerText.includes('v1 tested'),
            SECOND_AGENT.name,
          ),
        'agent list refreshed after the late result',
      );
    } finally {
      page.off('request', holdChecks);
      if (held && !released) await held.continue().catch(() => {});
      await page.setRequestInterception(false);
    }
    assert.equal((await api('owner', `/agents/${second.id}`)).versions[0].status, 'tested');
    results.push(
      'Builder Studio: server checks finishing after a switch to another agent only post a short notice and refresh the list; the agent on screen keeps its tab and is not shown as busy',
    );

    await open('owner', '/coding', 'Available capabilities');
    const startPinnedRun = async (runReference, goal) => {
      await openIntake();
      await until(
        () =>
          page.evaluate(
            (id) => [...document.querySelectorAll('option')].some((item) => item.value === id),
            version.id,
          ),
        'active agent version offered',
      );
      await field('Agent version', version.id);
      await waitText('Builder Studio version (not Registry approved). Operations:');
      await field('Manual test reference', runReference);
      await field('Approved repository', 'arithmetic');
      await field('Server model profile', 'gemini');
      await field('Assignment', goal);
      await field('Acceptance criteria', 'The unchanged tests verify arithmetic addition.');
      await field('Deadline (your local time)', deadline());
      await press('Inspect approved repository');
      await created(runReference);
      const run = (await api('owner', '/coding/runs')).find((item) => item.task_ref === runReference);
      assert.ok(run, 'pinned run listed: ' + runReference);
      return run;
    };
    const pinnedRun = await startPinnedRun(
      'browser:studio-agent-active',
      'Correct the addition functions with the Builder Studio fixture agent.',
    );
    let pinned = await api('owner', `/coding/runs/${pinnedRun.id}`);
    assert.equal(pinned.details.assignment.agent_version_id, version.id);
    assert.equal(pinned.details.agent.version_id, version.id);
    assert.equal(pinned.details.agent.builder_studio, true);
    assert.equal(pinned.details.agent.id, AGENT.slug);
    assert.equal(pinned.details.agent.instruction_sha256, version.instruction_sha256);
    assert.equal(pinned.details.agent.instruction_version, `agent:${AGENT.slug}@v1`);
    await until(
      () =>
        page.evaluate(
          (chip) => !!document.querySelector('[aria-label="Run context"]')?.innerText.includes(chip),
          `${AGENT.slug}@1`,
        ),
      'agent version chip',
    );
    await press('Generate implementation plan');
    await waitRun('Plan approval required');
    pinned = await api('owner', `/coding/runs/${pinnedRun.id}`);
    assert.equal(
      pinned.details.plan.instruction_sha256,
      version.instruction_sha256,
      'plan provenance records the pinned version instruction',
    );
    const stoppedRun = await startPinnedRun(
      'browser:studio-agent-kill-switch',
      'Inspect the repository; this run checks the Builder Studio kill switch.',
    );
    results.push(
      'coding run pinned to the active version records agent.version_id and builder_studio (API); its model-double plan records the pinned instruction digest',
    );

    await open('owner', `/studio?agent=${agentId}`, AGENT.name);
    await page.waitForSelector('[aria-label="Actions for version 1"]');
    await press('Suspend');
    await field(SUSPEND_REASON, 'Kill-switch check: stop the runs pinned to v1.');
    await press('Suspend v1');
    await waitText('Version suspended.');
    assert.equal((await api('owner', `/agents/${agentId}`)).versions[0].status, 'suspended');

    await open('owner', '/coding', 'Available capabilities');
    assert.equal(
      await page.evaluate(
        (id) => [...document.querySelectorAll('option')].some((item) => item.value === id),
        version.id,
      ),
      false,
      'a suspended version is no longer offered',
    );
    // The page flags a run whose pinned version is no longer active and disables the refused
    // steps up front; the server stays authoritative and still refuses them (agent_suspended).
    const refused = async (endpoint, body) => {
      const { token } = await account('owner');
      const response = await fetch(apiBase + endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': globalThis.crypto.randomUUID(),
        },
        body: JSON.stringify(body),
      });
      return { status: response.status, code: (await response.json()).code };
    };
    await selectRun('browser:studio-agent-kill-switch');
    await page.waitForSelector('[aria-label="Selected coding run"] #coding-agent-inactive');
    assert.equal(await buttonState('Generate implementation plan'), 'disabled');
    assert.match(
      await page.$eval('[aria-label="Run progress"] [aria-current="step"]', (el) => el.textContent),
      /agent version inactive/,
    );
    const stopped = await api('owner', `/coding/runs/${stoppedRun.id}`);
    assert.deepEqual(
      await refused(`/coding/runs/${stoppedRun.id}/plan`, { expected_revision: stopped.revision }),
      { status: 409, code: 'agent_suspended' },
    );
    assert.equal((await api('owner', `/coding/runs/${stoppedRun.id}`)).status, 'inspected');
    await page.screenshot({ path: path.join(evidenceDir, 'platform-coding-agent-suspended.png') });

    await selectRun('browser:studio-agent-active');
    await page.waitForSelector('[aria-label="Selected coding run"] #coding-agent-inactive');
    assert.equal(await buttonState('Approve this plan and file scope'), 'disabled');
    assert.equal(await stepError(), '', 'no error is shown on the pinned run');
    pinned = await api('owner', `/coding/runs/${pinnedRun.id}`);
    assert.deepEqual(
      await refused(`/coding/runs/${pinnedRun.id}/approve-plan`, {
        expected_revision: pinned.revision,
        plan_sha256: pinned.details.plan_sha256,
      }),
      { status: 409, code: 'agent_suspended' },
    );
    assert.equal((await api('owner', `/coding/runs/${pinnedRun.id}`)).status, 'awaiting_approval');
    results.push(
      'suspending the version in Studio: the coding page flags both pinned runs and disables Generate and Approve up front; the server still refuses plan and approval with agent_suspended (API); nothing advances',
    );

    // ---- 3. Builder Workspace on a short laptop screen ----
    await page.setViewport({ width: 1366, height: 768 });
    await page.goto(uiBase + `/#/tasks/${taskId}`);
    await page.waitForSelector(workspaceLink);
    await page.click(workspaceLink);
    await page.waitForSelector('textarea[aria-label="Build instruction"]');
    await until(
      async () =>
        (await page.$eval('select[aria-label="Active project"]', (s) => s.value).catch(() => '')) ===
        projectId,
      'workspace selects the linked project',
    );
    await until(() => page.evaluate(() => location.hash === '#/workspace'), 'project parameter consumed');
    const instructionInput = await page.$('textarea[aria-label="Build instruction"]');
    await instructionInput.click();
    await instructionInput.type('scaffold the delivery health service');
    await press('Submit');
    await waitText('AI Proposed Code Changes');
    await delay(400); // Let auto-scroll and the capped proposal card settle before measuring.
    for (const target of [
      'textarea[aria-label="Build instruction"]',
      'text=Submit',
      'text=Approve & Apply Changes',
      'text=Reject Proposal',
    ]) {
      const state = await page.evaluate(reachable, target);
      assert.ok(state.ok, `${target} not reachable at 1366x768: ${state.why}`);
    }
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1),
      'workspace page overflows 1366x768',
    );
    await page.screenshot({ path: path.join(evidenceDir, 'workspace-1366x768.png') });
    await press('Reject Proposal');
    await waitText('Original project files were preserved');
    results.push(
      'Builder Workspace at 1366x768: instruction box, Submit and the proposal Approve/Reject stay visible and unclipped after the first prompt',
    );

    // ---- 4. Theme toggle persists over the system preference ----
    await page.setViewport({ width: 1440, height: 1000 });
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await open('owner', '/projects', 'Software Projects');
    const theme = () =>
      page.evaluate(() => {
        const toggle = document.querySelector('button[aria-label^="Switch to"]');
        return {
          light: document.documentElement.classList.contains('light'),
          dark: document.documentElement.classList.contains('dark'),
          background: getComputedStyle(document.body).backgroundColor,
          ink: getComputedStyle(toggle.closest('header').querySelector('h1')).color,
          toggle: toggle.getAttribute('aria-label'),
          saved: localStorage.getItem('bhiv-theme'),
        };
      });
    const showsTheme = async (expected, label) => {
      const want = {
        ...expected,
        toggle: expected.light ? 'Switch to dark theme' : 'Switch to light theme',
      };
      await until(async () => {
        const state = await theme();
        return Object.keys(want).every((key) => state[key] === want[key]);
      }, label).catch(async (error) => {
        throw new Error(`${error.message}: ${JSON.stringify(await theme())}`);
      });
    };
    if ((await theme()).light) await page.click('button[aria-label="Switch to dark theme"]');
    await showsTheme(DARK, 'dark theme before the check');
    await page.click('button[aria-label="Switch to light theme"]');
    await showsTheme({ ...LIGHT, saved: 'light' }, 'light theme applied');
    await page.reload();
    await waitText('Software Projects');
    await showsTheme({ ...LIGHT, saved: 'light' }, 'light theme persists over a dark system preference');
    await page.screenshot({ path: path.join(evidenceDir, 'theme-light.png') });
    await page.click('button[aria-label="Switch to dark theme"]');
    await showsTheme({ ...DARK, saved: 'dark' }, 'dark theme restored');
    await page.reload();
    await waitText('Software Projects');
    await showsTheme({ ...DARK, saved: 'dark' }, 'dark theme persists after reload');
    results.push(
      'theme toggle: light (html.light, light palette) persists across reload over a dark system preference; switching back restores dark',
    );
    assert.deepEqual(dialogs, [], 'unexpected browser dialogs');
  } finally {
    page.off('dialog', onDialog);
    await page.emulateMediaFeatures().catch(() => {});
  }
}
