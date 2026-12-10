import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { codingApi, codingStatus, definiteRefusal, describeFailure, errorText, NOTHING_SENT_CODES, outcomeUncertain } from './services/coding';
import { tasksApi } from './services/tasks';
import { ApiError, setApiBaseUrl } from './services/api';
import { CodingEvidence, CodingFailureNotice, CodingPlanPanel, CodingTestsPanel } from './components/editor/CodingEvidence';
import { DiffView } from './components/coding/DiffView';
import { IntakeForm } from './components/coding/IntakeForm';
import { IntegrityFlags } from './components/coding/RunActivity';
import { RunStepper } from './components/coding/RunStepper';
import { activitySummary, formatWhen, integrityView, timelineItems } from './components/coding/activity';
import { parseUnifiedDiff } from './components/coding/diff';
import { downloadExecutionEvent } from './components/coding/download';
import {
  activeAgents, agentScopeNotes, buildAssignment, creatableRepositories, selectableModels, taskPrefill, type IntakeDraft,
} from './components/coding/intake';
import { defaultTabFor, runFacts, STAGES, stepperFor } from './components/coding/runStages';
import { CODING_RUN_STATUSES, type CodingAssignment, type CodingCapabilities, type CodingRun } from './types/coding';
import { emptyPlan, type BuilderTask } from './types/tasks';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); setApiBaseUrl(''); });
const reply = (status: string) => new Response(JSON.stringify({id: 'run', status}), {headers: {'Content-Type': 'application/json'}});
const unavailable = () => new Response(JSON.stringify({detail: 'Upstream unavailable'}), {status: 503, headers: {'Content-Type': 'application/json'}});

it('retries an uncertain intake only with its identical body and request key, and reports the replay', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('lost response')).mockResolvedValue(reply('inspected'));
  vi.stubGlobal('fetch', fetcher);
  const body = {goal: 'Original reviewed scope', write_paths: ['a.py']} as CodingAssignment;
  const onReplay = vi.fn();
  await expect(codingApi.create('intake-test', body, {onReplay})).rejects.toThrow();
  expect(onReplay).not.toHaveBeenCalled();
  // Same content in a different key order is the same request.
  await codingApi.create('intake-test', {write_paths: ['a.py'], goal: 'Original reviewed scope'} as CodingAssignment, {onReplay});
  const first = fetcher.mock.calls[0][1]; const retry = fetcher.mock.calls[1][1];
  expect(retry.body).toBe(first.body);
  expect(retry.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
  expect(onReplay).toHaveBeenCalledTimes(1);
});

// Reproduced first against the previous repeatable(): it resent 'Original reviewed scope'.
it('does not resend a stale pending intake when a different body is submitted after a 5xx', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(unavailable()).mockResolvedValue(reply('inspected'));
  vi.stubGlobal('fetch', fetcher);
  const original = {goal: 'Original reviewed scope'} as CodingAssignment;
  const onReplay = vi.fn();
  await expect(codingApi.create('stale-intake', original)).rejects.toThrow();
  await codingApi.create('stale-intake', {...original, goal: 'A different assignment'}, {onReplay});
  const [first, second] = fetcher.mock.calls.map(([, options]) => options);
  expect(JSON.parse(second.body).goal).toBe('A different assignment');
  expect(second.headers.get('Idempotency-Key')).not.toBe(first.headers.get('Idempotency-Key'));
  expect(onReplay).not.toHaveBeenCalled();
});

it('discards a persisted pending intake with a different body and replays an identical persisted one', async () => {
  const store = new Map<string, string>();
  const storage = {getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, String(value)), removeItem: (key: string) => void store.delete(key)};
  vi.stubGlobal('window', {sessionStorage: storage, localStorage: storage});
  setApiBaseUrl('http://persisted.invalid/api/v1');
  const savedKey = 'bhiv_coding:http://persisted.invalid/api/v1:reloaded-actor:create';
  const saved = JSON.stringify({key: 'saved-key', body: {goal: 'Earlier unconfirmed intake', task_ref: 'manual:1'}});
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(reply('inspected')));
  vi.stubGlobal('fetch', fetcher);
  const onReplay = vi.fn();
  store.set(savedKey, saved);
  await codingApi.create('reloaded-actor', {goal: 'A new intake after reload', task_ref: 'manual:1'} as CodingAssignment, {onReplay});
  expect(fetcher.mock.calls[0][1].headers.get('Idempotency-Key')).not.toBe('saved-key');
  expect(JSON.parse(fetcher.mock.calls[0][1].body).goal).toBe('A new intake after reload');
  expect(onReplay).not.toHaveBeenCalled();
  expect(store.has(savedKey)).toBe(false);
  store.set(savedKey, saved);
  await codingApi.create('reloaded-actor', {task_ref: 'manual:1', goal: 'Earlier unconfirmed intake'} as CodingAssignment, {onReplay});
  expect(fetcher.mock.calls[1][1].headers.get('Idempotency-Key')).toBe('saved-key');
  expect(onReplay).toHaveBeenCalledTimes(1);
});

