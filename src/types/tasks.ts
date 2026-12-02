export const PLAN_SECTIONS = {
  task_understanding: 'Task Understanding',
  module_context: 'Module Context',
  execution_plan: 'Execution Plan',
  risks_failure_points: 'Risks / Failure Points',
  what_not_to_do: 'What NOT to do',
  integration_notes: 'Integration Notes',
  ai_augmented_workflow: 'Suggested AI-Augmented Workflow',
} as const;
export type SectionKey = keyof typeof PLAN_SECTIONS;
export type Plan = { schema_version: 'builder-guidance/1.0' } & Record<SectionKey, string>;
export const emptyPlan = (): Plan =>
  ({
    schema_version: 'builder-guidance/1.0',
    ...Object.fromEntries(Object.keys(PLAN_SECTIONS).map((k) => [k, ''])),
  }) as Plan;

export interface TaskInput {
  title: string;
  description: string;
  owner: string;
  module_ids: string[];
  due_date: string | null;
}
export interface BuilderTask extends TaskInput {
  id: string;
  creator_id: string;
  assignee_id: string | null;
  mentor_id: string | null;
  status: 'draft' | 'in_progress' | 'submitted' | 'done';
  archived: boolean;
  revision: number;
  plan: Plan | null;
  review_status: 'draft' | 'pending_review' | 'approved' | 'changes_requested';
  active_generation_id: string | null;
  created_at: string;
  updated_at: string;
}
export interface ModuleContext {
  id: string;
  name: string;
  purpose: string;
  current_state: string;
  verification: string;
  owner: string;
  owner_source: string;
  inputs: string[];
  outputs: string[];
  dependencies: string[];
  boundaries: string[];
}
export interface Registry {
  registry_version: string;
  schema_version: string;
  scope: string;
  modules: ModuleContext[];
}
export interface GuidanceAttempt {
  id: string;
  task_id: string;
  status: 'running' | 'succeeded' | 'failed' | 'stale';
  provider: string;
  model: string | null;
  schema_version: string;
  template_version: string;
  base_revision: number;
  input_snapshot: Record<string, unknown>;
  output: Plan | null;
  error_code: string | null;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
  completed_at: string | null;
}
export type RecordKind =
  'learning' | 'ai_experiment' | 'test_case' | 'defect' | 'submission' | 'mentor_comment';
export type RecordData = { kind: RecordKind; title: string } & Record<string, string | number>;
export interface TaskRecord {
  id: string;
  task_id: string;
  author_id: string;
  kind: RecordKind;
  data: RecordData;
  revision: number;
  review_status: string;
  created_at: string;
  updated_at: string;
}
export interface TaskEvent {
  id: string;
  actor_id: string;
  action: string;
  task_revision: number;
  data: Record<string, unknown>;
  created_at: string;
}
