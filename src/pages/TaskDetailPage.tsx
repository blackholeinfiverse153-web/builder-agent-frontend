import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BookOpen,
  Code2,
  Download,
  FileCheck2,
  FolderGit2,
  Link2,
  Save,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { TaskFields, inputClass, labelClass } from '../components/tasks/TaskFields';
import { TaskRecords } from '../components/tasks/TaskRecords';
import { ApiError, projectsApi } from '../services/api';
import { codingStatus } from '../services/coding';
import { rankProjectsForTask, tasksApi } from '../services/tasks';
import type { Project } from '../types';
import {
  BuilderTask,
  emptyPlan,
  GuidanceAttempt,
  normalizeExternalRef,
  PLAN_SECTIONS,
  Plan,
  Registry,
  SectionKey,
  TaskCodingRun,
  TaskEvent,
  TaskInput,
  TaskProjectDraft,
  TaskRecord,
} from '../types/tasks';

export const inputOf = (t: BuilderTask): TaskInput => ({
  title: t.title,
  description: t.description,
  owner: t.owner,
  module_ids: t.module_ids,
  due_date: t.due_date,
  // Older servers neither return nor accept the PMC reference: send it back only when the
  // server returned it (or the user types one).
  ...(t.external_ref !== undefined ? { external_ref: t.external_ref } : {}),
});
/** Brief fields as the server would store them (a typed PMC reference is trimmed). */
export const savedForm = (input: TaskInput) =>
  JSON.stringify({ ...input, external_ref: normalizeExternalRef(input.external_ref) });
const card = 'rounded-xl border border-surface-800 bg-surface-900/40 p-5 sm:p-6';

export interface PlanReviewProvenance {
  /** Who recorded the latest plan review, and what they decided. */
  text: string;
  /** Present when that review is a self-approval or no mentor can review independently. */
  warning: string | null;
}

/**
 * The latest recorded plan review from the task's own audit events. The server records
 * `self_review` when the reviewer created the task or saved its current plan: an honest
 * record, but not separation of duties, so it is labelled here whatever the reviewer's
 * role. Reviews recorded before that flag existed fall back to "the creator approved",
 * also regardless of who the mentor is, so a creator assigned as mentor is still flagged.
 */
export function planReviewProvenance(
  task: Pick<BuilderTask, 'creator_id' | 'mentor_id'>,
  events: TaskEvent[],
  userId: string | undefined,
): PlanReviewProvenance | null {
  let latest: TaskEvent | undefined;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i].action === 'plan_reviewed') {
      latest = events[i];
      break;
    }
  }
  if (!latest) return null;
  const data = latest.data ?? {};
  const decision = String(data.decision ?? 'unknown').split('_').join(' ');
  const who = latest.actor_id === userId ? 'you' : `account ${latest.actor_id.slice(0, 8)}`;
  const byCreator = latest.actor_id === task.creator_id;
  const byMentor = latest.actor_id === task.mentor_id;
  // The role the server recorded at review time; older events have none.
  const recorded =
    data.reviewer_role === 'mentor'
      ? 'assigned mentor'
      : data.reviewer_role === 'creator'
        ? 'task creator'
        : null;
  const role =
    byCreator && byMentor
      ? 'task creator and assigned mentor'
      : (recorded ?? (byMentor ? 'assigned mentor' : byCreator ? 'task creator' : 'reviewer'));
  const when = new Date(latest.created_at).toLocaleString();
  const text = `Latest plan review: ${decision} by ${who} (${role}) · revision ${latest.task_revision} · ${when}.`;
  let warning: string | null = null;
  if (data.decision === 'approved' && (data.self_review === true || byCreator)) {
    if (!byCreator)
      warning =
        'Self-approval: the approving account also saved the plan it approved. This is not separation of duties; ask a mentor who did not write the plan to review it.';
    else if (byMentor)
      warning =
        'Self-approval: the task creator approved their own plan while also assigned as its mentor. This is not separation of duties; assign a different mentor for an independent plan review.';
    else if (task.mentor_id)
      warning =
        'Self-approval: the task creator approved their own plan. This is not separation of duties; ask the assigned mentor to review it for an independent decision.';
    else
      warning =
        'Self-approval: the task creator approved their own plan and no mentor is assigned. Assign a mentor for an independent plan review.';
  }
  return { text, warning };
}

/** Why "Start coding" is unavailable; empty when coding can start. Mirrors the server rules. */
export function startCodingBlockers(
  task: Pick<BuilderTask, 'review_status' | 'project_id' | 'archived'>,
  viewer: { canEdit: boolean; candidate?: boolean; dirty?: boolean },
): string[] {
  const reasons: string[] = [];
  if (task.review_status !== 'approved')
    reasons.push(
      `Approve the plan first (review status: ${task.review_status.split('_').join(' ')}).`,
    );
  if (!task.project_id) reasons.push('Link or create a delivery project first.');
  if (task.archived) reasons.push('Restore the archived task first.');
  if (viewer.candidate) reasons.push('Coding runs are started by builder accounts.');
  else if (!viewer.canEdit)
    reasons.push('Only the task owner or the assigned builder can start coding.');
  if (viewer.dirty) reasons.push('Save or reload your unsaved edits first.');
  return reasons;
}

/** The project name the server recorded when the current link was made (or null). */
export function recordedProjectName(events: TaskEvent[], projectId?: string | null) {
  let latest: TaskEvent | null = null;
  for (const e of events)
    if (
      e.action === 'project_linked' &&
      projectId &&
      e.data.project_id === projectId &&
      (!latest || e.task_revision > latest.task_revision)
    )
      latest = e;
  const name = latest?.data.project_name;
  return typeof name === 'string' && name ? name : null;
}

