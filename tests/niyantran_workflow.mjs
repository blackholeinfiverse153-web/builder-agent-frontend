// OPT-IN browser check of the Builder <-> LOCAL Niyantran workflow (Phase B, 9 December 2026).
//
// It runs only with BHIV_LOCAL_NIYANTRAN=1; otherwise it prints a skip notice and exits 0.
// It is NOT part of `npm run test:browser` (tests/browser_smoke.mjs keeps its offline fixture
// server). Everything it touches is local: it refuses any non-loopback URL and never contacts
// a deployed BHIV service. It prints no passwords or tokens.
//
// Prerequisites (see docs/NIYANTRAN_UI.md):
// 1. The local Niyantran stack with the Parikshak stand-in, seeded
//    (upstream-backend/scripts/niyantran_local/start_local_niyantran.ps1).
// 2. A Builder API on loopback with NIYANTRAN_MODE=local_test_account, NIYANTRAN_BASE_URL,
//    NIYANTRAN_WEB_URL and NIYANTRAN_TOKEN_KEY set as process environment (not in .env).
// 3. This frontend served on loopback (npm run dev -- --host 127.0.0.1, or a built dist).
// 4. A Builder account for the demo developer.
//
// Environment:
//   BHIV_LOCAL_NIYANTRAN=1                 required to run at all
//   BHIV_UI_URL      (default http://127.0.0.1:5173)
//   BHIV_API_URL     (default http://127.0.0.1:8000/api/v1)
//   BHIV_BUILDER_EMAIL, BHIV_BUILDER_PASSWORD   the Builder demo developer (required)
//   NIYANTRAN_DEV_EMAIL, NIYANTRAN_DEV_PASSWORD the Niyantran developer; by default read from
//     NIYANTRAN_CREDENTIALS_FILE (default ../upstream-backend/scripts/niyantran_local/.local/credentials.json)
//   BHIV_NIYANTRAN_POST_PROGRESS=1   also post one progress note (writes to the local Niyantran);
//     first it checks that a quick double Enter in the progress form only opens the preview
//     (if that ever regressed, the check would post the note and then fail)
//   BHIV_NIYANTRAN_SUBMIT_TASK=<id>  also submit that Builder task (it needs an accepted coding
//     run) and wait up to 2 minutes for the Parikshak stand-in's verdict
//   BHIV_EVIDENCE_DIR                where results.json and screenshots go (default .cache/niyantran-<time>)
//   BROWSER_EXECUTABLE               a Chromium executable
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { doubleEnterSendsNothing, linkClearsPassword } from './niyantran_checks.mjs';

const STAND_IN_LABEL = 'local Parikshak stand-in — not an independent review';
const LINK_WARNING =
  'Local test accounts only — your password is sent once to the local Niyantran by the Builder server and never stored';

