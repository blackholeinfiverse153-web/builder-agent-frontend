import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { codingApi, codingStatus } from './services/coding';
import { setApiBaseUrl } from './services/api';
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

it('renders approval provenance, prompt provenance, diagnostics, attempts, and toolchain versions safely', () => {
  const run = {
    status: 'blocked',
    details: {
      assignment: {model_attempt_budget: 2},
      agent: {id: 'dev', version: '1'},
      model: {provider: 'gemini', model: 'gemini-3.5-flash-lite', version: 'declared'},
      snapshot: {commit: 'abc', files: {}},
      model_attempts: 1,
      failure: {
        code: 'invalid_output',
        message: 'Proposal failed validation.',
        details: {reason: 'schema_validation', fields: ['<script>bad</script>']},
      },
      planning_attempts: [
        {attempt: 1, at: '2026-12-09T00:00:00Z', outcome: 'invalid_output', tokens_used: 120, resolved_model: 'gemini-3.5-flash-lite'},
      ],
      plan: {
        summary: 'Bounded change',
        steps: ['Step 1'],
        risks: [],
        changes: [],
        instruction_sha256: 'inst-sha',
        response_schema_sha256: 'schema-sha',
      },
      plan_sha256: 'plan-sha',
      plan_approval: {
        actor_id: 'owner-1',
        at: '2026-12-09T00:01:00Z',
        plan_sha256: 'plan-sha',
        kind: 'authenticated_owner_action',
      },
      execution: {
        started_at: '2026-12-09T00:02:00Z',
        source_modified: true,
        toolchain_versions: {python: 'Python 3.11.15', javascript: 'v22.23.5'},
        commands: [],
      },
      commands: [],
      events: [],
      independent_validation: {status: 'pending'},
      canonical_evidence: {status: 'not_submitted'},
      pmc_closure: 'not_performed',
    },
  } as unknown as CodingRun;
  const html = renderToStaticMarkup(<CodingEvidence run={run} />);
  expect(html).toContain('schema_validation');
  expect(html).toContain('&lt;script&gt;bad&lt;/script&gt;');
  expect(html).toContain('Planning attempts (1)');
  expect(html).toContain('Owner approval recorded');
  expect(html).toContain('owner-1');
  expect(html).toContain('inst-sha');
  expect(html).toContain('schema-sha');
  expect(html).toContain('Python 3.11.15');
  expect(html).toContain('v22.23.5');
});