it('sends an edited revision as a new request instead of the stale revision text', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('lost response')).mockImplementation(() => Promise.resolve(reply('inspected')));
  vi.stubGlobal('fetch', fetcher);
  const run = {id: 'parent-run', revision: 3} as CodingRun;
  await expect(codingApi.revise('revise-actor', run, 'First revision text')).rejects.toThrow();
  await codingApi.revise('revise-actor', run, 'Edited revision text');
  const [first, second] = fetcher.mock.calls.map(([, options]) => options);
  expect(JSON.parse(second.body)).toEqual({expected_revision: 3, goal: 'Edited revision text'});
  expect(second.headers.get('Idempotency-Key')).not.toBe(first.headers.get('Idempotency-Key'));
});

it('scopes pending operations by account and API destination', async () => {
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(reply('running')));
  vi.stubGlobal('fetch', fetcher);
  const run = {id: 'isolated-run', revision: 7} as CodingRun;
  await codingApi.execute('first', run);
  await codingApi.execute('first', {...run, revision: 9});
  await codingApi.execute('second', run);
  setApiBaseUrl('http://different-api.invalid/api/v1');
  await codingApi.execute('first', run);
  const requests = fetcher.mock.calls.map(([, options]) => options);
  expect(requests[0].body).toBe(requests[1].body);
  expect(requests[0].headers.get('Idempotency-Key')).toBe(requests[1].headers.get('Idempotency-Key'));
  expect(new Set([0, 2, 3].map(i => requests[i].headers.get('Idempotency-Key'))).size).toBe(3);
});

it('renders proposals, logs and file text as escaped text with actual status labels', () => {
  const script = '<script>window.unsafe=true</script>';
  const run = {status: 'awaiting_approval', details: {
    assignment: {model_attempt_budget: 2}, agent: {id: 'dev', version: '1'}, model: {provider: 'gemini', model: 'fixture', version: 'declared'}, snapshot: {commit: 'abc', files: {'main.py': script}}, model_attempts: 1,
    plan: {summary: script, steps: [script], risks: [script]}, diff: script, commands: [], events: [], independent_validation: {status: 'pending'}, canonical_evidence: {status: 'not_submitted'}, pmc_closure: 'not_performed',
  }} as unknown as CodingRun;
  const html = renderToStaticMarkup(<>
    <CodingPlanPanel run={run} /><DiffView diff={run.details.diff} /><CodingTestsPanel run={run} /><CodingEvidence run={run} />
  </>);
  expect(html).toContain('&lt;script&gt;');
  expect(html).not.toContain('<script>');
  expect(html).toContain('No compiler or test execution has been recorded');
  expect(html).not.toContain('Run approved changes and tests');
  expect(codingStatus('test_failed')).toBe('Tests failed');
  expect(codingStatus('accepted_local_review')).toContain('BHIV validation pending');
});

it('binds plan approval to the displayed revision and digest', async () => {
  const fetcher = vi.fn().mockResolvedValue(reply('approved'));
  vi.stubGlobal('fetch', fetcher);
  await codingApi.approve({id: 'run/safe', revision: 4, details: {plan_sha256: 'approved-digest'}} as CodingRun);
  expect(fetcher.mock.calls[0][0]).toContain('run%2Fsafe/approve-plan');
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({expected_revision: 4, plan_sha256: 'approved-digest'});
});