export type ProjectsStatus = 'loading' | 'ready' | 'error' | 'skipped';
export interface ProjectMessage {
  kind: 'notice' | 'error';
  text: string;
  /** Offer a reload: a revision conflict, or an outcome that may still be pending. */
  reload?: boolean;
}
const LANGUAGES: [string, string][] = [
  ['python', 'Python'],
  ['typescript', 'TypeScript'],
  ['javascript', 'JavaScript'],
  ['go', 'Go'],
  ['rust', 'Rust'],
];
const FRAMEWORKS: [string, string][] = [
  ['fastapi', 'FastAPI'],
  ['react', 'React'],
  ['express', 'Express'],
  ['node', 'Node.js Clean'],
  ['vanilla', 'Vanilla'],
];

export interface DeliveryProjectPanelProps {
  task: BuilderTask;
  canEdit: boolean;
  candidate: boolean;
  /** Busy, archived or unsaved edits: link, create and unlink are unavailable. */
  locked: boolean;
  dirty: boolean;
  /** The viewer's own projects; only these can be linked or opened. */
  projects: Project[] | null;
  projectsStatus: ProjectsStatus;
  projectsError: string;
  recordedName: string | null;
  message: ProjectMessage | null;
  /** The plan approval in effect is a self-approval (see planReviewProvenance). */
  selfApprovalWarning?: string | null;
  onLink: (projectId: string) => void;
  onCreate: (draft: TaskProjectDraft) => void;
  onUnlink: () => void;
  onReload: () => void;
}

/**
 * Task <-> delivery project. Only the task's editors see link controls, and only their own
 * projects are offered. Anyone else sees at most a name the server returned: never files.
 */
