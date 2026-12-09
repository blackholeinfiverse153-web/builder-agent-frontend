/**
 * The task route ("Hand to hand"): where a task is on its seven stations, whose hands it is in
 * and the one next step, derived only from data the frontend already loads (task fields, task
 * people, the task's audit events, the coding runs the viewer may see, the last observed
 * Niyantran status). Pure functions, no I/O.
 *
 * Rules:
 * - A station is stamped only from a server record (a task field the server sets, or an audit
 *   event with its actor and time). Downloads, exports and outside reviews never stamp.
 * - Names come from task people or the caller's account lookup; when no name is known, role
 *   words are used ("the mentor"). Names are never invented.
 * - Nothing here is a verdict: a local Parikshak stand-in result, a configured setting or an
 *   AI draft never stamps a station and never earns success colours.
 * - Steps outside Builder (Parikshak validation, SETU closure) stay open in the tail.
 */
import type { BuilderTask, TaskEvent } from '../../types/tasks';
import type { TaskPeople, TaskPerson } from '../../types/users';
import type { NiyantranTaskStatus } from '../../types/niyantran';
import { parikshakOffline, STAND_IN_LABEL } from '../../services/niyantran';
import { personName } from '../../services/users';

// ------------------------------------------------------------------ vocabulary

/** The seven stations, in route order. Numbers are real: people cite "step 4". */
export const STATIONS = [
  { key: 'brief', name: 'Brief' },
  { key: 'plan', name: 'Plan' },
  { key: 'signoff', name: 'Mentor sign-off' },
  { key: 'project', name: 'Project' },
  { key: 'coding', name: 'Coding' },
  { key: 'review', name: 'Review' },
  { key: 'handover', name: 'Hand-over' },
] as const;
export type StationKey = (typeof STATIONS)[number]['key'];

/** The tail after Hand-over: decided outside Builder, never stamped here. */
export const OUTSIDE_BUILDER = {
  key: 'outside',
  name: 'Outside Builder',
  detail: 'Parikshak validation and SETU closure',
} as const;

/**
 * Marker states, shared by the task route, the coding run stages and the Builder Studio
 * version lifecycle, so people learn one picture:
 * - stamped: recorded (who and when); recedes in ink-grey;
 * - your-turn: the viewer must act (register ink);
 * - their-turn: a named person must act (their initials);
 * - machine: Builder is working (planning, running, drafting guidance);
 * - correction: stopped and sent back (failed, rejected, changes requested);
 * - outside: with a system outside Builder (Niyantran, Parikshak, SETU);
 * - open: not reached;
 * - unknown: the data that decides it is not visible or did not load.
 */
export type StationState =
  | 'stamped'
  | 'your-turn'
  | 'their-turn'
  | 'machine'
  | 'correction'
  | 'outside'
  | 'open'
  | 'unknown';

export interface Holder {
  /** A recorded name, or null when none is known (role words are shown instead). */
  name: string | null;
  /** Role words: mentor, assignee, task owner, run owner, reviewer, Builder, Niyantran. */
  role: string;
  /** The viewer is this holder. */
  you: boolean;
  /** Initials for the marker, from the recorded name; null when no name is known. */
  initials: string | null;
  /** A person, Builder itself (planning, running) or a system outside Builder. */
  kind: 'person' | 'builder' | 'outside';
}

export interface Stamp {
  /** The account that made the record, when known. */
  byId: string | null;
  /** That account's recorded name, or null. */
  by: string | null;
  /** The viewer made the record. */
  you: boolean;
  /** ISO time of the record, when known. */
  at: string | null;
  /** The task revision of the record, when known. */
  revision: number | null;
}

export type NoteTone = 'neutral' | 'warning' | 'error';

export interface RouteStation {
  /** 1 to 7. */
  n: number;
  key: StationKey;
  name: string;
  state: StationState;
  /** Who must act now (turn states), else null. */
  holder: Holder | null;
  /** The record that stamped the station (stamped and flagged states), else null. */
  stamp: Stamp | null;
  /** One short line: what was recorded, what is missing or why. Sentence case. */
  note: string | null;
  noteTone: NoteTone;
  /** The one next step, phrased for whoever holds it ("Link a delivery project"). */
  action: string | null;
  /** A stamp with a caveat, never shown as a clean stamp. */
  flag: 'self-approval' | null;
  /** The id of the station's heading on the task page (station-<key>), for jump buttons. */
  targetId: string;
}

