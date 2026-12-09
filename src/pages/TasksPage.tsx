import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { ImportFromNiyantran } from '../components/niyantran/ImportFromNiyantran';
import { TaskFields, inputClass } from '../components/tasks/TaskFields';
import { tasksApi } from '../services/tasks';
import type { BuilderTask, Registry, TaskInput } from '../types/tasks';

/** Active, archived, or the mentor's queue of saved plans waiting for their review. */
export type TaskFilter = 'active' | 'archived' | 'review';

/** What "Search loaded tasks" matches, including the SETU PMC / Niyantran task ID. */
export const taskSearchText = (task: BuilderTask) =>
  `${task.title} ${task.owner} ${task.description} ${task.external_ref || ''}`.toLowerCase();

/** One task in the list: labelled status badges, brief summary and PMC reference. */
export function TaskCard({ task }: { task: BuilderTask }) {
  return (
    <Link
      to={`/tasks/${task.id}`}
      className="rounded-xl border border-surface-800 bg-surface-900/50 p-5 hover:border-brand-500 focus-visible:outline focus-visible:outline-brand-400 transition-colors"
    >
      <div className="flex flex-wrap gap-2 text-sm mb-4">
        <span className="rounded-md px-2 py-1 bg-surface-800 text-surface-200">
          Status: {task.status.split('_').join(' ')}
        </span>
        <span
          className={`rounded-md px-2 py-1 ${task.review_status === 'approved' ? 'bg-emerald-900/40 text-emerald-200' : 'bg-amber-900/30 text-amber-200'}`}
        >
          Plan: {task.review_status.split('_').join(' ')}
        </span>
      </div>
      <h2 className="text-xl font-medium text-white break-words">{task.title}</h2>
      <p className="text-base text-surface-400 mt-2 line-clamp-2 break-words">
        {task.description}
      </p>
      <div className="text-sm text-surface-400 mt-5 flex flex-wrap justify-between gap-2">
        <span>{task.owner}</span>
        <span>{task.due_date ? `Due ${task.due_date}` : 'No due date'}</span>
      </div>
      {task.external_ref && (
        <p className="text-sm text-surface-400 mt-2 break-words">
          SETU PMC / Niyantran task ID:{' '}
          <span className="font-mono text-surface-200 break-all">{task.external_ref}</span>
        </p>
      )}
    </Link>
  );
}

