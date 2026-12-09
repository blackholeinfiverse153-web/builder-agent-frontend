import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { projectWords, rankProjectsForTask, tasksApi } from './services/tasks';
import { ApiError, setApiBaseUrl } from './services/api';
import {
  CodingRunsState,
  codingRunsFailure,
  DeliveryProjectPanel,
  DeliveryProjectPanelProps,
  hiddenRunsText,
  recordedProjectName,
  runDate,
  runTime,
  startCodingBlockers,
  TaskCodingRuns,
} from './pages/TaskDetailPage';
import { LinkedTasks, ProjectsPage } from './pages/ProjectsPage';
import type { Project } from './types';
import type { BuilderTask, TaskCodingRun, TaskEvent } from './types/tasks';

const mockUseProjects = vi.fn();
vi.mock('./hooks/useProjects', () => ({ useProjects: () => mockUseProjects() }));

const base = 'http://fixture.invalid/api/v1';
beforeEach(() => setApiBaseUrl(base));
afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});
const response = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  statusText: '',
  json: async () => data,
});

const task = (overrides: Partial<BuilderTask> = {}): BuilderTask => ({
  id: 'task-1',
  title: 'Add a health check endpoint',
  description: 'Expose service status for the health dashboard.',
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
  review_status: 'pending_review',
  active_generation_id: null,
  project_id: null,
  created_at: '2026-12-09T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
  ...overrides,
});
const project = (id: string, name: string, description = ''): Project => ({
  id,
  user_id: 'owner',
  name,
  description,
  language: 'python',
  framework: 'fastapi',
  status: 'idle',
  created_at: '2026-12-09T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
});
const delivery = project('p-delivery', 'health-check-delivery', 'Service status endpoints');
const dashboards = project('p-dash', 'Alpha tools', 'Health dashboards');
const billing = project('p-billing', 'billing-portal', 'Invoices');
const zeta = project('p-zeta', 'zeta', '');
const mine = [zeta, billing, dashboards, delivery];

/** The opening tag of the button whose text ends with `label`. */
const buttonTag = (html: string, label: string) => {
  const end = html.indexOf(`${label}</button>`);
  expect(end).toBeGreaterThan(-1);
  const start = html.lastIndexOf('<button', end);
  return html.slice(start, html.indexOf('>', start) + 1);
};
// React separates adjacent text nodes with comments in server markup.
const text = (html: string) => html.replace(/<!-- -->/g, '');

const panel = (props: Partial<DeliveryProjectPanelProps> = {}) =>
  renderToStaticMarkup(
    <StaticRouter location="/tasks/task-1">
      <DeliveryProjectPanel
        task={task()}
        canEdit
        candidate={false}
        locked={false}
        dirty={false}
        projects={mine}
        projectsStatus="ready"
        projectsError=""
        recordedName={null}
        message={null}
        onLink={() => {}}
        onCreate={() => {}}
        onUnlink={() => {}}
        onReload={() => {}}
        {...props}
      />
    </StaticRouter>,
  );

describe('Task <-> project service contract', () => {
  it('links an existing project with the confirmed task revision', async () => {
    const fetcher = vi.fn().mockResolvedValue(response(task({ project_id: 'p1', revision: 4 })));
    vi.stubGlobal('fetch', fetcher);
    const saved = await tasksApi.linkProject(task(), 'p1');
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe(`${base}/tasks/task-1/project`);
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ expected_revision: 3, project_id: 'p1' });
    expect(saved.project_id).toBe('p1');
  });

  it('creates a project from the task with only the create branch', async () => {
    const fetcher = vi.fn().mockResolvedValue(response(task({ project_id: 'new', revision: 4 })));
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.createProjectForTask(task(), {
      name: '  health-check-delivery ',
      description: '   ',
      language: 'typescript',
      framework: 'react',
    });
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
      expected_revision: 3,
      create: {
        name: 'health-check-delivery',
        description: null,
        language: 'typescript',
        framework: 'react',
      },
    });
  });

  it('unlinks with the revision and lists a project tasks by encoded id', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(task({ revision: 6 })))
      .mockResolvedValueOnce(response([task({ project_id: 'p/1' })]));
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.unlinkProject(task({ revision: 5, project_id: 'p1' }));
    const linked = await tasksApi.projectTasks('p/1');
    expect(fetcher.mock.calls[0][0]).toBe(`${base}/tasks/task-1/project/unlink`);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ expected_revision: 5 });
    expect(fetcher.mock.calls[1][0]).toBe(`${base}/projects/p%2F1/tasks`);
    expect(fetcher.mock.calls[1][1].method).toBeUndefined();
    expect(linked).toHaveLength(1);
  });

  it('surfaces the server message and status for conflicts and foreign projects', async () => {
    const conflict = 'This task changed. Reload it before saving; your changes were not applied.';
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(response({ detail: conflict }, 409))
        .mockResolvedValueOnce(response({ detail: 'Project not found among your projects' }, 404)),
    );
    const stale = await tasksApi.linkProject(task(), 'p1').catch((e) => e);
    expect(stale).toBeInstanceOf(ApiError);
    expect(stale.status).toBe(409);
    expect(stale.message).toBe(conflict);
    await expect(tasksApi.linkProject(task(), 'foreign')).rejects.toThrow(
      'Project not found among your projects',
    );
  });
});

