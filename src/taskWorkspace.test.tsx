import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { tasksApi } from './services/tasks';
import { setApiBaseUrl } from './services/api';
import { TaskRecords } from './components/tasks/TaskRecords';
import { TaskFields } from './components/tasks/TaskFields';
import { PLAN_SECTIONS, emptyPlan, Registry, TaskRecord } from './types/tasks';

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});
const response = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});

describe('Foundation task contracts', () => {
  it('retains request key and original revision after an uncertain outcome', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(response({ id: 'attempt', status: 'succeeded' }));
    vi.stubGlobal('fetch', fetcher);
    await expect(tasksApi.generate('uncertain-task', 1)).rejects.toThrow('Network failure');
    await tasksApi.generate('uncertain-task', 2);
    await tasksApi.generate('uncertain-task', 4);
    const requests = fetcher.mock.calls.map(([, opts]) => opts);
    expect(requests[0].headers.get('Idempotency-Key')).toBe(
      requests[1].headers.get('Idempotency-Key'),
    );
    expect(JSON.parse(requests[1].body).expected_revision).toBe(1);
    expect(requests[2].headers.get('Idempotency-Key')).not.toBe(
      requests[1].headers.get('Idempotency-Key'),
    );
    expect(JSON.parse(requests[2].body).expected_revision).toBe(4);
  });

  it('retains a running request and clears a known conflict', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({ status: 'running' }))
      .mockResolvedValueOnce(response({ detail: 'Task changed' }, 409))
      .mockResolvedValue(response({ status: 'succeeded' }));
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.generate('running-task', 3);
    await expect(tasksApi.generate('running-task', 4)).rejects.toThrow('Task changed');
    await tasksApi.generate('running-task', 5);
    const keys = fetcher.mock.calls.map(([, opts]) => opts.headers.get('Idempotency-Key'));
    expect(keys[0]).toBe(keys[1]);
    expect(keys[1]).not.toBe(keys[2]);
  });

  it('sends record and task revisions for edits', async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ id: 'record' }));
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.editRecord(
      { id: 'task', revision: 4 } as never,
      { id: 'record', revision: 2 } as never,
      { kind: 'submission', title: 'Observed', summary: 'Done', evidence: 'Fixture' },
    );
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({
      expected_revision: 4,
      expected_record_revision: 2,
    });
  });

  it('defines exactly seven required plan sections and no pre-filled completion', () => {
    expect(Object.keys(PLAN_SECTIONS)).toHaveLength(7);
    expect(Object.values(emptyPlan()).filter(Boolean)).toEqual(['builder-guidance/1.0']);
  });

  it('keeps candidate records inert and hides mentor controls', () => {
    const record = {
      id: 'r',
      task_id: 't',
      author_id: 'candidate',
      kind: 'submission',
      revision: 1,
      review_status: 'unreviewed',
      created_at: '2026-12-02T00:00:00Z',
      updated_at: '2026-12-02T00:00:00Z',
      data: {
        kind: 'submission',
        title: '<script>attack()</script>',
        summary: 'Observed',
        evidence: 'Fixture',
      },
    } as TaskRecord;
    const html = renderToStaticMarkup(
      <TaskRecords
        records={[record]}
        userId="candidate"
        canReview={false}
        disabled={false}
        onSave={async () => true}
        onReview={async () => true}
      />,
    );
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('Accept submission');
    expect(html.split('</select>')[0]).not.toContain('value="mentor_comment"');
    expect(html).toContain('unreviewed');
  });

  it('shows unknown registry ownership without inventing readiness', () => {
    const registry = {
      registry_version: 'fixture',
      modules: [
        {
          id: 'future',
          name: 'Future module',
          purpose: 'Notes only',
          owner: 'UNKNOWN',
          current_state: 'UNVERIFIED',
        },
      ],
    } as Registry;
    const html = renderToStaticMarkup(
      <TaskFields
        value={{ title: '', description: '', owner: '', module_ids: [], due_date: null }}
        onChange={() => {}}
        registry={registry}
      />,
    );
    expect(html).toContain('UNKNOWN');
    expect(html).toContain('UNVERIFIED');
    expect(html).not.toContain('deployed');
  });
});
