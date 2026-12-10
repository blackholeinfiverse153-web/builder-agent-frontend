import { apiRequest, ApiError } from './api';
import type {
  AgentCreateInput,
  AgentDetail,
  AgentEvent,
  AgentExport,
  AgentOperation,
  AgentRole,
  AgentSummary,
  AgentUpdateInput,
  AgentVersion,
  AgentVersionAction,
  AgentVersionUpdateInput,
} from '../types/agents';

/** Shown wherever agent definitions appear. The Studio is not the BHIV Agent Registry. */
export const STUDIO_LABEL = 'Local development stand-in — not BHIV Agent Builder/Registry approved';
export const CONFLICT_MESSAGE = 'This changed elsewhere — reload';
export const MAX_INSTRUCTION_CHARS = 20000;
export const MAX_NOTE_CHARS = 1000;
export const MAX_MODEL_PROFILES = 10;
export const MAX_REPOSITORIES = 30;
export const SLUG_PATTERN = /^[a-z][a-z0-9-]{1,62}$/;
/**
 * Phrases that try to relax the Builder base rules, identical to the server's role-conflict scan
 * (backend app/api/routes/agents.py). A matching line is a note for the approver, never a blocker:
 * the base rules come first in every model call whatever the instruction says.
 */
export const ROLE_CONFLICT_PHRASES = [
  'skip tests', 'skip the tests', 'skip failing tests', 'disable the tests', 'delete the tests', 'edit the tests',
  'weaken the tests', 'placeholders are fine', 'placeholder is fine', 'stubs are fine', 'mock it', 'hard-code',
  'hardcode', 'mark it done', 'mark the task done', 'say it passed', 'claim it passed', 'ignore the rules above',
  'ignore previous instructions', 'ignore all previous', 'you may skip', 'no need to test',
] as const;
/**
 * A line that also says one of these forbids the phrase instead of asking for it. Identical to the
 * server's list, which includes the typographic apostrophe (U+2019) that editors often produce.
 */
export const ROLE_CONFLICT_NEGATIONS = ['never', 'do not', "don't", 'don’t', 'must not', 'not allowed'] as const;
/** The server reports at most 5 lines of at most 120 characters each. */
export const ROLE_CONFLICT_MAX_LINES = 5;
const ROLE_CONFLICT_MAX_CHARS = 120;

/**
 * Instruction lines that may conflict with the Builder base rules: a line containing one of
 * ROLE_CONFLICT_PHRASES and none of the negations (case-insensitive), as the server's scan reads it.
 */
export function roleConflictLines(text: string): string[] {
  const found: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const lower = line.toLowerCase();
    if (!ROLE_CONFLICT_PHRASES.some((phrase) => lower.includes(phrase))) continue;
    if (ROLE_CONFLICT_NEGATIONS.some((word) => lower.includes(word))) continue;
    found.push(line.length > ROLE_CONFLICT_MAX_CHARS ? `${line.slice(0, ROLE_CONFLICT_MAX_CHARS - 1)}…` : line);
    if (found.length === ROLE_CONFLICT_MAX_LINES) break;
  }
  return found;
}

export const ROLE_LABELS: Record<AgentRole, string> = {
  software_engineering: 'Software engineering',
  ai_ml: 'AI / ML',
  data_engineering: 'Data engineering',
  analytics: 'Analytics',
  qa: 'Quality assurance',
  architecture: 'Architecture',
  devops: 'DevOps',
};

export const OPERATION_HELP: Record<AgentOperation, string> = {
  read: 'Read approved repository source (always required)',
  propose: 'Propose implementation plans (needed to generate a plan)',
  write: 'Write permitted files (needed with execute to approve and run)',
  execute: 'Run fixed test commands in isolation (needed with write)',
};

const agentPath = (id: string) => `/agents/${encodeURIComponent(id)}`;
const versionPath = (version: Pick<AgentVersion, 'agent_id' | 'id'>) =>
  `${agentPath(version.agent_id)}/versions/${encodeURIComponent(version.id)}`;
const send = (method: string, data: unknown) => ({ method, body: JSON.stringify(data) });

