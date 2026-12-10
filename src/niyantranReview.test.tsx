// Regression tests for the final review of the Niyantran UI (9 December 2026, findings F1–F7).
// Each test states the fixed behaviour; on the code before the fixes each one fails.
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { ApiError, clearAuthToken, setApiBaseUrl } from './services/api';
import {
  IN_FLIGHT_LIMIT_MS,
  LASTING_NOT_LIVE_REASONS,
  NiyantranNotLive,
  STAND_IN_LABEL,
  definiteAnswer,
  niyantranApi,
  progressKeyEnds,
  normalizeMyTasks,
  normalizePreview,
  normalizeTaskStatus,
  progressRequest,
  reviewFinished,
  startStatusPolling,
  verdictPhrase,
  verdictSummary,
  writeOutcomeUncertain,
  writeRetryAdvice,
} from './services/niyantran';
import {
  NOTES_DIGEST_LABEL,
  NiyantranPanelView,
  ProgressPreviewDialog,
  SubmissionPreviewDialog,
  writeFailureText,
  type NiyantranPanelViewProps,
} from './components/niyantran/NiyantranPanel';
import { MyTasksList, submissionFacts } from './components/niyantran/ImportFromNiyantran';
import { Button } from './components/common/Button';
import {
  Modal,
  canTakeFocus,
  inertSiblings,
  initialFocusTarget,
  preventRepeatedEnter,
  returnFocusTarget,
} from './components/common/Modal';
import type { NiyantranMyTask } from './types/niyantran';

const base = 'http://fixture.invalid/api/v1';
beforeEach(() => setApiBaseUrl(base));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  clearAuthToken();
  setApiBaseUrl('');
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const text = (html: string) => html.replace(/<!-- -->/g, '');
type Tree = ReactElement<Record<string, unknown> & { children?: ReactNode }>;
function elements(node: ReactNode): Tree[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as Tree;
  return [element, ...elements(element.props.children)];
}
const label = (element: Tree) =>
  ([] as unknown[]).concat(element.props.children).filter((c) => typeof c === 'string').join('');
const findButton = (tree: ReactNode, name: string) =>
  elements(tree).find((element) => (element.type === Button || element.type === 'button') && label(element).includes(name));

// Shapes of the B2 status route (app/api/routes/niyantran.py status_view / observe).
const observation = (overrides: Record<string, unknown> = {}) => ({
  schema: 'niyantran-observation/1',
  fetched_at: '2026-12-09T09:30:05Z',
  external_id: '6b190cd6f6509e5e910625d1',
  display_id: 'T-TSK-MXFUL7NF-BKQT',
  task_status: 'In Progress',
  progress: 40,
  submission: null,
  parikshak: { state: 'not_submitted', verdict: null, score: null, standin: false, label: null },
  ...overrides,
});
const statusView = (obs: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  builder_task_id: 'task-1',
  external_ref: 'niyantran:T-TSK-MXFUL7NF-BKQT',
  external_id: obs.external_id,
  display_id: obs.display_id,
  web_link: 'http://127.0.0.1:5174/tasks/6b190cd6f6509e5e910625d1',
  live: true,
  reason: null,
  message: null,
  observation: obs,
  submission_ready: null,
  last_action: null,
  ...extra,
});
const standInReview = (verdict: string, score: number, state: string) => ({
  state,
  verdict,
  score,
  summary: 'LOCAL PARIKSHAK STAND-IN - not an independent review. Deterministic packet checks.',
  reviewed_at: '2026-12-09T08:00:05Z',
  decided_by: 'parikshak',
  standin: true,
  label: STAND_IN_LABEL,
});
// The stored observation from before a resubmission: Rejected by the stand-in at 08:00.
const rejectedEarlier = observation({
  fetched_at: '2026-12-09T08:00:10Z',
  submission: { id: 'sub-1', status: 'Rejected', created_at: '2026-12-09T08:00:00Z', resubmitted_at: null },
  parikshak: standInReview('PARTIAL', 62, 'revisions_requested'),
});
const RESUBMITTED_AT = Date.parse('2026-12-09T09:30:00Z');

// ---------------------------------------------------------------- F1

