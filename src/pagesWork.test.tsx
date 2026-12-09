/**
 * "Hand to hand" lists and remaining pages: task lanes by whose turn it is, the Dashboard's
 * "What needs you", the sign-in form, Settings scope copy and the legacy pages' cleanup.
 * Pages render with renderToStaticMarkup, so effects (and requests) never run here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { ApiError, setApiBaseUrl } from './services/api';
import { emptyPlan, type BuilderTask } from './types/tasks';
import type { AgentSummary } from './types/agents';
import type { CodingRunSummary } from './types/coding';
import type { DirectoryAccount } from './types/users';
import type { HealthData, Project } from './types';
import {
  LANE_TITLES,
  RUNS_LIMIT,
  dueText,
  groupByLane,
  laneOf,
  lookupAccounts,
  routeOfTask,
  rowLine,
  stackText,
  studioSteps,
  taskPeopleFrom,
  taskRunsInput,
  visibleRunsFailure,
  workViewer,
  type VisibleRuns,
} from './components/dashboard/work';
import { TaskRow } from './components/dashboard/TaskRow';
import { TasksPage } from './pages/TasksPage';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { NewProjectPage } from './pages/NewProjectPage';
import { HistoryPage, eventTitle } from './pages/HistoryPage';
import { TestingPage } from './pages/TestingPage';
import { SandboxPage } from './pages/SandboxPage';
import { PreviewPage } from './pages/PreviewPage';
import { EditorPage } from './pages/EditorPage';
import { LoginPage } from './pages/LoginPage';

const mockAuth = vi.fn();
const mockHealth = vi.fn();
const mockProjects = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockAuth() }));
vi.mock('./hooks/useHealth', () => ({ useHealth: () => mockHealth() }));
vi.mock('./hooks/useProjects', () => ({ useProjects: () => mockProjects() }));

const text = (html: string) => html.replace(/<!-- -->/g, '');
/** No link may wrap a button (two tab stops, invalid nesting). */
const LINK_WRAPPED_BUTTON = /<a [^>]*>(?:(?!<\/a>).)*<button/;

const health: HealthData = {
  status: 'healthy',
  version: '0.1.0',
  environment: 'development',
  python_version: '3.12.10',
  database_url_configured: true,
  ai_provider: 'gemini',
  require_human_approval: true,
};
const project = (overrides: Partial<Project> = {}): Project => ({
  id: 'p1',
  user_id: 'owner',
  name: 'arithmetic-delivery',
  description: 'Calculator service',
  language: 'python',
  framework: 'fastapi',
  status: 'idle',
  created_at: '2026-12-09T10:00:00Z',
  updated_at: '2026-12-09T10:00:00Z',
  ...overrides,
});
const projectsHook = (overrides: Record<string, unknown> = {}) => ({
  projects: [],
  activeProject: null,
  activeProjectId: null,
  currentFiles: [],
  loading: false,
  error: null,
  filesLoading: false,
  filesError: null,
  setActiveProjectId: vi.fn(),
  deleteProject: vi.fn(),
  addProject: vi.fn(),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockReturnValue({
    user: { id: 'owner', email: 'namita@example.com', full_name: 'Namita Shah', role: 'builder' },
    logout: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    clearError: vi.fn(),
    loading: false,
    error: null,
  });
  mockHealth.mockReturnValue({ health, loading: false, error: null, refetch: vi.fn() });
  mockProjects.mockReturnValue(projectsHook());
});
afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});

// ---------------------------------------------------------------- fixtures for routes