it('explains bounded planning failures and keeps every attempt visible', () => {
  const failure = {code: 'invalid_output', message: 'The model response failed the strict coding-plan schema.', details: {reason: 'schema_validation', fields: [{field: 'schema_version', type: 'literal_error'}]}};
  const run = {status: 'blocked', details: {
    assignment: {model_attempt_budget: 2}, agent: {id: 'dev', version: '1'}, model: {provider: 'gemini', model: 'fixture', version: 'declared'}, snapshot: {commit: 'abc', files: {}}, model_attempts: 1,
    runtime_class: 'runc', policy_sha256: 'a'.repeat(64), failure,
    planning_attempts: [{attempt: 1, at: '2026-12-08T07:18:33Z', outcome: 'invalid_output', details: failure.details}],
    commands: [], events: [], independent_validation: {status: 'pending'}, canonical_evidence: {status: 'not_submitted'}, pmc_closure: 'not_performed',
  }} as unknown as CodingRun;
  const html = renderToStaticMarkup(<><CodingFailureNotice failure={failure} /><CodingPlanPanel run={run} /><CodingEvidence run={run} /></>);
  expect(html).toContain('Model output failed the strict plan schema (schema_validation)');
  expect(html).toContain('Fields: schema_version — literal error');
  expect(html).toContain('Model planning attempts (1)');
  // Run metadata are label/value pairs (no "Label: value · ..." strings).
  expect(html).toMatch(/<dt[^>]*>Isolation runtime<\/dt><dd[^>]*>runc<\/dd>/);
  expect(describeFailure({reason: 'incomplete_response', finish_reason: 'MAX_TOKENS', output_tokens: 4000, thinking_tokens: 96})).toEqual([
    'Cause: Model stopped before completing the plan (incomplete_response)', 'Finish reason: MAX_TOKENS', 'Usage: output tokens 4000 · thinking tokens 96',
  ]);
  expect(describeFailure({reason: 'provider_http_error', http_status: 404, provider_status: 'NOT_FOUND'})).toContain('HTTP status: 404 NOT_FOUND');
  expect(describeFailure(undefined)).toEqual([]);
});

it('shows approval actor, prompt provenance, executed toolchain versions and terminal exit codes', () => {
  const result = (id: string, exit: number, status: string) => ({id, kind: 'test', language: 'python', argv: ['python', '-m', 'unittest'], exit_code: exit, stdout: 'ran 1 test', stderr: '', status, evidence_origin: 'actual_container_execution', container_removed: true});
  const run = {status: 'test_failed', details: {
    assignment: {model_attempt_budget: 2}, agent: {id: 'dev', version: '1'}, model: {provider: 'gemini', model: 'fixture', version: 'declared'}, snapshot: {commit: 'abc', files: {}}, model_attempts: 1,
    plan: {summary: 'Fix add', steps: ['Edit'], risks: [], changes: [], instruction_sha256: 'b'.repeat(64), response_schema_sha256: 'c'.repeat(64)}, plan_sha256: 'd'.repeat(64),
    plan_approval: {actor_id: 'owner-1', at: '2026-12-08T08:00:00Z', plan_sha256: 'd'.repeat(64), kind: 'authenticated_owner_action'},
    execution: {started_at: 'x', commands: [result('typescript.test', 0, 'passed'), result('python.test', 1, 'failed')], source_modified: true, toolchain_versions: {python: 'Python 3.11.15'}},
    commands: [], events: [], independent_validation: {status: 'pending'}, canonical_evidence: {status: 'not_submitted'}, pmc_closure: 'not_performed',
  }} as unknown as CodingRun;
  const html = renderToStaticMarkup(<><CodingPlanPanel run={run} /><CodingTestsPanel run={run} /></>);
  const text = html.replace(/<[^>]+>/g, '');
  // The approval time is formatted for the reader (the raw ISO value stays in dateTime only),
  // and only the account ID may break anywhere; the sentence breaks between words.
  expect(text).toContain(`Plan approved by account owner-1 at ${formatWhen('2026-12-08T08:00:00Z')} (authenticated owner action, not independent review).`);
  expect(text).not.toContain('2026-12-08T08:00:00Z');
  expect(html).toContain('<time dateTime="2026-12-08T08:00:00Z">');
  expect(html).toContain('<p class="break-words">Plan approved by account <span class="break-all">owner-1</span>');
  // Digests show in full, in 4-character groups (the spacing is CSS, so the text and a selection
  // copy stay exact), each with a Copy button; nothing is cut with an ellipsis.
  expect(html.match(/>bbbb<\/span>/g)).toHaveLength(16);
  expect(text).toContain('b'.repeat(64));
  expect(text).toContain('d'.repeat(64));
  expect(html).toContain('aria-label="Copy prompt instruction digest"');
  expect(html).toContain('aria-label="Copy approval digest"');
  expect(text).not.toContain('…');
  expect(html).toContain('Recorded toolchain versions: python Python 3.11.15');
  // Exact strings the browser suite reads from the Tests & terminal tab.
  expect(html).toContain('typescript.test: passed · exit code 0');
  expect(html).toContain('python.test: failed · exit code 1');
  expect(html).toContain('ide-terminal');
  expect(html).toContain('>exit 1</span>');
  expect(defaultTabFor(run)).toBe('tests');
  expect(defaultTabFor({...run, status: 'awaiting_approval', details: {...run.details, execution: undefined}} as CodingRun)).toBe('plan');
});