describe('F1: a failed write tells the truth about the request key', () => {
  const progress = progressRequest({ progress_percentage: 30, notes: 'Plan approved.', achievements: 'Imported.', blockers: 'None' });
  let actor = 0;
  /** Two identical progress notes; the first gets `first` as its answer. Returns both keys. */
  async function sendTwice(first: () => Promise<Response>) {
    const keys: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        keys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
        return keys.length === 1 ? first() : json(200, { action: { action: 'progress_note', status: 'sent' }, replayed: true });
      }),
    );
    const who = `review-f1-${(actor += 1)}`;
    const error = await niyantranApi.postProgress(who, 'task-1', progress).catch((failure: unknown) => failure);
    await niyantranApi.postProgress(who, 'task-1', progress).catch(() => undefined);
    return { keys, error, sameKey: keys[0] === keys[1] };
  }
  const failureText = (error: unknown) => writeFailureText('Progress note not posted', error, 'Progress note not confirmed');

  it('niyantran_unreachable with an unknown outcome keeps the key, so a retry cannot post twice', async () => {
    // The backend's answer when Niyantran did not confirm the write (it keeps the attempt
    // pending under this key and says the outcome is unknown).
    const detail =
      'Niyantran did not confirm the progress note, so its outcome is unknown. Builder keeps it marked as in progress and will not send it again under the same Idempotency-Key: refresh the Niyantran status before sending anything again.';
    for (const body of [
      { detail, code: 'niyantran_unreachable', outcome_unknown: true },
      { detail, code: 'niyantran_unreachable' }, // an older server without the flag: stay safe
    ]) {
      const { error, sameKey } = await sendTwice(async () => json(503, body));
      expect(sameKey).toBe(true);
      expect(definiteAnswer(error)).toBe(false);
      const message = failureText(error);
      expect(message.startsWith(`Progress note not confirmed: ${detail}`)).toBe(true);
      expect(message).toContain('(a retry reuses the same request key)');
      expect(message).not.toContain('a retry from here is sent as a new request');
    }
    // When the server says that no request reached Niyantran, the failure is plain.
    const refused = new ApiError(503, 'x', {
      detail: 'The local Niyantran could not be reached at the configured address.',
      code: 'niyantran_unreachable',
      outcome_unknown: false,
    });
    expect(failureText(refused)).toBe('Progress note not posted: The local Niyantran could not be reached at the configured address.');
  });

  it('niyantran_outcome_unrecorded: sent but not recorded, so the key is kept and the outcome is uncertain', async () => {
    const detail =
      'Builder sent the progress note to Niyantran but could not record the outcome, so it stays marked as in progress. Niyantran may already have it: refresh the Niyantran status before sending anything again.';
    const { error, sameKey } = await sendTwice(async () => json(503, { detail, code: 'niyantran_outcome_unrecorded' }));
    expect(sameKey).toBe(true);
    const message = failureText(error);
    expect(message.startsWith(`Progress note not confirmed: ${detail}`)).toBe(true);
    expect(message).toContain('(a retry reuses the same request key)');
  });

  it('request_in_progress (409): outcome unknown, the key is kept and the text says so', async () => {
    const { error, sameKey } = await sendTwice(async () =>
      json(409, { detail: 'This request is still being processed.', code: 'request_in_progress' }),
    );
    expect(sameKey).toBe(true);
    expect(writeOutcomeUncertain(error)).toBe(true);
    expect(definiteAnswer(error)).toBe(false);
    const message = failureText(error);
    expect(message).toContain('Progress note not confirmed: This request is still being processed.');
    expect(message).toContain('The outcome is not known yet: refresh the status before trying again.');
    expect(message).toContain('A retry reuses the same request key, so it is not sent twice.');
  });

  it('storage_unavailable: nothing was sent; the key is kept for the retry and the failure is plain', async () => {
    const detail = 'Builder could not record the request, so nothing was sent to Niyantran. Try again shortly.';
    const { error, sameKey } = await sendTwice(async () => json(503, { detail, code: 'storage_unavailable' }));
    expect(sameKey).toBe(true);
    expect(failureText(error)).toBe(`Progress note not posted: ${detail}`);
  });

  it('a lost answer keeps the key and says so; a definite refusal drops it and adds nothing', async () => {
    const lost = await sendTwice(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(lost.sameKey).toBe(true);
    expect(failureText(lost.error)).toContain('(a retry reuses the same request key)');
    const refused = await sendTwice(async () =>
      json(409, { detail: 'The Niyantran task is Completed; Builder does not post progress now.', code: 'niyantran_progress_closed' }),
    );
    expect(refused.sameKey).toBe(false);
    expect(failureText(refused.error)).toBe(
      'Progress note not posted: The Niyantran task is Completed; Builder does not post progress now.',
    );
    expect(writeRetryAdvice(refused.error)).toBe('');
  });

  it('Stage 1 F-02: any answer flagged outcome_unknown is uncertain, whatever its code', () => {
    // A Niyantran 5xx on a progress note: the server answers niyantran_error with the flag.
    const unconfirmed = new ApiError(502, 'x', { detail: 'Niyantran did not confirm the progress note, so its outcome is unknown.', code: 'niyantran_error', outcome_unknown: true });
    expect(writeOutcomeUncertain(unconfirmed)).toBe(true);
    expect(failureText(unconfirmed).startsWith('Progress note not confirmed: ')).toBe(true);
    // The server answered deliberately, so this key is done; the advice says the retry is new.
    expect(definiteAnswer(unconfirmed)).toBe(true);
    expect(writeRetryAdvice(unconfirmed)).toContain('a retry from here is sent as a new request');
    // Without the flag the same code stays a plain failure.
    expect(writeOutcomeUncertain(new ApiError(502, 'x', { detail: 'x', code: 'niyantran_error' }))).toBe(false);
    expect(writeOutcomeUncertain(new ApiError(409, 'x', { detail: 'x', code: 'progress_reconcile_failed', outcome_unknown: true }))).toBe(true);
  });

  it('Stage 1 F-04: a progress note held as outcome-unknown gets a new key once its last send is two minutes old', async () => {
    const inProgress = () => json(409, { detail: 'A request with this Idempotency-Key is still in progress.', code: 'request_in_progress' });
    expect(IN_FLIGHT_LIMIT_MS).toBe(120000);
    expect(progressKeyEnds(new ApiError(409, 'x', { code: 'request_in_progress' }), 1000, 1000 + IN_FLIGHT_LIMIT_MS + 1)).toBe(true);
    expect(progressKeyEnds(new ApiError(409, 'x', { code: 'request_in_progress' }), 1000, 1000 + IN_FLIGHT_LIMIT_MS)).toBe(false);
    expect(progressKeyEnds(new ApiError(409, 'x', { code: 'request_in_progress' }), undefined, 10 ** 12)).toBe(false);
    expect(progressKeyEnds(new ApiError(409, 'x', { code: 'request_key_conflict' }), 1000, 10 ** 12)).toBe(false);

    let now = Date.parse('2026-12-10T09:00:00Z');
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
    const keys: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        keys.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
        return keys.length < 4 ? inProgress() : json(200, { action: { action: 'progress_note', status: 'sent' }, replayed: false });
      }),
    );
    const who = `review-f04-${(actor += 1)}`;
    // 1: the server holds this key without an outcome (the attempt may still be in flight): kept.
    await niyantranApi.postProgress(who, 'task-1', progress).catch(() => undefined);
    // 2: a quick retry reuses the key and is answered from the record again: still kept, because
    // its previous send was moments ago.
    now += 30000;
    await niyantranApi.postProgress(who, 'task-1', progress).catch(() => undefined);
    expect(keys[1]).toBe(keys[0]);
    // 3: more than two minutes after the last send, the attempt cannot be in flight any more: this
    // answer ends the key.
    now += IN_FLIGHT_LIMIT_MS + 1000;
    await niyantranApi.postProgress(who, 'task-1', progress).catch(() => undefined);
    expect(keys[2]).toBe(keys[0]);
    // 4: the same note now goes under a new key, which the server reconciles against Niyantran.
    now += 1000;
    await niyantranApi.postProgress(who, 'task-1', progress);
    expect(keys[3]).not.toBe(keys[0]);
    // Submissions keep their key on request_in_progress whatever its age (no reconcile there).
    expect(definiteAnswer(new ApiError(409, 'x', { code: 'request_in_progress' }))).toBe(false);
  });

  it('every uncertain answer either keeps the key or says that a retry is new', () => {
    const answers = [
      new ApiError(0, 'Network failure.'),
      new ApiError(502, 'Bad Gateway', { detail: 'Bad Gateway' }),
      new ApiError(503, 'x', { detail: 'x', code: 'niyantran_unreachable' }),
      new ApiError(409, 'x', { detail: 'x', code: 'request_in_progress' }),
      new ApiError(503, 'x', { detail: 'x', code: 'niyantran_outcome_unrecorded' }),
    ];
    for (const answer of answers) {
      expect(writeOutcomeUncertain(answer)).toBe(true);
      const advice = writeRetryAdvice(answer);
      expect(advice.includes('reuses the same request key')).toBe(!definiteAnswer(answer));
      expect(advice.includes('a retry from here is sent as a new request')).toBe(definiteAnswer(answer));
    }
  });
});