const task = (overrides: Partial<BuilderTask> = {}): BuilderTask => ({
  id: 'task-1',
  title: 'Fix arithmetic addition',
  description: 'Correct the addition helpers.',
  owner: 'Fixture owner',
  module_ids: ['m1'],
  due_date: null,
  creator_id: 'owner',
  assignee_id: null,
  mentor_id: 'mentor',
  status: 'in_progress',
  archived: false,
  revision: 3,
  plan: null,
  review_status: 'draft',
  active_generation_id: null,
  project_id: null,
  created_at: '2026-12-09T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
  ...overrides,
});
const account = (id: string, display_name: string): DirectoryAccount => ({
  id,
  email: `${id}@example.com`,
  display_name,
  role: 'builder',
  active: true,
});
const ACCOUNTS = new Map([
  ['owner', account('owner', 'Namita Shah')],
  ['mentor', account('mentor', 'Priya Rao')],
  ['reviewer', account('reviewer', 'Ravi Kumar')],
]);
const READY: VisibleRuns = { status: 'ready', runs: [], complete: true };
const OWNER = workViewer({ id: 'owner', role: 'builder' });
const MENTOR = workViewer({ id: 'mentor', role: 'builder' });
const PLAN = emptyPlan();
const run = (overrides: Partial<CodingRunSummary> = {}): CodingRunSummary => ({
  id: 'run-1',
  revision: 1,
  owner_id: 'owner',
  reviewer_id: 'reviewer',
  status: 'completed_pending_review',
  created_at: '2026-12-09T10:00:00Z',
  updated_at: '2026-12-09T11:00:00Z',
  task_ref: 'task:task-1@r6',
  repository_id: 'arithmetic',
  goal: 'Correct the addition helpers so the unchanged tests pass.',
  task_id: 'task-1',
  // Started from revision 2; its start moved the task (revision 3 in the fixture) to 3.
  task_revision: 2,
  ...overrides,
});

