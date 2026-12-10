export interface CodingCommand {
  id: string;
  language: string;
  kind: 'syntax' | 'test';
  argv: string[];
  timeout_seconds: number;
}
export interface CodingRepository {
  id: string;
  name: string;
  commit: string;
  read_paths: string[];
  write_paths: string[];
  reviewer_ids: string[];
  can_create: boolean;
  owner_operations?: string[];
  allow_external_context: boolean;
  commands: CodingCommand[];
}
export interface CodingCapabilities {
  contract_version: string;
  mode: 'manual_test';
  enabled: boolean;
  repositories: CodingRepository[];
  models: { id: string; provider: string; model: string; version: string; configured: boolean; native_inference_verified?: boolean | null }[];
  agent?: { id: string; version: string; supervisor: string; instruction_version?: string; registry_status: string };
  toolchains: { language: string; status: string; authority_ref: string | null }[];
  integration_status: { component: string; status: string; live_verified: boolean }[];
  blockers: { code: string; message: string }[];
  real_world_execution: false;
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
export interface CodingRunSummary {
  id: string;
  revision: number;
  owner_id: string;
  reviewer_id: string;
  status: string;
  created_at: string;
  updated_at: string;
  task_ref: string;
  repository_id: string;
  goal: string;
  failure?: { code: string; message: string };
}
export interface CodingRun extends Omit<CodingRunSummary, 'task_ref' | 'repository_id' | 'goal' | 'failure'> {
  details: {
    assignment: CodingAssignment;
    attempt_number: number;
    policy_sha256: string;
    agent: NonNullable<CodingCapabilities['agent']>;
    model: CodingCapabilities['models'][number];
    resolved_model?: string | null;
    model_attempts: number;
    tokens_used: number | null;
    cost: number | null;
    snapshot: { commit: string; sha256: string; files: Record<string, string>; detected_languages?: Record<string, string>; unclassified_paths?: string[] };
    commands: CodingCommand[];
    plan?: { summary: string; steps: string[]; risks: string[]; changes: { path: string; content: string; action: string }[]; instruction_sha256?: string; response_schema_sha256?: string };
    plan_sha256?: string;
    plan_approval?: { actor_id: string; at: string; plan_sha256: string; kind?: string };
    diff?: string;
    execution?: { started_at: string; finished_at?: string; wall_seconds?: number; commands: CodingResult[]; source_modified: boolean; toolchain_versions: Record<string, string> };
    review?: { decision: string; comment: string; actor_id: string; at: string };
    failure?: { code: string; message: string; details?: Record<string, unknown> };
    planning_attempts?: { attempt: number; at: string; outcome: string; tokens_used?: number | null; resolved_model?: string | null; details?: Record<string, unknown> }[];
    events: { revision: number; event: string; at: string; status: string }[];
    independent_validation: { authority: string; status: string };
    canonical_evidence: { authority: string; status: string };
    pmc_closure: string;
  };
}
