// Builder Studio: a local development stand-in for agent definitions.
// Shapes follow the joint contract (Builder Studio API, section A). Nothing here
// is BHIV Agent Builder/Registry approved; `registry_status` is always
// "not_registry_approved".

export const AGENT_ROLES = [
  'software_engineering',
  'ai_ml',
  'data_engineering',
  'analytics',
  'qa',
  'architecture',
  'devops',
] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export const AGENT_VERSION_STATUSES = [
  'draft',
  'tested',
  'approved',
  'active',
  'suspended',
  'retired',
] as const;
export type AgentVersionStatus = (typeof AGENT_VERSION_STATUSES)[number];

/** Operations a version may be granted; `read` is mandatory. */
export const AGENT_OPERATIONS = ['read', 'propose', 'write', 'execute'] as const;
export type AgentOperation = (typeof AGENT_OPERATIONS)[number];

/**
 * `flagged` (newer servers, the role-conflict scan) marks lines for the approver to read; it never
 * changes the overall result, which stays passed, failed or blocked.
 */
export type AgentCheckOutcome = 'passed' | 'failed' | 'blocked' | 'flagged';

export interface AgentTestCheck {
  id: string;
  outcome: AgentCheckOutcome;
  detail: string;
}

/** Deterministic server checks; no model is called (`live_model_check` stays "not_run"). */
export interface AgentTestEvidence {
  schema_version: string;
  checked_at: string;
  checks: AgentTestCheck[];
  live_model_check: string;
  result: AgentCheckOutcome;
}

export interface AgentActiveVersion {
  id: string;
  version_no: number;
  instruction_sha256: string;
  model_profile_ids: string[];
  operations: AgentOperation[];
  repository_ids: string[];
}

export interface AgentLatestVersion {
  id: string;
  version_no: number;
  status: AgentVersionStatus;
}

export interface AgentSummary {
  id: string;
  slug: string;
  name: string;
  role: AgentRole;
  description: string | null;
  supervisor_id: string | null;
  created_by: string;
  revision: number;
  registry_status: string;
  created_at: string;
  updated_at: string;
  active_version: AgentActiveVersion | null;
  latest_version: AgentLatestVersion | null;
}

export interface AgentVersion {
  id: string;
  agent_id: string;
  version_no: number;
  status: AgentVersionStatus;
  instruction_text: string;
  instruction_sha256: string;
  model_profile_ids: string[];
  operations: AgentOperation[];
  repository_ids: string[];
  test_evidence: AgentTestEvidence | null;
  created_by: string;
  /**
   * Everyone who created or edited this content or any version it was cloned from
   * (sorted). None of them may approve it. Absent from responses of older servers.
   */
  author_ids?: string[];
  approved_by: string | null;
  approved_at: string | null;
  activated_by: string | null;
  activated_at: string | null;
  revision: number;
  created_at: string;
  updated_at: string;
}

/** AgentSummary plus every version, newest first. */
export interface AgentDetail extends AgentSummary {
  versions: AgentVersion[];
}

/** Append-only audit row, returned newest first. */
export interface AgentEvent {
  id: string;
  agent_id: string;
  version_id: string | null;
  actor_id: string;
  action: string;
  data: Record<string, unknown> | null;
  created_at: string;
}

export interface AgentExport {
  schema_version: string;
  registry_status: string;
  agent: unknown;
  versions: unknown[];
  events: unknown[];
  sha256: string;
}

export interface AgentCreateInput {
  slug: string;
  name: string;
  role: AgentRole;
  description?: string;
  supervisor_id?: string;
  instruction_text?: string;
}

export interface AgentUpdateInput {
  name?: string;
  description?: string;
  role?: AgentRole;
  supervisor_id?: string | null;
}

export interface AgentVersionUpdateInput {
  instruction_text?: string;
  model_profile_ids?: string[];
  operations?: AgentOperation[];
  repository_ids?: string[];
}

/** Lifecycle transitions offered for a version, plus creating a new draft. */
export type AgentVersionAction = 'test' | 'approve' | 'activate' | 'suspend' | 'retire' | 'new_draft';