describe('Task lanes come from the route, by whose turn it is', () => {
  it('puts a plan waiting for its mentor in the sign-off lane, and in the mentor’s own lane', () => {
    const pending = task({ plan: PLAN, review_status: 'pending_review' });
    const forOwner = routeOfTask(pending, OWNER, ACCOUNTS, READY);
    expect(laneOf(pending, forOwner)).toBe('signoff');
    expect(rowLine(pending, forOwner)).toEqual({ text: 'With Priya Rao (mentor): sign off the plan', tone: 'theirs' });
    const forMentor = routeOfTask(pending, MENTOR, ACCOUNTS, READY);
    expect(laneOf(pending, forMentor)).toBe('yours');
    expect(rowLine(pending, forMentor).tone).toBe('yours');
    expect(rowLine(pending, forMentor).text).toMatch(/^Your turn: review the plan/);
  });

  it('sends changes requested back to the editor, not to the sign-off lane', () => {
    const sentBack = task({ plan: PLAN, review_status: 'changes_requested', assignee_id: 'assignee' });
    const forMentor = routeOfTask(sentBack, MENTOR, ACCOUNTS, READY);
    expect(laneOf(sentBack, forMentor)).toBe('others');
    // Someone else's correction names who holds it first: it never reads as the mentor's own step.
    expect(rowLine(sentBack, forMentor)).toEqual({ text: 'With the assignee: update the plan. Changes requested.', tone: 'theirs' });
    // The editor who must fix it reads what was sent back first.
    const forOwner = routeOfTask({ ...sentBack, assignee_id: null }, OWNER, ACCOUNTS, READY);
    expect(rowLine(sentBack, forOwner)).toEqual({ text: 'Changes requested: update the plan and save it for review', tone: 'yours' });
  });

  it('names the run owner first on a reviewer’s row for a run sent back', () => {
    const ready = task({ plan: PLAN, review_status: 'approved', project_id: 'p1' });
    const REVIEWER = workViewer({ id: 'reviewer', role: 'builder' });
    const sentBack: VisibleRuns = { status: 'ready', runs: [run({ status: 'revision_requested' })], complete: true };
    expect(rowLine(ready, routeOfTask(ready, REVIEWER, ACCOUNTS, sentBack))).toEqual({
      text: 'With Namita Shah (run owner): start a revised attempt. You asked for a revision.',
      tone: 'theirs',
    });
    // The run owner reads what was sent back, as their own step.
    expect(rowLine(ready, routeOfTask(ready, OWNER, ACCOUNTS, sentBack))).toEqual({
      text: 'The reviewer, Ravi Kumar, asked for a revision: start a revised attempt',
      tone: 'yours',
    });
    // A stopped run is also its reviewer's to reject or send back: in their lane, like on the Coding page.
    const failed: VisibleRuns = { status: 'ready', runs: [run({ status: 'test_failed' })], complete: true };
    const reviewerRoute = routeOfTask(ready, REVIEWER, ACCOUNTS, failed);
    expect(laneOf(ready, reviewerRoute)).toBe('yours');
    expect(rowLine(ready, reviewerRoute).text).toBe('Your turn: reject this attempt or request a revision');
  });

  it('never tells an editor to start a run that the other editor may already have started', () => {
    const accounts = new Map([...ACCOUNTS, ['asha', account('asha', 'Asha Patel')]]);
    const shared = task({ plan: PLAN, review_status: 'approved', project_id: 'p1', assignee_id: 'asha' });
    const route = routeOfTask(shared, OWNER, accounts, READY);
    expect(laneOf(shared, route)).toBe('others');
    expect(rowLine(shared, route)).toEqual({
      text: 'Coding: not known here: Asha Patel (assignee) can also start coding runs, and only a run’s owner and reviewer see it.',
      tone: 'quiet',
    });
  });

  it('reads a run as not known once the task has moved on since it started', () => {
    const ready = task({ plan: PLAN, review_status: 'approved', project_id: 'p1', revision: 6 });
    const accepted: VisibleRuns = { status: 'ready', runs: [run({ status: 'accepted_local_review' })], complete: true };
    const route = routeOfTask(ready, OWNER, ACCOUNTS, accepted);
    // Never "Done": the plan may have been edited and approved again since this run started.
    expect(laneOf(ready, route)).toBe('others');
    expect(rowLine(ready, route).text).toBe(
      'Coding: not known here whether the latest coding run implements the current plan: the task changed after it started.',
    );
    // One write since (for example a record) cannot have changed an approved plan.
    expect(laneOf(ready, routeOfTask({ ...ready, revision: 4 }, OWNER, ACCOUNTS, accepted))).toBe('done');
  });

  it('settles archived rows, and asks only editors to restore them', () => {
    const archived = task({ plan: PLAN, review_status: 'pending_review', archived: true });
    const forMentor = routeOfTask(archived, MENTOR, ACCOUNTS, READY);
    expect(rowLine(archived, forMentor)).toEqual({ text: 'Only the task owner or the assigned builder can restore it.', tone: 'quiet' });
    expect(rowLine(archived, routeOfTask(archived, OWNER, ACCOUNTS, READY)).text).toBe('Restore the task to continue its route.');
    const html = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <TaskRow task={archived} route={forMentor} />
      </StaticRouter>,
    );
    expect(html).not.toMatch(/data-marker="(your-turn|their-turn|correction|machine)"/);
  });

  it('flags a self-approval in the row dots when no mentor is assigned', () => {
    const self = task({ plan: PLAN, review_status: 'approved', mentor_id: null });
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <TaskRow task={self} route={routeOfTask(self, OWNER, ACCOUNTS, READY)} />
        </StaticRouter>,
      ),
    );
    expect(html).toMatch(/data-marker="stamped" class="[^"]*ring-amber-400/);
    expect(html).toContain('; Mentor sign-off: self-approval"');
    // With a mentor, the list cannot tell who approved: a plain record.
    const mentored = task({ plan: PLAN, review_status: 'approved' });
    const plain = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <TaskRow task={mentored} route={routeOfTask(mentored, OWNER, ACCOUNTS, READY)} />
      </StaticRouter>,
    );
    expect(plain).not.toContain('ring-amber-400');
  });

  it('names the next step for the task owner once the plan is approved and a project is linked', () => {
    const ready = task({ plan: PLAN, review_status: 'approved', project_id: 'p1' });
    const route = routeOfTask(ready, OWNER, ACCOUNTS, READY);
    expect(laneOf(ready, route)).toBe('yours');
    expect(rowLine(ready, route).text).toBe('Your turn: start a coding run from the delivery project');
  });

  it('waits on the named reviewer for a finished run, and finishes the task once it is accepted', () => {
    const ready = task({ plan: PLAN, review_status: 'approved', project_id: 'p1' });
    const waiting: VisibleRuns = { status: 'ready', runs: [run()], complete: true };
    const route = routeOfTask(ready, OWNER, ACCOUNTS, waiting);
    expect(laneOf(ready, route)).toBe('others');
    expect(rowLine(ready, route).text).toMatch(/^With Ravi Kumar \(reviewer\): review the result/);
    const accepted: VisibleRuns = { status: 'ready', runs: [run({ status: 'accepted_local_review' })], complete: true };
    expect(laneOf(ready, routeOfTask(ready, OWNER, ACCOUNTS, accepted))).toBe('done');
  });

  it('never reads runs it could not list as "no runs"', () => {
    const ready = task({ plan: PLAN, review_status: 'approved', project_id: 'p1' });
    const off = visibleRunsFailure(new ApiError(503, 'Service unavailable', { code: 'setup_failed' }));
    expect(off.status).toBe('unavailable');
    const route = routeOfTask(ready, OWNER, ACCOUNTS, off);
    expect(laneOf(ready, route)).toBe('others');
    expect(rowLine(ready, route).text).toBe(
      'Coding: the Coding Runtime is not configured on this server, so no coding runs are listed.',
    );
    expect(visibleRunsFailure(new Error('Network down'))).toEqual({ status: 'error', message: 'Network down' });
    // A full page of runs may leave older ones out: a task with none listed is "not known".
    const full: VisibleRuns = { status: 'ready', runs: [run({ task_id: 'other-task' })], complete: false };
    expect(taskRunsInput('task-1', full)).toMatchObject({ status: 'unavailable', message: expect.stringContaining(`${RUNS_LIMIT} newest`) });
    expect(taskRunsInput('other-task', full)).toMatchObject({ status: 'ready' });
    expect(taskRunsInput('task-1', null)).toBeNull();
  });

  it('gives an assigned candidate no editing turn, and uses role words without names', () => {
    const candidate = workViewer({ id: 'cand', role: 'candidate', email: 'cand@example.com' });
    const assigned = task({ assignee_id: 'cand' });
    expect(taskPeopleFrom(assigned, new Map(), candidate).assignee?.role).toBe('candidate');
    const route = routeOfTask(assigned, candidate, new Map(), null);
    expect(laneOf(assigned, route)).toBe('others');
    expect(rowLine(assigned, route)).toEqual({ text: 'With the task owner: write the plan', tone: 'theirs' });
  });

  it('respects a task marked done and says how much of its route is recorded', () => {
    const done = task({ status: 'done', plan: PLAN, review_status: 'approved' });
    const route = routeOfTask(done, OWNER, ACCOUNTS, READY);
    expect(laneOf(done, route)).toBe('done');
    expect(rowLine(done, route)).toEqual({ text: 'Marked done. 3 of 7 steps are recorded in Builder.', tone: 'quiet' });
    // Its route waits on nobody, here and on its own page: the open project step is not a turn.
    expect(route.focus).toBeNull();
    expect(route.turn.title).toBe('Marked done');
    const html = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <TaskRow task={done} route={route} />
      </StaticRouter>,
    );
    expect(html).not.toMatch(/data-marker="(your-turn|their-turn|correction|machine)"/);
    expect(html.match(/data-marker="stamped"/g)).toHaveLength(3);
    expect(html).toContain('3 of 7 steps recorded; nothing is waiting in Builder');
  });

  it('keeps server order inside each lane', () => {
    const lanes = groupByLane(['a', 'b', 'c', 'd'], (item) => (item === 'b' || item === 'd' ? 'yours' : 'others'));
    expect(lanes.yours).toEqual(['b', 'd']);
    expect(lanes.others).toEqual(['a', 'c']);
    expect(Object.values(LANE_TITLES)).toEqual(['Your turn', 'Waiting for mentor sign-off', 'Waiting on others', 'Done']);
  });

  it('formats due dates as calendar days and names project stacks in words', () => {
    expect(dueText(null)).toBe('No due date');
    expect(dueText('2026-12-16')).toMatch(/^Due .*16.*2026|^Due .*2026.*16/);
    expect(dueText('soon')).toBe('Due soon');
    expect(stackText({ language: 'python', framework: 'fastapi' })).toBe('Python, FastAPI');
    expect(stackText({ language: 'zig', framework: null })).toBe('zig');
  });

  it('looks names up 50 accounts per request', async () => {
    setApiBaseUrl('http://fixture.invalid/api/v1');
    const fetcher = vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: '', json: async () => [] });
    vi.stubGlobal('fetch', fetcher);
    const ids = Array.from({ length: 120 }, (_, index) => `id-${index}`);
    await lookupAccounts([...ids, null, 'id-0']);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(String(fetcher.mock.calls[0][0])).toContain('/users/lookup?ids=');
  });
});

