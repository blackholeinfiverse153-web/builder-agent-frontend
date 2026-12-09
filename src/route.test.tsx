/**
 * The "Hand to hand" route primitives: taskRoute() and runTurn() derive where a task or a
 * coding run is, whose hands it is in and the one next step from recorded data only, and the
 * RouteRail, HolderMarker and TurnBand render it without claiming more than the records say.
 */
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  HolderMarker,
  JUMP_LABELS,
  ROUTE_LEGEND,
  RouteRail,
  TurnBand,
  initialsOf,
  jumpToStation,
  routeSummary,
  runTurn,
  runsByTurn,
  serverTime,
  stampLine,
  taskRoute,
  tasksByLane,
  turnMarker,
  type RouteRun,
  type TaskRouteInput,
} from './components/route';
import { STAND_IN_LABEL } from './services/niyantran';
import { emptyPlan, type TaskEvent } from './types/tasks';
import type { NiyantranTaskStatus } from './types/niyantran';
import type { TaskPeople } from './types/users';

const OWNER = 'owner-1';
const ASSIGNEE = 'assignee-1';
const MENTOR = 'mentor-1';
const REVIEWER = 'reviewer-1';
const OUTSIDER = 'outsider-1';

const PEOPLE: TaskPeople = {
  creator: { id: OWNER, email: 'olivia@example.com', display_name: 'Olivia Owner', role: 'builder' },
  assignee: { id: ASSIGNEE, email: 'namita.shah@example.com', display_name: 'Namita Shah', role: 'builder' },
  mentor: { id: MENTOR, email: 'priya@example.com', display_name: 'Priya Rao', role: 'builder' },
};
const NAMES: Record<string, string> = { [REVIEWER]: 'Riya Reviewer <riya@example.com>' };
const nameOf = (id: string) => NAMES[id] ?? null;

const PLAN = { ...emptyPlan(), task_understanding: 'Fix the addition helpers.' };

const event = (action: string, actor: string, revision: number, data: Record<string, unknown> = {}, at = '2026-12-09T10:00:00Z'): TaskEvent => ({
  id: `${action}-${revision}`,
  actor_id: actor,
  action,
  task_revision: revision,
  data,
  created_at: at,
});

type TaskFields = TaskRouteInput['task'];
const baseTask = (overrides: Partial<TaskFields> = {}): TaskFields => ({
  creator_id: OWNER,
  assignee_id: ASSIGNEE,
  mentor_id: MENTOR,
  archived: false,
  plan: null,
  review_status: 'draft',
  active_generation_id: null,
  created_at: '2026-12-08T09:00:00Z',
  project_id: null,
  ...overrides,
});

const CREATED = event('task_created', OWNER, 1, {}, '2026-12-08T09:00:00Z');
const PLAN_SAVED = event('plan_edited', ASSIGNEE, 2, {}, '2026-12-08T11:00:00Z');
const APPROVED = event('plan_reviewed', MENTOR, 3, { decision: 'approved', self_review: false, reviewer_role: 'mentor' });
const LINKED = event('project_linked', ASSIGNEE, 4, { project_id: 'project-1', project_name: 'Arithmetic delivery project' });

const approvedTask = (overrides: Partial<TaskFields> = {}) =>
  baseTask({ plan: PLAN, review_status: 'approved', project_id: 'project-1', ...overrides });

// The run read the task at revision 4 (after LINKED), as GET /coding/runs reports it.
const run = (overrides: Partial<RouteRun> = {}): RouteRun => ({
  id: 'run-1',
  status: 'awaiting_approval',
  owner_id: ASSIGNEE,
  reviewer_id: REVIEWER,
  created_at: '2026-12-09T12:00:00Z',
  updated_at: '2026-12-09T12:30:00Z',
  review_decision: null,
  task_revision: 4,
  ...overrides,
});

const route = (overrides: Partial<TaskRouteInput> & { viewer?: TaskRouteInput['viewer'] } = {}) =>
  taskRoute({
    task: baseTask(),
    viewer: { id: OWNER },
    people: PEOPLE,
    events: [CREATED],
    nameOf,
    ...overrides,
  });

const niyantran = (submission: string | null, parikshak: Partial<NonNullable<NiyantranTaskStatus['parikshak']>> | null = null): NiyantranTaskStatus => ({
  external_id: 'ext-1',
  display_id: 'T-TSK-MXFXZX76-SZ1J',
  title: 'Fix arithmetic addition',
  task_status: 'In Progress',
  progress: 40,
  due_date: null,
  assignee: null,
  submission: submission ? { id: 'sub-1', status: submission, resubmitted_at: null } : null,
  parikshak: parikshak
    ? { status: null, result: null, state: null, decided_by: 'parikshak', score: null, readiness: null, review: null, stand_in: false, reviewed_at: null, ...parikshak }
    : null,
  human_review: null,
  fetched_at: '2026-12-09T13:00:00Z',
  web_link: null,
  live: true,
  reason: null,
  message: null,
  readiness: null,
  last_action: null,
});

const reviewedAndLinked = (viewer: TaskRouteInput['viewer'], status: NiyantranTaskStatus | null, events: TaskEvent[] = []) =>
  route({
    task: approvedTask(),
    viewer,
    events: [CREATED, PLAN_SAVED, APPROVED, LINKED, ...events],
    runs: { status: 'ready', runs: [run({ status: 'accepted_local_review', review_decision: 'accept' })] },
    niyantranLinked: true,
    niyantran: status,
  });