if (process.env.BHIV_LOCAL_NIYANTRAN !== '1') {
  console.log(
    JSON.stringify({
      result: 'skipped',
      reason: 'Opt-in check: set BHIV_LOCAL_NIYANTRAN=1 to run it against a local Niyantran stack.',
    }),
  );
  process.exit(0);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** A loopback http(s) URL without credentials, or an error: this check never leaves the machine. */
function loopbackUrl(raw, name) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} is not a URL.`);
  }
  if (!['http:', 'https:'].includes(url.protocol) || !LOOPBACK.has(url.hostname) || url.username || url.password)
    throw new Error(`${name} must be a loopback http(s) URL without credentials; this check never contacts other hosts.`);
  return url.href.replace(/\/+$/, '');
}

const uiBase = loopbackUrl(process.env.BHIV_UI_URL || 'http://127.0.0.1:5173', 'BHIV_UI_URL');
const apiBase = loopbackUrl(process.env.BHIV_API_URL || 'http://127.0.0.1:8000/api/v1', 'BHIV_API_URL');
const builder = { email: process.env.BHIV_BUILDER_EMAIL, password: process.env.BHIV_BUILDER_PASSWORD };
assert.ok(builder.email && builder.password, 'Set BHIV_BUILDER_EMAIL and BHIV_BUILDER_PASSWORD (the Builder demo developer).');

async function niyantranCredentials() {
  if (process.env.NIYANTRAN_DEV_EMAIL && process.env.NIYANTRAN_DEV_PASSWORD)
    return { email: process.env.NIYANTRAN_DEV_EMAIL, password: process.env.NIYANTRAN_DEV_PASSWORD };
  const file = path.resolve(
    process.env.NIYANTRAN_CREDENTIALS_FILE ||
      path.join(root, '../upstream-backend/scripts/niyantran_local/.local/credentials.json'),
  );
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  const developer = data?.accounts?.developer;
  assert.ok(developer?.email && developer?.password, `No Niyantran developer account in ${file}.`);
  if (data.niyantran_api) loopbackUrl(data.niyantran_api, 'niyantran_api in the credentials file');
  return { email: developer.email, password: developer.password };
}

async function browserPath() {
  const candidates = [
    process.env.BROWSER_EXECUTABLE,
    process.env.LOCALAPPDATA &&
      path.join(process.env.LOCALAPPDATA, 'ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe'),
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/chromium',
  ];
  for (const candidate of candidates.filter(Boolean)) if (await fs.stat(candidate).catch(() => null)) return candidate;
  throw new Error('Set BROWSER_EXECUTABLE to an installed Chromium executable.');
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(test, label, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await test()) return;
    await delay(150);
  }
  throw new Error(`Timed out: ${label}`);
}

const puppeteer = (await import('puppeteer-core')).default;
const evidenceDir = path.resolve(
  process.env.BHIV_EVIDENCE_DIR || path.join(root, '.cache', `niyantran-${new Date().toISOString().replace(/[:.]/g, '-')}`),
);
await fs.mkdir(evidenceDir, { recursive: true });
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'bhiv-niyantran-browser-'));
const downloads = path.join(evidenceDir, 'downloads');
await fs.mkdir(downloads, { recursive: true });
const checks = [];
const observed = { ui: uiBase, api: apiBase };
let browser;
let page;

try {
  const login = await fetch(apiBase + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(builder),
  });
  assert.equal(login.status, 200, `Builder login failed with HTTP ${login.status}`);
  const token = (await login.json()).access_token;
  const status = await fetch(apiBase + '/integrations/niyantran/status', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(status.status, 200, `GET /integrations/niyantran/status answered ${status.status}`);
  const integration = await status.json();
  assert.equal(integration.mode, 'local_test_account', 'The Builder API runs with NIYANTRAN_MODE=off; start it with local_test_account.');
  if (integration.base_url) loopbackUrl(integration.base_url, 'The Builder API NIYANTRAN_BASE_URL');
  checks.push('Builder API answers with the local Niyantran integration on (loopback base URL)');

  browser = await puppeteer.launch({
    executablePath: await browserPath(),
    headless: true,
    pipe: true,
    userDataDir: profile,
    args: process.env.BROWSER_NO_SANDBOX === '1' ? ['--no-sandbox'] : [],
  });
  page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.evaluateOnNewDocument((base) => localStorage.setItem('BHIV_API_URL', base), apiBase);
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });

  const bodyText = () => page.evaluate(() => document.body.innerText);
  const waitText = (value, timeout) => until(async () => (await bodyText()).includes(value), value, timeout);
  const exists = (selector) => page.evaluate((s) => !!document.querySelector(s), selector);
  const buttonState = (label, scope = 'body') =>
    page.evaluate(
      (text, within) => {
        const button = [...(document.querySelector(within)?.querySelectorAll('button') ?? [])].find(
          (b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text,
        );
        return button ? (button.disabled ? 'disabled' : 'enabled') : 'missing';
      },
      label,
      scope,
    );
  const press = async (label, scope = 'body', timeout = 20000) => {
    await until(async () => (await buttonState(label, scope)) === 'enabled', 'button ready: ' + label, timeout);
    await page.evaluate(
      (text, within) => {
        [...document.querySelector(within).querySelectorAll('button')]
          .find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text)
          .click();
      },
      label,
      scope,
    );
  };
  // React-controlled fields: native setter, then the event React listens to.
  const fill = (labelStart, value, scope = 'body') =>
    page.evaluate(
      (name, next, within) => {
        const label = [...document.querySelector(within).querySelectorAll('label')].find((item) =>
          item.textContent.trim().startsWith(name),
        );
        const el = label?.querySelector('input,textarea,select');
        if (!el) throw new Error('Missing field: ' + name);
        const prototype =
          el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, String(next));
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      },
      labelStart,
      value,
      scope,
    );
  let views = 0;
  const open = async (route, ready) => {
    await page.evaluate((value) => sessionStorage.setItem('bhiv_auth_token', value), token);
    await page.goto(`${uiBase}/?view=${++views}#${route}`);
    await waitText(ready);
  };
  await page.goto(`${uiBase}/#/login`);

  // ---------------------------------------------------------------- Settings → Connected accounts
  await open('/settings', 'Connected accounts');
  await until(
    () => exists('[data-testid="niyantran-linked-account"], form[aria-label="Link a Niyantran account"]'),
    'Niyantran connection state',
  );
  if (await exists('form[aria-label="Link a Niyantran account"]')) {
    assert.ok((await bodyText()).includes(LINK_WARNING), 'The local-test-accounts warning is shown above the link form');
    const account = await niyantranCredentials();
    await fill('Niyantran email', account.email);
    await fill('Niyantran password', account.password);
    const label = (await buttonState('Link Niyantran account again')) === 'missing' ? 'Link Niyantran account' : 'Link Niyantran account again';
    await until(async () => (await buttonState(label)) === 'enabled', 'button ready: ' + label);
    // Checked while the request is in flight: after linking, the form (and the field) is gone.
    await linkClearsPassword(page, label);
    await waitText('Linked as', 30000);
    checks.push('linked the Niyantran developer account in Settings (password field emptied as the request was sent)');
  } else checks.push('Niyantran account already linked in Settings');
  await until(() => exists('[data-testid="niyantran-linked-account"]'), 'linked account shown');
  observed.linked_account =
    (await page.$eval('[data-testid="niyantran-linked-account"]', (el) => el.innerText))
      .split('\n')
      .find((line) => line.includes('@')) ?? null;
  await page.screenshot({ path: path.join(evidenceDir, 'settings-connected-accounts.png'), fullPage: true });

  // ---------------------------------------------------------------- Tasks → Import from Niyantran
  await open('/tasks', 'Make the work reviewable.');
  await press('Import from Niyantran');
  await until(() => exists('#niyantran-import'), 'import dialog');
  await until(
    async () =>
      (await exists('#niyantran-import ul[aria-label="Your Niyantran tasks"]')) ||
      (await bodyText()).includes('No Niyantran tasks are assigned') ||
      (await bodyText()).includes('could not load'),
    'my Niyantran tasks',
    45000,
  );
  assert.ok(await exists('#niyantran-import ul[aria-label="Your Niyantran tasks"]'), 'The linked account lists its Niyantran tasks');
  await page.screenshot({ path: path.join(evidenceDir, 'import-list.png') });
  const importLabel = await page.evaluate(
    () =>
      [...document.querySelectorAll('#niyantran-import button[aria-label^="Import "]')].find((b) => !b.disabled)?.getAttribute('aria-label') ?? null,
  );
  let taskId;
  if (importLabel) {
    observed.imported = importLabel;
    await press(importLabel, '#niyantran-import');
    await until(() => exists('#niyantran-import form[aria-label^="Import "]'), 'import form');
    await until(() => exists('#niyantran-import input[type="checkbox"]'), 'module registry', 30000);
    await page.evaluate(() => document.querySelector('#niyantran-import input[type="checkbox"]').click());
    await press('Import task', '#niyantran-import');
    await until(async () => /#\/tasks\/[^/]+$/.test(page.url()) && (await exists('[data-testid="niyantran-panel"]')), 'imported task page', 45000);
    taskId = decodeURIComponent(page.url().split('#/tasks/')[1]);
    checks.push('imported a Niyantran task with a registry module and landed on the new Builder task');
  } else {
    const href = await page.evaluate(() => document.querySelector('#niyantran-import a[href*="/tasks/"]')?.getAttribute('href') ?? null);
    assert.ok(href, 'Either an importable task or an already imported one is listed');
    taskId = decodeURIComponent(href.split('/tasks/')[1]);
    await open(`/tasks/${encodeURIComponent(taskId)}`, 'Niyantran');
    checks.push('every listed Niyantran task was already imported; opened the existing Builder task');
  }
  observed.builder_task_id = taskId;

  // ---------------------------------------------------------------- TaskDetail → Niyantran panel
  await until(() => exists('[data-testid="niyantran-facts"]'), 'Niyantran facts', 45000);
  await press('Refresh status');
  await until(async () => (await buttonState('Refresh status')) === 'enabled', 'refresh finished', 45000);
  observed.panel = await page.$eval('[data-testid="niyantran-facts"]', (el) => el.innerText);
  assert.ok(observed.panel.includes('Niyantran ID'), 'The panel shows the Niyantran ID');
  checks.push('the Niyantran panel shows the ID, the last observed status and refreshes');
  await page.screenshot({ path: path.join(evidenceDir, 'task-niyantran-panel.png'), fullPage: true });

  if (process.env.BHIV_NIYANTRAN_POST_PROGRESS === '1') {
    const form = 'form[aria-label="Progress note for Niyantran"]';
    await press('Post progress note');
    await until(() => exists(form), 'progress form');
    await fill('Progress (', 30, form);
    await fill('Notes', 'Imported into BHIV Builder; plan and coding run in progress (local demo).', form);
    await fill('Achievements', 'Task imported and module context selected.', form);
    // Nothing is sent without Confirm: a quick double Enter only opens the preview.
    observed.double_enter = await doubleEnterSendsNothing(page, { form });
    checks.push('a quick double Enter in the progress form opened the preview with focus on it and sent nothing');
    await press('Back to edit', '#niyantran-progress-preview');
    await until(async () => !(await exists('#niyantran-progress-preview')), 'progress preview closed');
    await press('Preview progress note', form);
    await until(() => exists('#niyantran-progress-preview'), 'progress preview');
    assert.ok((await page.$eval('#niyantran-progress-preview', (el) => el.innerText)).includes('30%'));
    await press('Confirm and post', '#niyantran-progress-preview');
    await waitText('Progress note posted to Niyantran', 45000);
    checks.push('posted a progress note after its preview and confirmation');
  }

  // ---------------------------------------------------------------- BIQOS status snapshot
  await press('Status snapshot (proposed BIQOS contract)');
  await until(async () => (await fs.readdir(downloads)).some((name) => name.startsWith('status-snapshot-') && name.endsWith('.json')), 'snapshot download');
  const snapshotFile = (await fs.readdir(downloads)).find((name) => name.startsWith('status-snapshot-') && name.endsWith('.json'));
  const snapshot = JSON.parse(await fs.readFile(path.join(downloads, snapshotFile), 'utf8'));
  assert.equal(snapshot.schema_version, 'builder-status-snapshot/0.1-proposed');
  assert.ok(typeof snapshot.sha256 === 'string' && snapshot.sha256.length === 64, 'The snapshot carries a sha256');
  checks.push('downloaded the proposed BIQOS status snapshot (read-only, not sent)');

  // ---------------------------------------------------------------- optional submission
  const submitTask = process.env.BHIV_NIYANTRAN_SUBMIT_TASK;
  if (submitTask) {
    await open(`/tasks/${encodeURIComponent(submitTask)}`, 'Niyantran');
    await until(() => exists('[data-testid="niyantran-facts"]'), 'Niyantran facts', 45000);
    const label = (await buttonState('Resubmit to Niyantran')) === 'missing' ? 'Submit to Niyantran for review' : 'Resubmit to Niyantran';
    if ((await buttonState(label)) !== 'enabled') {
      const reasons = await page.evaluate(() => [...document.querySelectorAll('#niyantran-submit-blockers li')].map((li) => li.textContent));
      throw new Error(`${label} is unavailable: ${reasons.join(' | ') || 'no reason shown'}`);
    }
    await press(label);
    await until(() => exists('#niyantran-submission-preview'), 'submission preview', 45000);
    const notes = await page.$eval('#niyantran-submission-preview pre[aria-label="Submission notes"]', (el) => el.textContent);
    assert.ok(notes.includes('REVIEW_PACKET:') && notes.includes('CODE_PACKET:'), 'The previewed notes carry both packet sections');
    await page.screenshot({ path: path.join(evidenceDir, 'submission-preview.png') });
    await press(label === 'Resubmit to Niyantran' ? 'Confirm and resubmit' : 'Confirm and submit', '#niyantran-submission-preview', 45000);
    await until(
      async () => {
        const text = await page.$eval('[data-testid="niyantran-polling"]', (el) => el.innerText).catch(() => '');
        return text.includes('Niyantran finished the review.') || text.includes('No final review result') || text.includes('Automatic checking stopped');
      },
      'Parikshak result (polling every 3 s, up to 2 minutes)',
      135000,
    );
    observed.verdict = await page.$eval('[data-testid="niyantran-verdict"]', (el) => el.innerText);
    const panel = await page.$eval('[data-testid="niyantran-panel"]', (el) => el.innerText);
    if (/stand-in/i.test(panel)) assert.ok(panel.includes(STAND_IN_LABEL), 'A stand-in verdict is labelled as not an independent review');
    checks.push(`submitted after previewing the exact notes; polling ended with: ${observed.verdict}`);
    await page.screenshot({ path: path.join(evidenceDir, 'submission-result.png'), fullPage: true });
  }

  assert.deepEqual(errors, [], 'No browser page errors');
  checks.push('no browser page errors');
  const result = {
    result: 'passed',
    run_at: new Date().toISOString(),
    checks,
    observed,
    scope: 'local only: loopback Builder UI/API and local Niyantran; Parikshak is the local stand-in when the stack runs it',
  };
  await fs.writeFile(path.join(evidenceDir, 'results.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  if (page) {
    await page.screenshot({ path: path.join(evidenceDir, 'failure.png'), fullPage: true }).catch(() => {});
    await fs.writeFile(path.join(evidenceDir, 'failure.txt'), await page.$eval('body', (el) => el.innerText).catch(() => '')).catch(() => {});
  }
  console.error(error.stack || error.message);
  console.error('Completed checks:', checks.join(', '));
  console.error('Evidence:', evidenceDir);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
}
