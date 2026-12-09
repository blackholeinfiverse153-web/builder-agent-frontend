/**
 * Work by whose turn it is, for the Task Workspace list and the Dashboard ("Hand to hand").
 *
 * Everything here comes from records the pages load anyway: the task list, the coding runs the
 * viewer owns or reviews (GET /coding/runs), one account lookup for names, the Builder Studio
 * agent list and the viewer's notifications. Nothing is guessed beyond them:
 * - names fall back to role words ("the mentor") when an account is not known;
 * - coding runs the viewer cannot list stay "not known" (the server lists only runs the viewer
 *   owns or reviews), they are never read as "no runs";
 * - for an agent version waiting for approval, the line states the rule, because the agent list
 *   does not say who wrote the version.
 */
import { ApiError, apiRequest } from '../../services/api';
import { canActivate } from '../../services/agents';
import { LOOKUP_IDS_MAX, personName, usersApi } from '../../services/users';
import type { AgentSummary } from '../../types/agents';
import type { CodingRunSummary } from '../../types/coding';
import type { BuilderTask } from '../../types/tasks';
import type { DirectoryAccount, TaskPeople, TaskPerson } from '../../types/users';
import { taskRoute, type RouteRunsInput, type StationState, type TaskRoute } from '../route';

// ---------------------------------------------------------------- the viewer

export interface WorkViewer {
  id: string | null;
  /** Candidate accounts never edit, review or list coding runs (the API refuses). */
  candidate: boolean;
  email: string | null;
  name: string | null;
}

export const workViewer = (
  user: { id: string; role?: string | null; email?: string | null; full_name?: string | null } | null | undefined,
): WorkViewer => ({
  id: user?.id ?? null,
  candidate: user?.role === 'candidate',
  email: user?.email ?? null,
  name: user?.full_name ?? null,
});

// ---------------------------------------------------------------- names

export type Accounts = ReadonlyMap<string, DirectoryAccount>;

/** Accounts by ID, 50 per request (the server's limit). Builder accounts only; candidates get 403. */
export async function lookupAccounts(ids: Iterable<string | null | undefined>): Promise<DirectoryAccount[]> {
  const unique = [...new Set([...ids].filter((id): id is string => !!id))];
  const chunks: string[][] = [];
  for (let start = 0; start < unique.length; start += LOOKUP_IDS_MAX) chunks.push(unique.slice(start, start + LOOKUP_IDS_MAX));
  const found = await Promise.all(chunks.map((chunk) => usersApi.lookup(chunk)));
  return found.flat();
}

/** The recorded name of a looked-up account, or null when it is not known. */
export const accountName = (accounts: Accounts, id: string | null | undefined): string | null => {
  const account = id ? accounts.get(id) : undefined;
  return account ? personName(account) || null : null;
};

/**
 * Creator, assignee and mentor as task people, from looked-up accounts. A candidate viewer cannot
 * look accounts up, but knows their own role: an assigned candidate never holds an editing turn.
 */
export function taskPeopleFrom(
  task: Pick<BuilderTask, 'creator_id' | 'assignee_id' | 'mentor_id'>,
  accounts: Accounts,
  viewer: WorkViewer,
): TaskPeople {
  const person = (id: string | null | undefined): TaskPerson | null => {
    const account = id ? accounts.get(id) : undefined;
    return account ? { id: account.id, email: account.email, display_name: account.display_name, role: account.role } : null;
  };
  let assignee = person(task.assignee_id);
  if (!assignee && viewer.candidate && viewer.id && task.assignee_id === viewer.id)
    assignee = { id: viewer.id, email: viewer.email ?? '', display_name: viewer.name ?? '', role: 'candidate' };
  return { creator: person(task.creator_id), assignee, mentor: person(task.mentor_id) };
}

/** Every account a list of tasks and runs names (task people, run owners and reviewers). */
export function accountIdsOf(
  tasks: Pick<BuilderTask, 'creator_id' | 'assignee_id' | 'mentor_id'>[],
  runs: Pick<CodingRunSummary, 'owner_id' | 'reviewer_id'>[] = [],
): string[] {
  const ids = new Set<string>();
  for (const task of tasks) for (const id of [task.creator_id, task.assignee_id, task.mentor_id]) if (id) ids.add(id);
  for (const run of runs) for (const id of [run.owner_id, run.reviewer_id]) if (id) ids.add(id);
  return [...ids].sort();
}