describe('taskRoute: the seven stations from recorded data', () => {
  it('stamps the brief from its record, flags a missing mentor and gives the plan to whoever may edit it', () => {
    const fresh = route({ task: baseTask({ mentor_id: null }), people: { ...PEOPLE, mentor: null } });
    expect(fresh.stations.map((item) => [item.n, item.key, item.name])).toEqual([
      [1, 'brief', 'Brief'],
      [2, 'plan', 'Plan'],
      [3, 'signoff', 'Mentor sign-off'],
      [4, 'project', 'Project'],
      [5, 'coding', 'Coding'],
      [6, 'review', 'Review'],
      [7, 'handover', 'Hand-over'],
    ]);
    const [brief, plan] = fresh.stations;
    expect(brief).toMatchObject({ state: 'stamped', noteTone: 'warning', targetId: 'station-brief' });
    expect(brief.stamp).toMatchObject({ byId: OWNER, by: 'Olivia Owner', you: true, at: '2026-12-08T09:00:00Z', revision: 1 });
    expect(brief.note).toBe('No mentor assigned yet, so the plan can’t get an independent sign-off.');
    expect(plan).toMatchObject({ state: 'your-turn', action: 'Write the plan, or ask Builder to draft guidance' });
    // The viewer edits as the task owner: the turn carries the viewer's own name and initials.
    expect(plan.holder).toMatchObject({ name: 'Olivia Owner', role: 'task owner', you: true, initials: 'OO' });
    expect(fresh.focus?.key).toBe('plan');
    expect(fresh.turn).toMatchObject({ kind: 'yours', title: 'Your turn', station: 'plan', correction: false });
    expect(fresh.turn.summary).toBe('Your turn: write the plan, or ask Builder to draft guidance');
    expect(fresh.lane).toBe('yours');
    // Everyone else sees the assignee holding it, by name.
    const mentorView = route({ viewer: { id: MENTOR } });
    expect(mentorView.stations[1]).toMatchObject({ state: 'their-turn', action: 'Write the plan' });
    expect(mentorView.turn.title).toBe('With Namita Shah (assignee)');
    expect(mentorView.lane).toBe('waiting');
  });

  it('puts a saved plan in the mentor’s hands by name; the mentor sees their own turn', () => {
    const input = { task: baseTask({ plan: PLAN, review_status: 'pending_review' }), events: [CREATED, PLAN_SAVED] };
    const ownerView = route({ ...input, viewer: { id: OWNER } });
    expect(ownerView.stations[1]).toMatchObject({ state: 'stamped', note: 'Saved at revision 2.' });
    expect(ownerView.stations[1].stamp).toMatchObject({ by: 'Namita Shah', you: false, revision: 2 });
    expect(ownerView.stations[2]).toMatchObject({ state: 'their-turn', action: 'Sign off the plan' });
    expect(ownerView.stations[2].holder).toMatchObject({ name: 'Priya Rao', role: 'mentor', initials: 'PR', you: false });
    expect(ownerView.turn).toMatchObject({ kind: 'theirs', title: 'With Priya Rao (mentor)', line: 'Sign off the plan.' });
    expect(ownerView.turn.summary).toBe('With Priya Rao (mentor): sign off the plan');
    const mentorView = route({ ...input, viewer: { id: MENTOR } });
    expect(mentorView.stations[2].state).toBe('your-turn');
    expect(mentorView.turn).toMatchObject({ kind: 'yours', line: 'Review the plan, then approve it or request changes.' });
    expect(mentorView.lane).toBe('yours');
  });

  it('without a mentor the task owner signs off, and the sign-off is labelled as not independent', () => {
    const noMentor = route({
      task: baseTask({ plan: PLAN, review_status: 'pending_review', mentor_id: null }),
      people: { ...PEOPLE, mentor: null },
      events: [CREATED, PLAN_SAVED],
    });
    expect(noMentor.stations[2]).toMatchObject({ state: 'your-turn', noteTone: 'warning' });
    expect(noMentor.stations[2].note).toBe('No mentor is assigned. Assign one so someone other than the author signs off.');
    expect(noMentor.stations[2].action).toContain('recorded as self-approval');
  });

  it('stamps a self-approval with a caveat, never as a clean stamp', () => {
    const self = route({
      task: baseTask({ plan: PLAN, review_status: 'approved' }),
      events: [CREATED, PLAN_SAVED, event('plan_reviewed', OWNER, 3, { decision: 'approved', self_review: true })],
    });
    expect(self.stations[2]).toMatchObject({ state: 'stamped', flag: 'self-approval', noteTone: 'warning' });
    expect(self.stations[2].note).toBe('Self-approval: not an independent sign-off.');
    const independent = route({ task: baseTask({ plan: PLAN, review_status: 'approved' }), events: [CREATED, PLAN_SAVED, APPROVED] });
    expect(independent.stations[2]).toMatchObject({ state: 'stamped', flag: null, note: null });
    expect(independent.stations[2].stamp).toMatchObject({ by: 'Priya Rao', revision: 3 });
  });

  it('sends requested changes back to the plan’s editors, naming who asked', () => {
    const input = {
      task: baseTask({ plan: PLAN, review_status: 'changes_requested' as const }),
      events: [CREATED, PLAN_SAVED, event('plan_reviewed', MENTOR, 3, { decision: 'changes_requested' })],
    };
    const assigneeView = route({ ...input, viewer: { id: ASSIGNEE } });
    expect(assigneeView.stations[2]).toMatchObject({ state: 'correction', noteTone: 'error', note: 'Changes requested by Priya Rao.' });
    expect(assigneeView.turn).toMatchObject({ kind: 'yours', correction: true });
    expect(assigneeView.turn.line).toBe('Update the plan and save it for review. Changes requested by Priya Rao.');
    expect(assigneeView.turn.summary).toBe('Changes requested by Priya Rao: update the plan and save it for review');
    const mentorView = route({ ...input, viewer: { id: MENTOR } });
    expect(mentorView.turn).toMatchObject({ kind: 'theirs', title: 'With Namita Shah (assignee)', correction: true });
  });

  it('after sign-off, linking a project is next: the editor’s turn, named for everyone else', () => {
    const input = { task: baseTask({ plan: PLAN, review_status: 'approved' }), events: [CREATED, PLAN_SAVED, APPROVED] };
    const ownerView = route({ ...input, viewer: { id: OWNER } });
    expect(ownerView.stations[3]).toMatchObject({ state: 'your-turn', action: 'Link or create a delivery project' });
    expect(ownerView.turn.summary).toBe('Your turn: link or create a delivery project');
    const mentorView = route({ ...input, viewer: { id: MENTOR } });
    expect(mentorView.stations[3]).toMatchObject({ state: 'their-turn', action: 'Link a delivery project' });
    expect(mentorView.stations[3].holder).toMatchObject({ name: 'Namita Shah', role: 'assignee' });
    // A project linked before sign-off is stamped from its record; the turn stays at sign-off.
    const early = route({ task: baseTask({ plan: PLAN, review_status: 'pending_review', project_id: 'project-1' }), events: [CREATED, PLAN_SAVED, LINKED] });
    expect(early.stations[3]).toMatchObject({ state: 'stamped', note: 'Linked to Arithmetic delivery project.' });
    expect(early.focus?.key).toBe('signoff');
  });

  it('never reads an empty run list as "no runs": the server lists only runs you own or review', () => {
    const events = [CREATED, PLAN_SAVED, APPROVED, LINKED];
    const empty = { status: 'ready' as const, runs: [] };
    // Without the history, someone else's empty list proves nothing: the coding step is not known
    // (never "start a coding run"), and nobody is named as holding it.
    const mentorView = route({ task: approvedTask(), viewer: { id: MENTOR }, events: null, runs: empty });
    expect(mentorView.stations[4]).toMatchObject({ state: 'unknown', holder: null, action: null });
    expect(mentorView.stations[4].note).toBe('Not known here. Runs are visible only to their owner and reviewer.');
    expect(mentorView.turn.kind).toBe('none');
    // The only editor, who alone starts runs here, still gets the turn from an empty list of their own runs.
    const soleEditor = route({
      task: approvedTask({ assignee_id: null }),
      people: { ...PEOPLE, assignee: null },
      viewer: { id: OWNER },
      events: null,
      runs: empty,
    });
    expect(soleEditor.stations[4]).toMatchObject({ state: 'your-turn', action: 'Start a coding run from the delivery project' });
    expect(soleEditor.stations[4].note).toBe('No coding runs that you own or review yet. Runs are visible to their owner and reviewer.');
    // With the history loaded and no coding_run_started event, no run was started at all.
    expect(route({ task: approvedTask(), viewer: { id: MENTOR }, events, runs: empty }).stations[4].note).toBe(
      'No coding run has been started from this task yet.',
    );
    const ownerView = route({ task: approvedTask(), viewer: { id: OWNER }, events, runs: empty });
    expect(ownerView.stations[4]).toMatchObject({ state: 'your-turn', action: 'Start a coding run from the delivery project' });
    expect(route({ task: approvedTask(), viewer: { id: OWNER, dirty: true }, events, runs: empty }).stations[4]).toMatchObject({
      note: 'Save or reload your edits first.',
      noteTone: 'warning',
    });
    // The audit history proves a run exists that this viewer cannot list.
    const started = event('coding_run_started', ASSIGNEE, 5, { run_id: 'run-9' });
    for (const runs of [empty, null]) {
      const hidden = route({ task: approvedTask(), viewer: { id: OWNER }, events: [...events, started], runs });
      expect(hidden.stations[4]).toMatchObject({ state: 'their-turn' });
      expect(hidden.stations[4].holder).toMatchObject({ name: 'Namita Shah', role: 'run owner' });
      expect(hidden.stations[4].note).toBe('A coding run started by Namita Shah is visible only to its owner and reviewer.');
      // The review of a run you cannot see is not known: never "not loaded".
      expect(hidden.stations[5]).toMatchObject({ state: 'unknown', note: 'Not known here: the run is visible only to its owner and reviewer.' });
    }
    // A candidate does not list runs; without the history nothing is claimed.
    expect(route({ task: approvedTask(), viewer: { id: ASSIGNEE, candidate: true }, events: null }).stations[4]).toMatchObject({
      state: 'unknown',
      note: 'Runs are visible to their owner and reviewer.',
    });
    // Failures and loading are said as such.
    expect(route({ task: approvedTask(), events: null, runs: { status: 'error', message: 'Network failure.' } }).stations[4].note).toBe(
      'Coding runs did not load: Network failure.',
    );
    expect(route({ task: approvedTask(), events: null, runs: { status: 'loading' } }).stations[4]).toMatchObject({ state: 'unknown', note: 'Loading coding runs…' });
    // Before sign-off the station is simply not reached yet.
    expect(route({ task: baseTask({ plan: PLAN, review_status: 'pending_review' }), runs: empty }).stations[4]).toMatchObject({
      state: 'open',
      note: 'Starts after the plan is signed off.',
    });
  });

  it('follows the newest run: owner steps, Builder working, and the review by the distinct reviewer', () => {
    const events = [CREATED, PLAN_SAVED, APPROVED, LINKED];
    const withRuns = (viewer: string, ...runs: RouteRun[]) =>
      route({ task: approvedTask(), viewer: { id: viewer }, events, runs: { status: 'ready', runs } });
    const owner = withRuns(ASSIGNEE, run());
    expect(owner.stations[4]).toMatchObject({ state: 'your-turn', action: 'Check the plan and diff, then approve the exact plan and file scope' });
    const reviewerView = withRuns(REVIEWER, run());
    expect(reviewerView.turn.title).toBe('With Namita Shah (run owner)');
    // The newest run by creation time decides, whatever the list order.
    const older = run({ id: 'run-0', status: 'rejected', created_at: '2026-12-09T08:00:00Z' });
    expect(withRuns(ASSIGNEE, older, run()).stations[4].state).toBe('your-turn');
    expect(withRuns(ASSIGNEE, run(), older).stations[4].state).toBe('your-turn');
    const running = withRuns(ASSIGNEE, run({ status: 'running' }));
    expect(running.stations[4]).toMatchObject({ state: 'machine' });
    expect(running.turn).toMatchObject({ kind: 'machine', title: 'Builder is working' });
    // The task page does not poll: it never promises to update by itself.
    expect(running.turn.line).toBe('Builder is running the approved changes and tests. Follow it on the Coding page, or reload to see the outcome.');
    expect(running.run?.id).toBe('run-1');
    // Tests passed: the coding station is recorded; the review is the reviewer's turn.
    const pending = run({ status: 'completed_pending_review' });
    const ownerWaits = withRuns(ASSIGNEE, pending);
    expect(ownerWaits.stations[4]).toMatchObject({ state: 'stamped', note: 'Tests passed.' });
    expect(ownerWaits.stations[5]).toMatchObject({ state: 'their-turn' });
    expect(ownerWaits.turn.title).toBe('With Riya Reviewer (reviewer)');
    expect(withRuns(REVIEWER, pending).turn).toMatchObject({ kind: 'yours', station: 'review' });
    // An owner who is also the enrolled reviewer never reviews their own run.
    expect(withRuns(ASSIGNEE, run({ status: 'completed_pending_review', reviewer_id: ASSIGNEE })).turn.kind).toBe('theirs');
    // Stopped runs go back to the owner, with what happened.
    const failed = withRuns(ASSIGNEE, run({ status: 'test_failed' }));
    expect(failed.stations[4]).toMatchObject({ state: 'correction', note: 'The tests did not pass.', action: 'Start a revised attempt' });
    expect(failed.focus?.key).toBe('coding');
    // Recorded names are never capitalised, so a sentence never starts with one.
    const revision = withRuns(ASSIGNEE, run({ status: 'revision_requested', review_decision: 'request_revision' }));
    expect(revision.stations[4].note).toBe('The reviewer, Riya Reviewer, asked for a revision.');
    expect(revision.stations[5]).toMatchObject({ state: 'correction', note: 'Reviewed by Riya Reviewer.' });
    expect(revision.turn.summary).toBe('The reviewer, Riya Reviewer, asked for a revision: start a revised attempt');
    const handle = route({
      task: approvedTask(),
      viewer: { id: ASSIGNEE },
      events,
      runs: { status: 'ready', runs: [run({ status: 'rejected', review_decision: 'reject' })] },
      nameOf: (id) => (id === REVIEWER ? 'coding-reviewer-fixture' : null),
    });
    expect(handle.stations[4].note).toBe('The reviewer, coding-reviewer-fixture, rejected this attempt.');
  });

  it('gives the reviewer of a stopped run their own turn to reject it or ask for a revision', () => {
    const events = [CREATED, PLAN_SAVED, APPROVED, LINKED];
    for (const status of ['test_failed', 'timed_out', 'blocked']) {
      const reviewerView = route({ task: approvedTask(), viewer: { id: REVIEWER }, events, runs: { status: 'ready', runs: [run({ status })] } });
      // The owner's revised attempt stays on Coding; the reviewer's decision is their own turn at Review.
      expect(reviewerView.stations[4]).toMatchObject({ state: 'correction', action: 'Start a revised attempt' });
      expect(reviewerView.stations[5]).toMatchObject({ state: 'your-turn', action: 'Reject this attempt or request a revision' });
      expect(reviewerView.stations[5].note).toMatch(/, so it can’t be accepted\. The run owner, Namita Shah, can also start a revised attempt\.$/);
      expect(reviewerView.focus?.key).toBe('review');
      expect(reviewerView.turn).toMatchObject({ kind: 'yours', title: 'Your turn', station: 'review' });
      expect(reviewerView.turn.line).toMatch(/^Reject this attempt or request a revision\. .+ can also start a revised attempt\.$/);
      expect(reviewerView.lane).toBe('yours');
    }
    // A cancelled run is finished: nobody reviews it.
    expect(route({ task: approvedTask(), viewer: { id: REVIEWER }, events, runs: { status: 'ready', runs: [run({ status: 'cancelled' })] } }).stations[5].state).toBe('open');
    // Everyone else still sees the owner's step first.
    const mentorView = route({ task: approvedTask(), viewer: { id: MENTOR }, events, runs: { status: 'ready', runs: [run({ status: 'test_failed' })] } });
    expect(mentorView.focus?.key).toBe('coding');
    expect(mentorView.stations[5].state).toBe('open');
  });

  it('ends Builder’s part at local acceptance; an export never stamps the hand-over', () => {
    const accepted = route({
      task: approvedTask(),
      events: [CREATED, PLAN_SAVED, APPROVED, LINKED],
      runs: { status: 'ready', runs: [run({ status: 'accepted_local_review', review_decision: 'accept' })] },
    });
    expect(accepted.stations[5]).toMatchObject({ state: 'stamped', note: 'Accepted locally. BHIV validation is still to come.' });
    expect(accepted.stations[5].stamp).toMatchObject({ by: 'Riya Reviewer' });
    expect(accepted.stations[6]).toMatchObject({ state: 'open', note: 'Export the evidence packet to hand it over. Exports are not recorded here.' });
    expect(accepted.tail).toMatchObject({ state: 'outside', holder: null, detail: 'Parikshak validation and SETU closure' });
    expect(accepted.turn).toMatchObject({ kind: 'none', line: 'Nothing in Builder is waiting on anyone. Exports are in Hand-over.' });
    expect(accepted.lane).toBe('handed-over');
  });

  it('hands over to Niyantran by the recorded submission; a stand-in PASS is never a stamp or a verdict', () => {
    const submitted = event('niyantran_submitted', ASSIGNEE, 6, { external_id: 'ext-1' });
    // Accepted locally, linked, not yet submitted: submitting is the editor's turn.
    const ready = reviewedAndLinked({ id: ASSIGNEE }, niyantran(null));
    expect(ready.stations[6]).toMatchObject({ state: 'your-turn', action: 'Submit the accepted work to Niyantran' });
    // Submitted and waiting: the hand-over is recorded and the work is with Niyantran.
    const waiting = reviewedAndLinked({ id: OWNER }, niyantran('pending'), [submitted]);
    expect(waiting.stations[6]).toMatchObject({ state: 'stamped', note: 'Submitted to Niyantran.' });
    expect(waiting.stations[6].stamp).toMatchObject({ by: 'Namita Shah', revision: 6 });
    expect(waiting.tail.holder).toMatchObject({ name: 'Niyantran', kind: 'outside' });
    expect(waiting.focus).toBeNull();
    expect(waiting.turn).toMatchObject({ kind: 'outside', title: 'With Niyantran', station: 'outside' });
    expect(waiting.turn.line).toContain('Builder never approves, closes or reviews Niyantran tasks.');
    expect(waiting.lane).toBe('handed-over');
    // A local stand-in PASS: shown with its label, the tail stays outside and unstamped.
    const standIn = reviewedAndLinked({ id: OWNER }, niyantran('approved', { status: 'PASS', score: 100, stand_in: true }), [submitted]);
    expect(standIn.tail).toMatchObject({ state: 'outside', holder: null, standIn: true });
    expect(standIn.tail.note).toBe(`Niyantran shows it approved by the ${STAND_IN_LABEL}.`);
    expect(standIn.turn.kind).toBe('none');
    expect(JSON.stringify(standIn)).not.toMatch(/verified|"state":"passed"/i);
    // Returned by the local stand-in: reworking is still the editors' step, but a stand-in outcome
    // is not a verdict, so it is never a red correction; its label is said with the step.
    const returned = reviewedAndLinked({ id: ASSIGNEE }, niyantran('rejected', { status: 'PARTIAL', stand_in: true }), [submitted]);
    expect(returned.stations[6]).toMatchObject({ state: 'your-turn', action: 'Rework, then resubmit', noteTone: 'neutral' });
    expect(returned.stations[6].note).toBe(`Returned for revisions in Niyantran by the ${STAND_IN_LABEL}.`);
    expect(returned.turn).toMatchObject({ kind: 'yours', correction: false });
    expect(returned.turn.line).toBe(`Rework, then resubmit. Returned for revisions in Niyantran by the ${STAND_IN_LABEL}.`);
    expect(reviewedAndLinked({ id: MENTOR }, niyantran('rejected', { status: 'PARTIAL', stand_in: true }), [submitted]).stations[6]).toMatchObject({
      state: 'their-turn',
      noteTone: 'neutral',
    });
    // A real Parikshak review or a Niyantran reviewer's decision stays a correction.
    const realReturn = reviewedAndLinked({ id: ASSIGNEE }, niyantran('rejected', { status: 'PARTIAL', stand_in: false }), [submitted]);
    expect(realReturn.stations[6]).toMatchObject({ state: 'correction', noteTone: 'error', note: 'Returned for revisions in Niyantran.' });
    const byPerson = reviewedAndLinked({ id: ASSIGNEE }, niyantran('rejected', { decided_by: 'niyantran_human_review' }), [submitted]);
    expect(byPerson.stations[6]).toMatchObject({ state: 'correction', note: 'Returned for revisions by a Niyantran reviewer.' });
    // Parikshak offline: queued for manual review in Niyantran.
    const offline = reviewedAndLinked({ id: OWNER }, niyantran('pending', { status: 'OFFLINE' }), [submitted]);
    expect(offline.tail.note).toBe('Parikshak could not review it; Niyantran queued it for manual review.');
    // Linked but the status is not loaded: nothing is claimed.
    expect(reviewedAndLinked({ id: OWNER }, null).stations[6]).toMatchObject({ state: 'unknown', note: 'Niyantran status not loaded.' });
  });

  it('gives the turn to Builder while it drafts guidance, and to nobody on an archived task', () => {
    const drafting = route({ task: baseTask({ active_generation_id: 'attempt-1' }) });
    expect(drafting.stations[1]).toMatchObject({ state: 'machine' });
    // The task page does not poll, so it asks for a reload instead of promising an update.
    expect(drafting.turn).toMatchObject({ kind: 'machine', line: 'Builder is drafting guidance. Reload to see the outcome.' });
    expect(drafting.turn.summary).toBe('Builder is drafting guidance');
    const archived = route({ task: baseTask({ archived: true }) });
    expect(archived.focus).toBeNull();
    expect(archived.turn).toMatchObject({ kind: 'none', title: 'Archived' });
  });

  it('settles an archived task: no turn on any station, and only its editors are asked to restore it', () => {
    const WAITING = ['your-turn', 'their-turn', 'machine', 'correction'];
    // Archived while its plan waited for the mentor, seen by the mentor.
    const pending = { task: baseTask({ plan: PLAN, review_status: 'pending_review' as const, archived: true }), events: [CREATED, PLAN_SAVED] };
    const mentorView = route({ ...pending, viewer: { id: MENTOR } });
    expect(mentorView.stations.map((item) => item.state)).toEqual(['stamped', 'stamped', 'open', 'open', 'open', 'open', 'open']);
    expect(mentorView.stations.every((item) => !item.holder && !item.action)).toBe(true);
    expect(mentorView.turn).toMatchObject({ kind: 'none', title: 'Archived', line: 'Only the task owner or the assigned builder can restore it.' });
    // Stamps and their records stay.
    expect(mentorView.stations[1].stamp).toMatchObject({ by: 'Namita Shah', revision: 2 });
    // An archived draft, seen by its owner: restoring is theirs to do.
    const draftView = route({ task: baseTask({ archived: true }), viewer: { id: OWNER } });
    expect(draftView.stations.some((item) => WAITING.includes(item.state))).toBe(false);
    expect(draftView.turn.line).toBe('Restore the task to continue its route.');
    // The phone strip and the list dots say the same.
    const strip = renderToStaticMarkup(<RouteRail route={mentorView} variant="strip" />);
    expect(strip).not.toMatch(/data-marker="(your-turn|their-turn|correction|machine)"/);
    expect(strip).toContain('<span class="sr-only">3 Mentor sign-off: not reached</span>');
    expect(routeSummary(mentorView)).toBe('2 of 7 steps recorded; nothing is waiting in Builder');
    // Sent back and then archived: the record stays, without the red.
    const sentBack = route({
      task: baseTask({ plan: PLAN, review_status: 'changes_requested', archived: true }),
      events: [CREATED, PLAN_SAVED, event('plan_reviewed', MENTOR, 3, { decision: 'changes_requested' })],
      viewer: { id: ASSIGNEE },
    });
    expect(sentBack.stations[2]).toMatchObject({ state: 'open', note: 'Changes requested by Priya Rao.', noteTone: 'neutral' });
  });

  it('settles a task marked done the same way on its page and in lists', () => {
    const done = baseTask({ plan: PLAN, review_status: 'approved', status: 'done' });
    const ownerView = route({ task: done, events: [CREATED, PLAN_SAVED, APPROVED], viewer: { id: OWNER } });
    expect(ownerView.focus).toBeNull();
    expect(ownerView.stations[3]).toMatchObject({ state: 'open', holder: null, action: null });
    expect(ownerView.turn).toMatchObject({ kind: 'none', title: 'Marked done' });
    expect(ownerView.turn.line).toBe('Nothing waits in Builder. To work on it again, change its status in the brief.');
    expect(route({ task: done, events: [CREATED, PLAN_SAVED, APPROVED], viewer: { id: MENTOR } }).turn.line).toBe(
      'Nothing waits in Builder. Only the task owner or the assigned builder can reopen it.',
    );
    // Archived wins over done.
    expect(route({ task: { ...done, archived: true } }).turn.title).toBe('Archived');
  });

  it('counts a coding run only for the plan it started from', () => {
    const accepted = run({ status: 'accepted_local_review', review_decision: 'accept' });
    const NEW_PLAN = { ...PLAN, task_understanding: 'Fix the addition helpers and their rounding.' };
    // The run read revision 4; the plan was edited at 6 and approved again at 7.
    const replanned = [
      CREATED,
      { ...PLAN_SAVED, data: { plan: PLAN } },
      { ...APPROVED, data: { ...APPROVED.data, plan: PLAN } },
      LINKED,
      event('coding_run_started', ASSIGNEE, 5, { run_id: 'run-1' }),
      event('plan_edited', ASSIGNEE, 6, { plan: NEW_PLAN }),
      event('plan_reviewed', MENTOR, 7, { decision: 'approved', self_review: false, plan: NEW_PLAN }),
    ];
    const owner = route({ task: approvedTask({ plan: NEW_PLAN }), viewer: { id: OWNER }, events: replanned, runs: { status: 'ready', runs: [accepted] } });
    expect(owner.earlierPlanRuns).toEqual(['run-1']);
    expect(owner.run).toBeNull();
    // Coding is open again: a new run for the approved plan, from the delivery project.
    expect(owner.stations[4]).toMatchObject({ state: 'your-turn', action: 'Start a coding run from the delivery project', jump: 'project' });
    expect(owner.stations[4].note).toBe('The earlier coding run implements an earlier version of the plan, so it doesn’t count for this one.');
    expect(owner.stations[5].state).toBe('open');
    expect(owner.turn).toMatchObject({ kind: 'yours', station: 'coding' });
    expect(owner.turn.line).toBe(
      'Start a coding run from the delivery project. The earlier coding run implements an earlier version of the plan, so it doesn’t count for this one.',
    );
    expect(owner.lane).toBe('yours');
    // Never "Nothing is waiting in Builder" for a task that needs a new run.
    expect(owner.turn.title).not.toBe('Nothing is waiting in Builder');
    const mentor = route({ task: approvedTask({ plan: NEW_PLAN }), viewer: { id: MENTOR }, events: replanned, runs: { status: 'ready', runs: [accepted] } });
    expect(mentor.stations[4]).toMatchObject({ state: 'their-turn', action: 'Start a coding run' });
    expect(mentor.turn.title).toBe('With Namita Shah (assignee)');
    expect(mentor.lane).toBe('waiting');
    // Saved again with the same plan and signed off again: the run still implements it.
    const sameAgain = replanned.map((item) => (item.task_revision >= 6 ? { ...item, data: { ...item.data, plan: PLAN } } : item));
    const same = route({ task: approvedTask(), viewer: { id: OWNER }, events: sameAgain, runs: { status: 'ready', runs: [accepted] } });
    expect(same.earlierPlanRuns).toEqual([]);
    expect(same.stations[5].state).toBe('stamped');
    expect(same.lane).toBe('handed-over');
    // A hidden run of the earlier plan proves nothing about this one.
    const hiddenOld = route({ task: approvedTask({ plan: NEW_PLAN }), viewer: { id: MENTOR }, events: replanned, runs: { status: 'ready', runs: [] } });
    expect(hiddenOld.stations[4]).toMatchObject({ state: 'their-turn', action: 'Start a coding run' });
    // Without the history (task lists), the task revision tells how much changed since the run started.
    const list = (revision: number, review_status: 'approved' | 'pending_review' = 'approved') =>
      route({ task: approvedTask({ revision, review_status }), viewer: { id: OWNER }, events: null, runs: { status: 'ready', runs: [accepted] } });
    expect(list(5).stations[5].state).toBe('stamped');
    expect(list(6).stations[5].state).toBe('stamped');
    expect(list(8).stations[4]).toMatchObject({
      state: 'unknown',
      note: 'Not known here whether the latest coding run implements the current plan: the task changed after it started.',
    });
    expect(list(8).stations[5].state).toBe('unknown');
    expect(list(8).lane).toBe('waiting');
    expect(list(6, 'pending_review').stations[4].state).toBe('unknown');
  });

  it('names who holds a correction first when it is someone else’s to fix', () => {
    const sentBack = {
      task: baseTask({ plan: PLAN, review_status: 'changes_requested' as const }),
      events: [CREATED, PLAN_SAVED, event('plan_reviewed', MENTOR, 3, { decision: 'changes_requested' })],
    };
    expect(route({ ...sentBack, viewer: { id: MENTOR } }).turn.summary).toBe('With Namita Shah (assignee): update the plan. Changes requested by you.');
    const reviewerView = route({
      task: approvedTask(),
      viewer: { id: REVIEWER },
      events: [CREATED, PLAN_SAVED, APPROVED, LINKED],
      runs: { status: 'ready', runs: [run({ status: 'revision_requested', review_decision: 'request_revision' })] },
    });
    expect(reviewerView.turn.summary).toBe('With Namita Shah (run owner): start a revised attempt. You asked for a revision.');
  });

  it('never tells an editor to start a run that another account may already have started (lists)', () => {
    const empty = { status: 'ready' as const, runs: [] };
    for (const viewer of [OWNER, ASSIGNEE]) {
      const value = route({ task: approvedTask(), viewer: { id: viewer }, events: null, runs: empty });
      expect(value.stations[4]).toMatchObject({ state: 'unknown', holder: null, action: null });
      expect(value.turn.kind).toBe('none');
    }
    expect(route({ task: approvedTask(), viewer: { id: OWNER }, events: null, runs: empty }).stations[4].note).toBe(
      'Not known here: Namita Shah (assignee) can also start coding runs, and only a run’s owner and reviewer see it.',
    );
    expect(route({ task: approvedTask(), viewer: { id: ASSIGNEE }, events: null, runs: empty }).stations[4].note).toBe(
      'Not known here: Olivia Owner (task owner) can also start coding runs, and only a run’s owner and reviewer see it.',
    );
    // A candidate assignee cannot start runs, so the owner is the only editor who can.
    const candidateAssignee = { ...PEOPLE, assignee: { ...PEOPLE.assignee!, role: 'candidate' } };
    expect(route({ task: approvedTask(), people: candidateAssignee, viewer: { id: OWNER }, events: null, runs: empty }).stations[4].state).toBe('your-turn');
    // With the history loaded, no recorded start proves nobody started one.
    expect(route({ task: approvedTask(), viewer: { id: OWNER }, events: [CREATED, PLAN_SAVED, APPROVED, LINKED], runs: empty }).stations[4].state).toBe(
      'your-turn',
    );
  });

  it('flags an approval without a mentor as a self-approval even without the history', () => {
    const noMentor = route({ task: baseTask({ plan: PLAN, review_status: 'approved', mentor_id: null }), people: { ...PEOPLE, mentor: null }, events: null });
    expect(noMentor.stations[2]).toMatchObject({ state: 'stamped', flag: 'self-approval', note: 'Self-approval: not an independent sign-off.' });
    // With a mentor, the list cannot tell who approved: recorded, unattributed, not flagged.
    const withMentor = route({ task: baseTask({ plan: PLAN, review_status: 'approved' }), events: null });
    expect(withMentor.stations[2]).toMatchObject({ state: 'stamped', flag: null });
    expect(withMentor.stations[2].stamp).toMatchObject({ by: null, at: null });
  });

  it('never invents names: without people or a lookup it uses role words and no initials', () => {
    const anonymous = taskRoute({
      task: baseTask({ plan: PLAN, review_status: 'pending_review' }),
      viewer: { id: OWNER },
    });
    expect(anonymous.stations[2].holder).toMatchObject({ name: null, initials: null, role: 'mentor' });
    expect(anonymous.turn.title).toBe('With the mentor');
    expect(anonymous.stations[0].stamp).toMatchObject({ byId: OWNER, by: null, you: true });
    // A looked-up "Name <email>" label shows as the name.
    const looked = taskRoute({
      task: baseTask({ plan: PLAN, review_status: 'pending_review' }),
      viewer: { id: OWNER },
      nameOf: (id) => (id === MENTOR ? 'Priya Rao <priya@example.com>' : null),
    });
    expect(looked.turn.title).toBe('With Priya Rao (mentor)');
  });

  it('never gives a candidate an editing turn, even as the assignee', () => {
    const candidatePeople = { ...PEOPLE, assignee: { ...PEOPLE.assignee!, role: 'candidate' } };
    const candidate = route({ viewer: { id: ASSIGNEE, candidate: true }, people: candidatePeople });
    expect(candidate.stations[1]).toMatchObject({ state: 'their-turn' });
    expect(candidate.stations[1].holder).toMatchObject({ name: 'Olivia Owner', role: 'task owner', you: false });
    expect(candidate.lane).toBe('waiting');
  });

  it('sorts loaded tasks into lanes, keeping their order', () => {
    const tasks = [
      { id: 'a', input: { task: baseTask(), viewer: { id: OWNER } } },
      { id: 'b', input: { task: baseTask({ plan: PLAN, review_status: 'pending_review' as const }), viewer: { id: OWNER } } },
      { id: 'c', input: { task: baseTask(), viewer: { id: OWNER } } },
    ];
    const lanes = tasksByLane(tasks, (item) => taskRoute(item.input));
    expect(lanes.yours.map(({ item }) => item.id)).toEqual(['a', 'c']);
    expect(lanes.waiting.map(({ item }) => item.id)).toEqual(['b']);
    expect(lanes['handed-over']).toEqual([]);
  });
});

