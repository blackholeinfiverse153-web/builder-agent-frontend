import { codingApi } from '../../services/coding';
import type { CodingExecutionEvent } from '../../types/coding';

/** A file-name-safe form of a server identifier. */
export const safeFileName = (value: string) => value.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 120) || 'run';

/** Saves JSON as a local file; nothing is uploaded or sent. */
export function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads GET /coding/runs/{id}/execution-event: a proposed TANTRA
 * execution_event mapping that the backend marks as not sent.
 */
export async function downloadExecutionEvent(runId: string): Promise<CodingExecutionEvent> {
  const value = await codingApi.executionEvent(runId);
  downloadJson(value, `coding-${safeFileName(runId)}-execution-event.json`);
  return value;
}