export function TasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<BuilderTask[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('active');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const epoch = useRef(0);
  const archived = filter === 'archived';
  const awaitingReview = filter === 'review';
  useEffect(() => {
    const token = ++epoch.current;
    setLoading(true);
    setError('');
    setTasks([]);
    tasksApi
      .list(archived, 0, awaitingReview)
      .then((data) => {
        if (epoch.current !== token) return;
        setTasks(data);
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
  const filtered = tasks.filter((t) => taskSearchText(t).includes(search.toLowerCase()));
  const filterButton = (value: TaskFilter, label: string) => (
    <Button
      variant={filter === value ? 'primary' : 'secondary'}
      aria-pressed={filter === value}
      onClick={() => setFilter(value)}
    >
      {label}
    </Button>
  );
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-300 mb-2">FOUNDATION WORKSPACE</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Make the work reviewable.
          </h1>
          <p className="text-base text-surface-400 mt-3 max-w-2xl">
            Bring a task, establish its context, and shape a plan you can review, save and hand
            over.
          </p>
        </div>
        {user?.role !== 'candidate' && (
          <div className="flex flex-wrap items-center gap-3">
            {/* Shown only while the operator has the local Niyantran integration on. */}
            <ImportFromNiyantran />
            <Link to="/tasks/new">
              <Button size="lg" icon={<Plus className="w-4 h-4" />}>
                New task
              </Button>
            </Link>
          </div>
        )}
      </header>
      {/* Guidance cards take a phone's first screen, so they start at the small breakpoint. */}
      <div data-testid="task-guide" className="hidden sm:grid sm:grid-cols-3 gap-3">
        {[
          'Define scope and module context',
          'Review the seven-section plan',
          'Record evidence and hand over',
        ].map((text) => (
          <div
            key={text}
            className="border border-surface-800 bg-surface-900/60 rounded-xl p-4 text-sm text-surface-300"
          >
            {text}
          </div>
        ))}
      </div>
      {user?.role === 'candidate' && (
        <p className="p-4 border border-brand-500/40 rounded-xl text-brand-200">
          Supervised testing: your assigned tasks appear here. Your mentor manages task scope and
          reviews your submissions.
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="relative min-w-0 sm:flex-1 sm:min-w-[180px]">
          <span className="sr-only">Search tasks</span>
          <Search className="absolute left-3 top-3 w-5 h-5 text-surface-400" />
          <input
            className={inputClass + ' pl-10'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search loaded tasks"
          />
        </label>
        {/* On phones the filters get their own full-width rows instead of wrapping unevenly. */}
        <div
          role="group"
          aria-label="Task filters"
          data-testid="task-filters"
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3"
        >
          {filterButton('active', 'Active')}
          {filterButton('archived', 'Archived')}
          {user?.role !== 'candidate' && filterButton('review', 'Awaiting my review')}
          <Button variant="outline" onClick={() => setRefresh((n) => n + 1)}>
            Refresh
          </Button>
        </div>
      </div>
      {awaitingReview && (
        <p className="text-sm text-surface-400">
          Saved plans where you are the assigned mentor and the plan is pending review.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="text-rose-200 bg-rose-950/30 border border-rose-800 rounded-xl p-4"
        >
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading tasks…</p>
      ) : !error && filtered.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-surface-700 rounded-xl">
          <ClipboardList className="mx-auto w-9 h-9 text-brand-300 mb-4" />
          <h2 className="text-xl font-medium">
            {search
              ? 'No matching tasks'
              : archived
                ? 'No archived tasks'
                : awaitingReview
                  ? 'Nothing is waiting for your review'
                  : 'Your next task starts here'}
          </h2>
          <p className="text-surface-400 mt-2">
            {awaitingReview
              ? 'A task appears here when you are its mentor and its saved plan needs review.'
              : user?.role === 'candidate'
                ? 'An approved mentor must assign a task to your account.'
                : 'Create a brief with a clear outcome and relevant module context.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
      {more && (
        <Button
          variant="outline"
          disabled={loading}
          onClick={async () => {
            const token = epoch.current;
            setLoading(true);
            try {
              const data = await tasksApi.list(archived, tasks.length, awaitingReview);
              if (token === epoch.current) {
                setTasks((old) => [...old, ...data]);
                setMore(data.length === 50);
              }
            } catch (e) {
              if (token === epoch.current) setError((e as Error).message);
            } finally {
              if (token === epoch.current) setLoading(false);
            }
          }}
        >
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
      <p>
        Your mentor creates and assigns tasks.{' '}
        <Link to="/tasks" className="text-brand-300 underline">
          View assigned tasks
        </Link>
      </p>
    );
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link className="text-sm text-brand-300 hover:underline" to="/tasks">
        All tasks
      </Link>
      <header>
        <h1 className="text-3xl font-semibold">Start with a clear brief.</h1>
        <p className="text-surface-400 mt-2">
          Save your task first. Guidance and review follow in the workspace.
        </p>
      </header>
      {error && (
        <p role="alert" className="p-4 rounded-lg border border-rose-800 text-rose-200">
          {error}{' '}
          {!registry && (
            <button className="underline" onClick={() => setReload((n) => n + 1)}>
              Retry module registry
            </button>
          )}
        </p>
      )}
      {registry ? (
        <form
          className="rounded-xl border border-surface-800 bg-surface-900/40 p-5 sm:p-7 space-y-6"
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
          <div className="flex gap-3 items-center">
            <Button size="lg" loading={busy} type="submit">
              Create task
            </Button>
            <span className="text-sm text-surface-400">Saved as a draft for human review.</span>
          </div>
        </form>
      ) : (
        !error && <p role="status">Loading module registry…</p>
      )}
    </div>
  );
}
