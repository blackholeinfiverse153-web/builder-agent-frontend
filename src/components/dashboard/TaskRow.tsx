import { Link } from 'react-router-dom';
import type { BuilderTask } from '../../types/tasks';
import { RouteRail, type TaskRoute } from '../route';
import { DoneGroundChip } from '../tasks/DoneGroundChip';
import { dueText, rowLine, type LineTone } from './work';

/** Register ink only when the step is the viewer's; everyone else's turn stays in ink-grey. */
const LINE_TONE: Record<LineTone, string> = {
  yours: 'font-semibold text-brand-300',
  theirs: 'text-surface-200',
  quiet: 'text-surface-300',
};

/**
 * One task in a list. The whole row is a single link (one tab stop, nothing interactive inside):
 * the title and due date; with a route, seven dots for where the task stands and one line for
 * whose turn it is; then the task status and plan review status as labelled facts and the SETU
 * PMC / Niyantran task ID when one is recorded.
 */
export function TaskRow({ task, route }: { task: BuilderTask; route?: TaskRoute | null }) {
  // A task marked done or archived waits on nobody: taskRoute settles it, so its dots never show a turn.
  const line = route ? rowLine(task, route) : null;
  return (
    <Link
      to={`/tasks/${encodeURIComponent(task.id)}`}
      className="block px-4 py-3.5 transition-colors hover:bg-surface-800/50 focus-visible:-outline-offset-2 sm:px-5"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span className="min-w-0 break-words text-base font-semibold text-white">{task.title}</span>
        <span className="shrink-0 text-sm text-surface-400">{dueText(task.due_date)}</span>
      </span>
      {route && line && (
        <span className="mt-1.5 flex items-start gap-3">
          <RouteRail route={route} variant="dots" className="mt-1 shrink-0" />
          <span className={`min-w-0 text-sm ${LINE_TONE[line.tone]}`}>{line.text}</span>
        </span>
      )}
      <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-surface-400">
        <span>Status: {task.status.split('_').join(' ')}</span>
        {/* Why a done task is done; only a verified container run is green, "not verified" is amber. */}
        <DoneGroundChip task={task} />
        <span>Plan: {task.review_status.split('_').join(' ')}</span>
        {task.external_ref && (
          <span className="min-w-0 break-words">
            SETU PMC / Niyantran task ID:{' '}
            <span className="font-mono text-surface-200 break-all">{task.external_ref}</span>
          </span>
        )}
      </span>
    </Link>
  );
}