it('marks only lost or 5xx outcomes as uncertain and shows the server error code', () => {
  const definitive = new ApiError(429, "This run's model-attempt budget is exhausted.", {code: 'budget_exhausted'});
  expect(errorText(definitive)).toBe("This run's model-attempt budget is exhausted. (budget_exhausted)");
  expect(outcomeUncertain(definitive)).toBe(false);
  expect(outcomeUncertain(new ApiError(503, 'Unavailable'))).toBe(true);
  expect(outcomeUncertain(new ApiError(0, 'Network failure'))).toBe(true);
  expect(errorText('not an error')).toContain('Reload to check its outcome');
});

it('Stage 1 F-05: a data-use refusal (503 paid_tier_required) is definite: no retry advice, and the saved key is cleared', async () => {
  const PAID = 'The operator has not confirmed a paid Gemini key, so Builder does not send real code, task text, documents or Niyantran text to Gemini. Nothing was sent.';
  const refusal = (code = 'paid_tier_required', status = 503) =>
    new Response(JSON.stringify({detail: PAID, code}), {status, headers: {'Content-Type': 'application/json'}});
  for (const code of NOTHING_SENT_CODES) {
    const error = new ApiError(code === 'paid_tier_required' ? 503 : 500, PAID, {detail: PAID, code});
    expect(definiteRefusal(error)).toBe(true);
    expect(outcomeUncertain(error)).toBe(false);
  }
  // A 5xx with another code, or none, may still be pending.
  expect(outcomeUncertain(new ApiError(503, 'x', {code: 'provider_unavailable'}))).toBe(true);
  expect(definiteRefusal(new ApiError(502, 'Bad Gateway'))).toBe(false);

  // Generate implementation plan: the refused request is not kept for a retry.
  const run = {id: 'run-paid', revision: 3} as CodingRun;
  const fetcher = vi.fn().mockResolvedValueOnce(refusal()).mockResolvedValue(reply('awaiting_approval'));
  vi.stubGlobal('fetch', fetcher);
  const onReplay = vi.fn();
  await expect(codingApi.plan('paid-test', run, {onReplay})).rejects.toMatchObject({status: 503});
  await codingApi.plan('paid-test', {...run, revision: 4}, {onReplay});
  const keyOf = (index: number) => fetcher.mock.calls[index][1].headers.get('Idempotency-Key');
  expect(keyOf(1)).not.toBe(keyOf(0));
  expect(onReplay).not.toHaveBeenCalled();
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({expected_revision: 4});

  // Task guidance: the same refusal drops the saved key and its old expected_revision.
  const guidance = vi.fn().mockResolvedValueOnce(refusal())
    .mockResolvedValue(new Response(JSON.stringify({id: 'attempt-1', status: 'succeeded'}), {headers: {'Content-Type': 'application/json'}}));
  vi.stubGlobal('fetch', guidance);
  await expect(tasksApi.generate('task-paid', 6)).rejects.toMatchObject({status: 503});
  await tasksApi.generate('task-paid', 7);
  const guidanceKey = (index: number) => new Headers(guidance.mock.calls[index][1].headers).get('Idempotency-Key');
  expect(guidanceKey(1)).not.toBe(guidanceKey(0));
  expect(JSON.parse(guidance.mock.calls[1][1].body)).toEqual({expected_revision: 7});
});

