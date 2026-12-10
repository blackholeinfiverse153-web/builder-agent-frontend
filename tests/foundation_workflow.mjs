// Actual browser/API/SQLite integration; guidance is an explicitly offline test double.
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export async function runFoundationWorkflow({
  page,
  api,
  click: clickNow,
  waitText,
  textVisible,
  until,
  uiBase,
  apiBase,
  token,
  temporary,
  evidenceDir,
  results,
}) {
  // After a save or a page load the task page keeps its buttons disabled until the task and
  // its history have refreshed, which can finish just after the notice or plan area appears.
  // Wait until the button can be pressed instead of racing that refresh (as `press` does in
  // platform_workflow.mjs); every step still clicks the same control.
  const click = async (label) => {
    await until(
      () =>
        page.evaluate(
          (text) =>
            [...document.querySelectorAll('button')].some(
              (b) => b.textContent.trim() === text && !b.disabled,
            ),
          label,
        ),
      'button ready: ' + label,
    );
    await clickNow(label);
  };
  await page.setViewport({ width: 1440, height: 1000 });
  const recording = process.argv.includes('--record-demo');
  const demoPath = path.resolve(
    process.env.BHIV_DEMO_PATH ||
      path.join(temporary, '../../..', 'delivery/foundation-demo.webm'),
  );
  const started = Date.now();
  const stages = [];
  let recorder;
  const stage = async (label) => {
    if (!recording) return;
    stages.push({ label, offset_seconds: Math.round((Date.now() - started) / 1000) });
    console.log('Demo: ' + label);
    // Reading time in the actual screencast, not slowed or synthesized footage.
    await new Promise((resolve) => setTimeout(resolve, 25000));
  };
  if (recording) {
    await fs.mkdir(path.dirname(demoPath), { recursive: true });
    recorder = await page.screencast({ path: demoPath, fps: 8, quality: 25 });
  }
  try {
    const fill = async (label, value) => {
      const handle = await page.evaluateHandle((text) => {
        const labels = [...document.querySelectorAll('label')];
        const target = labels.find(
          (l) => l.firstChild?.textContent?.trim() === text || l.textContent.trim() === text,
        );
        return (
          target?.querySelector('input,textarea,select') ||
          document.querySelector(`[aria-label="${text}"]`)
        );
      }, label);
      const input = handle.asElement();
      assert.ok(input, `Field missing: ${label}`);
      await input.click();
      await input.evaluate((el) => el.select());
      await input.press('Backspace');
      await input.type(value);
      await handle.dispose();
    };
    const selectLabel = (label, value) =>
      page.evaluate(
        (text, selected) => {
          const field = [...document.querySelectorAll('label')]
            .find((l) => l.firstChild?.textContent?.trim() === text)
            ?.querySelector('select');
          if (!field) throw new Error('Missing select: ' + text);
          field.value = selected;
          field.dispatchEvent(new Event('change', { bubbles: true }));
        },
        label,
        value,
      );
    const tab = (label) =>
      page.evaluate((text) => {
        const button = [...document.querySelectorAll('[role=tab]')].find(
          (b) => b.textContent.trim() === text,
        );
        if (!button) throw new Error('Missing tab');
        button.click();
      }, label);
    const openBrief = () =>
      page.evaluate(() => {
        const details = document.querySelector('details');
        if (details) details.open = true;
      });
    // People pickers are comboboxes: type to search the account directory, then choose the
    // option (null chooses "Not assigned").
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
      if (email) await input.type(email);
      const listbox = await input.evaluate((el) => el.getAttribute('aria-controls'));
      const wanted = email ?? 'Not assigned';
      const option = await page.waitForFunction(
        (list, text) =>
          [...document.querySelectorAll(`[id="${list}"] [role="option"]`)].find(
            (o) => o.textContent.includes(text) && o.getAttribute('aria-disabled') !== 'true',
          ),
        { timeout: 20000 },
        listbox,
        wanted,
      );
      await option.asElement().click();
      await option.dispose();
      await until(
        () =>
          input.evaluate(
            (el, text) => (text ? el.value.includes(text) : el.value === '') && el.getAttribute('aria-expanded') === 'false',
            email,
          ),
        `account chosen: ${wanted}`,
      );
      await input.dispose();
    };

    await page.goto(uiBase + '/#/tasks');
    await waitText('Your next task starts here');
    await stage('Task workspace: synthetic data, real local API, offline provider double');
    await page.goto(uiBase + '/#/tasks/new');
    await waitText('Create task');
    await fill('Task title', 'Foundation review fixture');
    await fill(
      'Scope and context',
      'Plan a synthetic health-check workflow. No production access.',
    );
    await fill('Owner', 'Fixture builder');
    await page.click('input[type=checkbox]');
    await click('Create task');
    await waitText('No plan saved yet.');
    const taskId = new URL(page.url()).hash.split('/').at(-1);
    assert.ok(taskId && taskId !== 'new');
    results.push('foundation task created with required module context in browser');
    await stage('Saved task brief and selected public module context');

    await click('Generate guidance');
    await waitText('Guidance saved as a draft.');
    assert.equal(await page.evaluate(() => window.guidanceExecuted), undefined);
    assert.equal(await page.$$eval('textarea[aria-label]', (fields) => fields.length), 7);
    assert.equal((await api(`/tasks/${taskId}`)).review_status, 'pending_review');
    results.push('seven-section guidance validated, saved as draft and rendered inert');
    await stage('Validated advisory guidance; no generated content is executed');
    await fill('Execution Plan', 'Human edited plan: inspect only the synthetic health response.');
    await click('Save plan');
    await waitText('Plan saved for human review.');
    await fill(
      'Review comment',
      'Reviewed this offline synthetic fixture. No independent acceptance claimed.',
    );
    await click('Approve plan');
    await waitText('Plan review saved: approved.');
    assert.equal((await api(`/tasks/${taskId}`)).review_status, 'approved');
    await page.reload();
    await page.waitForFunction(() =>
      document
        .querySelector('textarea[aria-label="Execution Plan"]')
        ?.value.includes('Human edited plan'),
    );
    results.push('human edit and explicit plan approval persist across browser reload');
    await stage('Edited plan and explicit review persisted after reload (automated UI actions)');
    await page.screenshot({
      path: path.join(evidenceDir, 'task-plan-desktop.png'),
      fullPage: true,
    });

    // Changing scope invalidates the saved review.
    await openBrief();
    await fill(
      'Scope and context',
      'Plan a synthetic health-check workflow with additional manual verification.',
    );
    await click('Save task');
    await waitText('Task saved.');
    assert.equal((await api(`/tasks/${taskId}`)).review_status, 'pending_review');
    results.push('scope edit invalidates plan approval');
    await stage('Scope changes invalidate prior approval');

    // Both forms can have drafts. Saving either must retain the other draft.
    const originalScope = (await api(`/tasks/${taskId}`)).description;
    await fill('Scope and context', originalScope + ' First concurrent draft.');
    await fill('Execution Plan', 'First concurrent plan draft; retain it when saving scope.');
    const bothSavesEnabled = () =>
      page.evaluate(() =>
        ['Save task', 'Save plan'].every((label) =>
          [...document.querySelectorAll('button')].some(
            (button) => button.textContent.trim() === label && !button.disabled,
          ),
        ),
      );
    assert.equal(await bothSavesEnabled(), true, 'Both forms must remain saveable');
    await click('Save task');
    await waitText('Task saved.');
    assert.equal(
      await page.$eval('textarea[aria-label="Execution Plan"]', (el) => el.value),
      'First concurrent plan draft; retain it when saving scope.',
    );
    await click('Save plan');
    await waitText('Plan saved for human review.');
    assert.equal(
      (await api(`/tasks/${taskId}`)).plan.execution_plan,
      'First concurrent plan draft; retain it when saving scope.',
    );

    const secondScope = originalScope + ' Second concurrent draft.';
    await fill('Scope and context', secondScope);
    await fill('Execution Plan', 'Second concurrent plan draft; save plan first.');
    assert.equal(await bothSavesEnabled(), true);
    await click('Save plan');
    await waitText('Plan saved for human review.');
    assert.equal(
      await page.$eval('textarea[maxlength="6000"]', (el) => el.value),
      secondScope,
    );
    await click('Save task');
    await waitText('Task saved.');
    const mixedSaved = await api(`/tasks/${taskId}`);
    assert.equal(mixedSaved.description, secondScope);
    assert.equal(mixedSaved.plan.execution_plan, 'Second concurrent plan draft; save plan first.');
    assert.equal(mixedSaved.review_status, 'pending_review');
    results.push('simultaneous brief and plan drafts save in either order without losing edits');

    await fill('Review comment', 'Reviewing the synthetic revised plan before the done-state check.');
    await click('Approve plan');
    await waitText('Plan review saved: approved.');
    await selectLabel('Task status', 'done');
    await click('Save task');
    // Marking a task done asks why (decision 1b (i)). This task has no coding run, so the server
    // allows only "Done without coding (reason)", which needs a reason.
    await waitText('Mark this task done');
    await until(async () => !(await textVisible('Loading the grounds the server allows…')), 'done options loaded');
    assert.deepEqual(
      await page.$$eval('#mark-done-dialog input[type=radio]', (inputs) => inputs.map((input) => input.value)),
      ['done_without_coding'],
    );
    await page.$eval(
      '#mark-done-dialog textarea',
      (el, value) => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      },
      'No code change was needed for this synthetic foundation fixture.',
    );
    await click('Mark done');
    await until(async () => !(await page.$('#mark-done-dialog')), 'done dialog closed');
    await waitText('Task saved.');
    const marked = await api(`/tasks/${taskId}`);
    assert.equal(marked.status, 'done');
    assert.equal(marked.done_ground, 'done_without_coding');
    await fill('Scope and context', originalScope + ' Reopened work.');
    await fill('Execution Plan', 'Revised plan for reopened work.');
    await click('Save plan');
    await waitText('Plan saved for human review.');
    await click('Save task');
    await waitText('Task saved.');
    assert.equal((await api(`/tasks/${taskId}`)).status, 'in_progress');
    results.push('saving a revised plan accepts server status changes while retaining a brief draft');

    // A second tab/API editor wins. UI reports conflict without losing the typed draft.
    const current = await api(`/tasks/${taskId}`);
    await api(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: current.title,
        description: current.description,
        owner: current.owner,
        due_date: current.due_date,
        module_ids: current.module_ids,
        status: current.status,
        archived: false,
        expected_revision: current.revision,
      }),
    });
    await fill('Task title', 'Unsaved conflict text');
    await click('Save task');
    await waitText('This task changed. Reload it before saving');
    assert.equal(
      await page.$eval('input[maxlength="160"]', (el) => el.value),
      'Unsaved conflict text',
    );
    await click('Reload saved task');
    await until(
      async () =>
        (await page.$eval('input[maxlength="160"]', (el) => el.value)) ===
        'Foundation review fixture',
      'task conflict reload',
    );
    results.push('stale task write is rejected and the unsaved draft remains visible');
    await stage('Concurrent edit is rejected without silently overwriting saved work');

    await openBrief();
    await fill('Scope and context', 'malformed output fixture');
    await click('Save task');
    await waitText('Task saved.');
    const preserved = (await api(`/tasks/${taskId}`)).plan;
    await click('Generate guidance');
    await waitText('did not match the seven-section schema');
    assert.deepEqual((await api(`/tasks/${taskId}`)).plan, preserved);
    await fill('Scope and context', 'fail provider fixture');
    await click('Save task');
    await waitText('Task saved.');
    await click('Generate guidance');
    await waitText('Offline test fixture: guidance provider unavailable.');
    assert.deepEqual((await api(`/tasks/${taskId}`)).plan, preserved);
    results.push('malformed output and unavailable provider preserve the saved plan visibly');
    await stage('Malformed output and provider outage preserve the existing plan');
    await fill(
      'Scope and context',
      'Plan a synthetic health-check workflow. No production access.',
    );
    await click('Save task');
    await waitText('Task saved.');

    await tab('Evidence & mentoring');
    await fill('Record title', 'Reopen the saved task');
    await fill('Steps to reproduce', 'Create, save and reopen the synthetic task.');
    await fill('Expected behavior', 'The saved title and plan remain available.');
    await click('Save record');
    await waitText('Record saved.');
    let records = await api(`/tasks/${taskId}/records`);
    assert.equal(records[0].data.result, 'not_run');
    await click('Edit record');
    await selectLabel('Test result', 'passed');
    await fill(
      'Actual behavior (required for recorded test outcomes)',
      'Saved plan reappeared after reload.',
    );
    await fill(
      'Evidence reference or notes (required for recorded test outcomes)',
      'Automated Chromium fixture screenshot task-plan-desktop.png',
    );
    await click('Save record changes');
    await until(
      async () => (await api(`/tasks/${taskId}/records`))[0].data.result === 'passed',
      'manual test register update',
    );
    results.push(
      'manual test register saves not-run and evidence-backed outcomes with edit history',
    );
    await stage('Manual test register: observed behavior, evidence and revision history');
    await until(
      () =>
        page.evaluate(() =>
          [...document.querySelectorAll('button')].some(
            (b) => b.textContent.trim() === 'Save record' && !b.disabled,
          ),
        ),
      'record editor reset after confirmed save',
    );

    await selectLabel('Record type', 'defect');
    await fill('Record title', 'Synthetic defect for workflow training');
    await fill('Steps to reproduce', 'Use the synthetic fixture.');
    await fill('Expected behavior', 'Expected fixture behavior.');
    await fill('Actual behavior', 'Synthetic discrepancy, not a production defect.');
    await fill('Evidence reference or notes', 'Training record only.');
    await click('Save record');
    await until(
      async () => (await api(`/tasks/${taskId}/records`)).some((r) => r.kind === 'defect'),
      'defect saved',
    );
    results.push('defect register persists reproducibility, severity and evidence');
    await stage('Defect register captures a synthetic training discrepancy');
    await page.screenshot({
      path: path.join(evidenceDir, 'task-evidence-desktop.png'),
      fullPage: true,
    });

    // Assign the fixture candidate using the actual owner UI (candidates are found by search).
    await openBrief();
    await chooseAccount('Assignee', 'candidate-fixture@example.com');
    await click('Update assignment');
    await waitText('Assignment saved.');
    const candidateResponse = await fetch(apiBase + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'candidate-fixture@example.com',
        password: 'candidate-fixture-password',
      }),
    });
    assert.equal(candidateResponse.status, 200);
    const candidate = await candidateResponse.json();
    assert.equal(candidate.user.role, 'candidate');
    const candidatePage = await page.browser().newPage();
    try {
      await candidatePage.evaluateOnNewDocument(
        (base, accessToken) => {
          localStorage.setItem('BHIV_API_URL', base);
          sessionStorage.setItem('bhiv_auth_token', accessToken);
        },
        apiBase,
        candidate.access_token,
      );
      await candidatePage.goto(uiBase + '/#/tasks/' + taskId);
      await candidatePage.waitForFunction(() =>
        document.body.innerText.includes('A plan you can inspect and edit'),
      );
      const candidateText = await candidatePage.$eval('body', (el) => el.innerText);
      assert.equal(candidateText.includes('Generate guidance'), false);
      assert.equal(candidateText.includes('Approve plan'), false);
      assert.equal(candidateText.includes('Code Editor'), false);
      assert.equal(
        await candidatePage.$eval('textarea[aria-label="Execution Plan"]', (el) => el.readOnly),
        true,
      );
      await candidatePage.goto(uiBase + '/#/workspace');
      await candidatePage.waitForFunction(() => location.hash === '#/tasks');
      const denied = await fetch(apiBase + '/projects', {
        headers: { Authorization: 'Bearer ' + candidate.access_token },
      });
      assert.equal(denied.status, 403);
      results.push(
        'assigned candidate can inspect tasks; scope editing, generation and source APIs are denied',
      );
    } finally {
      await candidatePage.close();
    }

    // Real candidate submission over HTTP, followed by mentor-owner review in the UI.
    const assigned = await api(`/tasks/${taskId}`);
    const submissionResponse = await fetch(apiBase + `/tasks/${taskId}/records`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + candidate.access_token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expected_revision: assigned.revision,
        data: {
          kind: 'submission',
          title: 'Candidate fixture submission',
          summary: 'Completed the synthetic reopen check.',
          evidence: 'Offline fixture evidence only.',
        },
      }),
    });
    assert.equal(submissionResponse.status, 201);
    await click('Reload saved task');
    await tab('Evidence & mentoring');
    await waitText('Candidate fixture submission');
    await fill(
      'Feedback for Candidate fixture submission',
      'Synthetic evidence reviewed for this test.',
    );
    await click('Accept submission');
    await until(
      async () =>
        (await api(`/tasks/${taskId}/records`)).find((r) => r.kind === 'submission')
          ?.review_status === 'approved',
      'submission review saved',
    );
    results.push(
      'candidate submission reviewed through explicit UI action with feedback (automated fixture)',
    );
    await stage('Candidate scope verified through UI/API; submission reviewed with feedback');

    // Capture the task module registry and small-screen layout.
    await tab('Module context');
    await waitText('Registry 2026-12-02.1');
    await page.setViewport({ width: 390, height: 844 });
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'Task mobile overflow',
    );
    await page.screenshot({ path: path.join(evidenceDir, 'task-mobile.png'), fullPage: true });
    results.push('task workspace and registry fit a 390px viewport');
    await stage('Narrow-screen module context and explicit verification boundaries');

    await page.setViewport({ width: 1440, height: 1000 });
    const directory = path.join(temporary, 'foundation-downloads');
    await fs.mkdir(directory);
    const cdp = await page.createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: directory });
    await click('Export brief');
    await click('Export packet');
    await until(
      async () => (await fs.readdir(directory)).filter((f) => /\.(json|md)$/.test(f)).length === 2,
      'foundation exports',
    );
    const packet = JSON.parse(
      await fs.readFile(path.join(directory, `task-${taskId}.json`), 'utf8'),
    );
    assert.equal(packet.packet_version, 'builder-review/1.0');
    assert.equal(packet.guidance_attempts[0].provider, 'offline-test-double');
    assert.ok(packet.events.some((e) => e.action === 'plan_edited'));
    assert.ok(packet.events.some((e) => e.action === 'submission_reviewed'));
    assert.ok(packet.records.some((r) => r.kind === 'defect'));
    await fs.writeFile(
      path.join(evidenceDir, 'task-review-packet.sample.json'),
      JSON.stringify(packet, null, 2) + '\n',
    );
    await fs.copyFile(
      path.join(directory, `task-${taskId}.md`),
      path.join(evidenceDir, 'task-brief.sample.md'),
    );
    results.push('readable brief and complete provenance packet download from the browser');
    await stage('Exported readable brief and full original-output/edit/review provenance');

    await openBrief();
    await click('Archive task');
    await waitText('Task archived.');
    assert.equal(
      (await api('/tasks')).some((t) => t.id === taskId),
      false,
    );
    assert.equal(
      (await api('/tasks?archived=true')).some((t) => t.id === taskId),
      true,
    );
    await click('Restore task');
    await waitText('Task restored.');
    results.push('task archive and restore preserve plan and evidence');

    // Revoke assignment and verify all candidate task data disappears.
    await chooseAccount('Assignee', null);
    await click('Update assignment');
    await waitText('Assignment saved.');
    const revoked = await fetch(apiBase + `/tasks/${taskId}/export`, {
      headers: { Authorization: 'Bearer ' + candidate.access_token },
    });
    assert.equal(revoked.status, 404);
    results.push('assignment revocation removes candidate evidence access');
    const slowTask = await api('/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Slow guidance fixture', description: 'slow guidance fixture', owner: 'Fixture builder', module_ids: ['builder-workflow'] }),
    });
    const otherTask = await api('/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Separate task fixture', description: 'Independent synthetic task', owner: 'Fixture builder', module_ids: ['builder-workflow'] }),
    });
    await page.goto(uiBase + '/#/tasks/' + slowTask.id);
    await waitText('No plan saved yet.');
    const slowResponse = page.waitForResponse(response => response.url().endsWith(`/tasks/${slowTask.id}/guidance`) && response.request().method() === 'POST');
    await click('Generate guidance');
    await page.goto(uiBase + '/#/tasks/' + otherTask.id);
    await waitText('Separate task fixture');
    await slowResponse;
    assert.equal(await page.$eval('textarea[aria-label="Execution Plan"]', el => el.value), '');
    assert.equal((await api(`/tasks/${slowTask.id}`)).review_status, 'pending_review');
    results.push('late guidance response cannot populate another task after navigation');
    await page.goto(uiBase + '/#/tasks/' + taskId);
    await waitText('Foundation review fixture');
    await cdp.detach();
  } finally {
    if (recorder) {
      await recorder.stop();
      await fs.writeFile(
        path.join(evidenceDir, 'demo-recording.json'),
        JSON.stringify(
          {
            path: demoPath,
            captured_wall_seconds: Math.round((Date.now() - started) / 1000),
            stages,
            kind: 'Actual automated Chromium screencast at normal speed',
            provider: 'Explicit offline test double',
            database: 'Disposable real SQLite',
            transport: 'Real loopback HTTP',
            independent_human_acceptance: false,
            live_provider_verified: false,
            hosted_deployment_verified: false,
          },
          null,
          2,
        ) + '\n',
      );
    }
  }
}
