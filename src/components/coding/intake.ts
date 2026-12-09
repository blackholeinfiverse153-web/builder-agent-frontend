import type { BuilderTask } from '../../types/tasks';
import type { CodingAgentVersion, CodingAssignment, CodingCapabilities, CodingRepository } from '../../types/coding';

/** Backend Assignment limits (app/coding/contracts.py). */
export const LIMITS = { taskRef: 150, goal: 6000, criteria: 3000, nonGoals: 2000 } as const;
export const DEFAULT_NON_GOALS = 'No production access, deployments or dependency changes.';

/**
 * The coding link of a task. TaskResponse.project_id exists on servers with the
 * task-project link; external_ref (the SETU PMC/Niyantran task ID) on servers
 * that record it. Both are optional so older responses still work.
 */
type LinkableTask = BuilderTask & { project_id?: string | null; external_ref?: string | null };

export type TaskPrefill =
  | {
      ok: true;
      taskId: string;
      projectId: string;
      title: string;
      revision: number;
      taskRef: string;
      goal: string;
      acceptanceCriteria: string;
      nonGoals: string | null;
      /** The task's assigned mentor, if any (a candidate default reviewer). */
      mentorId: string | null;
      /** SETU PMC/Niyantran task ID recorded on the brief, if any. Shown only; never sent as the run reference. */
      externalRef: string | null;
    }
  | { ok: false; taskId: string; title: string; reason: string };

const clip = (value: string, max: number) => (value.length > max ? value.slice(0, max - 1).trimEnd() + '…' : value);
const reviewLabels: Record<string, string> = {
  draft: 'still a draft',
  pending_review: 'waiting for review',
  changes_requested: 'returned with requested changes',
};

/**
 * Prefill for /coding?task=<id>. Only an approved, project-linked task the
 * user created or is assigned to can start a linked run (the backend checks
 * the same rules and stays authoritative).
 */
export function taskPrefill(task: LinkableTask, userId?: string | null): TaskPrefill {
  const blocked = (reason: string): TaskPrefill => ({ ok: false, taskId: task.id, title: task.title, reason });
  if (task.archived) return blocked('The task is archived.');
  if (task.review_status !== 'approved') {
    return blocked(`Its plan is ${reviewLabels[task.review_status] || task.review_status.replace(/_/g, ' ')}. A reviewer must approve the plan before coding starts.`);
  }
  if (!task.project_id) return blocked('No delivery project is linked to this task yet. Link or create one on the task page first.');
  if (userId && userId !== task.creator_id && userId !== task.assignee_id) {
    return blocked('Only the task creator or its assignee can start a linked coding run.');
  }
  const plan = task.plan;
  const goal = [task.title.trim(), plan?.execution_plan?.trim() ? `Approved execution plan:\n${plan.execution_plan.trim()}` : task.description.trim()]
    .filter(Boolean)
    .join('\n\n');
  const criteria = task.description.trim() || plan?.task_understanding?.trim() || '';
  return {
    ok: true,
    taskId: task.id,
    projectId: task.project_id,
    title: task.title,
    revision: task.revision,
    taskRef: clip(`task:${task.id}@r${task.revision}`, LIMITS.taskRef),
    goal: clip(goal, LIMITS.goal),
    acceptanceCriteria: clip(criteria, LIMITS.criteria),
    nonGoals: plan?.what_not_to_do?.trim() ? clip(plan.what_not_to_do.trim(), LIMITS.nonGoals) : null,
    mentorId: task.mentor_id || null,
    externalRef: typeof task.external_ref === 'string' && task.external_ref.trim() ? task.external_ref.trim() : null,
  };
}

/**
 * The reviewer preselected for a repository: the linked task's mentor when that
 * mentor is one of the repository's enrolled reviewers, otherwise the first
 * enrolled reviewer. The run owner is never preselected (a run needs a distinct
 * reviewer). The server still checks the choice.
 */
export function defaultReviewer(repository?: Pick<CodingRepository, 'reviewer_ids'> | null, mentorId?: string | null, userId?: string | null): string {
  if (!repository) return '';
  if (mentorId && mentorId !== userId && repository.reviewer_ids.includes(mentorId)) return mentorId;
  return repository.reviewer_ids.find(id => id !== userId) || '';
}

/** Active Builder Studio versions advertised by the server (absent on older servers). */
export const activeAgents = (capabilities?: CodingCapabilities | null): CodingAgentVersion[] =>
  (capabilities?.agents || []).filter(agent => !!agent?.version_id);

/** Repositories this account may start runs in, narrowed to the chosen agent version's grants. */
export const creatableRepositories = (capabilities: CodingCapabilities, agent?: CodingAgentVersion | null) =>
  capabilities.repositories.filter(item => item.can_create && (!agent || agent.repository_ids.includes(item.id)));

/** Server model profiles, narrowed to the chosen agent version's grants. */
export const selectableModels = (capabilities: CodingCapabilities, agent?: CodingAgentVersion | null) =>
  capabilities.models.filter(model => !agent || agent.model_profile_ids.includes(model.id));

/** Honest limits of a version's operations (the server intersects them with the manifest). */
export function agentScopeNotes(agent?: CodingAgentVersion | null): string[] {
  if (!agent) return [];
  const notes: string[] = [];
  if (!agent.operations.includes('propose')) notes.push('This version cannot propose plans, so planning will be denied.');
  if (!agent.operations.includes('write') || !agent.operations.includes('execute')) {
    notes.push('This version cannot write files or execute the fixed tests; runs stop after the plan.');
  }
  if (!agent.repository_ids.length || !agent.model_profile_ids.length) notes.push('This version has no repository or model grant.');
  return notes;
}

export interface IntakeDraft {
  taskRef: string;
  repositoryId: string;
  modelId: string;
  reviewerId: string;
  goal: string;
  criteria: string;
  nonGoals: string;
  scope: string[];
  /** datetime-local value in the user's time zone. */
  deadline: string;
}

/** Request body for POST /coding/runs; optional links are omitted unless chosen. */
export function buildAssignment(
  draft: IntakeDraft,
  link?: { taskId: string; projectId: string } | null,
  agentVersionId?: string | null,
): CodingAssignment {
  return {
    mode: 'manual_test',
    task_ref: draft.taskRef,
    repository_id: draft.repositoryId,
    model_profile_id: draft.modelId,
    reviewer_id: draft.reviewerId,
    goal: draft.goal,
    acceptance_criteria: draft.criteria,
    non_goals: draft.nonGoals,
    write_paths: draft.scope,
    deadline: new Date(draft.deadline).toISOString(),
    execution_budget_seconds: 90,
    model_attempt_budget: 2,
    ...(link ? { task_id: link.taskId, project_id: link.projectId } : {}),
    ...(agentVersionId ? { agent_version_id: agentVersionId } : {}),
  };
}