export interface RouteTail {
  key: 'outside';
  name: string;
  detail: string;
  /** Always 'outside': these steps are never stamped in Builder. */
  state: 'outside';
  /** Niyantran while a submission waits there; null otherwise. */
  holder: Holder | null;
  note: string | null;
  /** The observed review came from the local Parikshak stand-in (not an independent review). */
  standIn: boolean;
}

export type TurnKind = 'yours' | 'theirs' | 'machine' | 'outside' | 'none';

export interface Turn {
  kind: TurnKind;
  /** Where the turn is; null when nothing in Builder waits. */
  station: StationKey | 'outside' | null;
  /** "Your turn", "With Priya Rao (mentor)", "Builder is working", "With Niyantran", ... */
  title: string;
  /** One or two plain sentences: the next step, or what is awaited. */
  line: string;
  holder: Holder | null;
  /** The turn is a correction (something was sent back). */
  correction: boolean;
  /**
   * One line for list rows: "Your turn: link a delivery project", "With Priya Rao (mentor): sign
   * off the plan", "Changes requested by Priya Rao: update the plan", "Builder is drafting guidance".
   */
  summary: string;
}

/** Lanes of the task list: your turn, waiting on someone or something, Builder's part finished. */
export type Lane = 'yours' | 'waiting' | 'handed-over';

export interface TaskRoute {
  stations: RouteStation[];
  tail: RouteTail;
  /** The station the turn tab marks; null when the turn is outside Builder or nothing waits. */
  focus: RouteStation | null;
  turn: Turn;
  lane: Lane;
}

// ------------------------------------------------------------------ inputs

/** A coding run as GET /coding/runs lists it (TaskCodingRun and CodingRunSummary both fit). */
export interface RouteRun {
  id: string;
  status: string;
  owner_id: string;
  reviewer_id: string;
  created_at: string;
  updated_at?: string;
  review_decision?: string | null;
}

/** The task's coding runs as the page loaded them. The server lists only runs the viewer owns or reviews. */
export type RouteRunsInput =
  | { status: 'loading' }
  | { status: 'ready'; runs: RouteRun[] }
  | { status: 'unavailable' | 'error'; message: string };

export interface RouteViewer {
  id: string | null | undefined;
  /** Candidate accounts never edit or review (the API refuses). */
  candidate?: boolean;
  /** The page has unsaved task or plan edits. */
  dirty?: boolean;
}

export interface TaskRouteInput {
  task: Pick<
    BuilderTask,
    'creator_id' | 'assignee_id' | 'mentor_id' | 'archived' | 'plan' | 'review_status' | 'active_generation_id' | 'created_at'
  > & { project_id?: string | null };
  viewer: RouteViewer;
  /** Creator, assignee and mentor with names and roles (GET /tasks/{id}/people), when loaded. */
  people?: TaskPeople | null;
  /** The task's audit events (GET /tasks/{id}/events), when loaded. Without them stamps carry no names or times. */
  events?: TaskEvent[] | null;
  /** Coding runs of this task; null or omitted when the viewer cannot list them (candidates). */
  runs?: RouteRunsInput | null;
  /** The task is linked to a Niyantran task (imported, or the panel reports a link). */
  niyantranLinked?: boolean;
  /** The last observed Niyantran status, when loaded. */
  niyantran?: NiyantranTaskStatus | null;
  /** A recorded name for an account ID (for example from usersApi.lookup); null when unknown. */
  nameOf?: (accountId: string) => string | null | undefined;
}

// ------------------------------------------------------------------ helpers

