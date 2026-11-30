import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { promptsApi, setApiBaseUrl } from './services/api';
import {
  executeApprovalAction,
  parseProposedChanges,
  getAiProviderStatus,
} from './utils/aiWorkflow';
import { SandboxPage } from './pages/SandboxPage';
import { ReviewEvidence } from './components/editor/ReviewEvidence';
import { GenerationJobItem } from './types';

const job: GenerationJobItem = {
  id: 'job-test',
  project_id: 'p1',
  status: 'pending_review',
  ai_provider: 'gemini',
  created_at: '2026-11-30T00:00:00Z',
};
const jsonResponse = (body: unknown) => ({ ok: true, status: 201, json: async () => body });

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});

describe('Durable source review', () => {
  it('reuses a request key after a lost response and rotates it after a known outcome', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValue(jsonResponse({ id: 'prompt', status: 'pending_review' }));
    vi.stubGlobal('fetch', fetcher);
    await expect(promptsApi.submit('replay-project', 'build service')).rejects.toThrow(
      'Network failure',
    );
    await promptsApi.submit('replay-project', 'build service');
    await promptsApi.submit('replay-project', 'build service');
    const keys = fetcher.mock.calls.map(([, options]) => options.headers.get('Idempotency-Key'));
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[1]);
  });

  it('retains the same key while a request is still running', async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: 'prompt', status: 'running' }));
    vi.stubGlobal('fetch', fetcher);
    await promptsApi.submit('running-project', 'build');
    await promptsApi.submit('running-project', 'build');
    expect(fetcher.mock.calls[0][1].headers.get('Idempotency-Key')).toBe(
      fetcher.mock.calls[1][1].headers.get('Idempotency-Key'),
    );
  });

  it('keeps confirmed approval when refreshing files fails', async () => {
    const approved = { ...job, status: 'approved' };
    const result = await executeApprovalAction({
      job,
      proposedChanges: [],
      projectId: 'p1',
      previousSelectedFile: null,
      approveJob: async () => approved,
      fetchFiles: async () => {
        throw new Error('network failure');
      },
    });
    expect(result.updatedJob.status).toBe('approved');
    expect(result.refreshWarning).toContain('approved and saved');
  });

  it('does not report an unconfirmed approval as success', async () => {
    await expect(
      executeApprovalAction({
        job,
        proposedChanges: [],
        projectId: 'p1',
        previousSelectedFile: null,
        approveJob: async () => job,
        fetchFiles: async () => [],
      }),
    ).rejects.toThrow('did not confirm');
  });

  it('rejects malformed proposal entries as a whole', () => {
    expect(
      parseProposedChanges(
        '[{"path":"/safe.py","content":"x=1","language":"python","action":"create"},null]',
      ),
    ).toEqual([]);
    expect(parseProposedChanges('[{"path":14,"content":false}]')).toEqual([]);
  });

  it('does not invent execution requests or verified runtime controls', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/sandbox">
        <SandboxPage />
      </StaticRouter>,
    );
    expect(html).toContain('Code execution is unavailable');
    expect(html).not.toContain('Approve &amp; Execute');
    expect(html).not.toContain('512 MB');
    expect(html).not.toContain('req-1');
  });

  it('marks legacy evidence as unavailable and spells out validation limits', () => {
    const html = renderToStaticMarkup(<ReviewEvidence job={job} />);
    expect(html).toContain('Legacy proposal');
    expect(html).toContain('disabled');
    expect(html).toContain('Independent acceptance is not recorded');
  });

  it('does not claim a selected provider without credentials is available', () => {
    const display = getAiProviderStatus(
      {
        status: 'healthy',
        version: '1',
        environment: 'test',
        python_version: '3',
        database_url_configured: true,
        ai_provider: 'gemini',
        require_human_approval: true,
        provider_configured: false,
      },
      false,
      null,
    );
    expect(display.gateLabel).toContain('key missing');
  });
});
