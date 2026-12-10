import { ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { Button } from '../common/Button';
import type { CodingHonesty } from '../../types/coding';
import {
  APPROVE_BLOCKS_REASON, blocksOf, DETECTOR_POLICY_TEXT, findingFacts, flagsToAcknowledge, honestyLabel, type HonestyItem,
} from './honesty';
import { codeClass, hintClass, toneBox } from './ui';

/** The panel's anchor (the approve reason jumps here). */
export const HONESTY_PANEL_ID = 'coding-honesty';
export const HONESTY_TITLE_ID = 'coding-honesty-title';
/** The acknowledgement checkbox of the flag at `index` (focus target from the approve reason). */
export const flagInputId = (index: number) => `coding-honesty-flag-${index}`;
export const APPROVE_REASON_ID = 'coding-approve-reason';
/** Word for word: browser checks click it. */
export const APPROVE_LABEL = 'Approve this plan and file scope';

/**
 * The run owner's approve button. It stays disabled while Honesty checks lists a block or a flag is
 * not ticked; the reason is linked with aria-describedby (with any other reasons, such as an
 * inactive agent version), so it is announced with the button.
 */
export function ApprovePlanButton({ blocker, disabled = false, describedBy = [], title, onApprove }: {
  /** approveBlocker(): why approval waits, or null. */
  blocker: string | null;
  /** Disabled for another reason (a request in flight, an inactive agent version). */
  disabled?: boolean;
  /** Ids of other reasons shown on the page. */
  describedBy?: string[];
  title?: string;
  onApprove: () => void;
}) {
  const ids = [...describedBy, blocker ? APPROVE_REASON_ID : ''].filter(Boolean).join(' ') || undefined;
  return <Button disabled={disabled || !!blocker} title={title} aria-describedby={ids} onClick={onApprove}>{APPROVE_LABEL}</Button>;
}

/** Why approval waits, under the button, with a jump to the checks (focus moves to the first unticked flag). */
export function ApproveReason({ blocker, onShowChecks }: { blocker: string | null; onShowChecks: () => void }) {
  if (!blocker) return null;
  return <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
    <p id={APPROVE_REASON_ID} className={`max-w-prose ${blocker === APPROVE_BLOCKS_REASON ? 'text-rose-300' : 'text-amber-300'}`}>{blocker}</p>
    <button type="button" className="rounded-sm font-medium text-brand-300 underline-offset-2 hover:underline" onClick={onShowChecks}>Show the honesty checks</button>
  </div>;
}

/** Label, code, where and Builder's own detail for one finding (text only). */
function FindingText({ item, id }: { item: HonestyItem; id?: string }) {
  const facts = findingFacts(item.finding);
  return <div id={id} className="min-w-0 space-y-0.5">
    <p className="break-words"><span className="font-medium">{item.label}</span> <span className={codeClass}>({item.finding.code})</span></p>
    {facts.length > 0 && <p className={`${codeClass} break-all`}>{facts.join(' · ')}</p>}
    {item.finding.detail && <p className="break-words">{item.finding.detail}</p>}
  </div>;
}

/**
 * Plan tab: the honesty checks of the proposed plan. Blocks (Builder refuses the plan) come first,
 * then each flag with its own "I have read this flag" checkbox while the run owner can approve.
 * The ticked set is controlled by the page, which enables Approve only when every flag is ticked
 * (and sends the flag codes). Static text checks are evidence for a person, not proof of intent.
 */
export function HonestyChecks({
  honesty,
  ticked,
  onTick,
  canAcknowledge = false,
  acknowledged = null,
}: {
  /** undefined: not recorded for this plan (older servers, plans stored before the rule). */
  honesty?: CodingHonesty | null;
  ticked?: ReadonlySet<string>;
  onTick?: (key: string, checked: boolean) => void;
  /** The viewer owns the run and it waits for plan approval. */
  canAcknowledge?: boolean;
  /** Flag codes acknowledged at plan approval (details.plan_approval.acknowledged_flags). */
  acknowledged?: string[] | null;
}) {
  const blocks = blocksOf(honesty);
  const flags = flagsToAcknowledge(honesty);
  const notChecked = Array.isArray(honesty?.not_checked) ? honesty.not_checked.filter((item) => item && typeof item.code === 'string') : [];
  const allowed = Array.isArray(honesty?.allowed_placeholders_applied) ? honesty.allowed_placeholders_applied : [];
  const tickedCount = flags.filter((item) => ticked?.has(item.key)).length;
  const Icon = blocks.length ? ShieldX : flags.length ? ShieldAlert : ShieldCheck;
  return <section id={HONESTY_PANEL_ID} aria-labelledby={HONESTY_TITLE_ID} className="scroll-mt-16 space-y-3">
    <h3 id={HONESTY_TITLE_ID} tabIndex={-1} className="flex items-center gap-2 text-base font-semibold text-white focus:outline-none focus-visible:underline">
      <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${blocks.length ? 'text-rose-300' : flags.length ? 'text-amber-300' : 'text-surface-400'}`} />
      Honesty checks
    </h3>
    {!honesty && <p className="max-w-prose text-surface-300">Not recorded for this plan. A server with honesty checks computes them at approval; no result is assumed here.</p>}
    {honesty && !blocks.length && !flags.length && <p className="text-surface-200">No honesty blocks or flags were raised for this plan.</p>}
    {blocks.length > 0 && <div className="space-y-2">
      <h4 className="font-semibold text-white">Blocks (Builder refuses this plan)</h4>
      <ul className="space-y-1.5">{blocks.map((item) => <li key={item.key} className={`rounded-md border px-3 py-2 text-sm ${toneBox.error}`}>
        <FindingText item={item} />
      </li>)}</ul>
    </div>}
    {flags.length > 0 && <div className="space-y-2">
      <h4 className="font-semibold text-white">Flags (read each one before approving)</h4>
      <ul className="space-y-1.5">{flags.map((item, index) => {
        const id = flagInputId(index);
        const read = !!acknowledged?.includes(item.finding.code);
        return <li key={item.key} className={`space-y-2 rounded-md border px-3 py-2 text-sm ${!canAcknowledge && read ? toneBox.neutral : toneBox.warning}`}>
          <FindingText item={item} id={`${id}-text`} />
          {canAcknowledge
            ? <label className="flex w-fit cursor-pointer items-center gap-2 font-medium">
              <input id={id} type="checkbox" aria-describedby={`${id}-text`} className="h-4 w-4 shrink-0 accent-brand-600"
                checked={!!ticked?.has(item.key)} onChange={(event) => onTick?.(item.key, event.target.checked)} />
              I have read this flag
            </label>
            : <p className="text-surface-300">{read ? 'Read and acknowledged by the run owner at plan approval.' : 'The run owner acknowledges each flag before approving.'}</p>}
        </li>;
      })}</ul>
      {canAcknowledge && <p role="status" className={hintClass}>{tickedCount} of {flags.length} flag{flags.length === 1 ? '' : 's'} ticked.</p>}
    </div>}
    {notChecked.length > 0 && <ul className="space-y-1 text-surface-300">{notChecked.map((item, index) => <li key={`${index}:${item.code}`} className="break-words">
      Not checked: {honestyLabel(item.code)}{item.reason ? ` (${item.reason})` : ''}
    </li>)}</ul>}
    {allowed.length > 0 && <p className="break-words text-surface-300">
      Placeholders a person allowed: <span className={codeClass}>{allowed.map((item) => `${item.path} (${item.marker})`).join(', ')}</span>
    </p>}
    {honesty && <p className={`max-w-prose ${hintClass}`}>
      {DETECTOR_POLICY_TEXT[honesty.detector_policy] ?? `Detector policy: ${honesty.detector_policy}.`} These are static checks of the proposed files and the plan text; nothing was run. They are evidence for a person, not proof of intent, and a mock with no tell-tale word passes them.
    </p>}
  </section>;
}
