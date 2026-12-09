import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { AccountSelect, type AccountSelectProps } from './components/common/AccountSelect';
import {
  TaskPeoplePanel,
  assigneeUnavailable,
  assignmentChanged,
  assignmentDraftOf,
  mentorProblem,
  mentorUnavailable,
  peopleNames,
  planReviewProvenance,
  type AssignmentDraft,
  type PeopleState,
  type TaskPeoplePanelProps,
} from './pages/TaskDetailPage';
import { setApiBaseUrl } from './services/api';
import { tasksApi } from './services/tasks';
import type { BuilderTask, TaskEvent } from './types/tasks';
import type { TaskPeople, TaskPerson } from './types/users';

const base = 'http://fixture.invalid/api/v1';
beforeEach(() => setApiBaseUrl(base));
afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});

const person = (id: string, email: string, display_name: string, role = 'builder'): TaskPerson => ({
  id,
  email,
  display_name,
  role,
});
const creator = person('creator-0001-aaaa', 'olivia@example.com', 'Olivia Owner');
const assignee = person('assignee-0002-bbbb', 'cara@example.com', 'Cara Candidate', 'candidate');
const mentor = person('mentor-0003-cccc', 'mona@example.com', 'Mona Mentor');
const people: TaskPeople = { creator, assignee, mentor };
const task = (overrides: Partial<BuilderTask> = {}) => ({
  creator_id: creator.id,
  assignee_id: assignee.id,
  mentor_id: mentor.id,
  ...overrides,
});
const text = (html: string) => html.replace(/<!-- -->/g, '');

type Element = ReactElement<Record<string, unknown> & { children?: ReactNode }>;
/** Elements of a tree returned by calling a hook-free component directly. */
function elements(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}

function panel(props: Partial<TaskPeoplePanelProps> = {}) {
  const onDraft = vi.fn();
  const onSubmit = vi.fn();
  const all: TaskPeoplePanelProps = {
    task: task(),
    people: { status: 'ready', people },
    viewerId: creator.id,
    canAssign: true,
    draft: assignmentDraftOf(people),
    onDraft,
    onSubmit,
    onRetryPeople: vi.fn(),
    locked: false,
    dirty: false,
    ...props,
  };
  const tree = TaskPeoplePanel(all);
  const selects = elements(tree).filter((element) => element.type === AccountSelect) as unknown as ReactElement<AccountSelectProps>[];
  const form = elements(tree).find((element) => element.type === 'form');
  const submit = elements(tree).find((element) => element.props.type === 'submit');
  return { tree, selects, form, submit, onDraft, onSubmit, html: text(renderToStaticMarkup(tree)) };
}

describe('Task people display', () => {
  it('names the creator, assignee and mentor as "Name <email>" instead of short account IDs', () => {
    const { html } = panel();
    expect(html).toContain('Creator: </dt><dd class="inline">Olivia Owner &lt;olivia@example.com&gt; (you)</dd>');
    expect(html).toContain('Assignee: </dt><dd class="inline">Cara Candidate &lt;cara@example.com&gt;</dd>');
    expect(html).toContain('Mentor: </dt><dd class="inline">Mona Mentor &lt;mona@example.com&gt;</dd>');
    expect(html).not.toContain('Account creator-');
  });

  it("follows the task's own IDs: a stale or failed people read never names the wrong person", () => {
    const reassigned = task({ mentor_id: 'mentor-new-9999', assignee_id: null });
    const refreshing = panel({ task: reassigned, people: { status: 'ready', people, refreshing: true } }).html;
    const shown = refreshing.slice(refreshing.indexOf('data-testid="task-people"'), refreshing.indexOf('</dl>'));
    expect(shown).toContain('Mentor: </dt><dd class="inline">Loading…');
    expect(shown).toContain('Assignee: </dt><dd class="inline">Not assigned');
    expect(shown).not.toContain('Mona Mentor');
    expect(shown).not.toContain('Cara Candidate');
    const failed = panel({ people: { status: 'error', message: 'Network failure.' } }).html;
    expect(failed).toContain('Mentor: </dt><dd class="inline">Account mentor-0');
    expect(failed).toMatch(/role="alert"[^>]*><p>Task people could not load: Network failure\./);
    expect(failed).toContain('The assignment form waits for them, so no assignment is cleared by mistake.');
    expect(failed).toMatch(/>Retry<\/button>/);
    expect(panel({ people: { status: 'loading' } }).html).toContain('Creator: </dt><dd class="inline">Loading…');
  });

  it('gives a non-creator (for example the assigned candidate) the names but no assignment form', () => {
    const { html, form } = panel({ canAssign: false, viewerId: assignee.id });
    expect(form).toBeUndefined();
    expect(html).toContain('Cara Candidate &lt;cara@example.com&gt; (you)');
    expect(html).not.toContain('Update assignment');
  });
});

