import { apiRequest, ApiError, getApiBaseUrl } from './api';
import type { CodingAssignment, CodingCapabilities, CodingExecutionEvent, CodingFailureDetails, CodingRun, CodingRunSummary } from '../types/coding';

type Pending = { key: string; body: unknown };
/**
 * How a saved, unconfirmed request may be reused:
 * - 'body': only for identical input (intake and revision text the user can edit);
 * - 'operation': for the same run operation, whatever revision the UI now shows
 *   (plan/execute replays must resend the original revision to get the saved outcome).
 */
type ReplayScope = 'body' | 'operation';
export interface RepeatOptions {
  /** Called before a saved request is resent with its original Idempotency-Key. */
  onReplay?: () => void;
}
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
function saved(key: string): Pending | undefined {
  const memory = pending.get(key);
  if (memory) return memory;
  try {
    const value = JSON.parse(storage()?.getItem(key) || 'null');
    if (value && typeof value.key === 'string' && value.body) return value;
  } catch { /* no persisted request */ }
  return undefined;
}

/** Key-order independent JSON, so a retried request is compared by its content. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(item => stableJson(item === undefined ? null : item)).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

async function repeatable(actor: string, operation: string, endpoint: string, body: unknown, scope: ReplayScope, options: RepeatOptions = {}): Promise<CodingRun> {
  const savedKey = storageKey(actor, operation);
  let request = saved(savedKey);
  // Edited input is a new request: never resend an older, different body under its key.
  if (request && scope === 'body' && stableJson(request.body) !== stableJson(body)) {
    clear(savedKey);
    request = undefined;
  }
  if (request) options.onReplay?.();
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
  /** Visible runs; `taskId` narrows them to one task (servers with the task-scoped listing). */
  list: (taskId?: string) =>
    apiRequest<CodingRunSummary[]>(taskId ? `/coding/runs?task_id=${encodeURIComponent(taskId)}` : '/coding/runs'),
  get: (id: string) => apiRequest<CodingRun>(path(id)),
  create: (actor: string, body: CodingAssignment, options?: RepeatOptions) =>
    repeatable(actor, 'create', '/coding/runs', body, 'body', options),
  plan: (actor: string, run: CodingRun, options?: RepeatOptions) =>
    repeatable(actor, run.id + ':plan', path(run.id) + '/plan', revision(run), 'operation', options),
  execute: (actor: string, run: CodingRun, options?: RepeatOptions) =>
    repeatable(actor, run.id + ':execute', path(run.id) + '/execute', revision(run), 'operation', options),
  approve: (run: CodingRun) => post(run, 'approve-plan', { ...revision(run), plan_sha256: run.details.plan_sha256 }),
  cancel: (run: CodingRun) => post(run, 'cancel', revision(run)),
  review: (run: CodingRun, decision: string, comment: string) => post(run, 'review', { ...revision(run), decision, comment }),
  revise: (actor: string, run: CodingRun, goal: string, options?: RepeatOptions) =>
    repeatable(actor, run.id + ':revise', path(run.id) + '/revise', { ...revision(run), goal }, 'body', options),
  evidence: (run: CodingRun) => apiRequest<unknown>(path(run.id) + '/evidence'),
  /** Proposed TANTRA execution_event mapping. Export only: nothing is sent anywhere. */
  executionEvent: (id: string) => apiRequest<CodingExecutionEvent>(path(id) + '/execution-event'),
  dataset: () => apiRequest<unknown>('/coding/evaluation/dataset'),
};

/** The server's machine-readable error code, when it sent one. */
export const errorCode = (error: unknown): string | null =>
  error instanceof ApiError && typeof error.data?.code === 'string' ? error.data.code : null;

export function errorText(error: unknown) {
  if (!(error instanceof Error)) return 'Request failed. Reload to check its outcome.';
  const code = errorCode(error);
  return error.message + (code ? ` (${code})` : '');
}

/** Codes meaning a run's pinned Builder Studio version can no longer do work (capabilities may be stale). */
export const AGENT_STOP_CODES = ['agent_suspended', 'agent_not_active', 'agent_version_not_found'];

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