it('maps every actual run status to the stepper and shows stops as errors', () => {
  const states = (status: string, facts = {}) => Object.fromEntries(stepperFor(status, facts).map(view => [view.stage, view.state]));
  expect(states('inspected')).toMatchObject({Intake: 'done', Plan: 'waiting', Approved: 'upcoming'});
  expect(states('planning')).toMatchObject({Intake: 'done', Plan: 'current'});
  expect(states('awaiting_approval', {hasPlan: true})).toMatchObject({Plan: 'done', Approved: 'waiting', Running: 'upcoming'});
  expect(states('approved', {hasPlan: true, approved: true})).toMatchObject({Approved: 'done', Running: 'waiting'});
  expect(states('running', {hasPlan: true, approved: true})).toMatchObject({Running: 'current', Tests: 'upcoming'});
  const passed = {hasPlan: true, approved: true, executed: true, testsPassed: true};
  const failed = {...passed, testsPassed: false};
  expect(states('completed_pending_review', passed)).toMatchObject({Running: 'done', Tests: 'done', Review: 'waiting', Done: 'upcoming'});
  expect(states('accepted_local_review', passed)).toMatchObject({Review: 'done', Done: 'done'});
  expect(states('test_failed', failed)).toMatchObject({Running: 'done', Tests: 'error', Review: 'upcoming'});
  expect(states('timed_out', failed)).toMatchObject({Tests: 'error'});
  expect(states('blocked')).toMatchObject({Intake: 'done', Plan: 'error'});
  expect(states('blocked', {hasPlan: true, approved: true})).toMatchObject({Running: 'error'});
  expect(states('cancelled', {hasPlan: true})).toMatchObject({Plan: 'done', Approved: 'error'});
  expect(states('revision_requested', failed)).toMatchObject({Tests: 'error', Review: 'error'});
  expect(states('rejected', passed)).toMatchObject({Tests: 'done', Review: 'error'});
  expect(stepperFor('cancelled').find(view => view.state === 'error')?.note).toBe('cancelled');
  for (const status of CODING_RUN_STATUSES) {
    const views = stepperFor(status);
    expect(views.map(view => view.stage)).toEqual([...STAGES]);
  }
  const run = {status: 'completed_pending_review', details: {plan: {}, plan_approval: {}, execution: {commands: [
    {id: 'python.version', kind: 'version', status: 'passed'}, {id: 'python.test', kind: 'test', status: 'passed'},
  ]}}} as unknown as CodingRun;
  expect(runFacts(run)).toEqual(passed);
  const html = renderToStaticMarkup(<RunStepper views={stepperFor('test_failed', failed)} />);
  expect(html).toContain('aria-current="step"');
  expect(html).toContain('(stopped)');
});

const task = (overrides: Partial<BuilderTask & {project_id: string | null}> = {}) => ({
  id: 'task-1', title: 'Fix addition', description: 'Addition returns the sum for all inputs.', owner: 'Owner', module_ids: [], due_date: null,
  creator_id: 'owner-1', assignee_id: null, mentor_id: 'mentor-1', status: 'in_progress', archived: false, revision: 7,
  plan: {...emptyPlan(), execution_plan: 'Edit calculator.py and keep the tests unchanged.', what_not_to_do: 'Do not edit the tests.'},
  review_status: 'approved', active_generation_id: null, created_at: '', updated_at: '', project_id: 'project-9', ...overrides,
}) as BuilderTask & {project_id: string | null};
const draft: IntakeDraft = {
  taskRef: 'manual:1', repositoryId: 'arithmetic', modelId: 'gemini', reviewerId: 'reviewer-1', goal: 'Fix the addition function.',
  criteria: 'Tests pass.', nonGoals: 'No deployment.', scope: ['calculator.py'], deadline: '2026-12-10T10:00',
};

it('prefills an approved, project-linked task and links only that run to it', () => {
  const result = taskPrefill(task(), 'owner-1');
  expect(result).toMatchObject({ok: true, taskId: 'task-1', projectId: 'project-9', taskRef: 'task:task-1@r7', nonGoals: 'Do not edit the tests.', acceptanceCriteria: 'Addition returns the sum for all inputs.'});
  if (!result.ok) throw new Error('expected a linked prefill');
  expect(result.goal).toContain('Fix addition');
  expect(result.goal).toContain('Edit calculator.py and keep the tests unchanged.');
  expect(taskPrefill(task({assignee_id: 'assignee-2'}), 'assignee-2').ok).toBe(true);
  const linked = buildAssignment({...draft, taskRef: result.taskRef}, {taskId: result.taskId, projectId: result.projectId});
  expect(linked).toMatchObject({task_ref: 'task:task-1@r7', task_id: 'task-1', project_id: 'project-9', mode: 'manual_test'});
  const manual = buildAssignment(draft);
  expect(Object.keys(manual)).not.toContain('task_id');
  expect(Object.keys(manual)).not.toContain('project_id');
  expect(Object.keys(manual)).not.toContain('agent_version_id');
});

