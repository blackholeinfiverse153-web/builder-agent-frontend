import { describe, expect, it } from 'vitest';
import { historyEntries, planReviewProvenance, reviewBlocker, reviewStationLine } from './pages/TaskDetailPage';
import { emptyPlan, type TaskEvent } from './types/tasks';
import type { RouteStation } from './components/route';

const CREATOR = 'creator-account-0001';
const MENTOR = 'mentor-account-0002';

const review = (actor: string, decision: string, revision: number): TaskEvent => ({
  id: `e-${revision}`,
  actor_id: actor,
  action: 'plan_reviewed',
  task_revision: revision,
  data: { decision, independent_acceptance: false },
  created_at: '2026-12-09T08:00:00Z',
});

describe('plan review provenance on the task page', () => {
  it('is absent until a review is recorded', () => {
    expect(planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [], CREATOR)).toBeNull();
  });

  it('labels a creator approving their own plan as self-approval', () => {
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [review(CREATOR, 'approved', 4)], CREATOR);
    expect(value?.text).toContain('approved by you (task creator) · revision 4');
    expect(value?.warning).toContain('Self-approval');
    expect(value?.warning).toContain('ask the assigned mentor');
  });

  it('asks for a mentor when a self-approved task has none', () => {
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: null }, [review(CREATOR, 'approved', 2)], MENTOR);
    expect(value?.text).toContain('by account creator- (task creator)');
    expect(value?.warning).toContain('no mentor is assigned');
  });

  it('shows the latest review only, and no warning for a mentor decision', () => {
    const events = [review(CREATOR, 'approved', 2), { ...review(MENTOR, 'changes_requested', 3), id: 'later' }];
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, events, CREATOR);
    expect(value?.text).toContain('changes requested by account mentor-a (assigned mentor)');
    expect(value?.warning).toBeNull();
    const approved = planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [review(MENTOR, 'approved', 5)], MENTOR);
    expect(approved?.warning).toBeNull();
  });

  // FE-4 / F02: the warning cannot be bypassed by assigning yourself as mentor.
  it('warns when a creator assigned as mentor approves their own plan (no server flag)', () => {
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: CREATOR }, [review(CREATOR, 'approved', 4)], CREATOR);
    expect(value?.text).toContain('approved by you (task creator and assigned mentor) · revision 4');
    expect(value?.warning).toContain('Self-approval');
    expect(value?.warning).toContain('while also assigned as its mentor');
  });

  it('uses the server self_review flag for a mentor who also saved the plan', () => {
    const flagged: TaskEvent = {
      ...review(MENTOR, 'approved', 6),
      data: { decision: 'approved', reviewer_role: 'mentor', self_review: true, plan_author_id: MENTOR },
    };
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [flagged], CREATOR);
    expect(value?.text).toContain('approved by account mentor-a (assigned mentor)');
    expect(value?.warning).toContain('also saved the plan it approved');
  });

  it('trusts an explicit independent mentor review and the role recorded at review time', () => {
    const independent: TaskEvent = {
      ...review(MENTOR, 'approved', 7),
      data: { decision: 'approved', reviewer_role: 'mentor', self_review: false },
    };
    // The mentor field changed after the review: the label keeps the recorded role.
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: 'someone-else' }, [independent], CREATOR);
    expect(value?.text).toContain('(assigned mentor)');
    expect(value?.warning).toBeNull();
  });

  it('never clears the warning for the creator, even if a flag says otherwise', () => {
    const odd: TaskEvent = {
      ...review(CREATOR, 'approved', 8),
      data: { decision: 'approved', reviewer_role: 'creator', self_review: false },
    };
    const value = planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [odd], CREATOR);
    expect(value?.warning).toContain('ask the assigned mentor');
  });

  it('gives no warning for a self-review that requested changes', () => {
    const asked: TaskEvent = {
      ...review(CREATOR, 'changes_requested', 9),
      data: { decision: 'changes_requested', reviewer_role: 'creator', self_review: true },
    };
    expect(planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [asked], CREATOR)?.warning).toBeNull();
  });

  it('also gives the review as facts for label/value display, with the comment', () => {
    const named = (id: string) => (id === MENTOR ? 'Priya Rao <priya@example.com>' : null);
    const commented: TaskEvent = {
      ...review(MENTOR, 'changes_requested', 6),
      data: { decision: 'changes_requested', reviewer_role: 'mentor', comment: 'Add a test for negative numbers.' },
    };
    expect(planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [commented], CREATOR, named)).toMatchObject({
      decision: 'changes requested',
      approved: false,
      reviewer: 'Priya Rao <priya@example.com>',
      you: false,
      role: 'assigned mentor',
      revision: 6,
      at: '2026-12-09T08:00:00Z',
      comment: 'Add a test for negative numbers.',
    });
    expect(planReviewProvenance({ creator_id: CREATOR, mentor_id: MENTOR }, [review(MENTOR, 'approved', 7)], MENTOR)).toMatchObject({
      approved: true,
      you: true,
      reviewer: 'you',
      comment: null,
    });
  });
});