// ---------------------------------------------------------------- coding runs

/** One request covers the viewer's newest runs; a full page means older runs may be missing. */
export const RUNS_LIMIT = 100;

/** The coding runs the viewer owns or reviews, as one list page loaded them. */
export type VisibleRuns =
  | { status: 'loading' }
  | { status: 'ready'; runs: CodingRunSummary[]; complete: boolean }
  | { status: 'unavailable' | 'error'; message: string };

export const fetchVisibleRuns = () => apiRequest<CodingRunSummary[]>(`/coding/runs?limit=${RUNS_LIMIT}`);

export const visibleRunsFrom = (runs: CodingRunSummary[]): VisibleRuns => ({
  status: 'ready',
  runs,
  complete: runs.length < RUNS_LIMIT,
});

/** An unconfigured Coding Runtime is a server setting, not an error. */
export function visibleRunsFailure(error: unknown): VisibleRuns {
  const code = error instanceof ApiError ? error.data?.code : undefined;
  if (error instanceof ApiError && error.status === 503 && code === 'setup_failed')
    return { status: 'unavailable', message: 'The Coding Runtime is not configured on this server, so no coding runs are listed' };
  return { status: 'error', message: error instanceof Error ? error.message : 'Request failed' };
}

/** One task's runs for its route; null when the viewer cannot list runs at all. */
export function taskRunsInput(taskId: string, runs: VisibleRuns | null): RouteRunsInput | null {
  if (!runs) return null;
  if (runs.status === 'loading') return { status: 'loading' };
  if (runs.status !== 'ready') return { status: runs.status, message: runs.message };
  const own = runs.runs.filter((run) => run.task_id === taskId);
  if (!own.length && !runs.complete)
    return {
      status: 'unavailable',
      message: `Only your ${RUNS_LIMIT} newest coding runs were checked here. Open the task to see its runs`,
    };
  return { status: 'ready', runs: own };
}

// ---------------------------------------------------------------- the task route and its lane

export function routeOfTask(task: BuilderTask, viewer: WorkViewer, accounts: Accounts, runs: VisibleRuns | null): TaskRoute {
  return taskRoute({
    task,
    viewer: { id: viewer.id, candidate: viewer.candidate },
    people: taskPeopleFrom(task, accounts, viewer),
    runs: taskRunsInput(task.id, runs),
    nameOf: (id) => accountName(accounts, id),
  });
}

/**
 * Task list lanes, by whose turn it is:
 * - yours: the next step is the viewer's;
 * - signoff: a saved plan waits for its mentor (or the task owner when no mentor is assigned);
 * - others: someone else, Builder or a system outside Builder holds it, or a step is not known;
 * - done: marked done by its people, accepted in a local review, or handed over.
 */
export type TaskLane = 'yours' | 'signoff' | 'others' | 'done';
export const LANE_ORDER: readonly TaskLane[] = ['yours', 'signoff', 'others', 'done'];
export const LANE_TITLES: Record<TaskLane, string> = {
  yours: 'Your turn',
  signoff: 'Waiting for mentor sign-off',
  others: 'Waiting on others',
  done: 'Done',
};
export const LANE_NOTES: Record<TaskLane, string | null> = {
  yours: null,
  signoff: null,
  others: null,
  done: 'Marked done, accepted in a local review or handed over. Later steps happen outside Builder.',
};

export function laneOf(task: Pick<BuilderTask, 'status'>, route: Pick<TaskRoute, 'lane' | 'focus'>): TaskLane {
  if (task.status === 'done') return 'done';
  if (route.lane === 'yours') return 'yours';
  if (route.lane === 'handed-over') return 'done';
  if (route.focus?.key === 'signoff' && route.focus.state === 'their-turn') return 'signoff';
  return 'others';
}

/** Items grouped by lane, keeping the server's order inside each lane. */
export function groupByLane<T>(items: T[], laneFor: (item: T) => TaskLane): Record<TaskLane, T[]> {
  const lanes: Record<TaskLane, T[]> = { yours: [], signoff: [], others: [], done: [] };
  for (const item of items) lanes[laneFor(item)].push(item);
  return lanes;
}