describe('Agent versions waiting on a person (Dashboard)', () => {
  const agent = (id: string, status: string, overrides: Partial<AgentSummary> = {}) =>
    ({
      id,
      slug: id,
      name: `Agent ${id}`,
      role: 'software_engineering',
      description: null,
      supervisor_id: null,
      created_by: 'owner',
      revision: 1,
      registry_status: 'not_registry_approved',
      created_at: '2026-12-09T00:00:00Z',
      updated_at: '2026-12-09T00:00:00Z',
      active_version: null,
      latest_version: { id: `${id}-v2`, version_no: 2, status },
      ...overrides,
    }) as AgentSummary;

  it('offers activation only to whoever may activate, and states the approval rule for tested versions', () => {
    const steps = studioSteps(
      [
        agent('a', 'approved'),
        agent('b', 'approved', { supervisor_id: 'lead' }),
        agent('c', 'tested'),
        agent('d', 'draft'),
        agent('e', 'active'),
      ],
      'owner',
    );
    expect(steps.map((step) => [step.agent.id, step.status, step.yours])).toEqual([
      ['a', 'approved', true],
      ['c', 'tested', false],
    ]);
    expect(steps[0].line).toMatch(/^Your turn: activate v2\./);
    expect(steps[1].line).toBe('v2 is tested. Any builder who did not write it can approve it once its server checks pass.');
  });
});

