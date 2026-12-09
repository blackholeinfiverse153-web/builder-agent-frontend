import type { ReactNode } from 'react';
import { Check, Loader2, User } from 'lucide-react';
import type { StationState } from './turn';

export type MarkerSize = 'dot' | 'sm' | 'md';

export interface HolderMarkerProps {
  state: StationState;
  /**
   * Initials shown inside your-turn (the viewer's) and their-turn (the holder's) markers.
   * Without initials a person glyph is shown; names are never guessed.
   */
  initials?: string | null;
  /** dot 10px (list rows), sm 20px (run stages, version lifecycle), md 24px (task route). */
  size?: MarkerSize;
  /** A stamp with a caveat (self-approval): an amber ring, never a clean stamp. */
  flagged?: boolean;
  /** Plays the 200ms stamp once (motion-safe): only after the viewer's own action recorded it. */
  animate?: boolean;
  /** A sheet-coloured ring around the marker, for tinted backgrounds such as the turn band. */
  halo?: boolean;
  className?: string;
}

/** Words for a marker state, for screen readers and titles (markers themselves are aria-hidden). */
export const MARKER_WORDS: Record<StationState, string> = {
  stamped: 'recorded',
  'your-turn': 'your turn',
  'their-turn': 'waiting for a person',
  machine: 'Builder is working',
  correction: 'sent back',
  outside: 'outside Builder',
  open: 'not reached',
  unknown: 'not known',
};

const SIZE: Record<Exclude<MarkerSize, 'dot'>, string> = { sm: 'h-5 w-5', md: 'h-6 w-6' };

// Register ink only for "your turn"; done steps recede in ink-grey; stopped steps are rose.
// Outside-Builder steps are dashed graphite, never amber or green: nobody here acts on them.
const DISC: Record<StationState, string> = {
  stamped: 'bg-surface-800 text-white',
  'your-turn': 'bg-brand-500 text-on-accent',
  'their-turn': 'border-2 border-current text-white',
  machine: 'border-2 border-surface-400 text-surface-300',
  correction: 'border-2 border-rose-500 text-rose-300',
  outside: 'border-2 border-dashed border-surface-400 text-surface-400',
  open: 'border border-surface-600 text-surface-400',
  unknown: 'border border-dashed border-surface-600 text-surface-400',
};
const DOT: Record<StationState, string> = {
  stamped: 'h-2.5 w-2.5 bg-surface-400',
  'your-turn': 'h-3 w-3 bg-brand-500',
  'their-turn': 'h-3 w-3 border-2 border-current text-white',
  machine: 'h-2.5 w-2.5 border-2 border-surface-400',
  correction: 'h-3 w-3 border-2 border-rose-500',
  outside: 'h-2.5 w-2.5 border border-dashed border-surface-400',
  open: 'h-2.5 w-2.5 border border-surface-600',
  unknown: 'h-2.5 w-2.5 border border-dashed border-surface-600',
};

/**
 * One route marker. Shape and glyph carry the state, never colour alone: a check (recorded),
 * initials in register ink (your turn) or in an ink ring (their turn), a spinner (Builder is
 * working, only while it really is), "!" (sent back), a dashed ring (outside Builder), an
 * empty ring (not reached). Always aria-hidden: the text beside it names the state.
 */
export function HolderMarker({ state, initials, size = 'md', flagged = false, animate = false, halo = false, className = '' }: HolderMarkerProps) {
  const extra = [flagged ? 'ring-2 ring-amber-400' : halo ? 'ring-2 ring-surface-900' : '', animate ? 'motion-safe:animate-stamp' : '', className]
    .filter(Boolean)
    .join(' ');
  if (size === 'dot')
    return <span aria-hidden="true" data-marker={state} className={`inline-block shrink-0 rounded-full ${DOT[state]} ${extra}`.trim()} />;
  const glyph = size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  let content: ReactNode = null;
  if (state === 'stamped') content = <Check className={glyph} strokeWidth={3} />;
  else if (state === 'your-turn' || state === 'their-turn')
    content = initials ? <span className="text-xs font-bold leading-none">{initials.slice(0, 2)}</span> : <User className={glyph} />;
  else if (state === 'machine') content = <Loader2 className={`${glyph} motion-safe:animate-spin`} />;
  else if (state === 'correction') content = <span className="text-xs font-bold leading-none">!</span>;
  else if (state === 'unknown') content = <span className="text-xs font-semibold leading-none">?</span>;
  return (
    <span
      aria-hidden="true"
      data-marker={state}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${SIZE[size]} ${DISC[state]} ${extra}`.trim()}
    >
      {content}
    </span>
  );
}
