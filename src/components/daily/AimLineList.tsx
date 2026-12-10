import { CopyButton } from '../common/CopyButton';
import { ledgerStateText } from './aimMerge';
import type { DailyTaskView } from '../../types/daily';

/**
 * Today's AIM lines, one per task worked today, with Builder's ledger state ("Posted to Niyantran",
 * "Drafted, not posted" …) and a copy button. Read-only: posting goes through the preview dialog.
 */
export function AimLineList({ tasks, onCopied }: { tasks: DailyTaskView[]; onCopied?: (task: DailyTaskView) => void }) {
  if (!tasks.length) return null;
  return (
    <ul className="divide-y divide-surface-800 rounded-lg border border-surface-800 bg-surface-900" aria-label="AIM lines for today">
      {tasks.map((task) => (
        <li key={task.task_id} data-aim-task={task.task_id} className="space-y-1.5 px-4 py-3 sm:px-5">
          <p className="break-words text-sm font-semibold text-white">{task.title}</p>
          {task.aim_line ? (
            <>
              <p className="break-words text-sm text-surface-100">{task.aim_line.text}</p>
              <p className="text-sm text-surface-400" data-testid="aim-line-state">
                {ledgerStateText(task.aim_line.state)}
              </p>
              <CopyButton label="Copy line" text={task.aim_line.text} onCopied={() => onCopied?.(task)} />
            </>
          ) : (
            <p className="text-sm text-surface-400">No AIM line was drafted for this task today.</p>
          )}
        </li>
      ))}
    </ul>
  );
}
