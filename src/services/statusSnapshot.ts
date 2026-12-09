import { apiBlobRequest } from './api';

/**
 * Read-only task status snapshot in the PROPOSED BIQOS contract
 * (`builder-status-snapshot/0.1-proposed`, GET /status/snapshot?task_id=). It names the
 * authorities (Niyantran for assignment and closure, Parikshak quality via Niyantran, Bucket
 * evidence pending), Builder's own facts, and Niyantran values only as last observed. It is a
 * download for review: nothing is sent to BIQOS or anywhere else.
 */
export const STATUS_SNAPSHOT_SCHEMA = 'builder-status-snapshot/0.1-proposed';

export const statusSnapshotPath = (taskId: string) =>
  `/status/snapshot?task_id=${encodeURIComponent(taskId)}`;

export const statusSnapshotFilename = (taskId: string) =>
  `status-snapshot-${taskId.replace(/[^A-Za-z0-9._-]/g, '_')}.json`;

/**
 * Downloads the server's snapshot bytes unchanged (its sha256 covers the server's own
 * serialisation, so the file is not re-encoded here).
 */
export async function downloadStatusSnapshot(taskId: string): Promise<void> {
  const blob = await apiBlobRequest(statusSnapshotPath(taskId), { timeoutMs: 30000 });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = statusSnapshotFilename(taskId);
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