describe('runTurn: the coding run list by turn', () => {
  const turn = (status: string, viewer: string, overrides: Partial<RouteRun> = {}) =>
    runTurn(run({ status, ...overrides }), viewer, (id) => ({ [ASSIGNEE]: 'Namita Shah', [REVIEWER]: 'Riya Reviewer' })[id] ?? null);

  it('gives owner steps to the run owner and the review to the distinct reviewer', () => {
    for (const status of ['inspected', 'awaiting_approval', 'approved']) {
      expect(turn(status, ASSIGNEE)).toMatchObject({ group: 'yours', line: 'Your turn', marker: 'your-turn' });
      expect(turn(status, REVIEWER)).toMatchObject({ group: 'waiting', line: 'With Namita Shah', marker: 'their-turn' });
    }
    expect(turn('awaiting_approval', ASSIGNEE).action).toBe(
      'Check the plan and diff, then approve the exact plan and file scope. Nothing runs before approval.',
    );
    expect(turn('completed_pending_review', REVIEWER)).toMatchObject({ group: 'yours', line: 'Your turn' });
    expect(turn('completed_pending_review', ASSIGNEE)).toMatchObject({ group: 'waiting', line: 'With Riya Reviewer' });
    // The owner never reviews their own run, even when enrolled as its reviewer.
    expect(turn('completed_pending_review', ASSIGNEE, { reviewer_id: ASSIGNEE }).group).toBe('waiting');
    expect(runTurn(run({ status: 'completed_pending_review' }), ASSIGNEE).line).toBe('With the reviewer');
  });

  it('waits on Builder while planning or running, and finishes accepted, rejected and cancelled runs', () => {
    for (const status of ['planning', 'running'])
      expect(turn(status, ASSIGNEE)).toMatchObject({ group: 'waiting', line: 'Builder is working', marker: 'machine', action: null });
    expect(turn('accepted_local_review', ASSIGNEE)).toMatchObject({ group: 'finished', line: 'Finished', marker: 'stamped', action: null });
    expect(turn('rejected', ASSIGNEE)).toMatchObject({ group: 'finished', marker: 'correction' });
    expect(turn('rejected', ASSIGNEE).action).toBe('Start a new reviewed attempt if the work continues.');
    expect(turn('cancelled', REVIEWER)).toMatchObject({ group: 'finished', action: null });
  });

  it('lets both sides act on a stopped run, and gives a requested revision to the owner', () => {
    for (const status of ['test_failed', 'timed_out', 'blocked']) {
      expect(turn(status, ASSIGNEE)).toMatchObject({ group: 'yours', marker: 'correction' });
      expect(turn(status, REVIEWER)).toMatchObject({ group: 'yours', marker: 'correction' });
      expect(turn(status, OUTSIDER)).toMatchObject({ group: 'waiting', line: 'With Namita Shah' });
    }
    expect(turn('revision_requested', ASSIGNEE)).toMatchObject({ group: 'yours', marker: 'correction' });
    expect(turn('revision_requested', REVIEWER)).toMatchObject({ group: 'waiting', line: 'With Namita Shah' });
  });

  it('groups runs by turn, keeping the server order inside each group', () => {
    const runs = [
      run({ id: 'r1', status: 'accepted_local_review' }),
      run({ id: 'r2', status: 'awaiting_approval' }),
      run({ id: 'r3', status: 'running' }),
      run({ id: 'r4', status: 'inspected' }),
    ];
    const groups = runsByTurn(runs, ASSIGNEE);
    expect(groups.yours.map(({ run: item }) => item.id)).toEqual(['r2', 'r4']);
    expect(groups.waiting.map(({ run: item }) => item.id)).toEqual(['r3']);
    expect(groups.finished.map(({ run: item }) => item.id)).toEqual(['r1']);
  });
});

