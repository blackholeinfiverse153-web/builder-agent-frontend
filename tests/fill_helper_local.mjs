// OPT-IN browser check of the fill helper (option (e), Stage 1 contract AT-WS4-32) against a LOCAL
// Niyantran web UI at ae0ed40. It runs only with BHIV_LOCAL_NIYANTRAN=1; otherwise it prints a skip
// notice and exits 0. It is not part of `npm run test:browser`. It refuses any non-loopback URL and
// prints no passwords or tokens.
//
// What it checks, in its own Chromium profile, signed in to the local Niyantran as the test developer:
// 1. On /progress?taskId=<task> the helper fills #notes, #achievements and #blockers with the fill
//    code's texts; the percentage slider and the Submit button are untouched and nothing is posted.
// 2. With another task selected (/progress?taskId=<other>) it fills nothing and says why.
// 3. Only with BHIV_FILL_SUBMIT=1 (writes one progress entry to the LOCAL Niyantran): the check sets
//    the slider and clicks "Submit Progress Update" itself, and the stored entry holds the filled text.
//
// Note: Niyantran's client starts its employee-monitoring telemetry after a sign-in; here that is a
// synthetic test account on the local stack only.
//
// Environment:
//   BHIV_LOCAL_NIYANTRAN=1             required to run at all
//   NIYANTRAN_WEB_URL                  the local Niyantran web UI (default http://127.0.0.1:5174)
//   BHIV_FILL_TASK_ID                  the Niyantran task id (24 hex) assigned to the developer (required)
//   BHIV_FILL_TASK_TITLE               that task's title as Niyantran shows it (required)
//   BHIV_FILL_OTHER_TASK_ID            another of the developer's task ids (required)
//   NIYANTRAN_DEV_EMAIL, NIYANTRAN_DEV_PASSWORD  the developer; by default read from
//     NIYANTRAN_CREDENTIALS_FILE (default ../upstream-backend/scripts/niyantran_local/.local/credentials.json)
//   BHIV_FILL_SUBMIT=1                 also submit one progress entry (step 3)
//   BHIV_EVIDENCE_DIR                  results.json and screenshots (default .cache/fill-helper-<time>)
//   BROWSER_EXECUTABLE                 a Chromium executable
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.BHIV_LOCAL_NIYANTRAN !== '1') {
  console.log(
    JSON.stringify({
      result: 'skipped',
      reason: 'Opt-in check: set BHIV_LOCAL_NIYANTRAN=1 to run the fill helper against a local Niyantran web UI.',
    }),
  );
  process.exit(0);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);
