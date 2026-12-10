import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { ButtonLink } from '../components/common/ButtonLink';
import { FIELD_CLASS } from '../components/common/fieldStyles';
import { ImportFromNiyantran } from '../components/niyantran/ImportFromNiyantran';
import { TaskFields } from '../components/tasks/TaskFields';
import { HolderMarker, MARKER_WORDS, ROUTE_LEGEND, type StationState, type TaskRoute } from '../components/route';
import { PageEmpty } from '../components/dashboard/PageEmpty';
import { TaskRow } from '../components/dashboard/TaskRow';
import { useRouteContext } from '../components/dashboard/useWork';
import { LANE_NOTES, LANE_ORDER, LANE_TITLES, groupByLane, laneOf } from '../components/dashboard/work';
import { notVerifiedCount } from '../components/tasks/doneGround';
import { tasksApi } from '../services/tasks';
import type { BuilderTask, Registry, TaskInput } from '../types/tasks';

/** Active, archived, or the mentor's queue of saved plans waiting for their review. */
export type TaskFilter = 'active' | 'archived' | 'review';

/** What the task search matches: title, owner, brief and the SETU PMC / Niyantran task ID. */
export const taskSearchText = (task: BuilderTask) =>
  `${task.title} ${task.owner} ${task.description} ${task.external_ref || ''}`.toLowerCase();

/** One task in the list: the whole row is the link (see TaskRow). */
export const TaskCard = TaskRow;

/**
 * Marker states explained under the legend, in the order a task meets them, with the amber ring
 * of a self-approval after "recorded" and "not known" (what a list cannot see) last.
 */
const KEY_STATES: { state: StationState; flagged?: boolean; words?: string }[] = [
  { state: 'stamped' },
  { state: 'stamped', flagged: true, words: 'self-approval' },
  { state: 'your-turn' },
  { state: 'their-turn' },
  { state: 'correction' },
  { state: 'open' },
  { state: 'unknown' },
];

