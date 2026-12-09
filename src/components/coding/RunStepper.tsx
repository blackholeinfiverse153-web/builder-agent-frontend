import { Check, ChevronRight, CircleDashed, CircleDot, Hourglass, X } from 'lucide-react';
import { focusStage, type StageState, type StageView } from './runStages';

const tone: Record<StageState, string> = {
  done: 'border-emerald-800 bg-emerald-950/40 text-emerald-200',
  current: 'border-brand-500 bg-brand-950/50 text-brand-200',
  waiting: 'border-amber-700 bg-amber-950/40 text-amber-200',
  error: 'border-rose-700 bg-rose-950/40 text-rose-200',
  upcoming: 'border-surface-800 bg-transparent text-surface-400',
};
const spoken: Record<StageState, string> = {
  done: 'recorded', current: 'in progress', waiting: 'needs action', error: 'stopped', upcoming: 'not reached',
};
const Icon = ({ state }: { state: StageState }) => {
  const props = { className: 'h-4 w-4 shrink-0', 'aria-hidden': true } as const;
  if (state === 'done') return <Check {...props} />;
  if (state === 'error') return <X {...props} />;
  if (state === 'waiting') return <Hourglass {...props} />;
  if (state === 'current') return <CircleDot {...props} className="h-4 w-4 shrink-0 animate-pulse" />;
  return <CircleDashed {...props} />;
};

/**
 * Run progress derived from the actual backend status and recorded evidence.
 * The stages wrap onto further rows instead of scrolling, so every stage stays
 * visible at any width. The list is `relative` so its screen-reader-only text is
 * positioned inside it and can never widen the page. The note is shown on the
 * stage that needs attention (or the final stage once accepted).
 */
export function RunStepper({ views }: { views: StageView[] }) {
  const focus = focusStage(views);
  const noted = focus || [...views].reverse().find(view => view.state === 'done' && view.note);
  return <ol aria-label="Run progress" className="relative flex min-w-0 flex-wrap items-center gap-x-0.5 gap-y-2 text-sm">
    {views.map((view, index) => <li key={view.stage} aria-current={view === focus ? 'step' : undefined} className="flex min-w-0 max-w-full items-center gap-0.5">
      {index > 0 && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-surface-600" />}
      <span className={`inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5 rounded-full border px-2 py-0.5 ${tone[view.state]} ${view === focus ? 'font-semibold' : ''}`}>
        <Icon state={view.state} />
        <span>{view.stage}</span>
        {view === noted && view.note && <span className="min-w-0 break-words font-normal opacity-90">· {view.note}</span>}
        <span className="sr-only">({spoken[view.state]}{view !== noted && view.note ? `: ${view.note}` : ''})</span>
      </span>
    </li>)}
  </ol>;
}