describe('Assignment form (TaskDetail preselect and no clearing)', () => {
  it('preselects both pickers from the task people', () => {
    expect(assignmentDraftOf(people)).toEqual({ assignee: 'cara@example.com', mentor: 'mona@example.com' });
    expect(assignmentDraftOf({ creator, assignee: null, mentor: null })).toEqual({ assignee: '', mentor: '' });
    const { html, selects } = panel();
    expect(selects.map((select) => select.props.label)).toEqual(['Assignee', 'Mentor']);
    expect(selects.map((select) => select.props.value)).toEqual(['cara@example.com', 'mona@example.com']);
    // Rendered: each picker already shows the current account by name.
    expect(html).toMatch(/id="task-assignee-input"[^>]*value="Cara Candidate &lt;cara@example.com&gt;"/);
    expect(html).toMatch(/id="task-mentor-input"[^>]*value="Mona Mentor &lt;mona@example.com&gt;"/);
  });

  it('changing one picker keeps the other, and submitting posts both emails', async () => {
    const { selects, onDraft } = panel();
    selects[1].props.onChange('max@example.com', null);
    expect(onDraft).toHaveBeenLastCalledWith({ assignee: 'cara@example.com', mentor: 'max@example.com' });
    selects[0].props.onChange('', null); // "Not assigned"
    expect(onDraft).toHaveBeenLastCalledWith({ assignee: '', mentor: 'mona@example.com' });

    const changed: AssignmentDraft = { assignee: 'cara@example.com', mentor: 'max@example.com' };
    const ready = panel({ draft: changed });
    expect(ready.submit?.props.disabled).toBe(false);
    (ready.form?.props.onSubmit as (event: { preventDefault: () => void }) => void)({ preventDefault: () => {} });
    expect(ready.onSubmit).toHaveBeenCalledWith(changed);

    const fetcher = vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: '', json: async () => ({}) });
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.assign({ id: 'task-1', revision: 7 } as BuilderTask, changed.assignee, changed.mentor);
    expect(fetcher.mock.calls[0][0]).toBe(`${base}/tasks/task-1/assign`);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
      expected_revision: 7,
      assignee_email: 'cara@example.com',
      mentor_email: 'max@example.com',
    });
  });

  it('offers Update assignment only for a real, valid change once people are current', () => {
    expect(panel().submit?.props.disabled).toBe(true); // unchanged
    const changed = { assignee: 'cara@example.com', mentor: 'max@example.com' };
    expect(panel({ draft: changed, dirty: true }).submit?.props.disabled).toBe(true);
    expect(panel({ draft: changed, locked: true }).submit?.props.disabled).toBe(true);
    expect(panel({ draft: changed, people: { status: 'ready', people, refreshing: true } }).submit?.props.disabled).toBe(true);
    const failed = panel({ draft: changed, people: { status: 'error', message: 'x' } });
    expect(failed.submit?.props.disabled).toBe(true);
    expect(failed.selects.every((select) => select.props.disabled)).toBe(true);
    // A submit while blocked does nothing.
    (failed.form?.props.onSubmit as (event: { preventDefault: () => void }) => void)({ preventDefault: () => {} });
    expect(failed.onSubmit).not.toHaveBeenCalled();
    expect(assignmentChanged({ assignee: 'CARA@example.com', mentor: 'mona@example.com' }, people)).toBe(false);
    expect(assignmentChanged({ assignee: '', mentor: 'mona@example.com' }, people)).toBe(true);
  });

  it('says why Update assignment waits, one reason at a time, linked to the button', () => {
    const changed = { assignee: 'cara@example.com', mentor: 'max@example.com' };
    const reason = (props: Partial<TaskPeoplePanelProps>) => {
      const view = panel(props);
      return { describedBy: view.submit?.props['aria-describedby'], html: view.html };
    };
    const unchanged = reason({});
    expect(unchanged.describedBy).toBe('assignment-reason');
    expect(unchanged.html).toContain('Change the assignee or the mentor to update the assignment.');
    expect(reason({ draft: changed, dirty: true }).html).toContain('Save or reload your unsaved edits first.');
    expect(reason({ draft: changed, locked: true, task: { ...task(), archived: true } }).html).toContain('Restore the archived task first.');
    expect(reason({ draft: changed, people: { status: 'ready', people, refreshing: true } }).html).toContain(
      'Waiting for the current assignment to load.',
    );
    // A valid change has nothing to explain; a mentor clash is explained on the Mentor field.
    expect(reason({ draft: changed }).describedBy).toBeUndefined();
    expect(reason({ draft: { assignee: 'mona@example.com', mentor: 'mona@example.com' } }).describedBy).toBeUndefined();
  });

  it('mirrors the server mentor rule with a visible error', () => {
    expect(mentorProblem({ assignee: 'a@x.com', mentor: 'a@x.com' }, 'o@x.com')).toContain('other than the assignee');
    expect(mentorProblem({ assignee: '', mentor: 'O@x.com' }, 'o@x.com')).toContain('other than the task creator');
    expect(mentorProblem({ assignee: 'a@x.com', mentor: '' }, 'o@x.com')).toBeNull();
    const clash = panel({ draft: { assignee: 'mona@example.com', mentor: 'mona@example.com' } });
    expect(clash.selects[1].props.error).toContain('other than the assignee');
    expect(clash.html).toContain('aria-invalid="true"');
    expect(clash.submit?.props.disabled).toBe(true);
  });

  it('shows why an account cannot be chosen: you, already assignee, already mentor, not a builder', () => {
    const draft = assignmentDraftOf(people);
    const candidate = { id: 'c', email: 'c@x.com', display_name: 'C', role: 'candidate' };
    expect(mentorUnavailable(candidate, draft, creator, creator.id)).toBe('not a builder');
    expect(mentorUnavailable(creator, draft, creator, creator.id)).toBe('you (task creator)');
    expect(mentorUnavailable(creator, draft, creator, 'someone-else')).toBe('task creator');
    expect(mentorUnavailable({ ...assignee, role: 'builder' }, draft, creator, creator.id)).toBe('already assignee');
    expect(mentorUnavailable(mentor, draft, creator, creator.id)).toBeNull();
    expect(assigneeUnavailable(mentor, draft)).toBe('already mentor');
    expect(assigneeUnavailable(assignee, draft)).toBeNull();
    // The pickers receive these rules.
    const { selects } = panel();
    expect(selects[1].props.disabledReason?.(creator)).toBe('you (task creator)');
    expect(selects[0].props.disabledReason?.(mentor)).toBe('already mentor');
    expect(selects[0].props.queryHint?.('ca')).toContain('Type 3 or more characters');
    expect(selects[0].props.queryHint?.('car')).toBeNull();
  });
});

