import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { TaskFields, inputClass } from '../components/tasks/TaskFields';
import { tasksApi } from '../services/tasks';
import type { BuilderTask, Registry, TaskInput } from '../types/tasks';

export function TasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<BuilderTask[]>([]);
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const epoch = useRef(0);
  useEffect(() => {
    const token = ++epoch.current;
    setLoading(true);
    setError('');
    setTasks([]);
    tasksApi
      .list(archived)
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
  }, [archived, refresh]);
  const filtered = tasks.filter((t) =>
    `${t.title} ${t.owner} ${t.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-700 dark:text-brand-300 mb-2">
            FOUNDATION WORKSPACE
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            Make the work reviewable.
          </h1>
          <p className="text-base text-ink-muted mt-3 max-w-2xl">
            Bring a task, establish its context, and shape a plan you can review, save and hand
            over.
          </p>
        </div>
        {user?.role !== 'candidate' && (
          <Link to="/tasks/new">
            <Button size="lg" icon={<Plus className="w-4 h-4" />}>
              New task
            </Button>
          </Link>
        )}
      </header>
      <div className="grid sm:grid-cols-3 gap-3">
        {[
          'Define scope and module context',
          'Review the seven-section plan',
          'Record evidence and hand over',
        ].map((text) => (
          <div
            key={text}
            className="border border-line bg-panel rounded-xl p-4 text-sm text-ink-secondary shadow-sm"
          >
            {text}
          </div>
        ))}
      </div>
      {user?.role === 'candidate' && (
        <p className="p-4 border border-brand-300 dark:border-brand-500/40 bg-brand-50/70 dark:bg-brand-600/10 rounded-xl text-brand-800 dark:text-brand-200">
          Supervised testing: your assigned tasks appear here. Your mentor manages task scope and
          reviews your submissions.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex-1 min-w-[180px] relative">
          <span className="sr-only">Search tasks</span>
          <Search className="absolute left-3 top-3 w-5 h-5 text-ink-muted" />
          <input
            className={inputClass + ' pl-10'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search loaded tasks"
          />
        </label>
        <Button variant={!archived ? 'primary' : 'secondary'} onClick={() => setArchived(false)}>
          Active
        </Button>
        <Button variant={archived ? 'primary' : 'secondary'} onClick={() => setArchived(true)}>
          Archived
        </Button>
        <Button variant="outline" onClick={() => setRefresh((n) => n + 1)}>
          Refresh
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className="text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-4"
        >
          {error}
        </p>
      )}
      {loading ? (
        <p role="status" className="text-ink-muted">Loading tasks…</p>
      ) : !error && filtered.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-line-strong bg-panel rounded-xl">
          <ClipboardList className="mx-auto w-9 h-9 text-brand-600 dark:text-brand-300 mb-4" />
          <h2 className="text-xl font-medium text-ink">
            {search
              ? 'No matching tasks'
              : archived
                ? 'No archived tasks'
                : 'Your next task starts here'}
          </h2>
          <p className="text-ink-muted mt-2">
            {user?.role === 'candidate'
              ? 'An approved mentor must assign a task to your account.'
              : 'Create a brief with a clear outcome and relevant module context.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((task) => (
            <Link
              key={task.id}
              to={`/tasks/${task.id}`}
              className="rounded-xl border border-line bg-panel p-5 hover:border-brand-500 focus-visible:outline focus-visible:outline-brand-400 shadow-sm transition-colors"
            >
              <div className="flex flex-wrap gap-2 text-sm mb-4">
                <span className="rounded-md px-2 py-1 bg-elevated text-ink-secondary border border-line">
                  {task.status.split('_').join(' ')}
                </span>
                <span
                  className={`rounded-md px-2 py-1 ${
                    task.review_status === 'approved'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:border-transparent dark:bg-emerald-900/40 dark:text-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 dark:border-transparent dark:bg-amber-900/30 dark:text-amber-200'
                  }`}
                >
                  {task.review_status.split('_').join(' ')}
                </span>
              </div>
              <h2 className="text-xl font-medium text-ink break-words">{task.title}</h2>
              <p className="text-base text-ink-muted mt-2 line-clamp-2 break-words">
                {task.description}
              </p>
              <div className="text-sm text-ink-muted mt-5 flex flex-wrap justify-between gap-2">
                <span>{task.owner}</span>
                <span>{task.due_date ? `Due ${task.due_date}` : 'No due date'}</span>
              </div>
            </Link>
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
              const data = await tasksApi.list(archived, tasks.length);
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
      <Link className="text-sm text-brand-700 dark:text-brand-300 hover:underline" to="/tasks">
        All tasks
      </Link>
      <header>
        <h1 className="text-3xl font-semibold text-ink">Start with a clear brief.</h1>
        <p className="text-ink-muted mt-2">
          Save your task first. Guidance and review follow in the workspace.
        </p>
      </header>
      {error && (
        <p
          role="alert"
          className="p-4 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-200"
        >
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
          className="rounded-xl border border-line bg-panel p-5 sm:p-7 space-y-6 shadow-sm"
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
            <span className="text-sm text-ink-muted">Saved as a draft for human review.</span>
          </div>
        </form>
      ) : (
        !error && <p role="status" className="text-ink-muted">Loading module registry…</p>
      )}
    </div>
  );
}
