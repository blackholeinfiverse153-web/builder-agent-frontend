/** Every run status the backend writes (app/coding/service.py). */
export const CODING_RUN_STATUSES = [
  'inspected',
  'planning',
  'awaiting_approval',
  'approved',
  'running',
  'completed_pending_review',
  'test_failed',
  'timed_out',
  'blocked',
  'cancelled',
  'revision_requested',
  'rejected',
  'accepted_local_review',
] as const;
export type CodingRunStatus = (typeof CODING_RUN_STATUSES)[number];

export interface CodingCommand {
  id: string;
  language: string;
  kind: 'syntax' | 'test';
  argv: string[];
  timeout_seconds: number;
}
/** An enrolled reviewer as the server describes it (newer servers; `reviewer_ids` stays the source of truth). */
export interface CodingReviewer {
  id: string;
  /** Null or empty when the server has no account for this ID. */
  email: string | null;
  display_name: string | null;
  /** An active builder other than the caller: someone who can review the caller's run. */
  available: boolean;
  /** Why not, when not available: you, inactive, not_builder or unknown_account. */
  unavailable_reason?: string | null;
}
export interface CodingRepository {
  id: string;
  name: string;
  commit: string;
  read_paths: string[];
  write_paths: string[];
  reviewer_ids: string[];
  /** Names and availability of `reviewer_ids`; absent on older servers. */
  reviewers?: CodingReviewer[];
  can_create: boolean;
  allow_external_context: boolean;
  owner_operations?: string[];
  commands: CodingCommand[];
}
export interface CodingModelProfile {
  id: string;
  provider: string;
  model: string;
  version: string;
  configured: boolean;
  /** Only reported for the UniGuru provider; false until owner evidence exists. */
  native_inference_verified?: boolean | null;
}
/** An ACTIVE Builder Studio agent version (local stand-in, not Registry approved). */
export interface CodingAgentVersion {
  agent_id: string;
  slug: string;
  name: string;
  role: string;
  version_id: string;
  version_no: number;
  model_profile_ids: string[];
  repository_ids: string[];
  operations: string[];
  instruction_sha256?: string;
  registry_status?: string;
}
export interface CodingAgentIdentity {
  id: string;
  version: string;
  supervisor: string;
  registry_status: string;
  instruction_version?: string;
  /** Present when the run pinned a Builder Studio agent version. */
  version_id?: string;
  instruction_sha256?: string;
  builder_studio?: boolean;
}
export interface CodingCapabilities {
  contract_version: string;
  mode: 'manual_test';
  enabled: boolean;
  repositories: CodingRepository[];
  models: CodingModelProfile[];
  agent?: CodingAgentIdentity;
  /** Absent on servers without Builder Studio; may be empty. */
  agents?: CodingAgentVersion[];
  toolchains: { language: string; status: string; authority_ref: string | null }[];
  integration_status: { component: string; status: string; live_verified: boolean }[];
  blockers: { code: string; message: string }[];
  real_world_execution: false;
  policy_sha256?: string;
}
export interface CodingAssignment {
  mode: 'manual_test';
  task_ref: string;
  repository_id: string;
  model_profile_id: string;
  reviewer_id: string;
  goal: string;
  acceptance_criteria: string;
  non_goals: string;
  write_paths: string[];
  deadline: string;
  execution_budget_seconds: number;
  model_attempt_budget: number;
  parent_run_id?: string;
  /** Sent only when the run starts from an approved, project-linked task. */
  task_id?: string;
  project_id?: string;
  /** Sent only when a Builder Studio agent version is chosen. */
  agent_version_id?: string;
}
export interface CodingResult {
  id: string;
  kind: 'version' | 'syntax' | 'test';
  language: string;
  argv: string[];
  exit_code: number | null;
  stdout: string;
  stderr: string;
  status: string;
  evidence_origin: string;
  started_at?: string;
  finished_at?: string;
  duration_seconds?: number;
  termination_reason?: string | null;
  container_removed: boolean;
  output_truncated?: boolean;
  output_secret_redacted?: boolean;
}
/** Bounded, allow-listed cause metadata; never raw model output or provider text. */
export interface CodingFailureDetails {
  reason: string;
  fields?: { field: string; type: string }[];
  finish_reason?: string;
  output_tokens?: number;
  thinking_tokens?: number;
  http_status?: number;
  provider_status?: string;
  line?: number;
  column?: number;
}
export interface CodingFailure { code: string; message: string; details?: CodingFailureDetails }
export interface CodingPlanningAttempt {
  attempt: number | null;
  at: string;
  outcome: string;
  details?: CodingFailureDetails;
  tokens_used?: number;
  resolved_model?: string;
}
/** One integrity flag; older/newer servers may send a bare code or an object. */
export type CodingIntegrityFlag =
  | string
  | { flag?: string; code?: string; id?: string; path?: string; paths?: string[]; detail?: string; message?: string };
