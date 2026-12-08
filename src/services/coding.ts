import { apiRequest, ApiError, getApiBaseUrl } from './api';
import type { CodingAssignment, CodingCapabilities, CodingFailureDetails, CodingRun, CodingRunSummary } from '../types/coding';

type Pending = { key: string; body: unknown };
const pending = new Map<string, Pending>();
const storage = () => (typeof window !== 'undefined' ? window.sessionStorage : undefined);
const path = (id: string) => `/coding/runs/${encodeURIComponent(id)}`;

function storageKey(actor: string, operation: string) {
  return `bhiv_coding:${getApiBaseUrl()}:${actor}:${operation}`;
}
function clear(key: string) {
  pending.delete(key);
  try { storage()?.removeItem(key); } catch { /* memory fallback */ }
}
async function repeatable(actor: string, operation: string, endpoint: string, body: unknown): Promise<CodingRun> {
  const savedKey = storageKey(actor, operation);
  let request = pending.get(savedKey);
  if (!request) {
    try {
      const value = JSON.parse(storage()?.getItem(savedKey) || 'null');
      if (value && typeof value.key === 'string' && value.body) request = value;
    } catch { /* no persisted request */ }
  }
  request ??= { key: crypto.randomUUID(), body };
  pending.set(savedKey, request);
  try { storage()?.setItem(savedKey, JSON.stringify(request)); } catch { /* memory fallback */ }
  try {
    const result = await apiRequest<CodingRun>(endpoint, {
      method: 'POST', body: JSON.stringify(request.body),
      headers: { 'Idempotency-Key': request.key }, timeoutMs: 300000,
    });
    if (!['planning', 'running'].includes(result.status)) clear(savedKey);
    return result;
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) clear(savedKey);
    throw error;
  }
}
const revision = (run: CodingRun) => ({ expected_revision: run.revision });
const post = (run: CodingRun, action: string, data: unknown) =>
  apiRequest<CodingRun>(path(run.id) + '/' + action, { method: 'POST', body: JSON.stringify(data) });

export const codingApi = {
  capabilities: () => apiRequest<CodingCapabilities>('/coding/capabilities'),
  list: () => apiRequest<CodingRunSummary[]>('/coding/runs'),
  get: (id: string) => apiRequest<CodingRun>(path(id)),
  create: (actor: string, body: CodingAssignment) => repeatable(actor, 'create', '/coding/runs', body),
  plan: (actor: string, run: CodingRun) => repeatable(actor, run.id + ':plan', path(run.id) + '/plan', revision(run)),
  execute: (actor: string, run: CodingRun) => repeatable(actor, run.id + ':execute', path(run.id) + '/execute', revision(run)),
  approve: (run: CodingRun) => post(run, 'approve-plan', { ...revision(run), plan_sha256: run.details.plan_sha256 }),
  cancel: (run: CodingRun) => post(run, 'cancel', revision(run)),
  review: (run: CodingRun, decision: string, comment: string) => post(run, 'review', { ...revision(run), decision, comment }),
  revise: (actor: string, run: CodingRun, goal: string) => repeatable(actor, run.id + ':revise', path(run.id) + '/revise', { ...revision(run), goal }),
  evidence: (run: CodingRun) => apiRequest<unknown>(path(run.id) + '/evidence'),
  dataset: () => apiRequest<unknown>('/coding/evaluation/dataset'),
};

export function errorText(error: unknown) {
  if (!(error instanceof Error)) return 'Request failed. Reload to check its outcome.';
  const code = error instanceof ApiError && typeof error.data?.code === 'string' ? ` (${error.data.code})` : '';
  return error.message + code;
}

/** A 4xx is a definitive server answer; only lost or 5xx outcomes may still be pending. */
export const outcomeUncertain = (error: unknown) => !(error instanceof ApiError && error.status >= 400 && error.status < 500);

const reasons: Record<string, string> = {
  schema_validation: 'Model output failed the strict plan schema',
  invalid_json: 'Model output was not complete valid JSON',
  empty_response: 'Model returned no plan',
  oversized_response: 'Model output exceeded its size limit',
  incomplete_response: 'Model stopped before completing the plan',
  missing_candidate: 'Provider returned no completed candidate',
  unexpected_tool_output: 'Provider returned tool or non-text output',
  provider_contract_error: 'Provider response did not match the expected contract',
  provider_http_error: 'Provider rejected the request',
  timeout: 'Provider request timed out',
  network: 'Provider could not be reached',
  request_failed: 'Provider request failed',
};

/** Readable lines from bounded failure metadata. Values are already allow-listed by the API. */
export function describeFailure(details?: CodingFailureDetails): string[] {
  if (!details) return [];
  const lines = [`Cause: ${reasons[details.reason] || details.reason.replace(/_/g, ' ')} (${details.reason})`];
  if (details.fields?.length) lines.push('Fields: ' + details.fields.map(item => `${item.field} — ${item.type.replace(/_/g, ' ')}`).join('; '));
  if (details.finish_reason) lines.push(`Finish reason: ${details.finish_reason}`);
  const tokens = [
    details.output_tokens !== undefined && `output tokens ${details.output_tokens}`,
    details.thinking_tokens !== undefined && `thinking tokens ${details.thinking_tokens}`,
  ].filter(Boolean);
  if (tokens.length) lines.push('Usage: ' + tokens.join(' · '));
  if (details.http_status) lines.push(`HTTP status: ${details.http_status}${details.provider_status ? ` ${details.provider_status}` : ''}`);
  if (details.line) lines.push(`JSON position: line ${details.line}, column ${details.column ?? '?'}`);
  return lines;
}

export function codingStatus(status: string) {
  const labels: Record<string, string> = {
    inspected: 'Repository inspected', planning: 'Generating proposal', awaiting_approval: 'Plan approval required',
    approved: 'Plan approved · ready to run', running: 'Isolated execution in progress',
    completed_pending_review: 'Tests passed · review required', test_failed: 'Tests failed', timed_out: 'Execution timed out',
    blocked: 'Blocked', cancelled: 'Cancelled', revision_requested: 'Revision requested', rejected: 'Rejected',
    accepted_local_review: 'Accepted in local review · BHIV validation pending',
  };
  return labels[status] || status.replace(/_/g, ' ');
}