// ---------------------------------------------------------------- F2

describe('F2: polling accepts only a live, newer observation as the final result', () => {
  const stored = normalizeTaskStatus(
    statusView(rejectedEarlier, { live: false, reason: 'niyantran_unreachable', message: 'Niyantran did not answer in time.' }),
  );

  it('a stored (not live) observation is never final', () => {
    expect(stored.live).toBe(false);
    expect(reviewFinished(stored)).toBe(false);
    expect(reviewFinished(stored, RESUBMITTED_AT, 'resubmission')).toBe(false);
  });

  it('a live Rejected is final only once it is newer than the resubmission and shows it', () => {
    const liveButOld = normalizeTaskStatus(statusView(rejectedEarlier));
    // Observed before the resubmission was sent.
    expect(reviewFinished(liveButOld, RESUBMITTED_AT, 'resubmission')).toBe(false);
    // Observed after it, but Niyantran does not show this resubmission yet.
    const notShown = normalizeTaskStatus(statusView({ ...rejectedEarlier, fetched_at: '2026-12-09T09:30:09Z' }));
    expect(reviewFinished(notShown, RESUBMITTED_AT, 'resubmission')).toBe(false);
    const decided = normalizeTaskStatus(
      statusView(
        observation({
          fetched_at: '2026-12-09T09:30:09Z',
          submission: { id: 'sub-1', status: 'Rejected', created_at: '2026-12-09T08:00:00Z', resubmitted_at: '2026-12-09T09:30:01Z' },
          parikshak: { ...standInReview('PARTIAL', 69, 'revisions_requested'), reviewed_at: '2026-12-09T09:30:04Z' },
        }),
      ),
    );
    expect(reviewFinished(decided, RESUBMITTED_AT, 'resubmission')).toBe(true);
    // A first submission has no earlier outcome to confuse: a newer live observation decides.
    const approved = normalizeTaskStatus(
      statusView(
        observation({
          fetched_at: '2026-12-09T09:30:09Z',
          task_status: 'Completed',
          submission: { id: 'sub-2', status: 'Approved', created_at: '2026-12-09T09:30:01Z', resubmitted_at: null },
          parikshak: { ...standInReview('PASS', 92, 'approved'), reviewed_at: '2026-12-09T09:30:04Z' },
        }),
      ),
    );
    expect(reviewFinished(approved, RESUBMITTED_AT, 'submission')).toBe(true);
    expect(reviewFinished({ ...approved, fetched_at: '2026-12-09T09:00:00Z' }, RESUBMITTED_AT, 'submission')).toBe(false);
  });

  it('the poller retries a stored answer with its reason and ends only on a live final one', async () => {
    vi.useFakeTimers();
    const live = normalizeTaskStatus(
      statusView(
        observation({
          fetched_at: '2026-12-09T09:30:12Z',
          submission: { id: 'sub-1', status: 'Approved', created_at: '2026-12-09T08:00:00Z', resubmitted_at: '2026-12-09T09:30:01Z' },
          parikshak: { ...standInReview('PASS', 95, 'approved'), reviewed_at: '2026-12-09T09:30:10Z' },
        }),
      ),
    );
    const load = vi.fn().mockResolvedValueOnce(stored).mockResolvedValueOnce(live);
    const onRetry = vi.fn();
    const onEnd = vi.fn();
    startStatusPolling({
      load,
      onStatus: vi.fn(),
      onRetry,
      onEnd,
      isFinal: (value) => reviewFinished(value, RESUBMITTED_AT, 'resubmission'),
    });
    await vi.advanceTimersByTimeAsync(3000);
    expect(onEnd).not.toHaveBeenCalled();
    expect(onRetry).toHaveBeenCalledTimes(1);
    const reason = onRetry.mock.calls[0][0];
    expect(reason).toBeInstanceOf(NiyantranNotLive);
    expect(reason.message).toBe('Niyantran did not answer in time.');
    await vi.advanceTimersByTimeAsync(3000);
    expect(onEnd).toHaveBeenCalledWith('final', undefined);
  });

  it('a stored answer whose reason lasts (the link must be renewed) ends the checks as failed', async () => {
    vi.useFakeTimers();
    const relink = normalizeTaskStatus(
      statusView(rejectedEarlier, { live: false, reason: 'niyantran_relink_required', message: 'Link your local Niyantran account again in Settings.' }),
    );
    const load = vi.fn().mockResolvedValue(relink);
    const onEnd = vi.fn();
    startStatusPolling({ load, onStatus: vi.fn(), onEnd });
    await vi.advanceTimersByTimeAsync(3000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0][0]).toBe('failed');
    expect(onEnd.mock.calls[0][1]).toBeInstanceOf(NiyantranNotLive);
    expect(LASTING_NOT_LIVE_REASONS.has('niyantran_relink_required')).toBe(true);
    await vi.advanceTimersByTimeAsync(30000);
    expect(load).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------- F3

describe('F3: a stand-in verdict is worded as the stand-in wherever it is shown', () => {
  it('the review line names the local stand-in and says it is not an independent review', () => {
    const approved = normalizeTaskStatus(
      statusView(
        observation({
          task_status: 'Completed',
          submission: { id: 'sub-1', status: 'Approved', resubmitted_at: null },
          parikshak: standInReview('PASS', 88, 'approved'),
        }),
      ),
    );
    expect(verdictSummary(approved).text).toBe(
      'Approved in Niyantran: local Parikshak stand-in PASS (score 88/100) — not an independent review.',
    );
    const rejected = normalizeTaskStatus(
      statusView(observation({ submission: { id: 'sub-1', status: 'Rejected' }, parikshak: standInReview('PARTIAL', 69, 'revisions_requested') })),
    );
    expect(verdictSummary(rejected).text).toBe(
      'Rejected in Niyantran: local Parikshak stand-in PARTIAL (score 69/100) — not an independent review. Rework, then resubmit.',
    );
    // The service itself never colours a stand-in outcome as a real verdict (green or red).
    expect(verdictSummary(approved).tone).toBe('neutral');
    expect(verdictSummary(rejected).tone).toBe('neutral');
    // An independent verdict keeps the plain wording.
    expect(verdictPhrase('PASS', 88, false)).toBe('Parikshak PASS (score 88/100)');
    const props = {
      externalRef: 'niyantran:T-TSK-MXFUL7NF-BKQT',
      integration: { status: 'loading' },
      status: { status: 'ready', value: approved },
      readOnly: true,
      progress: { enabled: false, reasons: [] },
      submit: { enabled: false, reasons: [], action: 'submission' },
      busy: '',
      message: null,
      poll: { state: 'idle' },
      progressOpen: false,
      progressForm: { draft: { progress_percentage: '', notes: '', achievements: '', blockers: 'None' }, problems: [], onDraft: vi.fn(), onPreview: vi.fn(), onCancel: vi.fn() },
      onRefresh: vi.fn(),
      onOpenProgress: vi.fn(),
      onPreviewSubmission: vi.fn(),
      onStopPolling: vi.fn(),
    } as NiyantranPanelViewProps;
    const html = text(renderToStaticMarkup(<NiyantranPanelView {...props} />));
    const cell = /data-testid="niyantran-verdict"[^>]*>([^<]*)</.exec(html)?.[1] ?? '';
    expect(cell).toContain('local Parikshak stand-in PASS');
    expect(cell).toContain('not an independent review');
  });

  it('the import list reads the server flag (or a stand-in label) and says so', () => {
    const row = (latest: Record<string, unknown>) => ({
      external_id: '6b190cd6f6509e5e910625d1',
      display_id: 'T-TSK-MXFUL7NF-BKQT',
      title: 'Fix arithmetic addition in the calculator module',
      status: 'In Progress',
      latest_submission: { id: 'sub-1', status: 'Rejected', parikshak_status: 'PARTIAL', parikshak_state: 'revisions_requested', ...latest },
      already_imported_task_id: null,
      importable: true,
    });
    const [flagged, labelled, plain] = normalizeMyTasks([
      row({ parikshak_standin: true }),
      { ...row({ parikshak_label: STAND_IN_LABEL }), external_id: 'e2' },
      { ...row({}), external_id: 'e3' },
    ]);
    expect(flagged.latest_submission?.parikshak_standin).toBe(true);
    expect(labelled.latest_submission?.parikshak_standin).toBe(true);
    expect(plain.latest_submission?.parikshak_standin).toBe(false);
    expect(submissionFacts(flagged)).toBe(
      'Latest submission: Rejected. Review: local Parikshak stand-in PARTIAL — not an independent review.',
    );
    expect(submissionFacts(plain)).toBe('Latest submission: Rejected. Review: Parikshak PARTIAL.');
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <MyTasksList state={{ status: 'ready', tasks: [flagged as NiyantranMyTask] }} onChoose={vi.fn()} onRetry={vi.fn()} />
        </StaticRouter>,
      ),
    );
    expect(html).toContain('local Parikshak stand-in PARTIAL — not an independent review');
  });
});

// ---------------------------------------------------------------- F4–F7

const progressDialog = (overrides: Record<string, unknown> = {}) =>
  ProgressPreviewDialog({
    request: progressRequest({ progress_percentage: 30, notes: 'Plan approved.', achievements: 'Imported.', blockers: 'None' }),
    displayId: 'T-TSK-1',
    busy: false,
    onConfirm: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  });
const submissionDialog = (overrides: Record<string, unknown> = {}) =>
  SubmissionPreviewDialog({
    preview: normalizePreview({
      action: 'submission',
      notes: 'REVIEW_PACKET:\n- Plan: approved.\n\nCODE_PACKET:\n- Tests: 2 passed, 0 failed.',
      notes_sha256: 'a'.repeat(64),
      github_link: 'http://127.0.0.1:5173/#/coding?run=run-1',
      github_link_source: 'builder_run',
    }),
    link: '',
    linkProblem: null,
    busy: false,
    repreviewing: false,
    onLink: vi.fn(),
    onRepreview: vi.fn(),
    onConfirm: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  });

describe('F4: nothing that sends has focus first, and a held Enter never confirms', () => {
  it('neither confirm button asks for the first focus', () => {
    expect(renderToStaticMarkup(progressDialog())).not.toContain('data-autofocus');
    expect(renderToStaticMarkup(submissionDialog())).not.toContain('data-autofocus');
  });

  it('both confirm buttons ignore an auto-repeating Enter, and only that', () => {
    for (const [tree, name] of [
      [progressDialog(), 'Confirm and post'],
      [submissionDialog(), 'Confirm and submit'],
    ] as const) {
      const onKeyDown = findButton(tree, name)?.props.onKeyDown as (event: unknown) => void;
      expect(onKeyDown).toBe(preventRepeatedEnter);
      const held = { key: 'Enter', repeat: true, preventDefault: vi.fn() };
      onKeyDown(held);
      expect(held.preventDefault).toHaveBeenCalled();
      const fresh = { key: 'Enter', repeat: false, preventDefault: vi.fn() };
      onKeyDown(fresh);
      expect(fresh.preventDefault).not.toHaveBeenCalled();
    }
  });

  it('the dialog panel itself takes the first focus unless an element asks for it', () => {
    const panel = { querySelector: () => null } as unknown as HTMLElement;
    expect(initialFocusTarget(panel)).toBe(panel);
    const wanted = {} as HTMLElement;
    expect(initialFocusTarget({ querySelector: () => wanted } as unknown as HTMLElement)).toBe(wanted);
  });
});

/** A minimal element for the focus helpers (no DOM in these tests). */
function fakeElement({ disabled = false, inert = false, attached = true } = {}) {
  const attributes = new Set<string>(inert ? ['inert'] : []);
  return {
    attached,
    focus: vi.fn(),
    matches: (selector: string) => selector === ':disabled' && disabled,
    closest: (selector: string) => (selector === '[inert]' && attributes.has('inert') ? {} : null),
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string) => void attributes.add(name),
    removeAttribute: (name: string) => void attributes.delete(name),
  };
}
const fakeDocument = () => {
  const body = fakeElement();
  return { body, documentElement: fakeElement(), contains: (element: { attached?: boolean }) => !!element?.attached };
};
type Fake = ReturnType<typeof fakeElement>;
const asElement = (fake: Fake | null) => fake as unknown as HTMLElement | null;