describe('Deterministic project suggestions (no AI)', () => {
  it('ranks by shared words, counting project-name words twice', () => {
    const ranked = rankProjectsForTask(task(), mine);
    expect(ranked.map((s) => [s.project.id, s.score])).toEqual([
      ['p-delivery', 7],
      ['p-dash', 2],
      ['p-billing', 0],
      ['p-zeta', 0],
    ]);
    expect(ranked[0].matches).toEqual(['check', 'endpoints', 'health', 'service', 'status']);
    expect(ranked[1].matches).toEqual(['dashboards', 'health']);
  });

  it('is stable for any input order and breaks ties by name, then id', () => {
    const twinA = project('b-id', 'Health monitor');
    const twinB = project('a-id', 'health monitor');
    const forward = rankProjectsForTask(task(), [...mine, twinA, twinB]);
    const backward = rankProjectsForTask(task(), [twinB, twinA, ...mine].reverse());
    expect(backward.map((s) => s.project.id)).toEqual(forward.map((s) => s.project.id));
    const twins = forward.filter((s) => s.project.name.toLowerCase() === 'health monitor');
    expect(twins.map((s) => s.project.id)).toEqual(['a-id', 'b-id']);
  });

  it('ignores function words, numbers and one-letter tokens', () => {
    expect([...projectWords('Add a new task for the 2026 API, and use it').keys()]).toEqual([
      'api',
    ]);
    const fillerOnly = project('x', 'Add the new task for a project');
    expect(rankProjectsForTask(task(), [fillerOnly])[0].score).toBe(0);
  });
});

describe('Start coding gating', () => {
  const approved = task({ review_status: 'approved', project_id: 'p-delivery' });

  it('is available only for an approved, linked, active task to its editors', () => {
    expect(startCodingBlockers(approved, { canEdit: true })).toEqual([]);
    expect(startCodingBlockers(task(), { canEdit: true })).toEqual([
      'Approve the plan first (review status: pending review).',
      'Link or create a delivery project first.',
    ]);
    expect(startCodingBlockers({ ...approved, archived: true }, { canEdit: true })).toEqual([
      'Restore the archived task first.',
    ]);
    expect(startCodingBlockers(approved, { canEdit: false })).toEqual([
      'Only the task owner or the assigned builder can start coding.',
    ]);
    expect(startCodingBlockers(approved, { canEdit: false, candidate: true })).toEqual([
      'Coding runs are started by builder accounts.',
    ]);
    expect(startCodingBlockers(approved, { canEdit: true, dirty: true })).toEqual([
      'Save or reload your unsaved edits first.',
    ]);
  });

  it('links to the coding page with the task id once allowed', () => {
    const html = panel({
      task: task({ id: 'task/1', review_status: 'approved', project_id: 'p-delivery' }),
    });
    expect(html).toContain('href="/coding?task=task%2F1"');
    expect(html).not.toContain('start-coding-blockers');
    // One link styled as a button (one tab stop), never a button nested in a link.
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<button/);
    // The station heading is the route's jump target.
    expect(html).toMatch(/^<section aria-labelledby="station-project"/);
    // A space keeps "4 Delivery project" apart in the heading text (the flex gap lays it out).
    expect(html).toMatch(/<h2 id="station-project"[^>]*><span[^>]*>4<\/span> <span[^>]*>Delivery project<\/span><\/h2>/);
  });

  it('shows why coding is unavailable instead of a working control', () => {
    const html = panel();
    expect(html).not.toContain('/coding?task=');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-describedby="start-coding-blockers"/);
    expect(html).toContain('Approve the plan first (review status: pending review).');
    expect(html).toContain('Link or create a delivery project first.');
  });

  // F02: a self-approved plan is flagged next to the control, not only on the Plan tab.
  it('shows the self-approval warning beside Start coding while that approval is in effect', () => {
    const warning =
      'Self-approval: the task creator approved their own plan while also assigned as its mentor.';
    const approved = task({ review_status: 'approved', project_id: 'p-delivery' });
    const html = text(panel({ task: approved, selfApprovalWarning: warning }));
    expect(html).toContain('href="/coding?task=task-1"');
    expect(html).toMatch(/role="note" data-testid="start-coding-self-approval"[^>]*>Self-approval:/);
    // Another review is pending: the old approval no longer applies, so no warning.
    expect(panel({ task: task(), selfApprovalWarning: warning })).not.toContain(
      'start-coding-self-approval',
    );
    expect(panel({ task: approved })).not.toContain('start-coding-self-approval');
  });

  // F01: honest wording; the link is a record and runs use the operator-enrolled repository.
  it('says the delivery project is a record that coding does not change', () => {
    const html = text(panel());
    expect(html).toContain('A record of the Builder project this task is delivered in.');
    expect(html).toContain('work on the operator-enrolled repository chosen at intake');
    expect(html).toContain('not on this project&#x27;s files');
    expect(html).toContain('Accepted changes are not yet written back into this project.');
    expect(html).not.toContain('Coding starts from the approved plan and this project');
  });
});

