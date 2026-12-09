import { describe, expect, it } from 'vitest';
import { planReviewProvenance } from './pages/TaskDetailPage';
import type { TaskEvent } from './types/tasks';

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
});