it('explains why an unapproved, unlinked or foreign task cannot start a linked run', () => {
  expect(taskPrefill(task({review_status: 'pending_review'}), 'owner-1')).toMatchObject({ok: false, reason: expect.stringContaining('waiting for review')});
  expect(taskPrefill(task({review_status: 'changes_requested'}), 'owner-1')).toMatchObject({ok: false, reason: expect.stringContaining('requested changes')});
  expect(taskPrefill(task({project_id: null}), 'owner-1')).toMatchObject({ok: false, reason: expect.stringContaining('No delivery project')});
  expect(taskPrefill(task({archived: true}), 'owner-1')).toMatchObject({ok: false, reason: 'The task is archived.'});
  expect(taskPrefill(task(), 'someone-else')).toMatchObject({ok: false, reason: expect.stringContaining('creator or its assignee')});
});

const repository = (id: string, canCreate = true) => ({id, name: `Repository ${id}`, commit: 'f'.repeat(40), read_paths: ['a.py'], write_paths: ['a.py'], reviewer_ids: ['reviewer-1'], can_create: canCreate, allow_external_context: true, commands: []});
const model = (id: string) => ({id, provider: id, model: `${id}-model`, version: '1', configured: true});
const capabilities = {
  contract_version: 'coding-runtime/0.1-proposed', mode: 'manual_test', enabled: true, real_world_execution: false,
  repositories: [repository('arithmetic'), repository('other'), repository('review-only', false)], models: [model('gemini'), model('groq')],
  agent: {id: 'dev:coding-agent', version: '0.1', supervisor: 'Fixture', registry_status: 'development_identity_not_registry_approved'},
  agents: [{agent_id: 'agent-1', slug: 'fixer', name: 'Fixer', role: 'software_engineering', version_id: 'version-2', version_no: 2, model_profile_ids: ['groq'], repository_ids: ['other'], operations: ['read', 'propose']}],
  toolchains: [], integration_status: [], blockers: [],
} as unknown as CodingCapabilities;

it('restricts repository and model choices to the chosen agent version and sends its id only when chosen', () => {
  const [agent] = activeAgents(capabilities);
  expect(creatableRepositories(capabilities).map(item => item.id)).toEqual(['arithmetic', 'other']);
  expect(creatableRepositories(capabilities, agent).map(item => item.id)).toEqual(['other']);
  expect(selectableModels(capabilities).map(item => item.id)).toEqual(['gemini', 'groq']);
  expect(selectableModels(capabilities, agent).map(item => item.id)).toEqual(['groq']);
  expect(agentScopeNotes(agent)).toEqual([expect.stringContaining('cannot write files or execute the fixed tests')]);
  expect(agentScopeNotes(null)).toEqual([]);
  expect(buildAssignment(draft, null, agent.version_id).agent_version_id).toBe('version-2');
  expect(activeAgents({...capabilities, agents: undefined})).toEqual([]);
  const html = renderToStaticMarkup(<StaticRouter location="/coding"><IntakeForm capabilities={capabilities} userId="owner-1" busy={false} onSubmit={() => undefined} /></StaticRouter>);
  expect(html).toMatch(/<option value=""[^>]*>Built-in development agent<\/option>/);
  expect(html).toContain('Fixer (fixer), version 2');
  // Plain words instead of middle-dot meta strings, with the registry label kept.
  expect(html).toContain('Built-in agent dev:coding-agent, version 0.1 (not Registry approved).');
  expect(html).toContain('gemini / gemini-model, version 1');
  expect(html).not.toContain(' · ');
  expect(html).not.toContain('Repository review-only');
  // The browser suite finds fields by each label's first text node.
  for (const label of ['Manual test reference', 'Agent version', 'Approved repository', 'Server model profile', 'Assignment', 'Acceptance criteria', 'Deadline \\(your local time\\)']) {
    expect(html).toMatch(new RegExp(`<label[^>]*>${label}<(input|select|textarea)`));
  }
});