describe('Coding runs on the task page', () => {
  const run = (overrides: Partial<TaskCodingRun> = {}): TaskCodingRun => ({
    id: 'run/0001-aaaa-bbbb',
    owner_id: 'owner',
    reviewer_id: 'reviewer',
    revision: 7,
    status: 'accepted_local_review',
    created_at: '2026-12-09T04:00:00',
    updated_at: '2026-12-09T04:47:37.694665',
    task_ref: 'task:task-1@r5',
    repository_id: 'arithmetic',
    goal: 'Fix addition',
    task_id: 'task-1',
    project_id: 'p-delivery',
    attempt_number: 2,
    review_decision: 'accept',
    task_revision: 5,
    ...overrides,
  });
  const render = (state: CodingRunsState) =>
    text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks/task-1">
          <TaskCodingRuns state={state} onRefresh={() => {}} />
        </StaticRouter>,
      ),
    );

  it('fetches only this task runs, by encoded id', async () => {
    const fetcher = vi.fn().mockResolvedValue(response([run()]));
    vi.stubGlobal('fetch', fetcher);
    const runs = await tasksApi.codingRuns('task/1');
    expect(fetcher.mock.calls[0][0]).toBe(`${base}/coding/runs?task_id=task%2F1&limit=50`);
    expect(fetcher.mock.calls[0][1].method).toBeUndefined();
    expect(runs).toHaveLength(1);
  });

  it('lists status, attempt, review decision and update time with a link to the run', () => {
    const html = render({
      status: 'ready',
      runs: [run(), run({ id: 'second', status: 'awaiting_approval', attempt_number: 1, review_decision: null, task_revision: null })],
    });
    const fact = (label: string, value: string) =>
      new RegExp(`<dt[^>]*>${label}</dt><dd[^>]*>${value}</dd>`);
    expect(html).toContain('href="/coding?run=run%2F0001-aaaa-bbbb"');
    expect(html).toContain('Accepted in local review · BHIV validation pending');
    // Labelled facts instead of one middle-dot string.
    const [first, second] = html.split('href="/coding?run=second"');
    expect(first).toMatch(fact('Attempt', '2'));
    expect(first).toMatch(fact('Review', 'accepted'));
    expect(first).toMatch(fact('Plan of task revision', '5'));
    const updated = new Date('2026-12-09T04:47:37.694Z');
    expect(first).toMatch(
      fact(
        'Updated',
        `${updated.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} at ${updated.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`,
      ),
    );
    expect(html).not.toContain('Attempt 2 · Review');
    expect(second).toContain('Plan approval required');
    expect(second).toMatch(fact('Attempt', '1'));
    expect(second).toMatch(fact('Review', 'not yet reviewed'));
    expect(second).not.toContain('Plan of task revision');
    expect(html).toContain('Run run/0001');
    // Without a viewer, no turn line is guessed.
    expect(html).not.toContain('Your turn');
  });

  it('says whose turn each run is for the viewer, by name', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks/task-1">
          <TaskCodingRuns
            state={{
              status: 'ready',
              runs: [
                run({ id: 'mine', status: 'awaiting_approval', review_decision: null }),
                run({ id: 'theirs', status: 'completed_pending_review', review_decision: null }),
              ],
            }}
            onRefresh={() => {}}
            viewerId="owner"
            nameOf={(id) => (id === 'reviewer' ? 'Riya Reviewer <riya@example.com>' : null)}
          />
        </StaticRouter>,
      ),
    );
    const [mine, theirs] = html.split('href="/coding?run=theirs"');
    expect(mine).toContain('Your turn</p>');
    expect(theirs).toContain('With Riya Reviewer</p>');
    expect(theirs).not.toContain('riya@example.com');
  });

  it('renders loading, empty, unconfigured and failed states as text', () => {
    expect(render({ status: 'loading' })).toContain('Loading coding runs…');
    // GET /coding/runs lists only runs the viewer owns or reviews: an empty list says exactly that.
    const empty = render({ status: 'ready', runs: [] });
    expect(empty).toContain('No coding runs that you own or review yet.');
    expect(empty).toContain('Runs owned and reviewed by other people are not listed here.');
    expect(empty).not.toContain('No coding runs have been started from this task yet.');
    const unconfigured = codingRunsFailure(
      new ApiError(503, 'The private runtime policy is missing or invalid.', { code: 'setup_failed' }),
    );
    expect(unconfigured.status).toBe('unavailable');
    expect(render(unconfigured)).toContain('The Coding Runtime is not configured on this server');
    expect(render(unconfigured)).not.toContain('role="alert"');
    const failed = codingRunsFailure(new ApiError(0, 'Network failure.'));
    expect(failed).toEqual({ status: 'error', message: 'Network failure.' });
    expect(render(failed)).toMatch(/role="alert"[^>]*>Coding runs could not load: Network failure\./);
    // A disabled runtime with a manifest still lists runs; other 503s are real errors.
    expect(codingRunsFailure(new ApiError(503, 'Busy', { code: 'storage_unavailable' })).status).toBe('error');
  });

  it('says when the history records runs the viewer cannot list', () => {
    const one = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks/task-1">
          <TaskCodingRuns state={{ status: 'ready', runs: [] }} onRefresh={() => {}} hidden={1} />
        </StaticRouter>,
      ),
    );
    expect(one).toContain('No coding runs that you own or review yet.');
    expect(one).toContain(
      "This task&#x27;s history records a coding run that you neither own nor review. Only its owner and reviewer can open it.",
    );
    expect(hiddenRunsText(3)).toBe(
      "This task's history records 3 coding runs that you neither own nor review. Only their owners and reviewers can open them.",
    );
    expect(hiddenRunsText(0)).toBeNull();
  });

  it('keeps the coding runs under the route station heading for jumps', () => {
    const html = render({ status: 'ready', runs: [] });
    expect(html).toMatch(/^<section aria-labelledby="station-coding" data-testid="task-coding-runs"/);
    expect(html).toMatch(/<h2 id="station-coding"[^>]*><span[^>]*>5<\/span> <span[^>]*>Coding runs<\/span><\/h2>/);
  });

  it('marks a run started for an earlier version of the plan', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks/task-1">
          <TaskCodingRuns
            state={{ status: 'ready', runs: [run({ id: 'old' }), run({ id: 'new', task_revision: 9 })] }}
            onRefresh={() => {}}
            earlierPlan={new Set(['old'])}
          />
        </StaticRouter>,
      ),
    );
    const [old, current] = html.split('href="/coding?run=new"');
    expect(old).toContain('Started for an earlier version of the plan, so it doesn’t count for the current one.');
    expect(current).not.toContain('earlier version of the plan');
  });

  it('reads offset-less run times as UTC and keeps explicit offsets', () => {
    // ISO output is independent of the machine's time zone.
    expect(runDate('2026-12-09T04:47:37.694665')?.toISOString()).toBe('2026-12-09T04:47:37.694Z');
    expect(runDate('2026-12-09T04:47:37+04:00')?.toISOString()).toBe('2026-12-09T00:47:37.000Z');
    expect(runDate('2026-12-09T04:47:37Z')?.toISOString()).toBe('2026-12-09T04:47:37.000Z');
    expect(runDate('not a time')).toBeNull();
    expect(runTime('2026-12-09T04:47:37')).toBe(new Date('2026-12-09T04:47:37Z').toLocaleString());
    expect(runTime('not a time')).toBe('not a time');
  });
});