describe('plan sign-off controls', () => {
  const task = { plan: { ...emptyPlan(), task_understanding: 'x' }, archived: false, active_generation_id: null };
  it('says why Approve plan and Request plan changes are unavailable, one reason at a time', () => {
    expect(reviewBlocker({ ...task, plan: null }, { dirty: false, comment: 'ok' })).toBe('There is no saved plan to review yet.');
    expect(reviewBlocker({ ...task, archived: true }, { dirty: false, comment: 'ok' })).toBe('Restore the archived task first.');
    expect(reviewBlocker(task, { dirty: true, comment: 'ok' })).toBe('Save or reload your unsaved edits first.');
    expect(reviewBlocker({ ...task, active_generation_id: 'g' }, { dirty: false, comment: 'ok' })).toBe(
      'Wait for the running guidance request to finish.',
    );
    expect(reviewBlocker(task, { dirty: false, comment: '  ' })).toBe(
      'Write a review comment to approve the plan or request changes.',
    );
    expect(reviewBlocker(task, { dirty: false, comment: 'Looks right.' })).toBeNull();
    // No reason repeats a button label the browser checks click.
    for (const reason of [
      reviewBlocker(task, { dirty: false, comment: '' }),
      reviewBlocker({ ...task, plan: null }, { dirty: false, comment: '' }),
    ])
      expect(reason).not.toMatch(/Approve plan|Request plan changes/);
  });
});

describe('readable task history', () => {
  const name = (id: string) => (id === CREATOR ? 'You' : id === MENTOR ? 'Priya Rao' : `Account ${id.slice(0, 8)}`);
  const at = (action: string, actor: string, revision: number, data: Record<string, unknown> = {}): TaskEvent => ({
    id: `${action}-${revision}`,
    actor_id: actor,
    action,
    task_revision: revision,
    data,
    created_at: '2026-12-09T08:00:00Z',
  });
  const brief = { title: 'T', description: 'D', owner: 'O', due_date: null, module_ids: ['m'], external_ref: null, status: 'draft', archived: false };

  it('says who did what in one sentence, and keeps the review comment', () => {
    const entries = historyEntries(
      [
        at('task_created', CREATOR, 1, brief),
        at('task_updated', CREATOR, 2, { ...brief, description: 'D2', status: 'in_progress' }),
        at('task_assignment_changed', CREATOR, 3, { assignee_id: null, mentor_id: MENTOR }),
        at('plan_edited', CREATOR, 4),
        at('plan_reviewed', MENTOR, 5, { decision: 'changes_requested', comment: 'Add a test.' }),
        at('plan_reviewed', CREATOR, 6, { decision: 'approved', self_review: true }),
        at('project_linked', CREATOR, 7, { project_id: 'p', project_name: 'Arithmetic delivery', created: true }),
        at('coding_run_started', CREATOR, 8, { run_id: 'r', attempt_number: 1 }),
        at('task_updated', CREATOR, 9, { ...brief, description: 'D2', status: 'in_progress', archived: true }),
        at('record_created', 'someone-elsewhere', 10, { kind: 'test_case', data: { kind: 'test_case', title: 'Reopen' } }),
        at('guidance_completed', CREATOR, 11, { status: 'failed', error_code: 'provider_unavailable' }),
        at('niyantran_submitted', CREATOR, 12, { action: 'resubmission' }),
        at('something_new', MENTOR, 13),
      ],
      name,
    );
    expect(entries.map((entry) => entry.summary)).toEqual([
      'You created the task.',
      'You changed the scope and the status to in progress.',
      'You set the assignee to nobody and the mentor to Priya Rao.',
      'You saved the plan.',
      'Priya Rao requested changes to the plan.',
      'You approved the plan (recorded as a self-approval).',
      'You created and linked the delivery project Arithmetic delivery.',
      'You started coding run attempt 1.',
      'You archived the task.',
      'Account someone- added the manual test case “Reopen”.',
      'Builder could not draft guidance for you (provider_unavailable).',
      'You resubmitted the work to Niyantran.',
      'Priya Rao recorded “something new”.',
    ]);
    expect(entries[4].comment).toBe('Add a test.');
    expect(entries[0].comment).toBeNull();
    // Summaries never repeat labels that the browser checks wait for or click.
    for (const { summary } of entries)
      expect(summary).not.toMatch(/Task saved\.|Plan saved for human review\.|Plan review saved|Approve plan|Plan approved/);
  });
});

describe('the review station line', () => {
  const station = (fields: Partial<RouteStation>): RouteStation => ({
    n: 6,
    key: 'review',
    name: 'Review',
    state: 'open',
    holder: null,
    stamp: null,
    note: null,
    noteTone: 'neutral',
    action: null,
    flag: null,
    targetId: 'station-review',
    ...fields,
  });
  const reviewer = { name: 'Riya Reviewer', role: 'reviewer', you: false, initials: 'RR', kind: 'person' as const };
  it('reads the route: whose turn, what was recorded, or why it is not known', () => {
    expect(reviewStationLine(station({ state: 'their-turn', holder: reviewer }), false)).toBe('With Riya Reviewer (reviewer).');
    expect(
      reviewStationLine(station({ state: 'your-turn', holder: { ...reviewer, you: true }, action: 'Review the result, then accept it' }), false),
    ).toBe('Your turn: review the result, then accept it.');
    expect(reviewStationLine(station({ state: 'stamped', note: 'Accepted locally. BHIV validation is still to come.' }), false)).toBe(
      'Accepted locally. BHIV validation is still to come.',
    );
    expect(reviewStationLine(station({ state: 'open' }), false)).toBe('No coding run is waiting for review.');
    expect(reviewStationLine(station({ state: 'unknown' }), true)).toBe(
      "Only a run's owner and its reviewer can see the run and its review.",
    );
  });
});