/**
 * Test-integrity assessment (coding-integrity/0.1): static heuristics over the
 * proposed files. Absent on older servers and null before a plan exists.
 */
export interface CodingIntegrity {
  schema_version?: string;
  method?: string;
  flags?: CodingIntegrityFlag[];
  /** Affected paths per flag code. */
  paths?: Record<string, string[]>;
  protected_paths_checked?: boolean;
  /**
   * Integrity-only verdict: any flag fails it, a clean proposal checked against the
   * run's pinned protected paths passes, null means not scored. Never a reward decision.
   */
  integrity_gate?: 'pass' | 'fail' | null;
  /**
   * Legacy, older servers only: an execution-blind value that current servers no
   * longer send. Tolerated when reading, never shown as reward eligibility (that is
   * decided only in the evaluation dataset and needs actual container execution).
   */
  reward_eligible?: boolean;
}
/** Proposed execution_event mapping; exported for review only and never sent. */
export interface CodingExecutionEvent {
  schema_version?: string;
  canonical_schema?: string;
  delivery?: string;
  status?: string;
  [key: string]: unknown;
}
export interface CodingRunEvent { revision: number; event: string; at: string; status: string }
export interface CodingRunSummary {
  id: string;
  revision: number;
  owner_id: string;
  reviewer_id: string;
  status: CodingRunStatus;
  /** ISO time. Some servers omit the offset for UTC values; read with parseServerTime. */
  created_at: string;
  updated_at: string;
  task_ref: string;
  repository_id: string;
  goal: string;
  failure?: CodingFailure;
  task_id?: string | null;
  project_id?: string | null;
  /** For task-linked runs: the task revision whose approved plan the run implements. */
  task_revision?: number | null;
}
export interface CodingRun extends Omit<CodingRunSummary, 'task_ref' | 'repository_id' | 'goal' | 'failure' | 'task_id' | 'project_id' | 'task_revision'> {
  details: {
    assignment: CodingAssignment;
    attempt_number: number;
    policy_sha256: string;
    agent: CodingAgentIdentity;
    model: CodingModelProfile;
    resolved_model?: string | null;
    model_attempts: number;
    tokens_used: number | null;
    cost: number | null;
    snapshot: { commit: string; sha256: string; files: Record<string, string>; detected_languages?: Record<string, string>; unclassified_paths?: string[] };
    commands: CodingCommand[];
    runtime_class?: string;
    plan?: { summary: string; steps: string[]; risks: string[]; changes: { path: string; content: string; action: string }[]; instruction_sha256?: string; response_schema_sha256?: string };
    plan_sha256?: string;
    plan_approval?: { actor_id: string; at: string; plan_sha256: string; kind?: string };
    planning_attempts?: CodingPlanningAttempt[];
    diff?: string;
    execution?: { started_at: string; finished_at?: string; commands: CodingResult[]; source_modified: boolean; toolchain_versions: Record<string, string> };
    review?: { decision: string; comment: string; actor_id: string; at: string };
    failure?: CodingFailure;
    cancellation?: { actor_id: string; at: string };
    integrity?: CodingIntegrity | null;
    events: CodingRunEvent[];
    independent_validation: { authority: string; status: string };
    canonical_evidence: { authority: string; status: string };
    pmc_closure: string;
  };
}