describe('Route helpers', () => {
  it('derives initials from recorded names or emails, never from nothing', () => {
    expect(initialsOf('Priya Rao')).toBe('PR');
    expect(initialsOf('namita.shah@example.com')).toBe('NS');
    expect(initialsOf('Sir')).toBe('S');
    expect(initialsOf('Élodie de la Tour')).toBe('ÉT');
    expect(initialsOf('')).toBeNull();
    expect(initialsOf('  ')).toBeNull();
    expect(initialsOf(null)).toBeNull();
  });

  it('reads server times without an offset as UTC', () => {
    expect(serverTime('2026-12-09 04:56:13')?.getTime()).toBe(Date.UTC(2026, 11, 9, 4, 56, 13));
    expect(serverTime('2026-12-09T04:56:13.621')?.getTime()).toBe(Date.UTC(2026, 11, 9, 4, 56, 13, 621));
    expect(serverTime('2026-12-09T08:56:13+04:00')?.getTime()).toBe(Date.UTC(2026, 11, 9, 4, 56, 13));
    expect(serverTime('not a time')).toBeNull();
  });

  it('says the route in one sentence for list rows and phones', () => {
    expect(routeSummary(route({ task: baseTask({ plan: PLAN, review_status: 'pending_review' }), events: [CREATED, PLAN_SAVED] }))).toBe(
      'Step 3 of 7, Mentor sign-off: with Priya Rao (mentor)',
    );
    expect(routeSummary(route())).toBe('Step 2 of 7, Plan: your turn');
    expect(routeSummary(route({ task: baseTask({ active_generation_id: 'a' }) }))).toBe('Step 2 of 7, Plan: Builder is working');
  });

  it('labels jumps without repeating any action label, and lists the legend in route order', () => {
    expect(Object.values(JUMP_LABELS)).toEqual([
      'Go to the brief',
      'Go to the plan',
      'Go to sign-off',
      'Go to the project',
      'Go to coding runs',
      'Go to coding runs',
      'Go to hand-over',
    ]);
    expect(ROUTE_LEGEND.map((item) => `${item.n} ${item.name}`).join(' ')).toBe(
      '1 Brief 2 Plan 3 Mentor sign-off 4 Project 5 Coding 6 Review 7 Hand-over',
    );
  });

  it('jumps by scrolling to the station heading and focusing it, never by changing the address', () => {
    const attributes = new Map<string, string>();
    const heading = {
      tagName: 'H2',
      hasAttribute: (name: string) => attributes.has(name),
      setAttribute: (name: string, value: string) => void attributes.set(name, value),
      scrollIntoView: vi.fn(),
      focus: vi.fn(),
    };
    const doc = { getElementById: (id: string) => (id === 'station-plan' ? heading : null) } as unknown as Document;
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    expect(jumpToStation('station-plan', doc)).toBe(true);
    expect(attributes.get('tabindex')).toBe('-1');
    expect(heading.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' });
    expect(heading.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(jumpToStation('station-missing', doc)).toBe(false);
    vi.unstubAllGlobals();
  });

  it('never repeats a label the browser checks click or wait for', () => {
    // A route or run line containing one of these would satisfy a wait early or confuse a click.
    const PINNED = [
      'Plan approved',
      'Approve plan',
      'Generate guidance',
      'Generate implementation plan',
      'Approve this plan and file scope',
      'Run approved changes and tests',
      'Accepted in local review',
      'Revision requested',
      'Tests failed',
      'Cancelled',
      'Plan approval required',
      'Tests passed · review required',
      'Start coding',
      'Submit to Niyantran for review',
      'No plan saved yet.',
      '(assigned mentor)',
      'Code Editor',
      'could not load',
      'No coding runs have been started from this task yet.',
      'Your account ID',
    ];
    const statuses = ['inspected', 'planning', 'awaiting_approval', 'approved', 'running', 'completed_pending_review', 'test_failed', 'timed_out', 'blocked', 'cancelled', 'revision_requested', 'rejected', 'accepted_local_review'];
    const texts: string[] = [];
    const collect = (value: ReturnType<typeof taskRoute>) => {
      for (const item of value.stations) texts.push(item.note ?? '', item.action ?? '');
      texts.push(value.tail.note ?? '', value.turn.title, value.turn.line, value.turn.summary, routeSummary(value));
    };
    for (const viewer of [OWNER, ASSIGNEE, MENTOR, REVIEWER]) {
      for (const review_status of ['draft', 'pending_review', 'approved', 'changes_requested'] as const)
        collect(route({ task: baseTask({ plan: review_status === 'draft' ? null : PLAN, review_status }), viewer: { id: viewer }, events: [CREATED, PLAN_SAVED, APPROVED] }));
      for (const status of statuses) {
        collect(route({ task: approvedTask(), viewer: { id: viewer }, events: [CREATED, APPROVED, LINKED], runs: { status: 'ready', runs: [run({ status })] } }));
        const value = runTurn(run({ status }), viewer, nameOf);
        texts.push(value.line, value.action ?? '');
      }
      for (const submission of [null, 'pending', 'approved', 'rejected'])
        collect(reviewedAndLinked({ id: viewer }, niyantran(submission, { status: 'PASS', stand_in: true })));
    }
    const all = texts.join('\n');
    for (const label of PINNED) expect(all, label).not.toContain(label);
  });
});

describe('Route components', () => {
  const pendingRoute = () => route({ task: baseTask({ plan: PLAN, review_status: 'pending_review' }), events: [CREATED, PLAN_SAVED] });

  it('renders the rail as a labelled list with the current step marked and records named', () => {
    const html = renderToStaticMarkup(<RouteRail route={pendingRoute()} formatDate={() => '8 Dec'} />);
    expect(html).toMatch(/^<div><ol aria-label="Task route">/);
    expect(html.match(/<li /g)).toHaveLength(7);
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toMatch(/<li aria-current="step"[^>]*>.*?Mentor sign-off.*?Waiting.*?With Priya Rao \(mentor\)/);
    expect(html).toContain('You, 8 Dec'); // the viewer wrote the brief
    expect(html).toContain('Namita Shah, 8 Dec');
    expect(renderToStaticMarkup(<RouteRail route={route({ viewer: { id: MENTOR } })} formatDate={() => '8 Dec'} />)).toContain('Olivia Owner, 8 Dec');
    expect(html).toContain('<span class="sr-only">, recorded</span>');
    expect(html).toContain('<span class="sr-only">, not reached</span>');
    expect(html).toContain('Outside Builder');
    expect(html).toContain('Parikshak validation and SETU closure');
    // The holder's initials are in their marker; markers are decorative.
    expect(html).toMatch(/<span aria-hidden="true" data-marker="their-turn"[^>]*><span[^>]*>PR<\/span><\/span>/);
    // Earned colour only: no success green anywhere on the route; no ambient motion.
    expect(html).not.toMatch(/emerald|animate-(ping|pulse)/);
    expect(html).not.toMatch(/text-\[1[01]px\]/);
    expect(html).not.toContain('href=');
  });

  it('makes station names buttons that jump, never #fragment links', () => {
    const onJump = vi.fn();
    const html = renderToStaticMarkup(<RouteRail route={pendingRoute()} onJump={onJump} />);
    expect(html.match(/<button type="button"/g)).toHaveLength(7);
    expect(html).not.toContain('href="#');
    // A real space after the number: the button reads "3 Mentor sign-off", never "3Mentor sign-off".
    expect(html).toMatch(/<button type="button"[^>]*><span[^>]*>3<\/span> Mentor sign-off<\/button>/);
  });

  it('says a self-approval in words wherever its amber ring is drawn', () => {
    const self = route({
      task: baseTask({ plan: PLAN, review_status: 'approved' }),
      events: [CREATED, PLAN_SAVED, event('plan_reviewed', OWNER, 3, { decision: 'approved', self_review: true })],
    });
    expect(routeSummary(self)).toBe('Step 4 of 7, Project: your turn; Mentor sign-off: self-approval');
    const strip = renderToStaticMarkup(<RouteRail route={self} variant="strip" />);
    expect(strip).toContain('<span class="sr-only">3 Mentor sign-off: recorded, self-approval</span>');
    const rail = renderToStaticMarkup(<RouteRail route={self} />);
    expect(rail).toContain('<span class="sr-only">, recorded, self-approval</span>');
    const dots = renderToStaticMarkup(<RouteRail route={self} variant="dots" />);
    expect(dots).toContain('aria-label="Task route: Step 4 of 7, Project: your turn; Mentor sign-off: self-approval"');
  });

  it('never draws a local stand-in’s rejection in red', () => {
    const returned = reviewedAndLinked({ id: ASSIGNEE }, niyantran('rejected', { status: 'PARTIAL', stand_in: true }), [
      event('niyantran_submitted', ASSIGNEE, 6),
    ]);
    const rail = renderToStaticMarkup(<RouteRail route={returned} />);
    const RED = /(?:text|border|bg|ring)-rose-|data-marker="correction"/;
    expect(rail).toContain(`Returned for revisions in Niyantran by the ${STAND_IN_LABEL}.`);
    expect(rail).not.toMatch(RED);
    const band = renderToStaticMarkup(<TurnBand turn={returned.turn} />);
    expect(band).toContain(STAND_IN_LABEL);
    expect(band).not.toMatch(RED);
    // A real Parikshak rejection keeps its correction marker.
    const real = reviewedAndLinked({ id: ASSIGNEE }, niyantran('rejected', { status: 'PARTIAL' }), [event('niyantran_submitted', ASSIGNEE, 6)]);
    expect(renderToStaticMarkup(<RouteRail route={real} />)).toMatch(RED);
  });

  it('marks your turn in register ink with a turn tab, and a self-approval with an amber ring', () => {
    const mine = route({ task: baseTask({ plan: PLAN, review_status: 'pending_review' }), viewer: { id: MENTOR }, events: [CREATED, PLAN_SAVED] });
    const html = renderToStaticMarkup(<RouteRail route={mine} />);
    expect(html).toMatch(/<span class="rounded px-1.5 py-0.5 text-xs font-bold bg-brand-500 text-on-accent">Your turn<\/span>/);
    expect(html).toContain('Review the plan, then approve it or request changes');
    const self = route({
      task: baseTask({ plan: PLAN, review_status: 'approved' }),
      events: [CREATED, PLAN_SAVED, event('plan_reviewed', OWNER, 3, { decision: 'approved', self_review: true })],
    });
    const selfHtml = renderToStaticMarkup(<RouteRail route={self} />);
    expect(selfHtml).toMatch(/data-marker="stamped" class="[^"]*ring-amber-400/);
    expect(selfHtml).toContain('Self-approval: not an independent sign-off.');
  });

  it('keeps a stand-in PASS outside Builder: dashed, labelled and never stamped', () => {
    const standIn = reviewedAndLinked({ id: OWNER }, niyantran('approved', { status: 'PASS', score: 100, stand_in: true }), [
      event('niyantran_submitted', ASSIGNEE, 6),
    ]);
    const html = renderToStaticMarkup(<RouteRail route={standIn} />);
    expect(html).toContain(`Niyantran shows it approved by the ${STAND_IN_LABEL}.`);
    expect(html.match(/data-marker="outside"/g)).toHaveLength(1);
    expect(html).not.toMatch(/emerald|verified/i);
  });

  it('shrinks to a 7-marker strip for phones and to dots with one spoken summary for list rows', () => {
    const strip = renderToStaticMarkup(<RouteRail route={pendingRoute()} variant="strip" />);
    expect(strip.match(/<li /g)).toHaveLength(7);
    expect(strip).toContain('<span class="sr-only">3 Mentor sign-off: with Priya Rao (mentor)</span>');
    expect(strip).toContain('<span class="sr-only">1 Brief: recorded</span>');
    expect(strip.match(/aria-current="step"/g)).toHaveLength(1);
    const dots = renderToStaticMarkup(<RouteRail route={pendingRoute()} variant="dots" />);
    expect(dots).toMatch(/^<span role="img" aria-label="Task route: Step 3 of 7, Mentor sign-off: with Priya Rao \(mentor\)"/);
    expect(dots.match(/data-marker=/g)).toHaveLength(7);
    expect(dots).not.toContain('<ol');
  });

  it('draws each marker state with a shape or glyph, not colour alone', () => {
    const render = (props: Parameters<typeof HolderMarker>[0]) => renderToStaticMarkup(<HolderMarker {...props} />);
    expect(render({ state: 'stamped' })).toContain('lucide-check');
    expect(render({ state: 'your-turn', initials: 'NS' })).toMatch(/bg-brand-500 text-on-accent[^"]*"><span[^>]*>NS<\/span>/);
    expect(render({ state: 'their-turn', initials: 'PR' })).toMatch(/border-2 border-current text-white[^"]*"><span[^>]*>PR<\/span>/);
    expect(render({ state: 'their-turn' })).toContain('lucide-user');
    expect(render({ state: 'machine' })).toContain('motion-safe:animate-spin');
    expect(render({ state: 'correction' })).toMatch(/border-rose-500[^"]*"><span[^>]*>!<\/span>/);
    expect(render({ state: 'outside' })).toContain('border-dashed border-surface-400');
    expect(render({ state: 'open' })).toMatch(/border border-surface-600[^"]*"><\/span>$/);
    expect(render({ state: 'stamped', animate: true })).toContain('motion-safe:animate-stamp');
    for (const state of ['stamped', 'your-turn', 'their-turn', 'machine', 'correction', 'outside', 'open', 'unknown'] as const) {
      const html = render({ state });
      expect(html).toMatch(/^<span aria-hidden="true"/);
      expect(html).not.toMatch(/emerald|animate-(ping|pulse)|text-\[1[01]px\]/);
      expect(renderToStaticMarkup(<HolderMarker state={state} size="dot" />)).toMatch(/^<span aria-hidden="true"/);
    }
  });

  it('renders the turn band: register ink for your turn, a quiet sheet for anyone else', () => {
    const mine = route({ task: baseTask({ plan: PLAN, review_status: 'pending_review' }), viewer: { id: MENTOR }, events: [CREATED, PLAN_SAVED] }).turn;
    const html = renderToStaticMarkup(<TurnBand turn={mine} actions={<button type="button">Go to the plan</button>} />);
    expect(html).toMatch(/^<section aria-labelledby="turn-band-title" data-turn="yours" class="[^"]*border-brand-500\/50 bg-brand-500\/10/);
    expect(html).toContain('<h2 id="turn-band-title" class="text-lg font-semibold text-brand-200">Your turn</h2>');
    expect(html).toContain('Review the plan, then approve it or request changes.');
    expect(html).toContain('>Go to the plan</button>');
    // The marker sits on a sheet-coloured halo (contrast against the tinted band).
    expect(html).toMatch(/data-marker="your-turn" class="[^"]*ring-2 ring-surface-900/);
    const theirs = renderToStaticMarkup(<TurnBand turn={pendingRoute().turn} headingLevel={3} id="task-turn" />);
    expect(theirs).toMatch(/data-turn="theirs" class="[^"]*border-surface-800 bg-surface-900/);
    expect(theirs).toContain('<h3 id="task-turn-title" class="text-lg font-semibold text-white">With Priya Rao (mentor)</h3>');
    expect(theirs).toMatch(/data-marker="their-turn"[^>]*><span[^>]*>PR<\/span>/);
    expect(theirs).not.toContain('role="status"');
    expect(theirs).not.toContain('aria-live');
    expect(turnMarker({ kind: 'none', correction: false })).toBeNull();
    expect(turnMarker({ kind: 'yours', correction: true })).toBe('correction');
    expect(renderToStaticMarkup(<TurnBand turn={route({ task: baseTask({ archived: true }) }).turn} />)).not.toContain('data-marker');
  });

  it('writes stamp lines as name and date, with "You" for the viewer', () => {
    const date = () => '9 Dec';
    expect(stampLine({ stamp: { byId: MENTOR, by: 'Priya Rao', you: false, at: '2026-12-09T10:00:00Z', revision: 3 } }, date)).toBe('Priya Rao, 9 Dec');
    expect(stampLine({ stamp: { byId: OWNER, by: 'Olivia Owner', you: true, at: '2026-12-09T10:00:00Z', revision: 3 } }, date)).toBe('You, 9 Dec');
    expect(stampLine({ stamp: { byId: null, by: null, you: false, at: null, revision: null } }, date)).toBeNull();
    expect(stampLine({ stamp: null }, date)).toBeNull();
  });
});