describe('Task rows', () => {
  it('make the whole row one link with the route dots, whose turn it is and the labelled facts', () => {
    const pending = task({ plan: PLAN, review_status: 'pending_review', external_ref: 'T-TSK-MXFXZX76-SZ1J' });
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <TaskRow task={pending} route={routeOfTask(pending, OWNER, ACCOUNTS, READY)} />
        </StaticRouter>,
      ),
    );
    expect(html).toMatch(/^<a [^>]*href="\/tasks\/task-1"/);
    expect(html).not.toContain('<button');
    expect(html).toMatch(/role="img" aria-label="Task route: Step 3 of 7, Mentor sign-off: with Priya Rao \(mentor\)"/);
    expect(html).toContain('With Priya Rao (mentor): sign off the plan');
    expect(html).toContain('>Status: in progress</span>');
    expect(html).toContain('>Plan: pending review</span>');
    expect(html).toContain('SETU PMC / Niyantran task ID: <span class="font-mono');
    expect(html).toContain('No due date');
  });
});

describe('Task Workspace list page', () => {
  const page = () =>
    text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <TasksPage />
        </StaticRouter>,
      ),
    );

  it('demotes the headline to h2, shows the seven-step legend and links New task without nesting a button', () => {
    const html = page();
    expect(html).not.toMatch(/<h1[ >]/);
    expect(html).toMatch(/<h2[^>]*>Make the work reviewable\.<\/h2>/);
    expect(html).not.toContain('FOUNDATION WORKSPACE');
    expect(html).toContain('Each task moves from brief to accepted code in seven steps.');
    const legend = html.slice(html.indexOf('aria-label="The seven steps of a task"'));
    for (const name of ['Brief', 'Plan', 'Mentor sign-off', 'Project', 'Coding', 'Review', 'Hand-over'])
      expect(legend).toContain(`>${name}</span>`);
    // The dot key names every state a row can show, including the self-approval ring and "not known".
    const key = legend.slice(legend.indexOf('Dots in each task:'));
    for (const words of ['recorded', 'self-approval', 'your turn', 'waiting for a person', 'sent back', 'not reached', 'not known'])
      expect(key).toContain(`</span>${words}</span>`);
    expect(key).toMatch(/data-marker="stamped" class="[^"]*ring-amber-400[^"]*"><\/span>self-approval/);
    expect(html).toMatch(/<a class="[^"]*bg-brand-600[^"]*" href="\/tasks\/new">.*New task<\/a>/);
    expect(html).not.toMatch(LINK_WRAPPED_BUTTON);
    expect(html).toContain('placeholder="Search by title, owner or Niyantran ID"');
    expect(html).toMatch(/role="status"[^>]*>Loading tasks…</);
  });

  it('keeps candidates to their assigned tasks: no New task, no review queue', () => {
    mockAuth.mockReturnValue({ user: { id: 'cand', role: 'candidate' } });
    const html = page();
    expect(html).not.toContain('href="/tasks/new"');
    expect(html).toContain('Supervised testing: your assigned tasks appear here.');
  });
});

