import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../components/common/Button';
import { ButtonLink } from '../components/common/ButtonLink';
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../components/common/fieldStyles';
import { PageEmpty } from '../components/dashboard/PageEmpty';
import { serverTime } from '../components/route';
import { useProjects } from '../hooks/useProjects';
import { historyApi } from '../services/api';
import { ActivityHistoryRecord } from '../types';
import { filterActivityHistory } from '../utils/aiWorkflow';

/** The event filter: values are the server's action types; labels are plain words. */
const FILTERS: { value: string; label: string }[] = [
  { value: 'all', label: 'All events' },
  { value: 'project_created', label: 'Project created' },
  { value: 'file_created', label: 'File created' },
  { value: 'file_updated', label: 'File updated' },
  { value: 'prompt_submitted', label: 'Prompt submitted' },
  { value: 'ai_proposal_generated', label: 'AI proposal generated' },
  { value: 'ai_proposal_approved', label: 'AI proposal approved' },
  { value: 'ai_proposal_rejected', label: 'AI proposal rejected' },
];

/** "ai_proposal_generated" -> "AI proposal generated". */
export function eventTitle(action: string): string {
  const text = action
    .split('_')
    .filter(Boolean)
    .map((word) => (word === 'ai' ? 'AI' : word))
    .join(' ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Event';
}

/** "9 Dec 2026, 16:32" in the viewer's locale; the server writes UTC. */
export const eventTime = (value: string) =>
  serverTime(value)?.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) ?? value;

export const HistoryPage: React.FC = () => {
  const { activeProject, projects, setActiveProjectId } = useProjects();
  const [filterType, setFilterType] = useState('all');
  const [historyItems, setHistoryItems] = useState<ActivityHistoryRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!activeProject) {
      setHistoryItems([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    historyApi
      .list(activeProject.id)
      .then((data) => {
        if (!cancelled) setHistoryItems(data);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || 'The server did not answer.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProject?.id, reload]);

  const filtered = filterActivityHistory(historyItems, filterType);
  const filterLabel = FILTERS.find((item) => item.value === filterType)?.label ?? filterType;

  return (
    <div className="max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-xl font-semibold text-white">Project history</h2>
          <p className="max-w-prose text-base text-surface-300">
            Every prompt, proposal and file change in this project, newest first.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {projects.length > 0 && (
            <div>
              <label htmlFor="history-project" className={FIELD_LABEL_CLASS}>
                Project
              </label>
              <select
                id="history-project"
                value={activeProject?.id || ''}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className={`${FIELD_CLASS} mt-1.5 py-2`}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="history-filter" className={FIELD_LABEL_CLASS}>
              Show
            </label>
            <select
              id="history-filter"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className={`${FIELD_CLASS} mt-1.5 py-2`}
            >
              {FILTERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          <span className="min-w-0 break-words">History did not load: {error}</span>
          <Button variant="outline" size="sm" onClick={() => setReload((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}

      {loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-surface-300">
          <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
          Loading history…
        </p>
      ) : !activeProject ? (
        <PageEmpty
          title="No project selected"
          action={
            <ButtonLink to="/projects" variant="outline">
              Open Projects
            </ButtonLink>
          }
        >
          <p>History belongs to a project. Choose one above, or create one on the Projects page.</p>
        </PageEmpty>
      ) : error ? null : filtered.length === 0 ? (
        <PageEmpty
          title={filterType === 'all' ? 'Nothing recorded yet' : `No “${filterLabel}” events`}
          action={
            filterType === 'all' ? undefined : (
              <Button variant="outline" onClick={() => setFilterType('all')}>
                Show all events
              </Button>
            )
          }
        >
          <p>
            {filterType === 'all'
              ? `Prompts, proposals and file changes in ${activeProject.name} appear here as they happen.`
              : `${activeProject.name} has no events of this kind.`}
          </p>
        </PageEmpty>
      ) : (
        <ol
          aria-label={`History of ${activeProject.name}`}
          className="divide-y divide-surface-800 rounded-lg border border-surface-800 bg-surface-900"
        >
          {filtered.map((item) => (
            <li key={item.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto] sm:gap-6 sm:px-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{eventTitle(item.action_type)}</p>
                <p className="max-w-prose break-words text-sm text-surface-300">{item.description}</p>
              </div>
              <time dateTime={item.created_at} className="text-sm tabular-nums text-surface-400 sm:text-right">
                {eventTime(item.created_at)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