describe('Delivery project panel', () => {
  it('offers the editor their own projects, suggestions first, and a prefilled create form', () => {
    const html = panel();
    expect(html).toContain('Link existing project');
    expect(html).toContain('Create project from task');
    const suggested = html.indexOf('label="Suggested: shares words with this task"');
    const others = html.indexOf('label="Other projects"');
    expect(suggested).toBeGreaterThan(-1);
    expect(others).toBeGreaterThan(suggested);
    const order = ['p-delivery', 'p-dash', 'p-billing', 'p-zeta'].map((id) =>
      html.indexOf(`value="${id}"`),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[1]).toBeLessThan(others);
    expect(order[2]).toBeGreaterThan(others);
    // The best suggestion is preselected; linking still needs an explicit click.
    expect(html).toMatch(/<option value="p-delivery" selected="">/);
    expect(html).toContain('value="Add a health check endpoint"');
    expect(html).toContain('Expose service status for the health dashboard.</textarea>');
    expect(html).toContain('No AI is used');
    expect(html).not.toContain('Unlink project');
    expect(html).not.toContain('Open in Builder Workspace');
  });

  it('shows an owned linked project with workspace and unlink actions', () => {
    const html = panel({ task: task({ project_id: 'p-delivery' }) });
    expect(html).toContain('health-check-delivery');
    expect(html).toContain('href="/workspace?project=p-delivery"');
    expect(html).toContain('Unlink project');
    expect(html).toContain('Change delivery project');
    // The linked project is not offered again.
    expect(html).not.toContain('value="p-delivery"');
  });

  it('never exposes another account project beyond a server-recorded name', () => {
    const html = panel({
      task: task({ project_id: 'foreign-project-id' }),
      canEdit: false,
      recordedName: 'partner-delivery',
    });
    expect(html).toContain('partner-delivery');
    expect(html).toContain('belongs to another account');
    expect(html).not.toContain('<select');
    expect(html).not.toContain('Create project from task');
    expect(html).not.toContain('Unlink project');
    expect(html).not.toContain('/workspace');
    expect(html).toContain('Only the task owner or the assigned builder can start coding.');
    const unnamed = panel({ task: task({ project_id: 'foreign-project-id' }), canEdit: false });
    expect(unnamed).toContain('Project foreign-');
    expect(unnamed).not.toContain('foreign-project-id');
  });

  it('gives candidates a read-only view', () => {
    const html = panel({
      task: task({ project_id: 'p-delivery', review_status: 'approved' }),
      canEdit: false,
      candidate: true,
      projects: null,
      projectsStatus: 'skipped',
      recordedName: 'health-check-delivery',
    });
    expect(html).toContain('Coding runs are started by builder accounts.');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('/workspace');
    expect(html).not.toContain('/coding?task=');
  });

  it('offers a reload after a revision conflict and shows the server message', () => {
    const html = panel({
      message: {
        kind: 'error',
        text: 'This task changed. Reload it before saving; your changes were not applied.',
        reload: true,
      },
    });
    expect(html).toMatch(/role="alert"[^>]*>.*This task changed\. Reload it before saving/);
    expect(html).toContain('Reload task');
    expect(panel({ message: { kind: 'notice', text: 'Delivery project linked.' } })).not.toContain(
      'Reload task',
    );
  });

  it('says why linking waits when no project is chosen yet', () => {
    // No project shares words with the task, so nothing is preselected.
    const html = text(panel({ projects: [zeta, billing] }));
    expect(buttonTag(html, 'Link selected project')).toContain('disabled=""');
    expect(buttonTag(html, 'Link selected project')).toContain('aria-describedby="link-project-reason"');
    expect(html).toMatch(/<p id="link-project-reason" class="[^"]*">Choose a project above to link it\.<\/p>/);
    // A suggestion is preselected, so the button is ready and has nothing to explain.
    const ready = text(panel());
    expect(buttonTag(ready, 'Link selected project')).not.toContain('disabled=""');
    expect(ready).not.toContain('link-project-reason');
  });

  it('locks link, create and unlink while edits are unsaved', () => {
    const html = panel({ locked: true, dirty: true, task: task({ project_id: 'p-delivery' }) });
    expect(html).toContain(
      'Save or reload your unsaved edits before changing the delivery project.',
    );
    expect(buttonTag(html, 'Unlink project')).toContain('disabled=""');
    expect(buttonTag(html, 'Create and link project')).toContain('disabled=""');
    expect(buttonTag(html, 'Switch to selected project')).toContain('disabled=""');
    const editable = panel({ task: task({ project_id: 'p-delivery' }) });
    expect(buttonTag(editable, 'Unlink project')).not.toContain('disabled=""');
    expect(buttonTag(editable, 'Create and link project')).not.toContain('disabled=""');
  });

  it('reports a failed project list without guessing names', () => {
    const html = panel({
      task: task({ project_id: 'p-delivery' }),
      projects: null,
      projectsStatus: 'error',
      projectsError: 'Network failure.',
    });
    expect(html).toContain('Your projects could not load: Network failure.');
    expect(html).toContain('Project p-delive');
    expect(html).not.toContain('/workspace');
  });

  it('reads the name recorded by the newest link event for the current project', () => {
    const event = (revision: number, data: Record<string, unknown>): TaskEvent => ({
      id: `e${revision}`,
      actor_id: 'owner',
      action: 'project_linked',
      task_revision: revision,
      data,
      created_at: '2026-12-09T00:00:00Z',
    });
    const events = [
      event(2, { project_id: 'p1', project_name: 'first name' }),
      event(4, { project_id: 'p2', project_name: 'other project' }),
      event(6, { project_id: 'p1', project_name: 'renamed later' }),
      { ...event(7, { project_id: 'p1' }), action: 'project_unlinked' },
    ];
    expect(recordedProjectName(events, 'p1')).toBe('renamed later');
    expect(recordedProjectName(events, 'p3')).toBeNull();
    expect(recordedProjectName(events, null)).toBeNull();
  });
});