it('downloads the proposed execution-event mapping as a local file without sending it', async () => {
  const mapping = {schema_version: 'execution_event.v1.0.0', status: 'proposed', delivery: 'not_sent', canonical_schema: 'absent', trace_id: 'run/1'};
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(mapping), {headers: {'Content-Type': 'application/json'}}));
  vi.stubGlobal('fetch', fetcher);
  const anchor = {href: '', download: '', click: vi.fn()};
  vi.stubGlobal('document', {createElement: vi.fn(() => anchor)});
  const blobs: Blob[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => { blobs.push(blob as Blob); return 'blob:execution-event'; });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  const value = await downloadExecutionEvent('run/1');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0][0]).toMatch(/\/coding\/runs\/run%2F1\/execution-event$/);
  expect(fetcher.mock.calls[0][1].method).toBeUndefined();
  expect(anchor.download).toBe('coding-run_1-execution-event.json');
  expect(anchor.href).toBe('blob:execution-event');
  expect(anchor.click).toHaveBeenCalledTimes(1);
  expect(JSON.parse(await blobs[0].text())).toEqual(mapping);
  expect(value.delivery).toBe('not_sent');
});

it('splits the unified diff into files with counts and never mistakes source lines for headers', () => {
  const diff = '--- a/calculator.py\n+++ b/calculator.py\n@@ -1,2 +1,2 @@\n def add(a, b):\n-    return a - b\n+    return a + b\n'
    + '--- a/notes.md\n+++ b/notes.md\n@@ -0,0 +1 @@\n+--- not a header <script>window.diffExecuted=1</script>\n\\ No newline at end of file\n';
  expect(parseUnifiedDiff(diff).map(file => [file.path, file.additions, file.deletions])).toEqual([['calculator.py', 1, 1], ['notes.md', 1, 0]]);
  const html = renderToStaticMarkup(<DiffView diff={diff} />);
  expect(html).toContain('&lt;script&gt;');
  expect(html).not.toContain('<script>');
  expect(html).toContain('aria-label="Changed files"');
  expect(renderToStaticMarkup(<DiffView diff="" />)).toContain('No diff recorded.');
});

it('tolerates an absent or pending integrity assessment and labels reported flags with their paths', () => {
  expect(integrityView(undefined)).toMatchObject({state: 'absent', flags: [], gate: null});
  expect(integrityView(null)).toMatchObject({state: 'pending', gate: null});
  // Backend shape (app/coding/integrity.py): bare flag codes plus a per-flag path map.
  const view = integrityView({
    schema_version: 'coding-integrity/0.1', method: 'static_text_heuristics', flags: ['test_file_modified', 'skip_marker_added'],
    paths: {test_file_modified: ['tests/test_calc.py'], skip_marker_added: ['tests/test_calc.py', 'calc.test.ts']}, protected_paths_checked: false, integrity_gate: 'fail',
  });
  expect(view.flags.map(flag => [flag.label, flag.detail])).toEqual([['Test file modified', 'tests/test_calc.py'], ['Test skip marker added', 'tests/test_calc.py, calc.test.ts']]);
  expect(view).toMatchObject({gate: 'fail', protectedChecked: false, method: 'static text heuristics'});
  expect(integrityView({flags: [{flag: 'process_exit_added', path: 'main.py'}]}).flags[0]).toEqual({code: 'process_exit_added', label: 'Process exit call added', detail: 'main.py'});
  const render = (integrity: unknown) => renderToStaticMarkup(<IntegrityFlags run={{details: {integrity}} as unknown as CodingRun} />);
  expect(render(undefined)).toContain('Not reported by this server version');
  expect(render(null)).toContain('Assessed once a plan is proposed');
  // No gate line before a plan or when the server reports nothing.
  expect(render(undefined)).not.toContain('Integrity gate');
  expect(render(null)).not.toContain('Integrity gate');
  expect(render({flags: [], protected_paths_checked: true, integrity_gate: 'pass'})).toContain('No integrity flags raised');
  expect(render({flags: ['test_file_modified'], paths: {test_file_modified: ['tests/test_calc.py']}, protected_paths_checked: false, integrity_gate: 'fail'})).toContain('Protected paths were not checked');
});