describe('Dashboard: what needs you', () => {
  const page = () =>
    text(
      renderToStaticMarkup(
        <StaticRouter location="/">
          <DashboardPage />
        </StaticRouter>,
      ),
    );

  it('starts with what needs you, built only from records, and keeps New Project as a link', () => {
    const html = page();
    expect(html).not.toMatch(/<h1[ >]/);
    expect(html).toMatch(/<h2 id="needs-you-title"[^>]*>What needs you<\/h2>/);
    for (const title of ['Tasks waiting on you', 'Coding runs waiting on you', 'Agent versions to approve or activate', 'Recent notifications'])
      expect(html).toContain(`>${title}`);
    expect(html).toContain('Loading tasks…');
    expect(html).toMatch(/<a class="[^"]*" href="\/projects\/new">.*New Project<\/a>/);
    expect(html).not.toMatch(LINK_WRAPPED_BUTTON);
    // The Studio honesty label stays verbatim.
    expect(html).toContain('Local development stand-in — not BHIV Agent Builder/Registry approved.');
    // No gradient hero, glow, caps chip or quick-link cards.
    expect(html).not.toMatch(/gradient|blur-3xl|uppercase|tracking-|font-mono|Source review workspace|CodeMirror 6/);
  });

  it('scopes execution honestly and never shows a configured setting as verified green', () => {
    const html = page();
    expect(html).not.toContain('Code execution is unavailable in this release');
    expect(html).toContain('Builder Workspace proposals are reviewed as text and never run.');
    expect(html).toContain('when the operator has enabled it');
    expect(html).toContain('Gemini Configured (Approval Gated)');
    expect(html).not.toContain('text-emerald-');
  });

  it('marks an unreachable API in rose and keeps the Unavailable wording', () => {
    mockHealth.mockReturnValue({ health: null, loading: false, error: 'Network failure', refetch: vi.fn() });
    const html = page();
    expect(html).toContain('Not reachable: Network failure');
    expect(html).toContain('Backend Unavailable');
    expect(html).toMatch(/text-rose-300">Unavailable</);
  });

  it('lists recent projects as rows that open Builder Workspace', () => {
    mockProjects.mockReturnValue(projectsHook({ projects: [project()] }));
    const html = page();
    expect(html).toContain('Python, FastAPI');
    expect(html).toContain('Open in Builder Workspace<span class="sr-only">: arithmetic-delivery</span>');
  });
});

describe('Settings', () => {
  it('scopes execution to Builder Workspace, labels the URL field and keeps configured states neutral', () => {
    const html = text(renderToStaticMarkup(<SettingsPage />));
    expect(html).not.toMatch(/<h1[ >]/);
    expect(html).not.toContain('Not implemented');
    expect(html).not.toContain('runtime execution is unavailable');
    expect(html).toContain('Builder Workspace approval');
    expect(html).toContain('Proposals here are approved as text and never run.');
    expect(html).toMatch(/<label for="api-base-url"[^>]*>API base URL<\/label>/);
    expect(html).toContain('id="api-base-url"');
    expect(html).toContain('Save &amp; Test');
    expect(html).toMatch(/class="text-white">Enforced \(True\)</);
    expect(html).toMatch(/class="text-white">Gemini</);
    expect(html).not.toContain('text-emerald-');
    expect(html).toContain('href="#/coding"');
  });
});

describe('Sign-in', () => {
  it('labels every field, switches with a real tablist and drops the implementation-detail footer', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/login">
          <LoginPage />
        </StaticRouter>,
      ),
    );
    expect(html).toMatch(/<h1[^>]*>BHIV Builder<\/h1>/);
    expect(html).toContain('Plan, build and review work with your mentor.');
    expect(html).toMatch(/role="tablist" aria-label="Your account"/);
    expect(html).toMatch(/id="auth-tab-signin" type="button" role="tab" aria-selected="true" aria-controls="auth-panel" tabindex="0"/);
    expect(html).toMatch(/id="auth-tab-register" type="button" role="tab" aria-selected="false" aria-controls="auth-panel" tabindex="-1"/);
    expect(html).toMatch(/id="auth-panel" role="tabpanel" aria-labelledby="auth-tab-signin"/);
    expect(html).toMatch(/<button class="[^"]*" type="submit">Sign in<\/button>/);
    expect(html).not.toMatch(/SECURE SANDBOX|JWT|Bcrypt|Sign In to Workspace|font-mono/);
  });
});

