import type { CodingCompletion } from '../../types/coding';
import { completionChip, completionReasons, NOT_READY_NOTE, showsNotReadyNote } from './honesty';
import { chipTone, factLabelClass, statusChipClass } from './ui';

/**
 * Run header: Builder's completion status from runner evidence, as a chip. Only "Verified (real
 * container run)" is green; a test double's result says so and stays neutral. A failed or blocked
 * run on a repository that is not verification-ready also gets the note that the toolchain image,
 * not the code, may be the cause. Renders nothing when the server reports no completion.
 */
export function CompletionChip({ completion }: { completion?: CodingCompletion | null }) {
  const chip = completionChip(completion);
  if (!chip || !completion) return null;
  const reasons = completion.status === 'failed' || completion.status === 'blocked' ? completionReasons(completion) : [];
  return <div className="space-y-1 pt-1">
    <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className={factLabelClass}>Completion</span>
      <span data-testid="completion-chip" data-status={completion.status} data-tone={chip.tone} className={`${statusChipClass} ${chipTone[chip.tone]}`}>{chip.text}</span>
      {reasons.length > 0 && <span className="min-w-0 break-words text-surface-300">{reasons.join('; ')}</span>}
    </p>
    {showsNotReadyNote(completion) && <p data-testid="not-ready-note" role="note" className="max-w-prose text-surface-300">{NOT_READY_NOTE}</p>}
  </div>;
}