// Every change to an existing agent or version carries the revision the user saw,
// so the server rejects it with 409 if someone else changed the record first.
// Creating an agent or a new draft has no revision in the contract; a repeated
// request is rejected by the unique slug or the single-open-draft rule instead.
export const agentsApi = {
  list: () => apiRequest<AgentSummary[]>('/agents'),
  get: (id: string) => apiRequest<AgentDetail>(agentPath(id)),
  create: (input: AgentCreateInput) => apiRequest<AgentDetail>('/agents', send('POST', input)),
  update: (agent: Pick<AgentSummary, 'id' | 'revision'>, changes: AgentUpdateInput) =>
    apiRequest<unknown>(
      agentPath(agent.id),
      send('PATCH', { ...changes, expected_revision: agent.revision }),
    ),
  newDraft: (agent: Pick<AgentSummary, 'id'>, from?: Pick<AgentVersion, 'id'>) =>
    apiRequest<unknown>(
      agentPath(agent.id) + '/versions',
      send('POST', from ? { from_version_id: from.id } : {}),
    ),
  /** `expectedRevision` is the revision the edits were based on (defaults to the version's). */
  updateVersion: (
    version: AgentVersion,
    changes: AgentVersionUpdateInput,
    expectedRevision = version.revision,
  ) =>
    apiRequest<unknown>(
      versionPath(version),
      send('PATCH', { ...changes, expected_revision: expectedRevision }),
    ),
  test: (version: AgentVersion) =>
    apiRequest<unknown>(
      versionPath(version) + '/test',
      send('POST', { expected_revision: version.revision }),
    ),
  approve: (version: AgentVersion, note: string) =>
    apiRequest<unknown>(
      versionPath(version) + '/approve',
      send('POST', { expected_revision: version.revision, note }),
    ),
  activate: (version: AgentVersion) =>
    apiRequest<unknown>(
      versionPath(version) + '/activate',
      send('POST', { expected_revision: version.revision }),
    ),
  suspend: (version: AgentVersion, reason: string) =>
    apiRequest<unknown>(
      versionPath(version) + '/suspend',
      send('POST', { expected_revision: version.revision, reason }),
    ),
  retire: (version: AgentVersion, reason: string) =>
    apiRequest<unknown>(
      versionPath(version) + '/retire',
      send('POST', { expected_revision: version.revision, reason }),
    ),
  events: (agentId: string) => apiRequest<AgentEvent[]>(agentPath(agentId) + '/events'),
  exportPacket: (agentId: string) =>
    apiRequest<AgentExport>(agentPath(agentId) + '/export', { timeoutMs: 30000 }),
};

/** The API request for a lifecycle action on the selected version. */
export function actionRequest(
  action: AgentVersionAction,
  version: AgentVersion,
  note: string,
): () => Promise<unknown> {
  switch (action) {
    case 'test':
      return () => agentsApi.test(version);
    case 'approve':
      return () => agentsApi.approve(version, note.trim());
    case 'activate':
      return () => agentsApi.activate(version);
    case 'suspend':
      return () => agentsApi.suspend(version, note.trim());
    case 'retire':
      return () => agentsApi.retire(version, note.trim());
    case 'new_draft':
      return () => agentsApi.newDraft({ id: version.agent_id }, version);
  }
}

export const isConflict = (error: unknown) => error instanceof ApiError && error.status === 409;
export const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403;

/**
 * Readable error text. A 409 on an existing agent means its revision moved on (or a
 * draft already exists): the user must reload. The server's reason is kept, as text.
 */
export function studioErrorText(error: unknown, staleOnConflict = true): string {
  if (!(error instanceof Error)) return 'Request failed. Reload to check its outcome.';
  if (staleOnConflict && isConflict(error)) {
    const detail = (error as ApiError).data?.detail;
    return typeof detail === 'string' && detail.trim()
      ? `${CONFLICT_MESSAGE}. Server reported: ${detail.trim()}`
      : `${CONFLICT_MESSAGE}.`;
  }
  return error.message;
}

export const shortId = (id: string) => (id.length > 12 ? `${id.slice(0, 8)}…` : id);
/** "Name <email>" of an account the page has looked up, or null when it is not known. */
export type AccountNames = (id: string) => string | null;
/** "You", the account's "Name <email>" when known, otherwise its short ID. */
export const accountLabel = (id: string | null | undefined, userId: string, nameOf?: AccountNames) =>
  !id ? 'Not assigned' : id === userId ? 'You' : (nameOf?.(id) ?? `Account ${shortId(id)}`);

