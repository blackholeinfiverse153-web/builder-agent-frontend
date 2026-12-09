import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderGit2,
  Plus,
  Search,
  Filter,
  Trash2,
  FileCode,
  Calendar,
  ArrowRight,
  Loader2,
  AlertCircle,
  ListChecks,
} from 'lucide-react';
import { useProjects } from '../hooks/useProjects';
import { tasksApi } from '../services/tasks';
import type { BuilderTask } from '../types/tasks';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';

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
      <p className="text-sm font-medium text-surface-300 flex items-center gap-1.5">
        <ListChecks className="w-4 h-4 text-brand-400" />
        {state.tasks.length} linked task{state.tasks.length === 1 ? '' : 's'}
      </p>
      <ul className="mt-2 space-y-1.5">
        {state.tasks.slice(0, SHOWN_TASKS).map((task) => (
          <li key={task.id} className="flex items-center justify-between gap-3 text-sm">
            <Link
              to={`/tasks/${encodeURIComponent(task.id)}`}
              className="min-w-0 truncate text-brand-300 hover:underline"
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

export const ProjectsPage: React.FC = () => {
  const { projects, deleteProject, setActiveProjectId, loading, error } = useProjects();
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

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this project and all its files?')) {
      return;
    }
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteProject(id);
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete project');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredProjects = projects.filter((project) => {
    const matchesSearch =
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (project.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLanguage =
      selectedLanguage === 'all' || project.language === selectedLanguage;
    return matchesSearch && matchesLanguage;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-brand-400" />
            Software Projects
          </h1>
          <p className="text-sm text-surface-400 mt-1">
            Manage your agent-generated software projects and workspaces.
          </p>
        </div>
        <Link to="/projects/new">
          <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
            Create New Project
          </Button>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      {(error || actionError) && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{actionError || error}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-surface-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search projects by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-surface-900 border border-surface-800 rounded-lg pl-9 pr-4 py-2 text-sm text-surface-100 placeholder:text-surface-400 focus:outline-none focus:border-brand-500 transition-colors"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-surface-400 shrink-0" />
          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="bg-surface-900 border border-surface-800 rounded-lg px-3 py-2 text-sm text-surface-200 focus:outline-none focus:border-brand-500"
          >
            <option value="all">All Languages</option>
            <option value="python">Python</option>
            <option value="typescript">TypeScript</option>
            <option value="javascript">JavaScript</option>
            <option value="go">Go</option>
            <option value="rust">Rust</option>
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center font-mono text-sm text-surface-400 gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-brand-400" />
          <p>Loading projects from backend database...</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={<FolderGit2 className="w-6 h-6" />}
          title={projects.length === 0 ? 'No projects initialized yet' : 'No matching projects found'}
          description={
            projects.length === 0
              ? 'Get started by creating your first software project.'
              : 'Try clearing your search query or language filter.'
          }
          actionLabel={projects.length === 0 ? 'Create New Project' : undefined}
          onAction={projects.length === 0 ? () => { window.location.href = '#/projects/new'; } : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <Card
              key={project.id}
              title={project.name}
              subtitle={`${project.language} • ${project.framework}`}
              icon={<FileCode className="w-4 h-4 text-brand-400" />}
              headerAction={
                <button
                  onClick={() => handleDelete(project.id)}
                  disabled={deletingId === project.id}
                  className="p-1 rounded text-surface-500 hover:text-rose-400 hover:bg-surface-800 transition-colors disabled:opacity-50"
                  title="Delete project"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              }
              footer={
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono text-surface-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(project.created_at || (project as any).createdAt || Date.now()).toLocaleDateString()}
                  </span>
                  <Link
                    to="/workspace"
                    onClick={() => setActiveProjectId(project.id)}
                    className="text-brand-400 hover:text-brand-300 font-medium text-sm flex items-center gap-1"
                  >
                    Open Workspace <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              }
            >
              <p className="text-sm text-surface-400 line-clamp-2 leading-relaxed min-h-[46px]">
                {project.description || 'No project description.'}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="brand">{project.language}</Badge>
                <Badge variant="cyan">{project.framework}</Badge>
                <Badge variant="neutral">{project.status}</Badge>
              </div>
              <LinkedTasks state={linked[project.id]} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