it('shows the integrity gate as pass, fail or not scored and never as reward eligibility', () => {
  const render = (integrity: unknown) => renderToStaticMarkup(<IntegrityFlags run={{details: {integrity}} as unknown as CodingRun} />);
  const text = (integrity: unknown) => render(integrity).replace(/<[^>]+>/g, '');
  const passed = text({flags: [], protected_paths_checked: true, integrity_gate: 'pass'});
  expect(passed).toContain('Integrity gate: pass.');
  // Eligibility needs execution evidence too, and lives in the evaluation dataset.
  expect(passed).toContain('Reward eligibility also requires actual container execution and an execution verdict');
  expect(passed).toContain('decided in the evaluation dataset');
  expect(text({flags: ['skip_marker_added'], protected_paths_checked: true, integrity_gate: 'fail'})).toContain('Integrity gate: fail.');
  expect(text({flags: [], protected_paths_checked: false, integrity_gate: null})).toContain('Integrity gate: not scored.');
  for (const sample of [passed, text({flags: [], protected_paths_checked: false, integrity_gate: null})]) {
    expect(sample).not.toMatch(/reward eligibility: (eligible|not eligible)/i);
  }
});

it('reads legacy responses that still carry reward_eligible without showing it as eligibility', () => {
  // An older server's execution-blind field: tolerated, never displayed.
  const legacy = (extra: object) => integrityView({flags: [], ...extra} as never);
  expect(legacy({protected_paths_checked: true, reward_eligible: true}).gate).toBe('pass');
  expect(legacy({protected_paths_checked: false, reward_eligible: false}).gate).toBeNull();
  expect(integrityView({flags: ['test_file_modified'], protected_paths_checked: true, reward_eligible: false} as never).gate).toBe('fail');
  // A raised flag always fails the gate, whatever the payload claims.
  expect(integrityView({flags: ['test_file_modified'], protected_paths_checked: true, integrity_gate: 'pass'}).gate).toBe('fail');
  // A present-but-null gate is reported as not scored, even with a legacy pass.
  expect(legacy({protected_paths_checked: true, integrity_gate: null, reward_eligible: true}).gate).toBeNull();
  const html = renderToStaticMarkup(<IntegrityFlags run={{details: {integrity: {flags: [], protected_paths_checked: true, reward_eligible: true}}} as unknown as CodingRun} />)
    .replace(/<[^>]+>/g, '');
  expect(html).toContain('Integrity gate: pass.');
  expect(html).not.toMatch(/eligibility: eligible/i);
});

it('merges run events and model calls into one timeline in time order', () => {
  const run = {details: {
    events: [
      {revision: 1, event: 'manual_test_intake', at: '2026-12-09T07:00:00+00:00', status: 'inspected'},
      {revision: 2, event: 'planning_started', at: '2026-12-09T07:01:00+00:00', status: 'planning'},
      {revision: 3, event: 'planning_blocked', at: '2026-12-09T07:02:00+00:00', status: 'blocked'},
    ],
    planning_attempts: [{attempt: 1, at: '2026-12-09T07:01:59+00:00', outcome: 'provider_unavailable'}],
  }} as unknown as CodingRun;
  expect(timelineItems(run).map(item => item.title)).toEqual(['Intake · pinned files inspected', 'Planning started', 'Model call 1: provider unavailable', 'Planning blocked']);
  const agent = {id: 'dev:coding-agent', version: '0.1', registry_status: 'development_identity_not_registry_approved'};
  expect(activitySummary({...run, status: 'blocked', details: {...run.details, agent}} as unknown as CodingRun))
    .toBe('3 events, not executed, integrity not reported. Agent: dev:coding-agent@0.1 (not Registry approved)');
  const executed = {...run, status: 'test_failed', details: {...run.details, agent, integrity: {flags: ['test_file_modified']}, execution: {commands: [{status: 'passed'}, {status: 'failed'}]}}} as unknown as CodingRun;
  expect(activitySummary(executed)).toBe('3 events, 1/2 commands passed, 1 integrity flag. Agent: dev:coding-agent@0.1 (not Registry approved)');
});

it('escapes HTML and script markup inside bounded failure diagnostics', () => {
  const failure = {
    code: 'invalid_output',
    message: 'Proposal failed validation <script>bad</script>.',
    details: {reason: 'schema_validation', fields: [{field: '<script>bad</script>', type: 'literal_error'}]},
  };
  const html = renderToStaticMarkup(<CodingFailureNotice failure={failure} />);
  expect(html).toContain('&lt;script&gt;bad&lt;/script&gt;');
  expect(html).not.toContain('<script>');
});
