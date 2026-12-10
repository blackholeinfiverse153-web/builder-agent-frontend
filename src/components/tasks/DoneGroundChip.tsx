import type { BuilderTask } from '../../types/tasks';
import { chipTone, statusChipClass } from '../coding/ui';
import { whenText } from './format';
import { doneChip } from './doneGround';

type DoneTask = Pick<BuilderTask, 'status'> & Partial<Pick<BuilderTask, 'done_ground' | 'done_completion_origin' | 'done_reason' | 'done_recorded_at'>>;

/**
 * Why a done task is done, as a chip (task page and task rows). Only "Done (verified run)" backed
 * by an actual container run is green; "Done — not verified by Builder" is amber and never green.
 * Renders nothing for a task that is not done.
 */
export function DoneGroundChip({ task, className = '' }: { task: DoneTask; className?: string }) {
  const chip = doneChip(task);
  if (!chip) return null;
  return <span data-testid="done-ground-chip" data-ground={task.done_ground ?? 'none'} data-tone={chip.tone}
    className={`${statusChipClass} ${chipTone[chip.tone]} ${className}`.trim()}>{chip.text}</span>;
}

/** The task page's record of the done ground: the chip, the recorded reason and when it was recorded. */
export function DoneGroundRecord({ task }: { task: DoneTask }) {
  if (!doneChip(task)) return null;
  return <div data-testid="done-ground-record" className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
    <DoneGroundChip task={task} />
    {task.done_reason && <p className="min-w-0 max-w-prose break-words text-surface-200">
      <span className="text-surface-400">Reason: </span>{task.done_reason}
    </p>}
    {task.done_recorded_at && <p className="text-surface-400">Recorded {whenText(task.done_recorded_at)}</p>}
  </div>;
}