export function DeliveryProjectPanel({
  task,
  canEdit,
  candidate,
  locked,
  dirty,
  projects,
  projectsStatus,
  projectsError,
  recordedName,
  message,
  selfApprovalWarning = null,
  onLink,
  onCreate,
  onUnlink,
  onReload,
}: DeliveryProjectPanelProps) {
  const linkedId = task.project_id || null;
  const owned = (linkedId && projects?.find((p) => p.id === linkedId)) || null;
  const ranked = useMemo(
    () =>
      rankProjectsForTask(task, projects || []).filter((entry) => entry.project.id !== linkedId),
    [task.title, task.description, projects, linkedId],
  );
  const suggested = ranked.filter((entry) => entry.score > 0);
  const others = ranked.filter((entry) => entry.score === 0);
  const [selected, setSelected] = useState('');
  const choice = ranked.some((entry) => entry.project.id === selected)
    ? selected
    : suggested[0]?.project.id || '';
  const [draft, setDraft] = useState<TaskProjectDraft>(() => ({
    name: task.title.slice(0, 120),
    description: task.description.slice(0, 2000),
    language: 'python',
    framework: 'fastapi',
  }));
  const blockers = startCodingBlockers(task, { canEdit, candidate, dirty });
  const option = (entry: (typeof ranked)[number]) => (
    <option key={entry.project.id} value={entry.project.id}>
      {entry.project.name} ({entry.project.language} / {entry.project.framework})
      {entry.matches.length ? ` — shared words: ${entry.matches.join(', ')}` : ''}
    </option>
  );
  const controls = (
    <div className="grid lg:grid-cols-2 gap-6 mt-4">
      <form
        aria-labelledby="link-existing-title"
        className="space-y-3 min-w-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (choice) onLink(choice);
        }}
      >
        <h3 id="link-existing-title" className="font-medium">
          Link existing project
        </h3>
        {projectsStatus === 'loading' && (
          <p role="status" className="text-sm text-surface-400">
            Loading your projects…
          </p>
        )}
        {projectsStatus === 'error' && (
          <p role="alert" className="text-sm text-rose-300">
            Your projects could not load: {projectsError}
          </p>
        )}
        {projectsStatus === 'ready' && ranked.length === 0 && (
          <p className="text-sm text-surface-400">
            No other project of yours is available. Create one from this task instead.
          </p>
        )}
        <label className={labelClass}>
          Your projects
          <select
            className={inputClass}
            value={choice}
            disabled={locked || ranked.length === 0}
            onChange={(e) => setSelected(e.target.value)}
          >
            {!choice && <option value="">Choose a project…</option>}
            {suggested.length > 0 && (
              <optgroup label="Suggested: shares words with this task">
                {suggested.map(option)}
              </optgroup>
            )}
            {others.length > 0 && (
              <optgroup label={suggested.length ? 'Other projects' : 'Your projects'}>
                {others.map(option)}
              </optgroup>
            )}
          </select>
        </label>
        <p className="text-sm text-surface-400">
          Suggestions compare words in the task title and description with each project's name
          and description. No AI is used.
        </p>
        <Button
          type="submit"
          variant="secondary"
          disabled={locked || !choice}
          icon={<Link2 className="w-4 h-4" />}
        >
          {linkedId ? 'Switch to selected project' : 'Link selected project'}
        </Button>
      </form>
      <form
        aria-labelledby="create-project-title"
        className="space-y-3 min-w-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.name.trim()) onCreate(draft);
        }}
      >
        <h3 id="create-project-title" className="font-medium">
          Create project from task
        </h3>
        <label className={labelClass}>
          Project name
          <input
            className={inputClass}
            required
            maxLength={120}
            value={draft.name}
            disabled={locked}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Project description
          <textarea
            className={inputClass + ' resize-y'}
            rows={3}
            maxLength={2000}
            value={draft.description}
            disabled={locked}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className={labelClass}>
            Language
            <select
              className={inputClass}
              value={draft.language}
              disabled={locked}
              onChange={(e) => setDraft({ ...draft, language: e.target.value })}
            >
              {LANGUAGES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Framework
            <select
              className={inputClass}
              value={draft.framework}
              disabled={locked}
              onChange={(e) => setDraft({ ...draft, framework: e.target.value })}
            >
              {FRAMEWORKS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-sm text-surface-400">
          Creates a project owned by you, with a starter README, and links it to this task.
        </p>
        <Button
          type="submit"
          disabled={locked || !draft.name.trim()}
          icon={<FolderGit2 className="w-4 h-4" />}
        >
          Create and link project
        </Button>
      </form>
    </div>
  );
  return (
    <section aria-labelledby="delivery-project-title" className={card}>
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="delivery-project-title" className="text-lg font-semibold flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-brand-300" />
            Delivery project
          </h2>
          <p className="text-sm text-surface-400 mt-1">
            A record of the Builder project this task is delivered in. Coding runs start from
            the approved plan and work on the operator-enrolled repository chosen at intake,
            not on this project&apos;s files. Accepted changes are not yet written back into
            this project.
          </p>
        </div>
        <div className="shrink-0 md:max-w-xs">
          {blockers.length === 0 ? (
            <Link
              to={`/coding?task=${encodeURIComponent(task.id)}`}
              className="inline-flex items-center gap-2 rounded-lg border border-brand-500/30 bg-brand-600 px-4 py-2.5 text-sm font-medium text-on-accent hover:bg-brand-500"
            >
              <Code2 className="w-4 h-4" />
              Start coding
            </Link>
          ) : (
            <>
              <Button
                disabled
                aria-describedby="start-coding-blockers"
                icon={<Code2 className="w-4 h-4" />}
              >
                Start coding
              </Button>
              <ul
                id="start-coding-blockers"
                className="mt-2 list-disc pl-5 text-sm text-amber-200 space-y-1"
              >
                {blockers.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </>
          )}
          {selfApprovalWarning && task.review_status === 'approved' && (
            <p
              role="note"
              data-testid="start-coding-self-approval"
              className="mt-2 rounded-md border border-amber-700/60 bg-amber-950/30 p-2 text-sm text-amber-200"
            >
              {selfApprovalWarning}
            </p>
          )}
        </div>
      </div>
      {linkedId ? (
        <div
          data-testid="linked-project"
          className="mt-4 rounded-lg border border-surface-800 bg-surface-950/40 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="min-w-0 text-sm">
            <p className="text-surface-400">Linked project</p>
            {owned ? (
              <>
                <p className="text-base font-medium break-words">{owned.name}</p>
                <p className="text-surface-400">
                  {owned.language} / {owned.framework}
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-medium break-words">
                  {recordedName ?? `Project ${linkedId.slice(0, 8)}`}
                </p>
                <p className="text-surface-400">
                  {projectsStatus === 'loading'
                    ? 'Checking your projects…'
                    : projectsStatus === 'error'
                      ? 'Your projects could not load, so the workspace link is unavailable.'
                      : 'This project belongs to another account. Only its owner can open its files.'}
                  {recordedName ? ' Name as recorded when it was linked.' : ''}
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {owned && (
              <Link
                to={`/workspace?project=${encodeURIComponent(owned.id)}`}
                className="inline-flex items-center gap-2 rounded-lg border border-surface-700 px-3.5 py-2 text-sm font-medium text-surface-200 hover:bg-surface-800"
              >
                Open in Builder Workspace
              </Link>
            )}
            {canEdit && (
              <Button
                variant="outline"
                disabled={locked}
                onClick={onUnlink}
                icon={<Unlink className="w-4 h-4" />}
              >
                Unlink project
              </Button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-surface-400">
          No delivery project is linked yet.
          {!canEdit && ' The task owner or assigned builder links one.'}
        </p>
      )}
      {message && (
        <div
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-lg border p-4 text-sm flex flex-wrap items-center justify-between gap-3 ${
            message.kind === 'error'
              ? 'border-rose-800 bg-rose-950/30 text-rose-200'
              : 'border-emerald-800 bg-emerald-950/20 text-emerald-200'
          }`}
        >
          <span>{message.text}</span>
          {message.reload && (
            <Button variant="outline" onClick={onReload}>
              Reload task
            </Button>
          )}
        </div>
      )}
      {canEdit && (
        <>
          {task.archived && (
            <p className="mt-4 text-sm text-amber-200">
              Restore the archived task to change its delivery project.
            </p>
          )}
          {dirty && !task.archived && (
            <p className="mt-4 text-sm text-amber-200">
              Save or reload your unsaved edits before changing the delivery project.
            </p>
          )}
          {linkedId ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-medium text-brand-300">
                Change delivery project
              </summary>
              {controls}
            </details>
          ) : (
            controls
          )}
        </>
      )}
    </section>
  );
}

export type CodingRunsState =
  | { status: 'loading' }
  | { status: 'ready'; runs: TaskCodingRun[] }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string };

const REVIEW_DECISIONS: Record<string, string> = {
  accept: 'accepted',
  reject: 'rejected',
  request_revision: 'revision requested',
};

/** Coding-run times may come without an offset (SQLite); the server writes UTC. */
export function runDate(value: string): Date | null {
  const zoned = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const date = new Date(zoned ? value : value + 'Z');
  return Number.isNaN(date.getTime()) ? null : date;
}
export const runTime = (value: string) => runDate(value)?.toLocaleString() ?? value;

/** A list state from a failed GET /coding/runs?task_id: an unconfigured runtime is not an error. */
export function codingRunsFailure(error: unknown): CodingRunsState {
  const code = error instanceof ApiError ? error.data?.code : undefined;
  if (error instanceof ApiError && error.status === 503 && code === 'setup_failed')
    return {
      status: 'unavailable',
      message: 'The Coding Runtime is not configured on this server, so no coding runs are listed.',
    };
  return { status: 'error', message: (error as Error).message };
}

/**
 * Runs started from this task (status, attempt, review decision, last update) with links to
 * the Coding page. Only runs the viewer owns or reviews are listed by the server.
 */
export function TaskCodingRuns({
  state,
  onRefresh,
}: {
  state: CodingRunsState;
  onRefresh: () => void;
}) {
  return (
    <section aria-labelledby="task-coding-runs-title" data-testid="task-coding-runs" className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="task-coding-runs-title" className="text-lg font-semibold flex items-center gap-2">
            <Code2 className="w-5 h-5 text-brand-300" />
            Coding runs
          </h2>
          <p className="text-sm text-surface-400 mt-1">
            Runs started from this task that you own or review. Their plans, diffs, tests and
            reviews are on the Coding page.
          </p>
        </div>
        <Button variant="outline" disabled={state.status === 'loading'} onClick={onRefresh}>
          Refresh runs
        </Button>
      </div>
      {state.status === 'loading' && (
        <p role="status" className="mt-4 text-sm text-surface-400">
          Loading coding runs…
        </p>
      )}
      {state.status === 'unavailable' && (
        <p className="mt-4 text-sm text-surface-400">{state.message}</p>
      )}
      {state.status === 'error' && (
        <p role="alert" className="mt-4 text-sm text-rose-300">
          Coding runs could not load: {state.message}
        </p>
      )}
      {state.status === 'ready' && state.runs.length === 0 && (
        <p className="mt-4 text-sm text-surface-400">
          No coding runs have been started from this task yet.
        </p>
      )}
      {state.status === 'ready' && state.runs.length > 0 && (
        <ul aria-label="Coding runs of this task" className="mt-4 divide-y divide-surface-800">
          {state.runs.map((run) => (
            <li
              key={run.id}
              className="py-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm"
            >
              <div className="min-w-0">
                <Link
                  to={`/coding?run=${encodeURIComponent(run.id)}`}
                  className="font-medium text-brand-300 hover:underline break-words"
                >
                  {codingStatus(run.status)}
                </Link>
                <p className="text-surface-400 break-words">
                  Attempt {run.attempt_number ?? 'not recorded'} · Review:{' '}
                  {run.review_decision
                    ? REVIEW_DECISIONS[run.review_decision] || run.review_decision
                    : 'not yet reviewed'}
                  {run.task_revision ? ` · Plan of task revision ${run.task_revision}` : ''} ·
                  Updated {runTime(run.updated_at)}
                </p>
              </div>
              <span className="font-mono text-surface-400">Run {run.id.slice(0, 8)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TaskDetailPage() {
  const { id } = useParams();
  return <TaskWorkspace key={id} id={id || ''} />;
}

function TaskWorkspace({ id }: { id: string }) {
  const { user } = useAuth();
  const [task, setTask] = useState<BuilderTask | null>(null);
  const [draft, setDraft] = useState<TaskInput | null>(null);
  const [status, setStatus] = useState<BuilderTask['status']>('draft');
  const [plan, setPlan] = useState<Plan>(emptyPlan());
  const [registry, setRegistry] = useState<Registry | null>(null);
  const [attempts, setAttempts] = useState<GuidanceAttempt[]>([]);
  const [records, setRecords] = useState<TaskRecord[]>([]);
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [tab, setTab] = useState('plan');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [assignee, setAssignee] = useState('');
  const [mentor, setMentor] = useState('');
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [projectsStatus, setProjectsStatus] = useState<ProjectsStatus>('loading');
  const [projectsError, setProjectsError] = useState('');
  const [projectMessage, setProjectMessage] = useState<ProjectMessage | null>(null);
  const [codingRuns, setCodingRuns] = useState<CodingRunsState>({ status: 'loading' });
  const live = useRef(true);
  const requestSequence = useRef(0);
  const projectSequence = useRef(0);
  const runsSequence = useRef(0);
  const canEdit =
    !!task &&
    user?.role !== 'candidate' &&
    [task.creator_id, task.assignee_id].includes(user?.id || '');
  const canReview =
    !!task &&
    user?.role !== 'candidate' &&
    [task.creator_id, task.mentor_id].includes(user?.id || '');
  const dirtyTask =
    !!task &&
    !!draft &&
    (savedForm(draft) !== savedForm(inputOf(task)) || status !== task.status);
  const dirtyPlan = !!task && JSON.stringify(plan) !== JSON.stringify(task.plan || emptyPlan());
  const dirty = dirtyTask || dirtyPlan;
  const acceptTask = (value: BuilderTask, preserve?: 'task' | 'plan') => {
    setTask(value);
    if (preserve !== 'task') {
      setDraft(inputOf(value));
      setStatus(value.status);
    } else if (status === task?.status) {
      // Keep deliberate status edits, but accept server transitions after a plan save.
      setStatus(value.status);
    }
    if (preserve !== 'plan') setPlan(value.plan || emptyPlan());
  };
  const extras = async () => {
    const values = await Promise.all([
      tasksApi.attempts(id),
      tasksApi.records(id),
      tasksApi.events(id),
    ]);
    if (!live.current) return;
    setAttempts(values[0]);
    setRecords(values[1]);
    setEvents(values[2]);
  };
  // The viewer's own projects: the only ones they may link or open. Failure is not fatal.
  const loadProjects = async () => {
    const seq = ++projectSequence.current;
    if (user?.role === 'candidate') {
      setProjectsStatus('skipped');
      return;
    }
    setProjectsStatus('loading');
    try {
      const list = await projectsApi.list();
      if (!live.current || seq !== projectSequence.current) return;
      setProjects(list);
      setProjectsStatus('ready');
      setProjectsError('');
    } catch (e) {
      if (!live.current || seq !== projectSequence.current) return;
      setProjectsStatus('error');
      setProjectsError((e as Error).message);
    }
  };
  // Coding runs started from this task (builder accounts only); failure is not fatal.
  const loadCodingRuns = async () => {
    const seq = ++runsSequence.current;
    if (user?.role === 'candidate') return;
    setCodingRuns({ status: 'loading' });
    try {
      const runs = await tasksApi.codingRuns(id);
      if (!live.current || seq !== runsSequence.current) return;
      setCodingRuns({ status: 'ready', runs });
    } catch (e) {
      if (!live.current || seq !== runsSequence.current) return;
      setCodingRuns(codingRunsFailure(e));
    }
  };
  const reload = async () => {
    const seq = ++requestSequence.current;
    setBusy(true);
    setError('');
    setProjectMessage(null);
    void loadProjects();
    void loadCodingRuns();
    try {
      // GET task performs expired-request recovery before the other reads.
      const current = await tasksApi.get(id);
      const modules = await tasksApi.registry();
      if (!live.current || seq !== requestSequence.current) return;
      acceptTask(current);
      setRegistry(modules);
      await extras();
    } catch (e) {
      if (live.current && seq === requestSequence.current) setError((e as Error).message);
    } finally {
      if (live.current && seq === requestSequence.current) setBusy(false);
    }
  };
  useEffect(() => {
    live.current = true;
    void reload();
    return () => {
      live.current = false;
      requestSequence.current++;
    };
  }, [id]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [dirty]);

  async function mutate(
    action: () => Promise<BuilderTask>,
    message: string,
    preserve?: 'task' | 'plan',
  ) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await action();
      if (!live.current) return;
      acceptTask(saved, preserve);
      setNotice(message);
      try {
        await extras();
      } catch {
        if (live.current) setNotice(message + ' History could not refresh; reload to view it.');
      }
    } catch (e) {
      if (live.current) setError((e as Error).message);
    } finally {
      if (live.current) setBusy(false);
    }
  }
  async function recordMutation(action: () => Promise<TaskRecord>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await action();
      if (!live.current) return false;
      setRecords((current) => [saved, ...current.filter((r) => r.id !== saved.id)]);
      setNotice('Record saved.');
      try {
        acceptTask(await tasksApi.get(id));
        await extras();
      } catch {
        if (live.current)
          setNotice(
            'Record saved. Reload before your next change to refresh the task revision and history.',
          );
      }
      return true;
    } catch (e) {
      if (live.current) setError((e as Error).message);
      return false;
    } finally {
      if (live.current) setBusy(false);
    }
  }
  // Link, create or unlink the delivery project; outcomes are shown next to the panel.
  async function projectMutation(
    action: () => Promise<BuilderTask>,
    message: string,
    refreshProjects = false,
  ) {
    setBusy(true);
    setProjectMessage(null);
    try {
      const saved = await action();
      if (!live.current) return;
      acceptTask(saved);
      setProjectMessage({ kind: 'notice', text: message });
      if (refreshProjects) void loadProjects();
      try {
        await extras();
      } catch {
        if (live.current)
          setProjectMessage({
            kind: 'notice',
            text: message + ' History could not refresh; reload to view it.',
          });
      }
    } catch (e) {
      if (!live.current) return;
      const status = e instanceof ApiError ? e.status : 0;
      setProjectMessage({
        kind: 'error',
        text: (e as Error).message,
        reload: status === 409 || status === 0 || status >= 500,
      });
    } finally {
      if (live.current) setBusy(false);
    }
  }
  const download = async (format: 'json' | 'markdown') => {
    setError('');
    try {
      await tasksApi.download(id, format);
    } catch (e) {
      if (live.current) setError((e as Error).message);
    }
  };
  const messages = (
    <>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-800 bg-rose-950/30 p-4 text-rose-200"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-800 bg-emerald-950/20 p-4 text-emerald-200"
        >
          {notice}
        </p>
      )}
    </>
  );
  if (!task || !draft || !registry)
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Link to="/tasks" className="text-brand-300">
          All tasks
        </Link>
        {messages}
        {busy ? (
          <p role="status">Loading task workspace…</p>
        ) : (
          <Button onClick={() => void reload()}>Retry task</Button>
        )}
      </div>
    );
  const locked = busy || task.archived;
  const reviewProvenance = planReviewProvenance(task, events, user?.id);
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap justify-between gap-3">
        <Link
          to="/tasks"
          onClick={(e) => {
            if (dirty && !window.confirm('Discard unsaved task or plan edits?')) e.preventDefault();
          }}
          className="text-brand-300 text-sm hover:underline"
        >
          All tasks
        </Link>
        <span className="text-sm text-surface-400">
          Revision {task.revision} · Updated {new Date(task.updated_at).toLocaleString()}
        </span>
      </div>
      <header className="flex flex-col xl:flex-row justify-between gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2 text-sm mb-3">
            <span className="bg-surface-800 rounded-md px-2 py-1">
              Status: {task.archived ? 'archived' : task.status.split('_').join(' ')}
            </span>
            <span
              data-testid="plan-review-status"
              className={`rounded-md px-2 py-1 ${task.review_status === 'approved' ? 'bg-emerald-900/50 text-emerald-200' : 'bg-amber-900/40 text-amber-200'}`}
            >
              Plan: {task.review_status.split('_').join(' ')}
            </span>
          </div>
          <h1 className="text-3xl font-semibold break-words">{task.title}</h1>
          <p className="text-surface-400 mt-2">
            {task.owner} · {task.due_date ? `Due ${task.due_date}` : 'No due date'}
          </p>
          <p data-testid="task-external-ref" className="text-sm text-surface-400 mt-1 break-words">
            SETU PMC / Niyantran task ID:{' '}
            {task.external_ref ? (
              <span className="font-mono text-white break-all">{task.external_ref}</span>
            ) : (
              'not recorded'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2 shrink-0">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              setNotice('');
              void reload();
            }}
          >
            Reload saved task
          </Button>
          <Button
            variant="secondary"
            icon={<Download className="w-4 h-4" />}
            onClick={() => download('markdown')}
          >
            Export brief
          </Button>
          <Button variant="secondary" onClick={() => download('json')}>
            Export packet
          </Button>
        </div>
      </header>
      {messages}
      {dirty && (
        <p role="status" className="text-amber-200 text-sm">
          You have unsaved edits. Save them before generating guidance, reviewing or adding
          evidence. Reload replaces them with the saved version.
        </p>
      )}
      {task.archived && (
        <p className="text-amber-200">
          This task is archived. Its saved plan, records and exports remain available.
        </p>
      )}
      <details className={card} open={!task.plan}>
        <summary className="cursor-pointer font-medium text-lg">Task brief & assignment</summary>
        <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)] gap-6 mt-5">
          <form
            className="space-y-4 min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              void mutate(
                () => tasksApi.update(task, { ...draft, status, archived: task.archived }),
                'Task saved. Changes to scope require a fresh review.',
                dirtyPlan ? 'plan' : undefined,
              );
            }}
          >
            <TaskFields
              value={draft}
              onChange={setDraft}
              registry={registry}
              disabled={!canEdit || locked}
            />
            <label className={labelClass}>
              Task status
              <select
                className={inputClass}
                value={status}
                disabled={!canEdit || locked}
                onChange={(e) => setStatus(e.target.value as BuilderTask['status'])}
              >
                {['draft', 'in_progress', 'submitted', 'done'].map((s) => (
                  <option key={s} value={s}>
                    {s.split('_').join(' ')}
                  </option>
                ))}
              </select>
            </label>
            {canEdit && (
              <div className="flex flex-wrap gap-3">
                <Button
                  type="submit"
                  disabled={locked || !draft.module_ids.length}
                  icon={<Save className="w-4 h-4" />}
                >
                  Save task
                </Button>
                <Button
                  variant="outline"
                  type="button"
                  disabled={busy || dirty}
                  onClick={() =>
                    mutate(
                      () =>
                        tasksApi.update(task, {
                          ...inputOf(task),
                          status: task.status,
                          archived: !task.archived,
                        }),
                      task.archived ? 'Task restored.' : 'Task archived.',
                    )
                  }
                >
                  {task.archived ? 'Restore task' : 'Archive task'}
                </Button>
              </div>
            )}
          </form>
          <div className="space-y-4 min-w-0">
            <h2 className="font-medium text-lg">Access & mentoring</h2>
            <p className="text-sm text-surface-400">
              Assign existing approved accounts. Assignment shares this task and its full evidence
              history.
            </p>
            <p className="text-sm break-all">
              Assignee:{' '}
              {task.assignee_id ? `Account ${task.assignee_id.slice(0, 8)}` : 'Not assigned'}
              <br />
              Mentor: {task.mentor_id ? `Account ${task.mentor_id.slice(0, 8)}` : 'Not assigned'}
            </p>
            {user?.id === task.creator_id && (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate(
                    () => tasksApi.assign(task, assignee, mentor),
                    'Assignment saved. Any previous plan approval needs review.',
                  );
                }}
              >
                <label className={labelClass}>
                  Assignee account email
                  <input
                    type="email"
                    className={inputClass}
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Mentor account email
                  <input
                    type="email"
                    className={inputClass}
                    value={mentor}
                    onChange={(e) => setMentor(e.target.value)}
                  />
                </label>
                <p className="text-sm text-surface-400">
                  Enter both desired accounts. A blank field removes that assignment.
                </p>
                <p className="text-sm text-surface-400">
                  The mentor must be a different account from you (the task creator) and from
                  the assignee, so the plan review stays independent.
                </p>
                <Button type="submit" variant="secondary" disabled={locked || dirty}>
                  Update assignment
                </Button>
              </form>
            )}
            <p className="text-sm text-surface-400 border-t border-surface-800 pt-4">
              Candidate access is supervised. Identity and baseline approval are handled by the
              maintainer before account provisioning.
            </p>
          </div>
        </div>
      </details>
      <DeliveryProjectPanel
        task={task}
        canEdit={canEdit}
        candidate={user?.role === 'candidate'}
        locked={locked || dirty}
        dirty={dirty}
        projects={projects}
        projectsStatus={projectsStatus}
        projectsError={projectsError}
        recordedName={recordedProjectName(events, task.project_id)}
        message={projectMessage}
        selfApprovalWarning={
          task.review_status === 'approved' ? (reviewProvenance?.warning ?? null) : null
        }
        onLink={(projectId) =>
          void projectMutation(
            () => tasksApi.linkProject(task, projectId),
            'Delivery project linked.',
          )
        }
        onCreate={(projectDraft) =>
          void projectMutation(
            () => tasksApi.createProjectForTask(task, projectDraft),
            'Project created from this task and linked.',
            true,
          )
        }
        onUnlink={() =>
          void projectMutation(
            () => tasksApi.unlinkProject(task),
            'Delivery project unlinked. The project and its files are unchanged.',
          )
        }
        onReload={() => void reload()}
      />
      {user?.role !== 'candidate' && (
        <TaskCodingRuns state={codingRuns} onRefresh={() => void loadCodingRuns()} />
      )}
      <div
        role="tablist"
        aria-label="Task workspace sections"
        className="flex flex-wrap gap-2 border-b border-surface-800 pb-3"
      >
        {[
          ['plan', 'Plan & review'],
          ['context', 'Module context'],
          ['records', 'Evidence & mentoring'],
          ['history', 'History & provenance'],
        ].map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            id={`tab-${key}`}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium ${tab === key ? 'bg-brand-600 text-on-accent' : 'bg-surface-900 text-surface-300 hover:bg-surface-800'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <section
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="min-w-0"
      >
        {tab === 'plan' && (
          <div className="grid xl:grid-cols-[minmax(0,1fr)_300px] gap-6">
            <div className="space-y-5 min-w-0">
              <div className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <h2 className="text-xl font-semibold">A plan you can inspect and edit</h2>
                  <p className="text-surface-400 mt-2">
                    Seven required sections. AI output is a draft; check its facts before approval.
                  </p>
                </div>
                {canEdit && (
                  <Button
                    icon={<Sparkles className="w-4 h-4" />}
                    disabled={locked || dirty || !!task.active_generation_id}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      setNotice('');
                      try {
                        const attempt = await tasksApi.generate(task.id, task.revision);
                        if (!live.current) return;
                        setAttempts((old) => [attempt, ...old.filter((a) => a.id !== attempt.id)]);
                        setNotice(
                          attempt.status === 'succeeded'
                            ? 'Guidance saved as a draft. Review and edit it below.'
                            : attempt.error_message ||
                                'Guidance is still running. Reload to check its outcome.',
                        );
                        try {
                          acceptTask(await tasksApi.get(id));
                          await extras();
                        } catch {
                          if (live.current)
                            setError(
                              'Request outcome received, but the task could not refresh. Reload to see the saved plan.',
                            );
                        }
                      } catch (e) {
                        if (live.current) setError((e as Error).message);
                      } finally {
                        if (live.current) setBusy(false);
                      }
                    }}
                  >
                    {busy ? 'Working…' : 'Generate guidance'}
                  </Button>
                )}
              </div>
              {task.active_generation_id && (
                <p role="status" className="text-amber-200">
                  A guidance request is running. Reload to check completion or recover an expired
                  request. Your saved plan remains available.
                </p>
              )}
              {attempts[0]?.error_message && (
                <p className="rounded-lg border border-amber-800 p-4 text-amber-200">
                  {attempts[0].error_message}
                </p>
              )}
              {!task.plan && (
                <p className="text-surface-400 rounded-lg bg-surface-900 p-4">
                  No plan saved yet. Generate guidance with a configured provider, or write all
                  seven sections manually.
                </p>
              )}
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate(
                    () => tasksApi.savePlan(task, plan),
                    'Plan saved for human review.',
                    dirtyTask ? 'task' : undefined,
                  );
                }}
              >
                {(Object.entries(PLAN_SECTIONS) as [SectionKey, string][]).map(([key, title]) => (
                  <label key={key} className={card + ' block'}>
                    <span className="flex items-center gap-2 text-base font-medium mb-3">
                      <BookOpen className="w-4 h-4 text-brand-300" />
                      {title}
                    </span>
                    <textarea
                      aria-label={title}
                      className={inputClass + ' leading-relaxed resize-y'}
                      rows={key === 'execution_plan' ? 6 : 4}
                      required
                      maxLength={5000}
                      readOnly={!canEdit || locked}
                      value={plan[key]}
                      onChange={(e) => setPlan({ ...plan, [key]: e.target.value })}
                      placeholder={`Write ${title.toLowerCase()}…`}
                    />
                  </label>
                ))}
                {canEdit && (
                  <Button
                    type="submit"
                    size="lg"
                    disabled={locked}
                    icon={<Save className="w-4 h-4" />}
                  >
                    Save plan
                  </Button>
                )}
              </form>
            </div>
            <aside className="space-y-4">
              <div className={card}>
                <FileCheck2 className="w-6 h-6 text-brand-300 mb-3" />
                <h2 className="text-lg font-semibold">Human review</h2>
                <p className="text-sm text-surface-400 mt-2">
                  Approval records a review of the saved plan. It grants no execution, deployment or
                  access authority.
                </p>
                <p className="text-sm text-surface-400 mt-3">
                  Edits to scope, assignment or plan invalidate approval.
                </p>
                {reviewProvenance && (
                  <div data-testid="plan-review-provenance" className="mt-3 space-y-2 text-sm">
                    <p className="text-surface-300">{reviewProvenance.text}</p>
                    {reviewProvenance.warning && (
                      <p role="note" className="rounded-md border border-amber-700/60 bg-amber-950/30 p-2 text-amber-200">
                        {reviewProvenance.warning}
                      </p>
                    )}
                  </div>
                )}
                {canReview ? (
                  <div className="space-y-3 mt-5">
                    <label className={labelClass}>
                      Review comment
                      <textarea
                        rows={4}
                        maxLength={6000}
                        className={inputClass}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                      />
                    </label>
                    <Button
                      className="w-full"
                      disabled={
                        locked ||
                        dirty ||
                        !task.plan ||
                        !!task.active_generation_id ||
                        !reviewComment.trim()
                      }
                      onClick={() =>
                        mutate(
                          () => tasksApi.review(task, 'approved', reviewComment),
                          'Plan review saved: approved.',
                        )
                      }
                    >
                      Approve plan
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled={
                        locked ||
                        dirty ||
                        !task.plan ||
                        !!task.active_generation_id ||
                        !reviewComment.trim()
                      }
                      onClick={() =>
                        mutate(
                          () => tasksApi.review(task, 'changes_requested', reviewComment),
                          'Plan review saved: changes requested.',
                        )
                      }
                    >
                      Request plan changes
                    </Button>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-amber-200">
                    The task owner or assigned mentor reviews this plan.
                  </p>
                )}
              </div>
              <div className={card}>
                <h3 className="font-medium">Guidance provenance</h3>
                {attempts[0] ? (
                  <dl className="text-sm space-y-3 mt-3 break-words">
                    <div>
                      <dt className="text-surface-400">Provider / model</dt>
                      <dd>
                        {attempts[0].provider} / {attempts[0].model || 'Not configured'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-surface-400">Schema / template</dt>
                      <dd>
                        {attempts[0].schema_version}
                        <br />
                        {attempts[0].template_version}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-surface-400">Latest request</dt>
                      <dd>
                        {attempts[0].status} · {attempts[0].duration_ms ?? 'Unknown'} ms
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-surface-400 mt-2">
                    No AI request recorded. Manual edits are recorded in history.
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
        {tab === 'context' && (
          <div className="space-y-4">
            <p className="text-surface-400">
              Registry {registry.registry_version}. {registry.scope}
            </p>
            {registry.modules
              .filter((m) => task.module_ids.includes(m.id))
              .map((m) => (
                <article key={m.id} className={card}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <h2 className="text-xl font-medium">{m.name}</h2>
                    <span className="text-amber-200 text-sm">
                      {m.current_state.split('_').join(' ')}
                    </span>
                  </div>
                  <p className="mt-3">{m.purpose}</p>
                  <dl className="grid sm:grid-cols-2 gap-5 mt-5">
                    {[
                      ['Verified state', m.verification],
                      ['Owner', m.owner + '. ' + m.owner_source],
                      ['Inputs', m.inputs.join('\n')],
                      ['Outputs', m.outputs.join('\n')],
                      ['Dependencies', m.dependencies.join('\n')],
                      ['Boundaries', m.boundaries.join('\n')],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-sm text-surface-400">{label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
          </div>
        )}
        {tab === 'records' && (
          <TaskRecords
            records={records}
            userId={user?.id || ''}
            canReview={canReview}
            disabled={locked || dirty}
            onSave={(data, record) =>
              recordMutation(() =>
                record ? tasksApi.editRecord(task, record, data) : tasksApi.addRecord(task, data),
              )
            }
            onReview={(record, decision, comment) =>
              recordMutation(() => tasksApi.reviewRecord(task, record, decision, comment))
            }
          />
        )}
        {tab === 'history' && (
          <div className="space-y-6">
            <div className={card}>
              <h2 className="text-xl font-medium">Guidance attempts</h2>
              {attempts.length === 0 && (
                <p className="text-surface-400 mt-3">No AI requests recorded.</p>
              )}
              {attempts.map((a) => (
                <details key={a.id} className="border-t border-surface-800 mt-4 pt-4">
                  <summary className="cursor-pointer break-words">
                    {a.status} · {a.provider} / {a.model || 'No model'} ·{' '}
                    {new Date(a.created_at).toLocaleString()}
                  </summary>
                  <p className="text-amber-200 mt-3">{a.error_message}</p>
                  <pre className="text-sm overflow-auto max-h-96 mt-3 whitespace-pre-wrap break-words">
                    {JSON.stringify(a, null, 2)}
                  </pre>
                </details>
              ))}
            </div>
            <div className={card}>
              <h2 className="text-xl font-medium">Saved history</h2>
              <p className="text-sm text-surface-400 mt-2">
                Actual account IDs, revisions and saved changes. Recorded review is not independent
                acceptance.
              </p>
              {[...events].reverse().map((e) => (
                <details key={e.id} className="border-t border-surface-800 mt-4 pt-4">
                  <summary className="cursor-pointer">
                    {e.action.split('_').join(' ')} · revision {e.task_revision}
                    <span className="block text-sm text-surface-400 mt-1">
                      {new Date(e.created_at).toLocaleString()} ·{' '}
                      {e.actor_id === user?.id ? 'You' : `Account ${e.actor_id.slice(0, 8)}`}
                    </span>
                  </summary>
                  <pre className="text-sm whitespace-pre-wrap break-words overflow-auto max-h-96 mt-3">
                    {JSON.stringify(e.data, null, 2)}
                  </pre>
                </details>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
