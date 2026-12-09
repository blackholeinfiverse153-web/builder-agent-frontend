import type { ReactNode } from 'react';
import { HolderMarker } from './HolderMarker';
import type { StationState, Turn } from './turn';

export interface TurnBandProps {
  /** From taskRoute().turn, or built for a coding run or a Studio version. */
  turn: Pick<Turn, 'kind' | 'title' | 'line' | 'holder' | 'correction'>;
  /** The viewer's initials, for the your-turn marker when the holder has no recorded name. */
  viewerInitials?: string | null;
  /**
   * At most one jump button (a Button that calls jumpToStation; never a #fragment link and
   * never a repeat of a pinned action label), or the step's own controls on the Coding page.
   */
  actions?: ReactNode;
  /** Extra lines under the sentence, e.g. why a control is disabled or the stand-in label. */
  children?: ReactNode;
  headingLevel?: 2 | 3;
  /** Id prefix: the heading is `${id}-title`. */
  id?: string;
  className?: string;
}

/** The marker the band shows for a turn (null when nothing waits). */
export function turnMarker(turn: Pick<Turn, 'kind' | 'correction'>): StationState | null {
  switch (turn.kind) {
    case 'yours':
      return turn.correction ? 'correction' : 'your-turn';
    case 'theirs':
      return turn.correction ? 'correction' : 'their-turn';
    case 'machine':
      return 'machine';
    case 'outside':
      return 'outside';
    default:
      return null;
  }
}

/**
 * The turn band: one place that says whose hands the work is in and the one next step.
 * "Your turn" gets the register-ink tint; anyone else's turn stays a quiet sheet with their
 * initials. Not a live region: it changes only when the page reloads its records.
 */
export function TurnBand({ turn, viewerInitials, actions, children, headingLevel = 2, id = 'turn-band', className = '' }: TurnBandProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const yours = turn.kind === 'yours';
  const marker = turnMarker(turn);
  const initials = turn.holder?.initials ?? (yours ? (viewerInitials ?? null) : null);
  return (
    <section
      aria-labelledby={`${id}-title`}
      data-turn={turn.kind}
      className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:flex-wrap sm:items-start sm:p-5 ${
        yours ? 'border-brand-500/50 bg-brand-500/10' : 'border-surface-800 bg-surface-900'
      } ${className}`.trim()}
    >
      {/* The sentence keeps at least 16rem; in a narrow column the actions wrap below it. */}
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:basis-64">
        {marker && <HolderMarker state={marker} initials={initials} halo className="mt-0.5" />}
        <div className="min-w-0 space-y-1">
          <Heading id={`${id}-title`} className={`text-lg font-semibold ${yours ? 'text-brand-200' : 'text-white'}`}>
            {turn.title}
          </Heading>
          <p className="max-w-prose text-base text-surface-200">{turn.line}</p>
          {children}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">{actions}</div>}
    </section>
  );
}