describe('F5: focus returns to the button that opened a dialog', () => {
  it('skips an opener that is the page itself, removed or disabled', () => {
    const doc = fakeDocument() as unknown as Document;
    const submit = fakeElement();
    const heading = fakeElement();
    // The Submit button was disabled while the preview loaded: the browser moved focus to <body>.
    expect(returnFocusTarget(doc.body, [asElement(submit), asElement(heading)], doc)).toBe(submit);
    expect(returnFocusTarget(doc.documentElement, [asElement(submit)], doc)).toBe(submit);
    // A removed opener (the progress form after a successful post) or a disabled one.
    expect(returnFocusTarget(asElement(fakeElement({ attached: false })), [asElement(submit)], doc)).toBe(submit);
    expect(returnFocusTarget(asElement(fakeElement({ disabled: true })), [asElement(fakeElement({ disabled: true })), asElement(heading)], doc)).toBe(heading);
    // A usable opener still wins.
    const opener = fakeElement();
    expect(returnFocusTarget(asElement(opener), [asElement(submit)], doc)).toBe(opener);
    expect(returnFocusTarget(null, [null, undefined], doc)).toBeNull();
    expect(canTakeFocus(asElement(fakeElement({ inert: true })), doc)).toBe(false);
  });

  it('the dialogs hand their return targets to the Modal', () => {
    const targets = () => [null];
    for (const tree of [progressDialog({ returnFocus: targets }), submissionDialog({ returnFocus: targets })]) {
      const modal = elements(tree).find((element) => element.type === Modal) ?? (tree as Tree);
      expect(modal.type).toBe(Modal);
      expect(modal.props.returnFocus).toBe(targets);
    }
  });
});

describe('F6: the page behind an open dialog is inert', () => {
  it('marks every sibling of the dialog inert and undoes only its own marks', () => {
    const dialog = fakeElement();
    const root = fakeElement();
    const alreadyInert = fakeElement({ inert: true });
    const parent = { children: [root, dialog, alreadyInert] };
    Object.assign(dialog, { parentElement: parent });
    const undo = inertSiblings(dialog as unknown as Element);
    expect(root.hasAttribute('inert')).toBe(true);
    expect(dialog.hasAttribute('inert')).toBe(false);
    undo();
    expect(root.hasAttribute('inert')).toBe(false);
    expect(alreadyInert.hasAttribute('inert')).toBe(true);
    expect(inertSiblings(null)).toBeTypeOf('function');
  });
});

describe('F7: the digest is labelled as what the server compares', () => {
  it('names the JSON-encoded notes', () => {
    const html = text(renderToStaticMarkup(submissionDialog()));
    expect(NOTES_DIGEST_LABEL).toBe('Notes digest (SHA-256 of the JSON-encoded notes, as the server compares it)');
    expect(html).toContain(`>${NOTES_DIGEST_LABEL}</dt>`);
    expect(html).not.toContain('Notes SHA-256');
  });
});
