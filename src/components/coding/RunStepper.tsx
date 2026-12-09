import { HolderMarker, holderText, type Holder, type StationState } from '../route';
import { focusStage, type Stage, type StageState, type StageView } from './runStages';

/** Who acts at a waiting stage: the reviewer at Review, the run owner everywhere else. */
export interface StageHolders { owner?: Holder | null; reviewer?: Holder | null }
export const stageHolder = (stage: Stage, holders?: StageHolders): Holder | null =>
  (stage === 'Review' ? holders?.reviewer : holders?.owner) ?? null;

// The task route's markers: recorded stages recede in ink-grey, Builder's own work spins (only
// while it runs, motion-safe), a stop is rose, and a waiting stage shows whose hands it is in.
const MARKER: Record<StageState, StationState> = {
  done: 'stamped', current: 'machine', waiting: 'their-turn', error: 'correction', upcoming: 'open',
};
const NAME_TONE: Record<StageState, string> = {
  done: 'text-surface-300',
  current: 'text-surface-100',
  waiting: 'text-white',
  error: 'text-rose-300',
  upcoming: 'text-surface-400',
};
const spoken: Record<StageState, string> = {
  done: 'recorded', current: 'in progress', waiting: 'needs action', error: 'stopped', upcoming: 'not reached',
};

/** The state in words, naming the holder of a waiting stage ("your turn", "waiting for Priya Rao (reviewer)"). */
function stateWords(view: StageView, holder: Holder | null): string {
  if (view.state !== 'waiting') return spoken[view.state];
  if (holder?.you) return 'your turn';
  return holder ? `waiting for ${holderText(holder)}` : spoken.waiting;
}

/**
 * Run progress derived from the actual backend status and recorded evidence, in the same marker
 * language as the task route. Stage numbers come from a CSS counter, so each stage's text still
 * starts with its name. The stages wrap onto further rows instead of scrolling, so every stage
 * stays visible at any width; the list is `relative` so its screen-reader-only text is positioned
 * inside it and can never widen the page. The note is shown on the stage that needs attention
 * (or the final stage once accepted). The connector is solid up to that stage and dashed after it.
 */
export function RunStepper({ views, holders }: { views: StageView[]; holders?: StageHolders }) {
  const focus = focusStage(views);
  const noted = focus || [...views].reverse().find(view => view.state === 'done' && view.note);
  const lastDone = views.reduce((last, view, index) => (view.state === 'done' ? index : last), -1);
  const reached = focus ? views.indexOf(focus) : lastDone;
  return <ol aria-label="Run progress" className="relative flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-2 text-sm [counter-reset:stage]">
    {views.map((view, index) => {
      const current = view === focus;
      const holder = view.state === 'waiting' ? stageHolder(view.stage, holders) : null;
      const marker: StationState = view.state === 'waiting' ? (holder?.you ? 'your-turn' : 'their-turn') : MARKER[view.state];
      // The marker and connector follow the name in the DOM (shown before and after it), so the
      // stage's text content starts with its name.
      return <li key={view.stage} aria-current={current ? 'step' : undefined} className="flex min-w-0 max-w-full items-center gap-1.5 [counter-increment:stage]">
        <span className={`order-2 inline-flex min-w-0 max-w-full flex-wrap items-baseline gap-x-1 ${NAME_TONE[view.state]} ${current ? 'font-semibold' : 'font-medium'}`}>
          <span className="before:mr-1 before:font-normal before:tabular-nums before:text-surface-400 before:content-[counter(stage)]">{view.stage}</span>
          {view === noted && view.note && <span className="min-w-0 break-words font-normal">· {view.note}</span>}
          <span className="sr-only">({stateWords(view, holder)}{view !== noted && view.note ? `: ${view.note}` : ''})</span>
        </span>
        <HolderMarker state={marker} initials={holder?.initials} size="sm" className="order-1" />
        {index < views.length - 1 && <span aria-hidden="true"
          className={`order-3 w-3 border-t-2 sm:w-5 ${index < reached ? 'border-solid border-surface-500' : 'border-dashed border-surface-700'}`} />}
      </li>;
    })}
  </ol>;
}