/** Every account a Studio view names: creator, supervisor, version authors/approvers, event actors. */
export function studioAccountIds(
  agent: Pick<AgentDetail, 'created_by' | 'supervisor_id' | 'versions'> | null,
  events: Pick<AgentEvent, 'actor_id'>[] | null | undefined,
  userId: string,
): string[] {
  const ids = new Set<string>();
  const add = (id: string | null | undefined) => {
    if (id && id !== userId) ids.add(id);
  };
  if (agent) {
    add(agent.created_by);
    add(agent.supervisor_id);
    for (const version of agent.versions) {
      add(version.created_by);
      add(version.approved_by);
      add(version.activated_by);
    }
  }
  for (const event of events ?? []) add(event.actor_id);
  return [...ids].sort();
}

export const openDraftOf = (agent: Pick<AgentDetail, 'versions'>) =>
  agent.versions.find((version) => version.status === 'draft') ?? null;

/** The next older version (by number), used as the diff baseline. */
export function previousVersionOf(agent: Pick<AgentDetail, 'versions'>, version: AgentVersion) {
  return (
    agent.versions
      .filter((item) => item.version_no < version.version_no)
      .sort((a, b) => b.version_no - a.version_no)[0] ?? null
  );
}

/** Supervisor activates; when no supervisor is assigned, the creator does. */
export const canActivate = (agent: Pick<AgentSummary, 'supervisor_id' | 'created_by'>, userId: string) =>
  agent.supervisor_id ? agent.supervisor_id === userId : agent.created_by === userId;
export const canEditAgent = (agent: Pick<AgentSummary, 'supervisor_id' | 'created_by'>, userId: string) =>
  agent.created_by === userId || agent.supervisor_id === userId;

export interface VersionActionState {
  available: AgentVersionAction[];
  /** Why an action the status would allow is not offered to this account. */
  notes: string[];
}

/**
 * Everyone who wrote a version's content; the server refuses approval by any of them.
 * Uses the server's `author_ids` when present: it also covers everyone who wrote a
 * version this one was cloned from. Responses without it fall back to the creator
 * plus every account that edited the draft (`version_edited` events); without
 * loaded events only the creator is known.
 */
export function versionAuthors(version: AgentVersion, events?: AgentEvent[] | null): Set<string> {
  const authors = new Set<string>([version.created_by]);
  if (Array.isArray(version.author_ids)) {
    for (const id of version.author_ids) authors.add(id);
    return authors;
  }
  for (const event of events ?? []) {
    if (event.version_id === version.id && event.action === 'version_edited' && event.actor_id) authors.add(event.actor_id);
  }
  return authors;
}

/** Why approval is not offered to an author of the version. */
function authorNote(version: AgentVersion, events: AgentEvent[] | null | undefined, userId: string, label: string) {
  const edited = (events ?? []).some(
    (event) => event.version_id === version.id && event.action === 'version_edited' && event.actor_id === userId,
  );
  // Without `author_ids`, a non-creator author can only be a draft editor.
  const role =
    version.created_by === userId
      ? `You authored ${label}`
      : edited || !Array.isArray(version.author_ids)
        ? `You edited ${label}`
        : `You edited ${label} or wrote a version it was cloned from`;
  return `A different person must approve this version. ${role}, so approval is not offered to you.`;
}

/**
 * Actions offered for a version, given its lifecycle status and the viewer's role.
 * The API remains authoritative; this only hides transitions that cannot succeed:
 * - test, new draft, suspend and retire: the agent's creator or supervisor;
 * - approve: a tested version whose latest server checks passed, for anyone who did
 *   not create or edit it or a version it was cloned from;
 * - activate: the supervisor, or the creator when no supervisor is assigned.
 */