describe('Projects and New project', () => {
  it('names the page once, links Create New Project without a nested button and labels each delete button', () => {
    mockProjects.mockReturnValue(projectsHook({ projects: [project()] }));
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/projects">
          <ProjectsPage />
        </StaticRouter>,
      ),
    );
    expect(html).not.toMatch(/<h1[ >]/);
    expect(html).toMatch(/<h2[^>]*>Software Projects<\/h2>/);
    expect(html).toMatch(/<a class="[^"]*" href="\/projects\/new">.*Create New Project<\/a>/);
    expect(html).not.toMatch(LINK_WRAPPED_BUTTON);
    expect(html).not.toContain('Manage your agent-generated');
    expect(html).toContain('title="Delete project" aria-label="Delete project arithmetic-delivery"');
    expect(html).toContain('Open in Builder Workspace');
    expect(html).not.toMatch(/>idle</);
  });

  it('labels the New project fields and links back to all projects', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/projects/new">
          <NewProjectPage />
        </StaticRouter>,
      ),
    );
    expect(html).not.toMatch(/<h1[ >]/);
    for (const [id, label] of [
      ['project-name', 'Project name (required)'],
      ['project-description', 'Description (optional)'],
      ['project-language', 'Language'],
      ['project-framework', 'Framework'],
    ])
      expect(html).toMatch(new RegExp(`<label for="${id}"[^>]*>${label.replace(/[()]/g, '\\$&')}</label>`));
    expect(html).toContain('aria-describedby="project-name-hint"');
    expect(html).toMatch(/href="\/projects">All projects<\/a>/);
    expect(html).not.toMatch(/font-mono|text-xs|Back to Projects Directory/);
  });
});

describe('History, Testing, Sandbox, Preview and Code Editor', () => {
  it('humanises history events and labels its controls', () => {
    expect(eventTitle('ai_proposal_generated')).toBe('AI proposal generated');
    expect(eventTitle('project_created')).toBe('Project created');
    const html = text(renderToStaticMarkup(<HistoryPage />));
    expect(html).not.toMatch(/<h1[ >]/);
    expect(html).toContain('Project history');
    expect(html).not.toContain('SQLite');
    expect(html).toMatch(/<label for="history-filter"[^>]*>Show<\/label>/);
    expect(html).toContain('No project selected');
  });

  it('replaces the zero tiles with an empty state and says the page only reloads records', () => {
    mockProjects.mockReturnValue(projectsHook({ projects: [project()], activeProject: project() }));
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/testing">
          <TestingPage />
        </StaticRouter>,
      ),
    );
    expect(html).not.toMatch(/<h1[ >]|Total Test Suites|Run Test Suite/);
    expect(html).toContain('Reload recorded results');
    expect(html).toContain('No test runs recorded for arithmetic-delivery');
    expect(html).toMatch(/<label for="testing-project"[^>]*>Project<\/label>/);
  });

  it('scopes the Sandbox and Preview statements to Builder Workspace and points to Coding Runtime', () => {
    const sandbox = text(
      renderToStaticMarkup(
        <StaticRouter location="/sandbox">
          <SandboxPage />
        </StaticRouter>,
      ),
    );
    expect(sandbox).toContain('Code execution is unavailable in Builder Workspace');
    expect(sandbox).toMatch(/href="\/coding">Open Coding Runtime<\/a>/);
    expect(sandbox).not.toMatch(/<h1[ >]|Future execution requirements/);
    const preview = text(
      renderToStaticMarkup(
        <StaticRouter location="/preview">
          <PreviewPage />
        </StaticRouter>,
      ),
    );
    expect(preview).toContain('Nothing to preview');
    expect(preview).not.toMatch(/Application Server Inactive|font-mono|disabled=""/);
    expect(preview).toMatch(/aria-pressed="true" aria-label="Full width"/);
  });

  it('lists editor files as buttons with a separate, labelled delete button', () => {
    const file = {
      id: 'f1',
      project_id: 'p1',
      name: 'app.py',
      path: '/app.py',
      content: 'print(1)\n',
      language: 'python',
      is_folder: false,
      size_bytes: 9,
      created_at: '2026-12-09T00:00:00Z',
      updated_at: '2026-12-09T00:00:00Z',
    };
    mockProjects.mockReturnValue(projectsHook({ activeProject: project(), currentFiles: [file] }));
    const html = text(renderToStaticMarkup(<EditorPage />));
    expect(html).toMatch(/<button type="button" title="\/app.py"[^>]*>.*app\.py<\/span><\/button><button type="button"/);
    expect(html).toContain('aria-label="Delete /app.py"');
    expect(html).not.toContain('SQLite');
  });
});
