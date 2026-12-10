import { HolderMarker, MARKER_WORDS } from './HolderMarker';
import { holderText, serverTime, STATIONS, type RouteStation, type StationKey, type TaskRoute } from './turn';

export type RouteVariant = 'rail' | 'strip' | 'dots';

export interface RouteRailProps {
  /** From taskRoute(): the seven stations, the outside-Builder tail and the focus station. */
  route: Pick<TaskRoute, 'stations' | 'tail' | 'focus'>;
  /**
   * rail: the vertical route for the task page (sticky beside the stations from xl, 1280px);
   * strip: seven 24px markers in one 216px row, for phones;
   * dots: seven small dots with one spoken summary, for list rows.
   */
  variant?: RouteVariant;
  /**
   * Station names become buttons that jump to the station's section (see jumpToStation).
   * Never a #fragment link: the app uses a hash router.
   */
  onJump?: (station: RouteStation) => void;
  /** Stations whose stamp the viewer's own action just recorded (plays the stamp once). */
  justStamped?: StationKey[];
  /** "9 Dec" by default (the viewer's locale). */
  formatDate?: (iso: string) => string;
  /** The list's accessible name. */
  label?: string;
  className?: string;
}

export const defaultRouteDate = (iso: string) =>
  serverTime(iso)?.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) ?? '';

/** "Priya Rao, 9 Dec", "You, 9 Dec", "9 Dec" or null: who made the record and when. */
export function stampLine(station: Pick<RouteStation, 'stamp'>, formatDate: (iso: string) => string = defaultRouteDate): string | null {
  const stamp = station.stamp;
  if (!stamp) return null;
  const who = stamp.you ? 'You' : stamp.by;
  const when = stamp.at ? formatDate(stamp.at) : '';
  return [who, when].filter(Boolean).join(', ') || null;
}

/** ", self-approval" for a stamp with that caveat: said wherever the amber ring is drawn. */
const flagWords = (station: Pick<RouteStation, 'flag'>) => (station.flag === 'self-approval' ? ', self-approval' : '');

/** One spoken sentence for the whole route, e.g. "Step 4 of 7, Project: your turn; Mentor sign-off: self-approval". */
export function routeSummary(route: Pick<TaskRoute, 'stations' | 'tail' | 'focus'>): string {
  const focus = route.focus;
  const total = route.stations.length;
  const flags = route.stations
    .filter((item) => item.flag === 'self-approval')
    .map((item) => `; ${item.name}: self-approval`)
    .join('');
  if (focus) {
    const holder = focus.holder;
    const who =
      focus.state === 'machine'
        ? 'Builder is working'
        : holder?.you
          ? 'your turn'
          : holder
            ? `with ${holderText(holder)}`
            : MARKER_WORDS[focus.state];
    return `Step ${focus.n} of ${total}, ${focus.name}: ${focus.state === 'correction' ? `sent back, ${who}` : who}${flags}`;
  }
  if (route.tail.holder) return `Handed over; with ${route.tail.holder.name ?? 'Niyantran'}${flags}`;
  const recorded = route.stations.filter((item) => item.state === 'stamped').length;
  return `${recorded} of ${total} steps recorded; nothing is waiting in Builder${flags}`;
}

/**
 * Brings a station's section into view below the sticky top bar and moves focus to its
 * heading (made focusable if needed). Returns false when the target is not on the page.
 */