function loopbackUrl(raw, name) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} is not a URL.`);
  }
  if (!['http:', 'https:'].includes(url.protocol) || !LOOPBACK.has(url.hostname) || url.username || url.password)
    throw new Error(`${name} must be a loopback http(s) URL without credentials; this check never contacts other hosts.`);
  return url.origin;
}

const web = loopbackUrl(process.env.NIYANTRAN_WEB_URL || 'http://127.0.0.1:5174', 'NIYANTRAN_WEB_URL');
const taskId = process.env.BHIV_FILL_TASK_ID ?? '';
const taskTitle = process.env.BHIV_FILL_TASK_TITLE ?? '';
const otherTaskId = process.env.BHIV_FILL_OTHER_TASK_ID ?? '';
assert.match(taskId, /^[0-9a-f]{24}$/i, 'Set BHIV_FILL_TASK_ID to a Niyantran task id (24 hex) of the developer.');
assert.ok(taskTitle.trim(), 'Set BHIV_FILL_TASK_TITLE to that task’s title.');
assert.match(otherTaskId, /^[0-9a-f]{24}$/i, 'Set BHIV_FILL_OTHER_TASK_ID to another task id of the developer.');
assert.notEqual(otherTaskId, taskId);

async function niyantranCredentials() {
  if (process.env.NIYANTRAN_DEV_EMAIL && process.env.NIYANTRAN_DEV_PASSWORD)
    return { email: process.env.NIYANTRAN_DEV_EMAIL, password: process.env.NIYANTRAN_DEV_PASSWORD };
  const file = path.resolve(
    process.env.NIYANTRAN_CREDENTIALS_FILE || path.join(root, '../upstream-backend/scripts/niyantran_local/.local/credentials.json'),
  );
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  const developer = data?.accounts?.developer;
  assert.ok(developer?.email && developer?.password, `No Niyantran developer account in ${file}.`);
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

/** The helper exactly as Settings publishes it: transpiled from src/components/daily/fillHelper.ts. */
async function helperModule() {
  const { transform } = await import('esbuild');
  const source = await fs.readFile(path.join(root, 'src/components/daily/fillHelper.ts'), 'utf8');
  const { code } = await transform(source, { loader: 'ts', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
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

const helper = await helperModule();
assert.equal(createHash('sha256').update(helper.FILL_HELPER_SOURCE, 'utf8').digest('hex'), helper.FILL_HELPER_SHA256);
const texts = {
  notes: 'Fill helper check: Builder drafted these notes for the local stack.',
  achievements: 'Fill helper check: the three fields were filled by the helper.',
  blockers: 'None',
};
const sha = (value) => createHash('sha256').update(value, 'utf8').digest('hex');
const fillCode = JSON.stringify({
  v: 1,
  kind: 'bhiv-builder-fill',
  origin: web,
  path: '/progress',
  task_id: taskId,
  task_title: taskTitle,
  fields: texts,
  sha256: { notes: sha(texts.notes), achievements: sha(texts.achievements), blockers: sha(texts.blockers) },
});
assert.equal(helper.validateFillCode(JSON.parse(fillCode)).ok, true);

const puppeteer = (await import('puppeteer-core')).default;
const evidenceDir = path.resolve(
  process.env.BHIV_EVIDENCE_DIR || path.join(root, '.cache', `fill-helper-${new Date().toISOString().replace(/[:.]/g, '-')}`),
);
await fs.mkdir(evidenceDir, { recursive: true });
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'bhiv-fill-helper-browser-'));
const checks = [];
let browser;
try {
  browser = await puppeteer.launch({ executablePath: await browserPath(), headless: true, pipe: true, userDataDir: profile });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000 });
  const posted = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') posted.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });

  // Sign in to the local Niyantran web UI as the developer (its own login form).
  const developer = await niyantranCredentials();
  await page.goto(`${web}/login`);
  await page.waitForSelector('#email');
  await page.type('#email', developer.email);
  await page.type('#password', developer.password);
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => undefined), page.click('button[type="submit"]')]);
  await until(() => page.evaluate(() => !!localStorage.getItem('WorkflowToken')), 'Niyantran sign-in');
  checks.push('signed in to the local Niyantran web UI as the test developer');

  const openProgress = async (id) => {
    await page.goto(`${web}/progress?taskId=${id}`);
    await page.waitForSelector('#notes');
    // The page resets the texts while it selects the task; wait until it settled.
    await delay(1500);
  };
  const fields = () =>
    page.evaluate(() => ({
      notes: document.getElementById('notes')?.value ?? null,
      achievements: document.getElementById('achievements')?.value ?? null,
      blockers: document.getElementById('blockers')?.value ?? null,
      slider: document.querySelector('[role="slider"]')?.getAttribute('aria-valuenow') ?? null,
    }));
  const runHelper = async () => {
    await page.evaluate(helper.FILL_HELPER_SOURCE.slice('javascript:'.length));
    await page.waitForSelector('[data-bhiv-fill] textarea');
    await page.type('[data-bhiv-fill] textarea', fillCode);
    const [fill] = await page.$$('xpath/.//*[@data-bhiv-fill]//button[normalize-space(.)="Fill"]');
    await fill.click();
    await until(() => page.evaluate(() => !!document.querySelector('[data-bhiv-fill] [role="status"]')?.textContent), 'helper answered');
    return page.evaluate(() => document.querySelector('[data-bhiv-fill] [role="status"]').textContent);
  };

  // 1. The matching task: the three texts are filled; the slider, Submit and the network are untouched.
  await openProgress(taskId);
  await until(() => page.evaluate((title) => document.body.innerText.includes(title), taskTitle), 'the task is shown');
  const before = await fields();
  const writesBefore = posted.length;
  const message = await runHelper();
  assert.equal(message, 'Filled the three text fields. Check them, choose the percentage and press Submit in Niyantran yourself.');
  const after = await fields();
  assert.deepEqual({ notes: after.notes, achievements: after.achievements, blockers: after.blockers }, texts);
  assert.equal(after.slider, before.slider, 'the slider is untouched');
  assert.equal(posted.length, writesBefore, 'nothing was sent by the helper');
  await page.screenshot({ path: path.join(evidenceDir, 'fill-helper-filled.png'), fullPage: true });
  checks.push('the helper filled #notes, #achievements and #blockers only; slider, Submit and network untouched');

  // 2. Another task selected: nothing is filled.
  await openProgress(otherTaskId);
  const other = await runHelper();
  assert.equal(other, 'Not filled: the task selected on this page is not the task of this fill code. Open the link from Builder.');
  const untouched = await fields();
  assert.notEqual(untouched.notes, texts.notes);
  checks.push('with another task selected the helper filled nothing and said why');

  // 3. Opt-in: submit in Niyantran (the person's own step) and read the stored entry back.
  if (process.env.BHIV_FILL_SUBMIT === '1') {
    await openProgress(taskId);
    assert.ok((await runHelper()).startsWith('Filled'));
    await page.focus('[role="slider"]');
    for (let step = 0; step < 5; step += 1) await page.keyboard.press('ArrowRight');
    const response = page.waitForResponse((reply) => reply.request().method() === 'POST' && new URL(reply.url()).pathname === '/api/progress');
    const [submit] = await page.$$('xpath/.//button[normalize-space(.)="Submit Progress Update"]');
    await submit.click();
    const reply = await response;
    assert.ok(reply.status() < 300, `POST /api/progress answered ${reply.status()}`);
    const stored = JSON.stringify(await reply.json().catch(() => ({})));
    assert.ok(stored.includes(texts.notes), 'the stored entry holds the filled notes');
    checks.push('submitted in Niyantran by the check itself; the stored entry holds the filled text');
  }
  await fs.writeFile(path.join(evidenceDir, 'results.json'), JSON.stringify({ result: 'passed', web, checks, run_at: new Date().toISOString() }, null, 2) + '\n');
  console.log(JSON.stringify({ result: 'passed', checks }, null, 2));
} catch (error) {
  console.error(error.stack || error.message);
  console.error('Completed checks:', checks.join(', '));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await fs.rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
