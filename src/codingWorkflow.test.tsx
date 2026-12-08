import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { codingApi, codingStatus, describeFailure, errorText, outcomeUncertain } from './services/coding';
import { ApiError, setApiBaseUrl } from './services/api';
import { CodingEvidence } from './components/editor/CodingEvidence';
import type { CodingAssignment, CodingRun } from './types/coding';

afterEach(() => { vi.unstubAllGlobals(); setApiBaseUrl(''); });
const reply = (status: string) => new Response(JSON.stringify({id: 'run', status}), {headers: {'Content-Type': 'application/json'}});

it('retries uncertain intake with its original body and request key', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('lost response')).mockResolvedValue(reply('inspected'));
  vi.stubGlobal('fetch', fetcher);
  const body = {goal: 'Original reviewed scope'} as CodingAssignment;
  await expect(codingApi.create('intake-test', body)).rejects.toThrow();
  await codingApi.create('intake-test', {...body, goal: 'Changed draft'});
  const first = fetcher.mock.calls[0][1]; const retry = fetcher.mock.calls[1][1];
  expect(retry.body).toBe(first.body);
  expect(retry.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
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
  const html = renderToStaticMarkup(<CodingEvidence run={run} />);
  expect(html).toContain('&lt;script&gt;');
  expect(html).not.toContain('<script>');
  expect(html).toContain('No compiler or test execution has been recorded');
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
  const html = renderToStaticMarkup(<CodingEvidence run={run} />);
  expect(html).toContain('Model output failed the strict plan schema (schema_validation)');
  expect(html).toContain('Fields: schema_version — literal error');
  expect(html).toContain('Model planning attempts (1)');
  expect(html).toContain('Isolation runtime: runc');
  expect(describeFailure({reason: 'incomplete_response', finish_reason: 'MAX_TOKENS', output_tokens: 4000, thinking_tokens: 96})).toEqual([
    'Cause: Model stopped before completing the plan (incomplete_response)', 'Finish reason: MAX_TOKENS', 'Usage: output tokens 4000 · thinking tokens 96',
  ]);
  expect(describeFailure({reason: 'provider_http_error', http_status: 404, provider_status: 'NOT_FOUND'})).toContain('HTTP status: 404 NOT_FOUND');
  expect(describeFailure(undefined)).toEqual([]);
});

it('shows approval actor, prompt provenance and executed toolchain versions', () => {
  const run = {status: 'completed_pending_review', details: {
    assignment: {model_attempt_budget: 2}, agent: {id: 'dev', version: '1'}, model: {provider: 'gemini', model: 'fixture', version: 'declared'}, snapshot: {commit: 'abc', files: {}}, model_attempts: 1,
    plan: {summary: 'Fix add', steps: ['Edit'], risks: [], changes: [], instruction_sha256: 'b'.repeat(64), response_schema_sha256: 'c'.repeat(64)}, plan_sha256: 'd'.repeat(64),
    plan_approval: {actor_id: 'owner-1', at: '2026-12-08T08:00:00Z', plan_sha256: 'd'.repeat(64), kind: 'authenticated_owner_action'},
    execution: {started_at: 'x', commands: [{id: 'python.test', kind: 'test', language: 'python', argv: ['python'], exit_code: 0, stdout: '', stderr: '', status: 'passed', evidence_origin: 'actual_container_execution', container_removed: true}], source_modified: true, toolchain_versions: {python: 'Python 3.11.15'}},
    commands: [], events: [], independent_validation: {status: 'pending'}, canonical_evidence: {status: 'not_submitted'}, pmc_closure: 'not_performed',
  }} as unknown as CodingRun;
  const html = renderToStaticMarkup(<CodingEvidence run={run} />);
  expect(html).toContain('Plan approved by account owner-1');
  expect(html).toContain('not independent review');
  expect(html).toContain('instruction bbbbbbbbbbbb…');
  expect(html).toContain('Recorded toolchain versions: python Python 3.11.15');
});

it('marks only lost or 5xx outcomes as uncertain and shows the server error code', () => {
  const definitive = new ApiError(429, "This run's model-attempt budget is exhausted.", {code: 'budget_exhausted'});
  expect(errorText(definitive)).toBe("This run's model-attempt budget is exhausted. (budget_exhausted)");
  expect(outcomeUncertain(definitive)).toBe(false);
  expect(outcomeUncertain(new ApiError(503, 'Unavailable'))).toBe(true);
  expect(outcomeUncertain(new ApiError(0, 'Network failure'))).toBe(true);
  expect(errorText('not an error')).toContain('Reload to check its outcome');
});