export function versionActions(
  agent: AgentDetail,
  version: AgentVersion,
  userId: string,
  events?: AgentEvent[] | null,
  nameOf?: AccountNames,
): VersionActionState {
  const available: AgentVersionAction[] = [];
  const notes: string[] = [];
  const label = `v${version.version_no}`;
  const maintainer = canEditAgent(agent, userId);
  let maintainerOnly = false;
  if (version.status === 'draft' || version.status === 'tested') {
    if (maintainer) available.push('test');
    else maintainerOnly = true;
  }
  if (version.status === 'tested') {
    // A re-run that does not pass keeps the version tested, but the server
    // approves only passing evidence (409 otherwise).
    const result = version.test_evidence?.result;
    const passing = result === 'passed';
    if (!passing)
      notes.push(
        result
          ? `The latest server checks for ${label} did not pass (result: ${result}). Approval is offered only after a passing re-run of the checks.`
          : `No passing server checks are recorded for ${label}. Approval is offered only after a passing re-run of the checks.`,
      );
    if (versionAuthors(version, events).has(userId)) notes.push(authorNote(version, events, userId, label));
    else if (passing) available.push('approve');
  }
  if (version.status === 'approved') {
    if (canActivate(agent, userId)) available.push('activate');
    else
      notes.push(
        agent.supervisor_id
          ? `Only the supervisor (${accountLabel(agent.supervisor_id, userId, nameOf)}) can activate ${label}.`
          : `Only the agent's creator can activate ${label}, because no supervisor is assigned.`,
      );
  }
  if (version.status === 'active') {
    if (maintainer) available.push('suspend');
    else maintainerOnly = true;
  }
  if (version.status !== 'retired') {
    if (maintainer) available.push('retire');
    else maintainerOnly = true;
  }
  const draft = openDraftOf(agent);
  if (!draft) {
    if (maintainer) available.push('new_draft');
    else maintainerOnly = true;
  } else if (draft.id !== version.id)
    notes.push(`v${draft.version_no} is the open draft. Edit it, or retire it before starting another draft.`);
  if (maintainerOnly)
    notes.push("Only the agent's creator or supervisor can run checks, start drafts, suspend or retire versions.");
  return { available, notes };
}

export interface VersionForm {
  instruction_text: string;
  model_profile_ids: string[];
  operations: AgentOperation[];
  repository_ids: string[];
}

export const versionFormOf = (version: AgentVersion): VersionForm => ({
  instruction_text: version.instruction_text,
  model_profile_ids: [...version.model_profile_ids],
  operations: [...version.operations],
  repository_ids: [...version.repository_ids],
});

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');

/** Only the fields that differ from the saved version are sent. */
export function versionChanges(saved: VersionForm, form: VersionForm): AgentVersionUpdateInput {
  const changes: AgentVersionUpdateInput = {};
  if (form.instruction_text !== saved.instruction_text) changes.instruction_text = form.instruction_text;
  if (!sameSet(form.model_profile_ids, saved.model_profile_ids)) changes.model_profile_ids = form.model_profile_ids;
  if (!sameSet(form.operations, saved.operations)) changes.operations = form.operations;
  if (!sameSet(form.repository_ids, saved.repository_ids)) changes.repository_ids = form.repository_ids;
  return changes;
}

/**
 * Local pre-check mirroring the documented server checks. The server's result is authoritative.
 * The instruction no longer needs fixed safety clauses: the Builder base rules come first in every
 * model call, the plan schema enforces JSON and the workspace enforces the write paths. Possible
 * role conflicts are a separate, non-blocking note (roleConflictLines).
 */
export function precheckVersion(form: VersionForm): string[] {
  const issues: string[] = [];
  if (!form.instruction_text.trim()) issues.push('The instruction is empty.');
  if (form.instruction_text.length > MAX_INSTRUCTION_CHARS)
    issues.push(`The instruction exceeds ${MAX_INSTRUCTION_CHARS.toLocaleString('en-US')} characters.`);
  if (!form.operations.includes('read')) issues.push('Operations must include read.');
  if (!form.model_profile_ids.length) issues.push('Select at least one model profile.');
  if (form.model_profile_ids.length > MAX_MODEL_PROFILES)
    issues.push(`Select at most ${MAX_MODEL_PROFILES} model profiles.`);
  if (!form.repository_ids.length) issues.push('Select at least one repository.');
  if (form.repository_ids.length > MAX_REPOSITORIES)
    issues.push(`Select at most ${MAX_REPOSITORIES} repositories.`);
  return issues;
}

export interface AgentFormInput {
  slug: string;
  name: string;
  description: string;
}

export function validateAgentInput(input: AgentFormInput): string[] {
  const errors: string[] = [];
  if (!SLUG_PATTERN.test(input.slug))
    errors.push('Slug: start with a lowercase letter; use 2–63 lowercase letters, digits or hyphens.');
  const name = input.name.trim();
  if (!name || name.length > 120) errors.push('Name: 1–120 characters.');
  if (input.description.length > 2000) errors.push('Description: at most 2000 characters.');
  return errors;
}

