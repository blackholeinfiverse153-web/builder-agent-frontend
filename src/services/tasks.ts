import { apiRequest, ApiError, getApiBaseUrl, getAuthToken, clearAuthToken } from './api';
import type {
  BuilderTask,
  GuidanceAttempt,
  Plan,
  RecordData,
  Registry,
  TaskEvent,
  TaskInput,
  TaskRecord,
} from '../types/tasks';

const path = (id: string) => `/tasks/${encodeURIComponent(id)}`;
const json = (method: string, data: unknown) => ({ method, body: JSON.stringify(data) });
type Pending = { key: string; revision: number };
const pending = new Map<string, Pending>();
const storage = () => (typeof window !== 'undefined' ? window.sessionStorage : undefined);

async function generate(id: string, revision: number): Promise<GuidanceAttempt> {
  const storageKey = `bhiv_guidance_${id}`;
  let request = pending.get(storageKey);
  if (!request) {
    try {
      const saved = JSON.parse(storage()?.getItem(storageKey) || 'null');
      if (saved && typeof saved.key === 'string' && Number.isInteger(saved.revision))
        request = saved;
    } catch {
      /* unavailable storage does not prevent a request */
    }
  }
  request ??= { key: crypto.randomUUID(), revision };
  pending.set(storageKey, request);
  try {
    storage()?.setItem(storageKey, JSON.stringify(request));
  } catch {
    /* memory fallback */
  }
  const clear = () => {
    pending.delete(storageKey);
    try {
      storage()?.removeItem(storageKey);
    } catch {
      /* memory fallback */
    }
  };
  try {
    const result = await apiRequest<GuidanceAttempt>(path(id) + '/guidance', {
      ...json('POST', { expected_revision: request.revision }),
      headers: { 'Idempotency-Key': request.key },
      timeoutMs: 155000,
    });
    if (result.status !== 'running') clear();
    return result;
  } catch (error) {
    // Unknown/5xx outcomes retain the same key and original revision across retries/reloads.
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) clear();
    throw error;
  }
}

export const tasksApi = {
  registry: () => apiRequest<Registry>('/modules'),
  list: (archived = false, offset = 0) =>
    apiRequest<BuilderTask[]>(`/tasks?archived=${archived}&offset=${offset}&limit=50`),
  create: (data: TaskInput) => apiRequest<BuilderTask>('/tasks', json('POST', data)),
  get: (id: string) => apiRequest<BuilderTask>(path(id)),
  update: (
    task: BuilderTask,
    data: TaskInput & { status: BuilderTask['status']; archived: boolean },
  ) =>
    apiRequest<BuilderTask>(
      path(task.id),
      json('PATCH', { ...data, expected_revision: task.revision }),
    ),
  assign: (task: BuilderTask, assignee: string, mentor: string) =>
    apiRequest<BuilderTask>(
      path(task.id) + '/assign',
      json('POST', {
        expected_revision: task.revision,
        assignee_email: assignee || null,
        mentor_email: mentor || null,
      }),
    ),
  savePlan: (task: BuilderTask, plan: Plan) =>
    apiRequest<BuilderTask>(
      path(task.id) + '/plan',
      json('PATCH', { expected_revision: task.revision, plan }),
    ),
  review: (task: BuilderTask, decision: 'approved' | 'changes_requested', comment: string) =>
    apiRequest<BuilderTask>(
      path(task.id) + '/review',
      json('POST', { expected_revision: task.revision, decision, comment }),
    ),
  generate,
  attempts: (id: string) => apiRequest<GuidanceAttempt[]>(path(id) + '/guidance'),
  records: (id: string) => apiRequest<TaskRecord[]>(path(id) + '/records'),
  events: (id: string) => apiRequest<TaskEvent[]>(path(id) + '/events'),
  addRecord: (task: BuilderTask, data: RecordData) =>
    apiRequest<TaskRecord>(
      path(task.id) + '/records',
      json('POST', { expected_revision: task.revision, data }),
    ),
  editRecord: (task: BuilderTask, record: TaskRecord, data: RecordData) =>
    apiRequest<TaskRecord>(
      path(task.id) + `/records/${record.id}`,
      json('PATCH', {
        expected_revision: task.revision,
        expected_record_revision: record.revision,
        data,
      }),
    ),
  reviewRecord: (
    task: BuilderTask,
    record: TaskRecord,
    decision: 'approved' | 'changes_requested',
    comment: string,
  ) =>
    apiRequest<TaskRecord>(
      path(task.id) + `/records/${record.id}/review`,
      json('POST', {
        expected_revision: task.revision,
        expected_record_revision: record.revision,
        decision,
        comment,
      }),
    ),
  async download(id: string, format: 'json' | 'markdown') {
    const response = await fetch(`${getApiBaseUrl()}${path(id)}/export?format=${format}`, {
      headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 401) clearAuthToken();
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.detail || 'Export failed. Reload and try again.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `task-${id}.${format === 'json' ? 'json' : 'md'}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