describe('Names in the review provenance and history', () => {
  const review: TaskEvent = {
    id: 'e1',
    actor_id: mentor.id,
    action: 'plan_reviewed',
    task_revision: 4,
    data: { decision: 'approved', reviewer_role: 'mentor', self_review: false },
    created_at: '2026-12-09T08:00:00Z',
  };

  it('names task people and looked-up accounts, and keeps the short ID for unknown ones', () => {
    const nameOf = peopleNames(people, [{ id: 'former-mentor', email: 'fred@example.com', display_name: 'Fred Former' }]);
    expect(nameOf(mentor.id)).toBe('Mona Mentor <mona@example.com>');
    expect(nameOf('former-mentor')).toBe('Fred Former <fred@example.com>');
    expect(nameOf('stranger')).toBeNull();
    expect(peopleNames(null)('x')).toBeNull();
    const named = planReviewProvenance(task(), [review], creator.id, nameOf);
    expect(named?.text).toContain('approved by Mona Mentor <mona@example.com> (assigned mentor) · revision 4');
    // Unchanged without names (older callers) and for the viewer's own review.
    expect(planReviewProvenance(task(), [review], creator.id)?.text).toContain('by account mentor-0 (assigned mentor)');
    expect(planReviewProvenance(task(), [review], mentor.id, nameOf)?.text).toContain('approved by you (assigned mentor)');
  });
});

describe('People state', () => {
  it('distinguishes loading, ready (optionally refreshing) and failed reads', () => {
    const states: PeopleState[] = [
      { status: 'loading' },
      { status: 'ready', people },
      { status: 'ready', people, refreshing: true },
      { status: 'error', message: 'x' },
    ];
    expect(states.map((state) => panel({ people: state, draft: { assignee: '', mentor: 'max@example.com' } }).submit?.props.disabled)).toEqual([
      true,
      false,
      true,
      true,
    ]);
  });
});
