// Real browser, HTTP, Git inspection, SQLite and workspace writes.
// The model and container runner are explicit contract doubles, not runtime proof.
import assert from 'node:assert/strict';
import path from 'node:path';

export async function runCodingWorkflow({page, click, waitText, textVisible, until, uiBase, apiBase, evidenceDir, results}) {
  const login = async (role) => {
    const response = await fetch(apiBase + '/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email: `coding-${role}-fixture@example.com`, password: 'coding-fixture-password'})});
    assert.equal(response.status, 200);
    const {access_token: token} = await response.json();
    await page.evaluate(value => sessionStorage.setItem('bhiv_auth_token', value), token);
    await page.goto(uiBase + '/#/coding');
    // A hash-only goto keeps the same document, so the app would keep the
    // previously signed-in user. Reload so the session is read for this account.
    await page.reload();
    await waitText('Available capabilities');
    const me = await (await fetch(apiBase + '/auth/me', {headers: {Authorization: `Bearer ${token}`}})).json();
    await waitText(`Your account ID: ${me.id}`);
    return token;
  };
  const field = async (label, value) => {
    await page.evaluate((name, next) => {
      const parent = [...document.querySelectorAll('label')].find(el => el.firstChild?.textContent?.trim() === name);
      const el = parent?.querySelector('input,textarea,select');
      if (!el) throw new Error('Missing field ' + name);
      const prototype = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, next);
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true}));
    }, label, value);
  };
  const selectRun = async (reference) => {
    await until(() => page.evaluate(name => [...document.querySelectorAll('aside button')].some(b => b.querySelector('span')?.textContent === name), reference), 'run list refreshed');
    await page.evaluate(name => [...document.querySelectorAll('aside button')].find(b => b.querySelector('span')?.textContent === name).click(), reference);
    await page.waitForSelector('[aria-label="Selected coding run"]');
  };
  const intake = async (reference, goal) => {
    // Once runs are listed the New run form starts folded; open it.
    await page.evaluate(() => {
      const form = document.querySelector('aside[aria-label="Coding runs"] details');
      if (form && !form.open) form.querySelector('summary').click();
    });
    await field('Manual test reference', reference);
    await field('Approved repository', 'arithmetic');
    await field('Server model profile', 'gemini');
    await field('Assignment', goal);
    await field('Acceptance criteria', 'The unchanged tests verify arithmetic addition.');
    const deadline = new Date(Date.now() + 3600000);
    deadline.setMinutes(deadline.getMinutes() - deadline.getTimezoneOffset());
    await field('Deadline (your local time)', deadline.toISOString().slice(0,16));
    await click('Inspect approved repository');
    // Earlier runs may already show "Repository inspected"; wait for this run itself.
    await until(() => page.evaluate(ref => document.querySelector('[aria-label="Selected coding run"] h2')?.textContent === ref && !document.querySelector('p[role="status"]'), reference), 'inspected run ' + reference);
    await waitText('Repository inspected');
    assert.equal(await selectedTab(), 'coding-tab-plan');
  };
  // The workbench selects the tab holding the newest evidence when a run's status changes.
  const selectedTab = () => page.evaluate(() => document.querySelector('[aria-label="Selected coding run"] [role="tab"][aria-selected="true"]')?.id);
  const currentStep = () => page.evaluate(() => document.querySelector('[aria-label="Run progress"] [aria-current="step"]')?.textContent);
  const planAndRun = async () => {
    await click('Generate implementation plan');
    await waitText('Plan approval required');
    assert.equal(await selectedTab(), 'coding-tab-plan');
    assert.match(await currentStep(), /^Approved/);
    assert.equal(await textVisible('No compiler or test execution has been recorded.'), true);
    assert.equal(await textVisible('Run approved changes and tests'), false);
    assert.equal(await page.evaluate(() => window.codingTextExecuted), undefined);
    await click('Approve this plan and file scope');
    await waitText('Plan approved');
    await click('Run approved changes and tests');
  };

  await page.setViewport({width: 1440, height: 1050});
  const ownerToken = await login('owner');
  await intake('browser:coding-success', 'Fix the arithmetic functions in the three approved source files.');
  await planAndRun();
  await waitText('Tests passed · review required');
  assert.equal(await textVisible('Accept local result'), false);
  assert.equal(await selectedTab(), 'coding-tab-tests');
  assert.equal(await textVisible('typescript.test: passed'), true);
  assert.match(await currentStep(), /^Review/);
  // Full-viewport workbench: panes scroll internally, the document does not.
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'Coding workbench overflows the desktop viewport');
  results.push('coding intake, Git inspection, plan digest approval, isolated file writes and explicit runner-double results');
  results.push('coding plan and source diff remain inert; no execution action before approval; no owner self-review');
  const runs = await (await fetch(apiBase + '/coding/runs', {headers: {Authorization: `Bearer ${ownerToken}`}})).json();
  const success = runs.find(r => r.task_ref === 'browser:coding-success');
  const denied = await fetch(apiBase + `/coding/runs/${success.id}/review`, {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}`}, body: JSON.stringify({expected_revision: success.revision, decision: 'accept', comment: 'Synthetic owner self-review denial fixture'})});
  assert.equal(denied.status, 403);
  await page.screenshot({path: path.join(evidenceDir, 'coding-desktop.png'), fullPage: true});
  // Laptop sizes: no sideways or page scrolling; the run panel is the single scroll container with a
  // sticky tab bar, and a chosen tab shows at least 300px of its content (or all of it).
  for (const [width, height] of [[1280, 720], [1024, 768]]) {
    await page.setViewport({width, height});
    await new Promise(resolve => setTimeout(resolve, 300));
    for (const tab of ['plan', 'tests']) {
      await page.evaluate(id => document.getElementById(`coding-tab-${id}`).click(), tab);
      await new Promise(resolve => setTimeout(resolve, 250));
      const layout = await page.evaluate(() => {
        const box = document.querySelector('[aria-label="Selected coding run"]').getBoundingClientRect();
        const bar = document.querySelector('[data-testid="coding-tab-bar"]').getBoundingClientRect();
        const panel = document.getElementById('coding-tab-panel');
        const body = panel.getBoundingClientRect();
        return {
          docWidth: document.documentElement.scrollWidth, docHeight: document.documentElement.scrollHeight,
          visible: Math.min(box.bottom, body.bottom, innerHeight) - Math.max(bar.bottom, body.top, box.top),
          underBar: bar.bottom - body.top, content: panel.scrollHeight, nested: getComputedStyle(panel).overflowY !== 'visible',
        };
      });
      const where = `Coding ${width}x${height} ${tab} tab`;
      assert.ok(layout.docWidth <= width + 1, `${where}: the page scrolls sideways (${layout.docWidth}px)`);
      assert.ok(layout.docHeight <= height + 1, `${where}: the page scrolls (${layout.docHeight}px)`);
      assert.equal(layout.nested, false, `${where}: the tab body must not be a nested scroller`);
      assert.ok(layout.underBar <= 1, `${where}: content starts under the sticky tab bar`);
      assert.ok(layout.visible >= 300 || layout.visible >= layout.content - 2, `${where}: only ${Math.round(layout.visible)}px of tab content visible`);
    }
  }
  await page.setViewport({width: 1440, height: 1050});
  await click('Files');
  await page.waitForSelector('[aria-label="Run file scope"]');
  const scope = await page.evaluate(() => [...document.querySelectorAll('[aria-label="Run file scope"] li[data-path]')].map(li => [li.dataset.path, li.dataset.changed === 'true']));
  assert.deepEqual(scope.filter(([, changed]) => changed).map(([name]) => name).sort(), ['calculator.js', 'calculator.py', 'calculator.ts']);
  assert.ok(scope.some(([name, changed]) => name === 'tests/test_calculator.py' && !changed), 'Files tab lists the read-only test files');
  // Deep link (used by the task page's coding runs): /coding?run=<id> selects that run after load.
  await page.goto(`${uiBase}/?deep-link=1#/coding?run=${encodeURIComponent(success.id)}`);
  await until(() => page.evaluate(ref => document.querySelector('[aria-label="Selected coding run"] h2')?.textContent === ref, 'browser:coding-success'), 'deep link selects the run');
  results.push('coding at 1280x720 and 1024x768: no sideways or page scroll, sticky tab bar, at least 300px of tab content; Files tab scope tree; /coding?run=<id> deep link');
  await page.setViewport({width: 390, height: 844});
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Coding mobile overflow');
  await page.screenshot({path: path.join(evidenceDir, 'coding-mobile.png'), fullPage: true});
  await click('Evidence');
  await waitText('Proposed TANTRA mapping - not sent');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Coding evidence tab mobile overflow');
  results.push('coding desktop workbench fills the viewport; 390px mobile layout has no horizontal overflow');
  await page.setViewport({width: 1440, height: 1050});

  await login('reviewer');
  await selectRun('browser:coding-success');
  await waitText('Reviewer decision');
  await field('Review feedback', 'Synthetic automated distinct-account review; not independent human acceptance.');
  await click('Accept local result');
  await waitText('Accepted in local review');
  assert.equal(await textVisible('BHIV validation pending'), true);
  results.push('distinct reviewer local acceptance retains external validation and PMC boundary');

  await login('owner');
  await intake('browser:coding-failure', 'Create the intentional failure fixture for the offline browser contract test.');
  await planAndRun();
  await waitText('Tests failed');
  assert.equal(await textVisible('python.test: failed · exit code 1'), true);
  await login('reviewer');
  await selectRun('browser:coding-failure');
  await field('Review feedback', 'Synthetic failed test requires a revised implementation.');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Accept local result').disabled), true);
  await click('Request revision');
  await waitText('Revision requested');
  await login('owner');
  await selectRun('browser:coding-failure');
  await field('Revised assignment', 'Correct the addition functions and preserve the original test cases.');
  await click('Create a new reviewed attempt');
  await waitText('Repository inspected');
  await waitText('attempt 2');
  results.push('failed exit/log display, acceptance denied, reviewer revision and linked second attempt');

  await intake('browser:coding-outage', 'Handle the provider outage fixture without modifying source.');
  await click('Generate implementation plan');
  await waitText('Offline browser fixture: provider unavailable');
  // A run's error stays with that run: another run never shows it.
  const selected = ref => until(() => page.evaluate(name => document.querySelector('[aria-label="Selected coding run"] h2')?.textContent === name && !document.body.innerText.includes('Reloading run…'), ref), 'selected ' + ref);
  await selectRun('browser:coding-success');
  await selected('browser:coding-success');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('[aria-label="Selected coding run"] [role="alert"]')].some(el => el.textContent.includes('provider unavailable'))), false, 'another run shows the outage error');
  await selectRun('browser:coding-outage');
  await selected('browser:coding-outage');
  await waitText('Offline browser fixture: provider unavailable');
  results.push('a run action error stays on its own run after selecting another run');
  await click('Cancel and revoke run');
  await waitText('Cancelled');
  results.push('provider outage and cancellation surface confirmed state without claiming execution');
}