export function jumpToStation(targetId: string, doc: Document | undefined = typeof document === 'undefined' ? undefined : document): boolean {
  const target = doc?.getElementById(targetId);
  if (!target) return false;
  if (!target.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(target.tagName))
    target.setAttribute('tabindex', '-1');
  let reduce = false;
  try {
    reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    reduce = false;
  }
  target.scrollIntoView?.({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  target.focus({ preventScroll: true });
  return true;
}

/** Button labels for jumping to a station; none repeats a pinned action label. */
export const JUMP_LABELS: Record<StationKey, string> = {
  brief: 'Go to the brief',
  plan: 'Go to the plan',
  signoff: 'Go to sign-off',
  project: 'Go to the project',
  coding: 'Go to coding runs',
  review: 'Go to coding runs',
  handover: 'Go to hand-over',
};

const NOTE_TONE = { neutral: 'text-surface-300', warning: 'text-amber-300', error: 'text-rose-300' } as const;

function turnTab(station: RouteStation): { text: string; yours: boolean } | null {
  if (station.state === 'machine') return { text: 'Working', yours: false };
  if (station.holder?.you) return { text: 'Your turn', yours: true };
  if (station.state === 'correction') return { text: 'Sent back', yours: false };
  if (station.state === 'their-turn') return { text: 'Waiting', yours: false };
  return null;
}

function holderLine(station: RouteStation): string | null {
  if (station.state === 'machine' || !station.holder) return null;
  if (station.holder.you) return station.action;
  return `With ${holderText(station.holder)}`;
}

/** The marker initials: the holder's for turn states. */
const initialsFor = (station: RouteStation) =>
  station.state === 'your-turn' || station.state === 'their-turn' ? (station.holder?.initials ?? null) : null;

/**
 * The task route: the one bold element of the task page. Seven numbered stations, each with
 * a marker that shows its state and, when it waits on someone, their initials; a turn tab on
 * the current station; the connector solid up to it and dashed after; and the outside-Builder
 * tail, which Builder never stamps.
 */
export function RouteRail({ route, variant = 'rail', onJump, justStamped = [], formatDate = defaultRouteDate, label = 'Task route', className = '' }: RouteRailProps) {
  const { stations, tail, focus } = route;
  const focusIndex = focus ? stations.findIndex((item) => item.key === focus.key) : -1;
  const lastStamped = stations.reduce((last, item, index) => (item.state === 'stamped' ? index : last), -1);
  // Connector i joins station i and i + 1: solid up to the current station, dashed after it.
  const solidUntil = focusIndex >= 0 ? focusIndex : lastStamped;

  if (variant === 'dots')
    return (
      <span role="img" aria-label={`${label}: ${routeSummary(route)}`} className={`inline-flex items-center gap-1 ${className}`.trim()}>
        {stations.map((item) => (
          <HolderMarker key={item.key} state={item.state} size="dot" flagged={item.flag === 'self-approval'} />
        ))}
      </span>
    );

  if (variant === 'strip')
    return (
      <div className={className || undefined}>
        <ol aria-label={label} className="flex items-center">
          {stations.map((item, index) => (
            <li key={item.key} aria-current={focus?.key === item.key ? 'step' : undefined} className="flex items-center">
              <HolderMarker state={item.state} initials={initialsFor(item)} flagged={item.flag === 'self-approval'} animate={justStamped.includes(item.key)} />
              <span className="sr-only">
                {`${item.n} ${item.name}: ${item.holder?.you ? 'your turn' : item.holder && item.state !== 'machine' ? `with ${holderText(item.holder)}` : MARKER_WORDS[item.state]}${flagWords(item)}`}
              </span>
              {index < stations.length - 1 && (
                <span aria-hidden="true" className={`w-2 border-t-2 ${index < solidUntil ? 'border-solid border-surface-600' : 'border-dashed border-surface-700'}`} />
              )}
            </li>
          ))}
        </ol>
        {focus && (
          <p aria-hidden="true" className="mt-2 text-sm text-surface-300">
            <span className="tabular-nums text-surface-400">{focus.n}</span> {focus.name}
          </p>
        )}
      </div>
    );

  return (
    <div className={className || undefined}>
      <ol aria-label={label}>
        {stations.map((item, index) => {
          const current = focus?.key === item.key;
          const tab = current ? turnTab(item) : null;
          const stamp = stampLine(item, formatDate);
          const holder = holderLine(item);
          const nameClass = current ? 'font-semibold text-white' : item.state === 'stamped' ? 'font-medium text-surface-200' : 'font-medium text-surface-300';
          // A real space after the number, so the name reads "4 Project" to every reader.
          const name = (
            <>
              <span className="text-sm tabular-nums text-surface-400">{item.n}</span> {item.name}
            </>
          );
          return (
            <li key={item.key} aria-current={current ? 'step' : undefined} className="relative flex gap-3 pb-5 last:pb-0">
              {index < stations.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[11px] top-7 bottom-1 border-l-2 ${index < solidUntil ? 'border-solid border-surface-600' : 'border-dashed border-surface-700'}`}
                />
              )}
              <HolderMarker state={item.state} initials={initialsFor(item)} flagged={item.flag === 'self-approval'} animate={justStamped.includes(item.key)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-6">
                  {onJump ? (
                    <button type="button" onClick={() => onJump(item)} className={`rounded-sm text-left hover:underline ${nameClass}`}>
                      {name}
                    </button>
                  ) : (
                    <span className={nameClass}>{name}</span>
                  )}
                  {!tab && <span className="sr-only">{`, ${MARKER_WORDS[item.state]}${flagWords(item)}`}</span>}
                  {tab && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-bold ${tab.yours ? 'bg-brand-500 text-on-accent' : 'border border-surface-600 text-surface-200'}`}
                    >
                      {tab.text}
                    </span>
                  )}
                </p>
                {holder && <p className={`text-sm ${item.holder?.you ? 'text-brand-300' : 'text-surface-200'}`}>{holder}</p>}
                {stamp && <p className="text-sm text-surface-400">{stamp}</p>}
                {item.note && <p className={`text-sm ${NOTE_TONE[item.noteTone]}`}>{item.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {/* Outside Builder: never stamped here, whatever the outside system reports. */}
      <div className="relative mt-1 flex gap-3 pt-5">
        <span aria-hidden="true" className="absolute left-[11px] top-0 h-4 border-l-2 border-dashed border-surface-700" />
        <HolderMarker state="outside" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-medium leading-6 text-surface-200">
            {tail.name}
            {!focus && tail.holder && (
              <span className="rounded border border-surface-600 px-1.5 py-0.5 text-xs font-bold text-surface-200">Waiting</span>
            )}
          </p>
          <p className="text-sm text-surface-400">{tail.detail}</p>
          {tail.holder && <p className="text-sm text-surface-200">With {tail.holder.name}</p>}
          {tail.note && <p className="text-sm text-surface-300">{tail.note}</p>}
        </div>
      </div>
    </div>
  );
}

/** The seven station names in order, for a legend ("1 Brief 2 Plan ..."). */
export const ROUTE_LEGEND = STATIONS.map((item, index) => ({ n: index + 1, key: item.key, name: item.name }));