/** The seven steps every task takes, and how to read the dots in each row. Hidden on phones. */
function RouteLegend() {
  return (
    <div data-testid="task-guide" className="hidden sm:grid gap-3 rounded-lg border border-surface-800 bg-surface-900 px-5 py-4">
      <ol aria-label="The seven steps of a task" className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
        {ROUTE_LEGEND.map((station, index) => (
          <li key={station.key} className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-surface-600 text-xs font-bold tabular-nums text-surface-200">
              {station.n}
            </span>
            <span className="font-medium text-surface-100">{station.name}</span>
            {index < ROUTE_LEGEND.length - 1 && <span aria-hidden="true" className="ml-1 w-5 border-t-2 border-surface-700" />}
          </li>
        ))}
      </ol>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-surface-400">
        <span>Dots in each task:</span>
        {KEY_STATES.map(({ state, flagged, words }) => (
          <span key={`${state}${flagged ? '-flagged' : ''}`} className="inline-flex items-center gap-1.5">
            <HolderMarker state={state} size="dot" flagged={flagged} />
            {words ?? MARKER_WORDS[state]}
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * The Done lane's separate count: tasks recorded as "Done — not verified by Builder" (amber, never
 * counted as verified work). Null when there are none.
 */
export function doneCountNote(tasks: BuilderTask[]): string | null {
  const count = notVerifiedCount(tasks);
  return count ? `${count} not verified by Builder` : null;
}

/** A titled group of task rows in one sheet; rows are separated by a rule. */
export function TaskList({
  id,
  title,
  note,
  countNote,
  tasks,
  routes,
  emptyText,
}: {
  id: string;
  title: string;
  note?: string | null;
  /** Counted apart in the heading (the Done lane's "not verified by Builder" tasks). */
  countNote?: string | null;
  tasks: BuilderTask[];
  routes: Map<string, TaskRoute>;
  emptyText?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 id={`${id}-title`} className="text-base font-semibold text-white">
          {title} <span className="font-normal tabular-nums text-surface-400">({tasks.length})</span>
          {countNote && (
            <>
              <span className="sr-only">,</span>{' '}
              <span data-testid="done-not-verified-count" className="font-normal tabular-nums text-amber-300">
                {countNote}
              </span>
            </>
          )}
        </h3>
        {note && <p className="text-sm text-surface-400">{note}</p>}
      </div>
      {tasks.length ? (
        <ul className="divide-y divide-surface-800 overflow-hidden rounded-lg border border-surface-800 bg-surface-900">
          {tasks.map((task) => (
            <li key={task.id}>
              <TaskRow task={task} route={routes.get(task.id) ?? null} />
            </li>
          ))}
        </ul>
      ) : (
        emptyText && <p className="rounded-lg border border-dashed border-surface-700 px-4 py-3 text-sm text-surface-300">{emptyText}</p>
      )}
    </section>
  );
}

export function TasksPage() {
  const { user } = useAuth();
  const candidate = user?.role === 'candidate';
  const [tasks, setTasks] = useState<BuilderTask[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('active');
  const [loadedFor, setLoadedFor] = useState<TaskFilter | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const epoch = useRef(0);
  const archived = filter === 'archived';
  const awaitingReview = filter === 'review';
  useEffect(() => {
    const token = ++epoch.current;
    setLoading(true);
    setLoadingMore(false);
    setError('');
    setTasks([]);
    tasksApi
      .list(archived, 0, awaitingReview)
      .then((data) => {
        if (epoch.current !== token) return;
        setTasks(data);
        setLoadedFor(filter);
        setMore(data.length === 50);
      })
      .catch((e) => {
        if (epoch.current === token) setError(e.message);
      })
      .finally(() => {
        if (epoch.current === token) setLoading(false);
      });
    return () => {
      epoch.current++;
    };
  }, [filter, refresh]);

  // Where each task stands and whose turn it is: the viewer's coding runs and one name lookup.
  const work = useRouteContext({ user, tasks, tasksSettled: !loading, refreshKey: refresh });
  // Lanes appear once tasks, runs and names have settled, so rows do not jump between lanes.
  // After that, "Load more tasks" adds rows in place while their names load.
  const [painted, setPainted] = useState(false);
  useEffect(() => setPainted(false), [filter, refresh]);
  useEffect(() => {
    if (work.ready) setPainted(true);
  }, [work.ready]);
  const showRows = !loading && loadedFor === filter && (work.ready || painted);

  const query = search.trim().toLowerCase();
  const filtered = useMemo(() => tasks.filter((task) => taskSearchText(task).includes(query)), [tasks, query]);
  const routes = useMemo(() => new Map(filtered.map((task) => [task.id, work.routeOf(task)] as const)), [filtered, work.routeOf]);
  const lanes = useMemo(() => groupByLane(filtered, (task) => laneOf(task, routes.get(task.id)!)), [filtered, routes]);

  const loadMore = async () => {
    const token = epoch.current;
    setLoadingMore(true);
    try {
      const data = await tasksApi.list(archived, tasks.length, awaitingReview);
      if (token === epoch.current) {
        setTasks((old) => [...old, ...data]);
        setMore(data.length === 50);
      }
    } catch (e) {
      if (token === epoch.current) setError((e as Error).message);
    } finally {
      if (token === epoch.current) setLoadingMore(false);
    }
  };

  // A filter is a place, not an action: the chosen one gets ink weight and a stronger edge.
  const filterButton = (value: TaskFilter, label: string) => {
    const selected = filter === value;
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => setFilter(value)}
        className={`inline-flex items-center justify-center rounded-md border px-3.5 py-2 text-sm transition-colors ${
          selected
            ? 'border-surface-400 bg-surface-800 font-semibold text-white'
            : 'border-surface-700 font-medium text-surface-300 hover:bg-surface-800 hover:text-white'
        }`}
      >
        {label}
      </button>
    );
  };

  const emptyTitle = query
    ? 'No matching tasks'
    : archived
      ? 'No archived tasks'
      : awaitingReview
        ? 'Nothing is waiting for your review'
        : 'Your next task starts here';
  const emptyText = query
    ? `Nothing in the tasks loaded here matches “${search.trim()}”. Clear the search${more ? ', or load more tasks' : ''}.`
    : archived
      ? 'Tasks archived from their page appear here, and can be restored from there.'
      : awaitingReview
        ? 'A task appears here when you are its mentor and its saved plan needs review.'
        : candidate
          ? 'An approved mentor must assign a task to your account.'
          : 'Write a brief with a clear outcome and the module context it touches. Use New task above.';

  return (
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-xl font-semibold text-white">Make the work reviewable.</h2>
          <p className="max-w-prose text-base text-surface-300">
            Each task moves from brief to accepted code in seven steps. Every step names who acts next.
          </p>
        </div>
        {!candidate && (
          <div className="flex flex-wrap items-center gap-3">
            {/* Shown only while the operator has the local Niyantran integration on. */}
            <ImportFromNiyantran />
            <ButtonLink to="/tasks/new" size="lg" icon={<Plus aria-hidden="true" className="h-4 w-4" />}>
              New task
            </ButtonLink>
          </div>
        )}
      </header>
      <RouteLegend />
      {candidate && (
        <p className="rounded-lg border border-surface-800 bg-surface-900 p-4 text-sm text-surface-200">
          Supervised testing: your assigned tasks appear here. Your mentor manages task scope and reviews
          your submissions.
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative min-w-0 sm:min-w-[220px] sm:flex-1">
          <span className="sr-only">Search tasks</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400"
          />
          <input
            type="search"
            className={`${FIELD_CLASS} py-2.5 pl-9 text-base sm:text-sm`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, owner or Niyantran ID"
          />
        </label>
        {/* On phones the filters get two even columns instead of wrapping unevenly. */}
        <div
          role="group"
          aria-label="Task filters"
          data-testid="task-filters"
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2"
        >
          {filterButton('active', 'Active')}
          {filterButton('archived', 'Archived')}
          {!candidate && filterButton('review', 'Awaiting my review')}
          <Button variant="ghost" onClick={() => setRefresh((n) => n + 1)}>
            Refresh
          </Button>
        </div>
      </div>
      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <p className="font-semibold">Tasks did not load.</p>
          <p className="mt-1 break-words">{error} Press Refresh to try again.</p>
        </div>
      )}
      {!showRows ? (
        !error && (
          <p role="status" className="text-sm text-surface-300">
            Loading tasks…
          </p>
        )
      ) : filtered.length === 0 ? (
        !error && (
          <PageEmpty
            title={emptyTitle}
            action={
              query ? (
                <Button variant="outline" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          >
            <p>{emptyText}</p>
          </PageEmpty>
        )
      ) : filter === 'active' ? (
        <div className="space-y-6">
          {LANE_ORDER.filter((lane) => lanes[lane].length > 0 || (lane === 'yours' && !candidate)).map((lane) => (
            <TaskList
              key={lane}
              id={`lane-${lane}`}
              title={LANE_TITLES[lane]}
              note={LANE_NOTES[lane]}
              countNote={lane === 'done' ? doneCountNote(lanes[lane]) : null}
              tasks={lanes[lane]}
              routes={routes}
              emptyText="Nothing is waiting on you in the tasks shown here."
            />
          ))}
        </div>
      ) : (
        <TaskList
          id={awaitingReview ? 'plans-to-sign-off' : 'archived-tasks'}
          title={awaitingReview ? 'Plans waiting for your sign-off' : 'Archived'}
          note={awaitingReview ? 'Saved plans where you are the assigned mentor and the plan is pending review.' : null}
          tasks={filtered}
          routes={routes}
        />
      )}
      {more && showRows && (
        <Button variant="outline" loading={loadingMore} onClick={() => void loadMore()}>
          Load more tasks
        </Button>
      )}
    </div>
  );
}

export function NewTaskPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [registry, setRegistry] = useState<Registry | null>(null);
  const [value, setValue] = useState<TaskInput>({
    title: '',
    description: '',
    owner: user?.full_name || 'Sandbox builder',
    module_ids: [],
    due_date: null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    tasksApi
      .registry()
      .then((r) => {
        if (live) {
          setRegistry(r);
          setError('');
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [reload]);
  if (user?.role === 'candidate')
    return (
      <p className="text-base text-surface-200">
        Your mentor creates and assigns tasks.{' '}
        <Link to="/tasks" className="font-medium text-brand-300 underline">
          View assigned tasks
        </Link>
      </p>
    );
  return (
    <div className="max-w-3xl space-y-6">
      <Link className="text-sm font-medium text-brand-300 hover:underline" to="/tasks">
        All tasks
      </Link>
      <header className="space-y-1.5">
        <h2 className="text-xl font-semibold text-white">Start with a clear brief.</h2>
        <p className="max-w-prose text-base text-surface-300">
          Save your task first. Guidance and review follow in the workspace.
        </p>
      </header>
      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <span className="break-words">{error}</span>{' '}
          {!registry && (
            <button type="button" className="font-semibold underline" onClick={() => setReload((n) => n + 1)}>
              Retry module registry
            </button>
          )}
        </div>
      )}
      {registry ? (
        <form
          className="space-y-6 rounded-lg border border-surface-800 bg-surface-900 p-5 sm:p-7"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!value.module_ids.length) {
              setError('Select at least one module context.');
              return;
            }
            setBusy(true);
            setError('');
            try {
              const task = await tasksApi.create(value);
              navigate(`/tasks/${task.id}`);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <TaskFields value={value} onChange={setValue} registry={registry} disabled={busy} />
          <div className="flex flex-wrap items-center gap-3 border-t border-surface-800 pt-5">
            <Button size="lg" loading={busy} type="submit">
              Create task
            </Button>
            <span className="text-sm text-surface-400">Saved as a draft for human review.</span>
          </div>
        </form>
      ) : (
        !error && (
          <p role="status" className="text-sm text-surface-300">
            Loading module registry…
          </p>
        )
      )}
    </div>
  );
}