export type LineTone = 'yours' | 'theirs' | 'quiet';
export interface RowLine {
  text: string;
  tone: LineTone;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * The one line a task row says about its route: whose turn it is and the next step ("Your turn:
 * link or create a delivery project", "With Priya Rao (mentor): sign off the plan"), or why
 * nothing waits.
 */
export function rowLine(task: Pick<BuilderTask, 'status' | 'archived'>, route: TaskRoute): RowLine {
  if (task.status === 'done' && !task.archived) {
    const recorded = route.stations.filter((station) => station.state === 'stamped').length;
    return { text: `Marked done. ${recorded} of ${route.stations.length} steps are recorded in Builder.`, tone: 'quiet' };
  }
  const { turn } = route;
  if (turn.kind === 'yours') return { text: turn.summary, tone: 'yours' };
  if (turn.kind !== 'none') return { text: turn.summary, tone: 'theirs' };
  if (task.archived) return { text: turn.line, tone: 'quiet' };
  const unknown = route.lane === 'handed-over' ? undefined : route.stations.find((station) => station.state === 'unknown');
  if (unknown) return { text: `${unknown.name}: ${lowerFirst(unknown.note ?? 'not known yet.')}`, tone: 'quiet' };
  return { text: turn.line, tone: 'quiet' };
}

const WAITING: ReadonlySet<StationState> = new Set<StationState>(['your-turn', 'their-turn', 'machine', 'correction']);

/**
 * The route a row shows for a task its people marked done: nobody's turn any more, so steps that
 * were waiting read as not reached (never a "your turn" dot), and the recorded stamps stay.
 */
export function settledRoute(route: TaskRoute): TaskRoute {
  return {
    ...route,
    stations: route.stations.map((station) =>
      WAITING.has(station.state) ? { ...station, state: 'open', holder: null, action: null } : station,
    ),
    focus: null,
    turn: { ...route.turn, kind: 'none', station: null, holder: null, correction: false },
  };
}

/** "Due 16 Dec 2026" in the viewer's locale; a date-only value is a calendar day, not UTC midnight. */
export function dueText(due: string | null | undefined): string {
  if (!due) return 'No due date';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(due.trim());
  if (!match) return `Due ${due}`;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime())
    ? `Due ${due}`
    : `Due ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

// ---------------------------------------------------------------- Builder Studio steps

export interface StudioStep {
  agent: AgentSummary;
  versionNo: number;
  status: 'tested' | 'approved';
  /** The viewer can take this step (activation); approval depends on authorship the list does not show. */
  yours: boolean;
  line: string;
}

/**
 * Agent versions waiting on a person, from each agent's latest version:
 * - approved: the supervisor activates it (the creator when no supervisor is assigned);
 * - tested: any builder who did not write it may approve it once its server checks pass.
 * Activation that belongs to someone else is not the viewer's step and is left out.
 */
export function studioSteps(agents: AgentSummary[], viewerId: string | null): StudioStep[] {
  const steps: StudioStep[] = [];
  for (const agent of agents) {
    const version = agent.latest_version;
    if (!version) continue;
    const label = `v${version.version_no}`;
    if (version.status === 'approved' && viewerId && canActivate(agent, viewerId))
      steps.push({
        agent,
        versionNo: version.version_no,
        status: 'approved',
        yours: true,
        line: `Your turn: activate ${label}. It was approved by a builder who did not write it.`,
      });
    else if (version.status === 'tested')
      steps.push({
        agent,
        versionNo: version.version_no,
        status: 'tested',
        yours: false,
        line: `${label} is tested. Any builder who did not write it can approve it once its server checks pass.`,
      });
  }
  return steps;
}

// ---------------------------------------------------------------- project labels

const LANGUAGE_NAMES: Record<string, string> = {
  python: 'Python',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  go: 'Go',
  rust: 'Rust',
};
const FRAMEWORK_NAMES: Record<string, string> = {
  fastapi: 'FastAPI',
  react: 'React',
  express: 'Express',
  node: 'Node.js',
  vanilla: 'Vanilla',
};

/** "Python, FastAPI": a project's stack in words. */
export const stackText = (project: { language?: string | null; framework?: string | null }) =>
  [project.language && (LANGUAGE_NAMES[project.language] ?? project.language), project.framework && (FRAMEWORK_NAMES[project.framework] ?? project.framework)]
    .filter(Boolean)
    .join(', ');