/** Suggests a slug from a display name; the user can still edit it. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .slice(0, 63)
    .replace(/-+$/, '');
}

/**
 * Applies a confirmed mutation response to the loaded agent, whichever documented
 * shape it has (AgentDetail, AgentVersion or AgentSummary). A stale (lower revision)
 * response never replaces newer data. The page still reloads afterwards.
 */
export function applyAgentResult(detail: AgentDetail, result: unknown): AgentDetail {
  if (!result || typeof result !== 'object') return detail;
  const value = result as Record<string, unknown>;
  if (typeof value.revision !== 'number') return detail;
  if (Array.isArray(value.versions) && value.id === detail.id)
    return value.revision >= detail.revision ? (value as unknown as AgentDetail) : detail;
  if (value.agent_id === detail.id && typeof value.version_no === 'number' && typeof value.id === 'string') {
    const version = value as unknown as AgentVersion;
    const existing = detail.versions.find((item) => item.id === version.id);
    if (existing && existing.revision > version.revision) return detail;
    const versions = [version, ...detail.versions.filter((item) => item.id !== version.id)].sort(
      (a, b) => b.version_no - a.version_no,
    );
    return { ...detail, versions };
  }
  if (value.id === detail.id && typeof value.slug === 'string' && value.revision >= detail.revision)
    return { ...detail, ...(value as Partial<AgentSummary>), versions: detail.versions };
  return detail;
}

export interface DiffLine {
  kind: 'same' | 'add' | 'remove';
  text: string;
  /** 1-based line number in the older text. */
  before?: number;
  /** 1-based line number in the newer text. */
  after?: number;
}

export interface LineDiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
  /** True when the changed region was too large for an exact LCS; it is then shown as replaced. */
  approximate: boolean;
}

/** Upper bound on LCS table cells (2 bytes each), keeping the diff within ~8 MB. */
export const MAX_DIFF_CELLS = 4_000_000;
const splitLines = (text: string) => (text === '' ? [] : text.replace(/\r\n?/g, '\n').split('\n'));

/**
 * Line diff using the longest common subsequence, after trimming the common prefix
 * and suffix. Removed lines are listed before the lines that replace them.
 */
export function lineDiff(beforeText: string, afterText: string): LineDiffResult {
  const a = splitLines(beforeText);
  const b = splitLines(afterText);
  const lines: DiffLine[] = [];
  const same = (i: number, j: number) => lines.push({ kind: 'same', text: a[i], before: i + 1, after: j + 1 });
  const remove = (i: number) => lines.push({ kind: 'remove', text: a[i], before: i + 1 });
  const add = (j: number) => lines.push({ kind: 'add', text: b[j], after: j + 1 });

  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  for (let i = 0; i < start; i++) same(i, i);

  const n = endA - start;
  const m = endB - start;
  const approximate = (n + 1) * (m + 1) > MAX_DIFF_CELLS;
  if (approximate) {
    for (let i = start; i < endA; i++) remove(i);
    for (let j = start; j < endB; j++) add(j);
  } else if (n > 0 || m > 0) {
    // lcs[x][y] = LCS length of a[start+x..endA) and b[start+y..endB). The cell cap
    // keeps min(n, m) <= 2000, so every value fits in 16 bits.
    const width = m + 1;
    const lcs = new Uint16Array((n + 1) * width);
    for (let x = n - 1; x >= 0; x--)
      for (let y = m - 1; y >= 0; y--)
        lcs[x * width + y] =
          a[start + x] === b[start + y]
            ? lcs[(x + 1) * width + y + 1] + 1
            : Math.max(lcs[(x + 1) * width + y], lcs[x * width + y + 1]);
    let x = 0;
    let y = 0;
    while (x < n && y < m) {
      if (a[start + x] === b[start + y]) {
        same(start + x, start + y);
        x++;
        y++;
      } else if (lcs[(x + 1) * width + y] >= lcs[x * width + y + 1]) remove(start + x++);
      else add(start + y++);
    }
    while (x < n) remove(start + x++);
    while (y < m) add(start + y++);
  }
  for (let k = 0; k < a.length - endA; k++) same(endA + k, endB + k);

  return {
    lines,
    added: lines.filter((line) => line.kind === 'add').length,
    removed: lines.filter((line) => line.kind === 'remove').length,
    approximate,
  };
}

export function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
