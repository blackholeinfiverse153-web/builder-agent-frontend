import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { useProjects } from '../hooks/useProjects';
import { tasksApi } from '../services/tasks';
import type { BuilderTask } from '../types/tasks';
import type { Project } from '../types';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ButtonLink } from '../components/common/ButtonLink';
import { FIELD_CLASS } from '../components/common/fieldStyles';
import { PageEmpty } from '../components/dashboard/PageEmpty';
import { serverTime } from '../components/route';
import { stackText } from '../components/dashboard/work';

export type LinkedTasksState =
  | { status: 'loading' }
  | { status: 'ready'; tasks: BuilderTask[] }
  | { status: 'error'; error: string };

const SHOWN_TASKS = 3;

/** Tasks delivered in one project (GET /projects/{id}/tasks), as text and task links. */
export function LinkedTasks({ state }: { state?: LinkedTasksState }) {
  if (!state || state.status === 'loading')
    return <p className="mt-3 text-sm text-surface-400">Checking linked tasks…</p>;
  if (state.status === 'error')
    return <p className="mt-3 text-sm text-rose-300">Linked tasks unavailable: {state.error}</p>;
  if (state.tasks.length === 0)
    return <p className="mt-3 text-sm text-surface-400">No linked tasks yet.</p>;
  const hidden = state.tasks.length - SHOWN_TASKS;
  return (
    <div className="mt-3 border-t border-surface-800 pt-3" data-testid="linked-tasks">
      <p className="text-sm font-medium text-surface-300">
        {state.tasks.length} linked task{state.tasks.length === 1 ? '' : 's'}
      </p>
      <ul className="mt-2 space-y-1.5">
        {state.tasks.slice(0, SHOWN_TASKS).map((task) => (
          <li key={task.id} className="flex items-baseline justify-between gap-3 text-sm">
            <Link
              to={`/tasks/${encodeURIComponent(task.id)}`}
              className="min-w-0 truncate font-medium text-brand-300 hover:underline"
            >
              {task.title}
            </Link>
            <span className="shrink-0 text-surface-400">
              {task.archived ? 'archived' : task.review_status.split('_').join(' ')}
            </span>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="mt-1 text-sm text-surface-400">+{hidden} more</p>}
    </div>
  );
}

/** "Created 9 Dec 2026" in the viewer's locale; server times are UTC. */
const createdText = (project: Project) => {
  const date = serverTime(project.created_at);
  return date ? `Created ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : null;
};

/** Only states that say something: a proposal being generated, or an archived project. */
const STATUS_TEXT: Partial<Record<Project['status'], string>> = {
  generating: 'A proposal is being generated',
  archived: 'Archived',
};

export const ProjectsPage: React.FC = () => {
  const { projects, deleteProject, setActiveProjectId, loading, error, refetchProjects } = useProjects();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [linked, setLinked] = useState<Record<string, LinkedTasksState>>({});
  const projectIds = projects.map((p) => p.id).join('\n');

  // Linked tasks per project; one failed lookup only affects its own card.
  useEffect(() => {
    let cancelled = false;
    const ids = projectIds ? projectIds.split('\n') : [];
    setLinked((current) =>
      Object.fromEntries(ids.map((id) => [id, current[id] ?? { status: 'loading' }])),
    );
    for (const id of ids)
      tasksApi.projectTasks(id).then(
        (tasks) => {
          if (!cancelled)
            setLinked((current) => ({ ...current, [id]: { status: 'ready', tasks } }));
        },
        (err: unknown) => {
          if (!cancelled)
            setLinked((current) => ({
              ...current,
              [id]: {
                status: 'error',
                error: err instanceof Error ? err.message : 'Request failed',
              },
            }));
        },
      );
    return () => {
      cancelled = true;
    };
  }, [projectIds]);

  const handleDelete = async (project: Project) => {
    if (!window.confirm(`Delete “${project.name}” and all its files? This cannot be undone.`)) {
      return;
    }
    setDeletingId(project.id);
    setActionError(null);
    try {
      await deleteProject(project.id);
    } catch (err: any) {
      setActionError(err.message || 'The server did not confirm the deletion.');
    } finally {
      setDeletingId(null);
    }
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredProjects = projects.filter((project) => {
    const matchesSearch =
      project.name.toLowerCase().includes(query) ||
      (project.description || '').toLowerCase().includes(query);
    const matchesLanguage = selectedLanguage === 'all' || project.language === selectedLanguage;
    return matchesSearch && matchesLanguage;
  });

  return (
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-xl font-semibold text-white">Software Projects</h2>
          <p className="max-w-prose text-base text-surface-300">
            Projects hold the files a task is delivered in. Open one in Builder Workspace to review proposed
            changes to its files.
          </p>
        </div>
        <ButtonLink to="/projects/new" icon={<Plus aria-hidden="true" className="h-4 w-4" />}>
          Create New Project
        </ButtonLink>
      </header>

      {actionError && (
        <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          The project was not deleted: {actionError}
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          <span className="min-w-0 break-words">Projects did not load: {error}</span>
          {refetchProjects && (
            <Button variant="outline" size="sm" onClick={() => void refetchProjects()}>
              Try again
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 sm:flex-1">
          <span className="sr-only">Search projects</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400"
          />
          <input
            type="search"
            placeholder="Search by name or description"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${FIELD_CLASS} py-2 pl-9`}
          />
        </label>
        <label className="sm:w-48">
          <span className="sr-only">Language</span>
          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className={`${FIELD_CLASS} py-2`}
          >
            <option value="all">All languages</option>
            <option value="python">Python</option>
            <option value="typescript">TypeScript</option>
            <option value="javascript">JavaScript</option>
            <option value="go">Go</option>
            <option value="rust">Rust</option>
          </select>
        </label>
      </div>

      {loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-surface-300">
          <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
          Loading projects…
        </p>
      ) : filteredProjects.length === 0 ? (
        projects.length === 0 ? (
          <PageEmpty
            title="No projects yet"
            action={
              <ButtonLink to="/projects/new" variant="outline">
                Create New Project
              </ButtonLink>
            }
          >
            <p>
              A project holds the files a task is delivered in. Create one here, or from a task’s Delivery project
              panel.
            </p>
          </PageEmpty>
        ) : (
          <PageEmpty
            title="No matching projects"
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLanguage('all');
                }}
              >
                Clear search and language
              </Button>
            }
          >
            <p>None of your {projects.length} projects matches this search and language.</p>
          </PageEmpty>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const deleting = deletingId === project.id;
            const created = createdText(project);
            return (
              <Card
                key={project.id}
                title={project.name}
                subtitle={stackText(project)}
                headerAction={
                  <button
                    type="button"
                    onClick={() => void handleDelete(project)}
                    disabled={deleting}
                    aria-busy={deleting || undefined}
                    className="rounded-md p-1.5 text-surface-400 transition-colors hover:bg-surface-800 hover:text-rose-300 disabled:cursor-wait"
                    title="Delete project"
                    aria-label={deleting ? `Deleting ${project.name}…` : `Delete project ${project.name}`}
                  >
                    {deleting ? (
                      <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
                    ) : (
                      <Trash2 aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                }
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    {created && <span>{created}</span>}
                    <Link
                      to="/workspace"
                      onClick={() => setActiveProjectId(project.id)}
                      className="font-medium text-brand-300 hover:underline"
                    >
                      Open in Builder Workspace<span className="sr-only">: {project.name}</span>
                    </Link>
                  </div>
                }
              >
                <p className={`line-clamp-2 text-sm ${project.description ? 'text-surface-300' : 'text-surface-400'}`}>
                  {project.description || 'No description.'}
                </p>
                {STATUS_TEXT[project.status] && <p className="mt-2 text-sm text-surface-400">{STATUS_TEXT[project.status]}</p>}
                <LinkedTasks state={linked[project.id]} />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