/** Server times may come without an offset (SQLite); the server writes UTC. */
export function serverTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const text = value.includes('T') ? value : value.replace(' ', 'T');
  const zoned = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(text);
  const date = new Date(zoned ? text : `${text}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Priya Rao" -> "PR", "namita.shah@example.com" -> "NS", "Sir" -> "S"; null without letters. */
export function initialsOf(nameOrEmail: string | null | undefined): string | null {
  const text = (nameOrEmail ?? '').trim();
  if (!text) return null;
  const local = text.includes('@') ? text.slice(0, text.indexOf('@')) : text;
  const parts = local.split(/[\s._-]+/).filter((part) => /\p{L}|\p{N}/u.test(part));
  if (!parts.length) return null;
  const first = (part: string) => [...part].find((char) => /\p{L}|\p{N}/u.test(char)) ?? '';
  const letters = parts.length > 1 ? first(parts[0]) + first(parts[parts.length - 1]) : first(parts[0]);
  return letters.toUpperCase() || null;
}

/** A name for the account, without an appended "<email>" (personLabel style). */
const plainName = (value: string | null | undefined) => {
  const text = (value ?? '').replace(/\s*<[^<>]*>\s*$/, '').trim();
  return text || null;
};

function nameFor(id: string | null | undefined, input: TaskRouteInput): string | null {
  if (!id) return null;
  const people = input.people;
  for (const person of [people?.creator, people?.assignee, people?.mentor] as (TaskPerson | null | undefined)[])
    if (person?.id === id) return plainName(personName(person));
  return plainName(input.nameOf?.(id));
}

function person(id: string | null | undefined, role: string, input: TaskRouteInput): Holder {
  const name = nameFor(id, input);
  return { name, role, you: !!id && id === input.viewer.id, initials: initialsOf(name), kind: 'person' };
}

const BUILDER: Holder = { name: null, role: 'Builder', you: false, initials: null, kind: 'builder' };
const NIYANTRAN: Holder = { name: 'Niyantran', role: 'Parikshak review', you: false, initials: null, kind: 'outside' };

/** "Priya Rao (mentor)", or "the mentor" when no name is known; "you" for the viewer. */
export function holderText(holder: Holder): string {
  if (holder.you) return 'you';
  if (holder.kind !== 'person') return holder.name ?? holder.role;
  return holder.name ? `${holder.name} (${holder.role})` : `the ${holder.role}`;
}

/** "Priya Rao", or "the reviewer" when no name is known. */
const shortName = (holder: Holder) => (holder.you ? 'you' : (holder.name ?? `the ${holder.role}`));

/** The newest event matching `test`, by task revision and then time (order-independent). */
function latest(events: TaskEvent[] | null | undefined, test: (event: TaskEvent) => boolean): TaskEvent | null {
  let found: TaskEvent | null = null;
  for (const event of events ?? []) {
    if (!test(event)) continue;
    if (
      !found ||
      event.task_revision > found.task_revision ||
      (event.task_revision === found.task_revision &&
        (serverTime(event.created_at)?.getTime() ?? 0) >= (serverTime(found.created_at)?.getTime() ?? 0))
    )
      found = event;
  }
  return found;
}

function stampOf(event: TaskEvent | null, input: TaskRouteInput, fallback?: { byId?: string | null; at?: string | null }): Stamp {
  const byId = event?.actor_id ?? fallback?.byId ?? null;
  return {
    byId,
    by: nameFor(byId, input),
    you: !!byId && byId === input.viewer.id,
    at: event?.created_at ?? fallback?.at ?? null,
    revision: event?.task_revision ?? null,
  };
}

const station = (
  index: number,
  fields: Partial<Omit<RouteStation, 'n' | 'key' | 'name' | 'targetId'>> & { state: StationState },
): RouteStation => {
  const { key, name } = STATIONS[index];
  return {
    n: index + 1,
    key,
    name,
    holder: null,
    stamp: null,
    noteTone: 'neutral',
    action: null,
    flag: null,
    targetId: `station-${key}`,
    ...fields,
    // Notes are full sentences.
    note: fields.note ? sentence(fields.note) : null,
  };
};

const sentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

// ------------------------------------------------------------------ the task route

const OWNER_STEPS: Record<string, string> = {
  inspected: 'Ask Builder for the run’s plan',
  awaiting_approval: 'Check the plan and diff, then approve the exact plan and file scope',
  approved: 'Run the approved changes and the fixed tests',
};
const STOPPED_NOTES: Record<string, string> = {
  test_failed: 'The tests did not pass',
  timed_out: 'The run timed out',
  blocked: 'The run is blocked',
  cancelled: 'The run was cancelled',
};

export function taskRoute(input: TaskRouteInput): TaskRoute {
  const { task, viewer, events } = input;
  const candidate = !!viewer.candidate;
  const viewerId = viewer.id ?? null;
  const canEdit = !candidate && !!viewerId && (viewerId === task.creator_id || viewerId === task.assignee_id);
  // Editing steps are the viewer's when they may edit; otherwise they belong to the assignee
  // when that is a builder account, else to the task owner.
  const assigneeEdits = !!task.assignee_id && input.people?.assignee?.role !== 'candidate';
  const editor = (): Holder => {
    if (canEdit) return person(viewerId, viewerId === task.assignee_id ? 'assignee' : 'task owner', input);
    return assigneeEdits ? person(task.assignee_id, 'assignee', input) : person(task.creator_id, 'task owner', input);
  };
  const stations: RouteStation[] = [];

  // 1 Brief: the task record itself.
  const created = latest(events, (event) => event.action === 'task_created' || event.action === 'task_imported');
  stations.push(
    station(0, {
      state: 'stamped',
      stamp: stampOf(created, input, { byId: task.creator_id, at: task.created_at }),
      note: task.mentor_id ? (created?.action === 'task_imported' ? 'Imported from Niyantran' : null) : 'No mentor assigned yet, so the plan can’t get an independent sign-off',
      noteTone: task.mentor_id ? 'neutral' : 'warning',
    }),
  );

  // 2 Plan.
  const planSave = latest(
    events,
    (event) => event.action === 'plan_edited' || (event.action === 'guidance_completed' && event.data?.status === 'succeeded'),
  );
  if (task.active_generation_id)
    stations.push(station(1, { state: 'machine', holder: BUILDER, note: 'Builder is drafting guidance', action: 'This page updates when it finishes' }));
  else if (!task.plan) {
    const holder = editor();
    stations.push(
      station(1, {
        state: holder.you ? 'your-turn' : 'their-turn',
        holder,
        action: holder.you ? 'Write the plan, or ask Builder to draft guidance' : 'Write the plan',
      }),
    );
  } else
    stations.push(
      station(1, {
        state: 'stamped',
        stamp: stampOf(planSave, input),
        note: planSave ? `Saved at revision ${planSave.task_revision}` : 'Saved',
      }),
    );

  // 3 Mentor sign-off.
  const review = latest(events, (event) => event.action === 'plan_reviewed');
  if (!task.plan || task.review_status === 'draft') stations.push(station(2, { state: 'open', note: 'Needs a saved plan' }));
  else if (task.review_status === 'pending_review') {
    if (task.mentor_id) {
      const holder = person(task.mentor_id, 'mentor', input);
      const you = holder.you && !candidate;
      stations.push(
        station(2, {
          state: you ? 'your-turn' : 'their-turn',
          holder: { ...holder, you },
          action: you ? 'Review the plan, then approve it or request changes' : 'Sign off the plan',
        }),
      );
    } else {
      const holder = person(task.creator_id, 'task owner', input);
      const you = holder.you && !candidate;
      stations.push(
        station(2, {
          state: you ? 'your-turn' : 'their-turn',
          holder: { ...holder, you },
          note: 'No mentor is assigned. Assign one so someone other than the author signs off',
          noteTone: 'warning',
          action: you ? 'Assign a mentor, or sign off yourself (recorded as self-approval)' : 'Sign off the plan',
        }),
      );
    }
  } else if (task.review_status === 'approved') {
    const decided = review?.data?.decision === 'approved' ? review : null;
    const self = !!decided && (decided.data?.self_review === true || decided.actor_id === task.creator_id);
    stations.push(
      station(2, {
        state: 'stamped',
        stamp: stampOf(decided, input),
        flag: self ? 'self-approval' : null,
        note: self ? 'Self-approval: not an independent sign-off' : null,
        noteTone: self ? 'warning' : 'neutral',
      }),
    );
  } else {
    // changes_requested: back to whoever edits the plan.
    const reviewer = review ? person(review.actor_id, review.actor_id === task.mentor_id ? 'mentor' : 'task owner', input) : null;
    const holder = editor();
    stations.push(
      station(2, {
        state: 'correction',
        holder,
        stamp: review ? stampOf(review, input) : null,
        note: reviewer ? `Changes requested by ${shortName(reviewer)}` : 'Changes requested',
        noteTone: 'error',
        action: holder.you ? 'Update the plan and save it for review' : 'Update the plan',
      }),
    );
  }

  // 4 Project.
  const reachedProject = stations.every((item) => item.state === 'stamped');
  if (task.project_id) {
    const link = latest(events, (event) => event.action === 'project_linked' && event.data?.project_id === task.project_id);
    const recorded = typeof link?.data?.project_name === 'string' && link.data.project_name ? String(link.data.project_name) : null;
    stations.push(station(3, { state: 'stamped', stamp: stampOf(link, input), note: recorded ? `Linked to ${recorded}` : null }));
  } else if (reachedProject && !task.archived) {
    const holder = editor();
    stations.push(
      station(3, {
        state: holder.you ? 'your-turn' : 'their-turn',
        holder,
        action: holder.you ? 'Link or create a delivery project' : 'Link a delivery project',
      }),
    );
  } else stations.push(station(3, { state: 'open' }));

  // 5 Coding and 6 Review. The server lists only runs the viewer owns or reviews, so an empty
  // list is never read as "no runs": a coding_run_started audit event proves one exists.
  const runs = input.runs;
  const ready = task.review_status === 'approved' && !!task.project_id && !task.archived;
  const started = latest(events, (event) => event.action === 'coding_run_started');
  // With the full history loaded, no coding_run_started event proves no run was started.
  const noneStarted = Array.isArray(events) && !started;
  const listed = runs?.status === 'ready' ? runs.runs : [];
  const runsNote = !runs
    ? 'Runs are visible to their owner and reviewer'
    : runs.status === 'loading'
      ? 'Loading coding runs…'
      : runs.status === 'unavailable' || runs.status === 'error'
        ? runs.status === 'unavailable'
          ? runs.message
          : `Coding runs did not load: ${runs.message}`
        : null;
  let latestRun: RouteRun | null = null;
  if (!listed.length && started) {
    // A run exists that this viewer cannot list (or the list is not loaded).
    const holder = person(started.actor_id, 'run owner', input);
    stations.push(
      holder.you
        ? station(4, {
            state: 'unknown',
            stamp: stampOf(started, input),
            note: runsNote ?? 'Your coding run is not listed yet. Refresh the coding runs',
          })
        : station(4, {
            state: 'their-turn',
            holder,
            stamp: stampOf(started, input),
            note: `${capital(shortName(holder))} started a coding run that you don’t own or review. Runs are visible to their owner and reviewer`,
            action: 'Carry the coding run through its steps',
          }),
    );
  } else if (!listed.length && runsNote && !noneStarted) stations.push(station(4, { state: 'unknown', note: runsNote }));
  else if (!listed.length) {
    if (!ready)
      stations.push(
        station(4, {
          state: 'open',
          note:
            task.review_status !== 'approved'
              ? 'Starts after the plan is signed off'
              : !task.project_id
                ? 'Needs a delivery project'
                : 'Restore the task first',
        }),
      );
    else if (!noneStarted && !editor().you)
      // Without the history, someone else's empty list proves nothing: the task's editor may have
      // started a run this viewer neither owns nor reviews. Not known, never "start a run".
      stations.push(station(4, { state: 'unknown', note: 'Not known here. Runs are visible only to their owner and reviewer' }));
    else {
      const holder = editor();
      stations.push(
        station(4, {
          state: holder.you ? 'your-turn' : 'their-turn',
          holder,
          note:
            holder.you && viewer.dirty
              ? 'Save or reload your edits first'
              : noneStarted
                ? 'No coding run has been started from this task yet'
                : 'No coding runs that you own or review yet. Runs are visible to their owner and reviewer',
          noteTone: holder.you && viewer.dirty ? 'warning' : 'neutral',
          action: holder.you ? 'Start a coding run from the delivery project' : 'Start a coding run',
        }),
      );
    }
  } else {
    const run = listed.reduce((newest, item) =>
      (serverTime(item.created_at)?.getTime() ?? 0) > (serverTime(newest.created_at)?.getTime() ?? 0) ? item : newest,
    );
    latestRun = run;
    const owner = person(run.owner_id, 'run owner', input);
    const reviewer = person(run.reviewer_id, 'reviewer', input);
    const status = run.status;
    const ran = (): Stamp => ({ byId: run.owner_id, by: owner.name, you: owner.you, at: run.updated_at ?? run.created_at, revision: null });
    if (OWNER_STEPS[status])
      stations.push(station(4, { state: owner.you ? 'your-turn' : 'their-turn', holder: owner, action: OWNER_STEPS[status] }));
    else if (status === 'planning')
      stations.push(station(4, { state: 'machine', holder: BUILDER, note: 'Builder is drafting the run’s plan', action: 'This page updates when it finishes' }));
    else if (status === 'running')
      stations.push(station(4, { state: 'machine', holder: BUILDER, note: 'Builder is running the approved changes and tests', action: 'This page updates when it finishes' }));
    else if (status === 'completed_pending_review' || status === 'accepted_local_review')
      stations.push(station(4, { state: 'stamped', stamp: ran(), note: 'Tests passed' }));
    else if (STOPPED_NOTES[status])
      stations.push(station(4, { state: 'correction', holder: owner, note: STOPPED_NOTES[status], noteTone: 'error', action: 'Start a revised attempt' }));
    else if (status === 'revision_requested' || status === 'rejected')
      stations.push(
        station(4, {
          state: 'correction',
          holder: owner,
          note: status === 'rejected' ? `${capital(shortName(reviewer))} rejected this attempt` : `${capital(shortName(reviewer))} asked for a revision`,
          noteTone: 'error',
          action: 'Start a revised attempt',
        }),
      );
    else stations.push(station(4, { state: 'unknown', note: `Run status: ${status.split('_').join(' ')}` }));
  }

  // 6 Review: the distinct reviewer's decision on the latest visible run.
  if (!latestRun) stations.push(station(5, { state: (runs?.status === 'ready' || noneStarted) && !started ? 'open' : 'unknown' }));
  else {
    const reviewer = person(latestRun.reviewer_id, 'reviewer', input);
    const owner = latestRun.owner_id === viewerId;
    const decision = latestRun.review_decision ?? null;
    if (latestRun.status === 'completed_pending_review') {
      const you = reviewer.you && !owner;
      stations.push(
        station(5, {
          state: you ? 'your-turn' : 'their-turn',
          holder: { ...reviewer, you },
          action: you ? 'Review the result, then accept it, reject it or request a revision' : 'Review the result',
        }),
      );
    } else if (latestRun.status === 'accepted_local_review' || decision === 'accept')
      stations.push(
        station(5, {
          state: 'stamped',
          stamp: { byId: latestRun.reviewer_id, by: reviewer.name, you: reviewer.you, at: latestRun.updated_at ?? null, revision: null },
          note: 'Accepted locally. BHIV validation is still to come',
        }),
      );
    else if (latestRun.status === 'rejected' || latestRun.status === 'revision_requested' || decision === 'reject' || decision === 'request_revision')
      stations.push(
        station(5, {
          state: 'correction',
          stamp: { byId: latestRun.reviewer_id, by: reviewer.name, you: reviewer.you, at: latestRun.updated_at ?? null, revision: null },
          note: `Reviewed by ${shortName(reviewer)}`,
          noteTone: 'error',
        }),
      );
    else stations.push(station(5, { state: 'open' }));
  }

  // 7 Hand-over, and the tail outside Builder.
  const reviewed = stations[5].state === 'stamped';
  const linked = !!input.niyantranLinked || !!input.niyantran;
  const status = input.niyantran ?? null;
  const submittedEvent = latest(events, (event) => event.action === 'niyantran_submitted');
  const submission = (status?.submission?.status ?? '').toLowerCase();
  const parikshak = status?.parikshak ?? null;
  const standIn = !!parikshak?.stand_in;
  const byReviewer = (parikshak?.decided_by ?? '').toLowerCase() === 'niyantran_human_review';
  const tail: RouteTail = { ...OUTSIDE_BUILDER, state: 'outside', holder: null, note: null, standIn };
  if (!linked)
    stations.push(
      station(6, {
        state: 'open',
        note: reviewed ? 'Export the evidence packet to hand it over. Exports are not recorded here' : null,
      }),
    );
  else if (status?.submission || submittedEvent) {
    const stamp = stampOf(submittedEvent, input);
    if (submission === 'rejected') {
      const holder = editor();
      stations.push(
        station(6, {
          state: 'correction',
          holder,
          stamp,
          note: standIn
            ? `Returned for revisions in Niyantran by the ${STAND_IN_LABEL}`
            : byReviewer
              ? 'Returned for revisions by a Niyantran reviewer'
              : 'Returned for revisions in Niyantran',
          noteTone: 'error',
          action: 'Rework, then resubmit',
        }),
      );
    } else {
      stations.push(station(6, { state: 'stamped', stamp, note: 'Submitted to Niyantran' }));
      if (submission === 'approved')
        tail.note = standIn
          ? `Niyantran shows it approved by the ${STAND_IN_LABEL}`
          : byReviewer
            ? 'Niyantran shows it approved by a reviewer there'
            : 'Niyantran shows it approved';
      else if (parikshakOffline(parikshak)) {
        tail.holder = NIYANTRAN;
        tail.note = 'Parikshak could not review it; Niyantran queued it for manual review';
      } else if (status) {
        tail.holder = NIYANTRAN;
        tail.note = 'Waiting for the Parikshak review in Niyantran';
      } else tail.note = 'Niyantran status not loaded';
    }
  } else if (!status)
    stations.push(station(6, { state: reviewed ? 'unknown' : 'open', note: reviewed ? 'Niyantran status not loaded' : null }));
  else if (reviewed) {
    const holder = editor();
    stations.push(
      station(6, {
        state: holder.you ? 'your-turn' : 'their-turn',
        holder,
        action: 'Submit the accepted work to Niyantran',
      }),
    );
  } else stations.push(station(6, { state: 'open', note: 'After the local review, submit it to Niyantran' }));
  tail.note = tail.note ? sentence(tail.note) : null;

  // The turn.
  const FOCUS: StationState[] = ['your-turn', 'their-turn', 'machine', 'correction'];
  const focus = task.archived ? null : (stations.find((item) => FOCUS.includes(item.state)) ?? null);
  const turn = turnOf(focus, tail, task.archived, stations);
  const handedOver = stations[6].state === 'stamped' || (reviewed && turn.kind === 'none');
  return {
    stations,
    tail,
    focus,
    turn,
    lane: turn.kind === 'yours' ? 'yours' : handedOver ? 'handed-over' : 'waiting',
  };
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const fragment = (text: string) => text.replace(/[.!?]$/, '');

function turnOf(focus: RouteStation | null, tail: RouteTail, archived: boolean, stations: RouteStation[]): Turn {
  if (archived)
    return {
      kind: 'none',
      station: null,
      title: 'Archived',
      line: 'Restore the task to continue its route.',
      holder: null,
      correction: false,
      summary: 'Archived',
    };
  if (focus) {
    const correction = focus.state === 'correction';
    const context = correction && focus.note ? ` ${focus.note}` : '';
    const action = focus.action ?? focus.name;
    if (focus.state === 'machine')
      return {
        kind: 'machine',
        station: focus.key,
        title: 'Builder is working',
        line: `${focus.note ?? 'Builder is working.'} ${sentence(focus.action ?? 'This page updates when it finishes')}`,
        holder: focus.holder,
        correction: false,
        summary: fragment(focus.note ?? 'Builder is working'),
      };
    const holder = focus.holder;
    const lead = holder?.you ? 'Your turn' : holder ? `With ${holderText(holder)}` : 'Waiting';
    return {
      kind: holder?.you ? 'yours' : 'theirs',
      station: focus.key,
      title: lead,
      line: `${sentence(action)}${context}`,
      holder,
      correction,
      // "Changes requested by Priya Rao: update the plan" reads better than "Your turn: ..." for a correction.
      summary: correction && focus.note ? `${fragment(focus.note)}: ${lower(action)}` : `${lead}: ${lower(action)}`,
    };
  }
  if (tail.holder)
    return {
      kind: 'outside',
      station: 'outside',
      title: 'With Niyantran',
      line: `${tail.note ?? 'Waiting for Niyantran.'} Builder never approves, closes or reviews Niyantran tasks.`,
      holder: tail.holder,
      correction: false,
      summary: `With Niyantran: ${lower(fragment(tail.note ?? 'Waiting for the review'))}`,
    };
  const exportsNext = stations[5].state === 'stamped' && stations[6].state === 'open';
  return {
    kind: 'none',
    station: null,
    title: 'Nothing is waiting in Builder',
    line: exportsNext ? 'Nothing in Builder is waiting on anyone. Exports are in Hand-over.' : 'Nothing in Builder is waiting on anyone.',
    holder: null,
    correction: false,
    summary: 'Nothing is waiting in Builder',
  };
}

// ------------------------------------------------------------------ coding runs by turn

export type RunGroup = 'yours' | 'waiting' | 'finished';

export interface RunTurn {
  /** The run list group: your turn, waiting (on a person or on Builder), finished. */
  group: RunGroup;
  /** A short line under the run's status: "Your turn", "With Priya Rao", "Builder is working", "Finished". */
  line: string;
  /** Who must act; null when finished. */
  holder: Holder | null;
  /** The next step for the holder, for a turn band; null when nothing is due. */
  action: string | null;
  /** The marker state for this run (HolderMarker). */
  marker: StationState;
}

const RUN_OWNER_STEPS: Record<string, string> = {
  inspected: 'Ask Builder for the plan from the pinned files. Nothing is written or run at this step.',
  awaiting_approval: 'Check the plan and diff, then approve the exact plan and file scope. Nothing runs before approval.',
  approved: 'Run the approved changes and the fixed tests in the isolated workspace.',
  revision_requested: 'Describe the revised assignment to start a new linked attempt.',
};
const STOPPED = ['test_failed', 'timed_out', 'blocked'];

/**
 * Whose turn a coding run is, for the viewer: owner steps are the run owner's, the review is
 * the distinct reviewer's (an owner never reviews their own run). Planning and running wait
 * on Builder. Accepted, rejected and cancelled runs are finished.
 */
export function runTurn(
  run: Pick<RouteRun, 'status' | 'owner_id' | 'reviewer_id'>,
  viewerId: string | null | undefined,
  nameOf?: (accountId: string) => string | null | undefined,
): RunTurn {
  const ownerYou = !!viewerId && run.owner_id === viewerId;
  const reviewerYou = !!viewerId && run.reviewer_id === viewerId && !ownerYou;
  const named = (id: string, role: string, you: boolean): Holder => {
    const name = plainName(nameOf?.(id));
    return { name, role, you, initials: initialsOf(name), kind: 'person' };
  };
  const owner = named(run.owner_id, 'run owner', ownerYou);
  const reviewer = named(run.reviewer_id, 'reviewer', reviewerYou);
  const waitOn = (holder: Holder, action: string | null): RunTurn => ({
    group: 'waiting',
    line: `With ${holder.name ?? `the ${holder.role}`}`,
    holder,
    action,
    marker: 'their-turn',
  });
  const yours = (holder: Holder, action: string, marker: StationState = 'your-turn'): RunTurn => ({
    group: 'yours',
    line: 'Your turn',
    holder,
    action,
    marker,
  });
  const status = run.status;
  if (RUN_OWNER_STEPS[status]) {
    const marker: StationState = status === 'revision_requested' ? 'correction' : 'your-turn';
    if (ownerYou) return yours(owner, RUN_OWNER_STEPS[status], marker);
    return { ...waitOn(owner, null), marker: status === 'revision_requested' ? 'correction' : 'their-turn' };
  }
  if (status === 'planning' || status === 'running')
    return {
      group: 'waiting',
      line: 'Builder is working',
      holder: BUILDER,
      action: null,
      marker: 'machine',
    };
  if (status === 'completed_pending_review') {
    if (reviewerYou) return yours(reviewer, 'Check the diff and test evidence, then accept, reject or request a revision.');
    return waitOn(reviewer, null);
  }
  if (STOPPED.includes(status)) {
    if (ownerYou) return yours(owner, 'Start a revised attempt, or wait for the reviewer’s decision.', 'correction');
    if (reviewerYou) return yours(reviewer, 'Reject this attempt or request a revision. It cannot be accepted.', 'correction');
    return { ...waitOn(owner, null), marker: 'correction' };
  }
  if (status === 'accepted_local_review' || status === 'rejected' || status === 'cancelled')
    return {
      group: 'finished',
      line: 'Finished',
      holder: null,
      action: ownerYou && status !== 'accepted_local_review' ? 'Start a new reviewed attempt if the work continues.' : null,
      marker: status === 'accepted_local_review' ? 'stamped' : 'correction',
    };
  return { group: 'waiting', line: `Status: ${status.split('_').join(' ')}`, holder: null, action: null, marker: 'unknown' };
}

/** Group runs by turn, keeping the server's order inside each group. */
export function runsByTurn<T extends Pick<RouteRun, 'status' | 'owner_id' | 'reviewer_id'>>(
  runs: T[],
  viewerId: string | null | undefined,
  nameOf?: (accountId: string) => string | null | undefined,
): Record<RunGroup, { run: T; turn: RunTurn }[]> {
  const groups: Record<RunGroup, { run: T; turn: RunTurn }[]> = { yours: [], waiting: [], finished: [] };
  for (const run of runs) {
    const turn = runTurn(run, viewerId, nameOf);
    groups[turn.group].push({ run, turn });
  }
  return groups;
}

/** Task list lanes for loaded tasks, keeping the server's order inside each lane. */
export function tasksByLane<T>(items: T[], routeOf: (item: T) => TaskRoute): Record<Lane, { item: T; route: TaskRoute }[]> {
  const lanes: Record<Lane, { item: T; route: TaskRoute }[]> = { yours: [], waiting: [], 'handed-over': [] };
  for (const item of items) {
    const route = routeOf(item);
    lanes[route.lane].push({ item, route });
  }
  return lanes;
}