describe('Projects page linked tasks', () => {
  const linkedTask = (id: string, title: string, review: BuilderTask['review_status']) =>
    task({ id, title, review_status: review, project_id: 'p1' });

  it('renders loading, error, empty and listed states as text', () => {
    const render = (state: Parameters<typeof LinkedTasks>[0]['state']) =>
      renderToStaticMarkup(
        <StaticRouter location="/projects">
          <LinkedTasks state={state} />
        </StaticRouter>,
      );
    expect(render(undefined)).toContain('Checking linked tasks');
    expect(render({ status: 'error', error: 'Project not found' })).toContain(
      'Linked tasks unavailable: Project not found',
    );
    expect(render({ status: 'ready', tasks: [] })).toContain('No linked tasks yet.');
    const html = text(
      render({
        status: 'ready',
        tasks: [
          linkedTask('t1', '<script>alert(1)</script>', 'approved'),
          linkedTask('t2', 'Second', 'pending_review'),
          linkedTask('t 3', 'Third', 'changes_requested'),
          linkedTask('t4', 'Fourth', 'draft'),
        ],
      }),
    );
    expect(html).toContain('4 linked tasks');
    expect(html).toContain('href="/tasks/t1"');
    expect(html).toContain('href="/tasks/t%203"');
    expect(html).not.toContain('href="/tasks/t4"');
    expect(html).toContain('+1 more');
    expect(html).toContain('pending review');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('shows a linked-task summary on every project card', () => {
    mockUseProjects.mockReturnValue({
      projects: [delivery, billing],
      deleteProject: vi.fn(),
      setActiveProjectId: vi.fn(),
      loading: false,
      error: null,
    });
    const html = renderToStaticMarkup(
      <StaticRouter location="/projects">
        <ProjectsPage />
      </StaticRouter>,
    );
    expect(html.match(/Checking linked tasks/g)).toHaveLength(2);
    expect(html).toContain('Create New Project');
    expect(html).not.toMatch(/text-\[1[01]px\]/);
  });
});
