import { Fragment, useEffect, useRef, useState } from 'react';
import { Copy } from 'lucide-react';

/**
 * Copies `value` to the clipboard. The visible label stays "Copy" ("Copied" for two seconds);
 * the accessible name says what is copied, and a polite status announces the result.
 */
export function CopyButton({ value, label, className = '' }: { value: string; label: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    let next: 'copied' | 'failed' = 'failed';
    try {
      await navigator.clipboard.writeText(value);
      next = 'copied';
    } catch {
      // No clipboard access (an insecure origin or a denied permission): say so, never pretend.
    }
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2000);
  }
  return <>
    <button type="button" onClick={() => void copy()} aria-label={label}
      className={`inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-medium text-brand-300 underline-offset-2 hover:underline ${className}`.trim()}>
      <Copy aria-hidden="true" className="h-3.5 w-3.5" />{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}
    </button>
    <span role="status" className="sr-only">{state === 'copied' ? `${label}: copied` : state === 'failed' ? `${label}: the browser refused clipboard access` : ''}</span>
  </>;
}

/**
 * A SHA-256 digest (or any long machine value) in 4-character groups, so people can compare it
 * by eye. The groups are spaced with margins and joined by <wbr> line-break opportunities, so a
 * selection copies the exact value; Copy does the same in one click.
 */
export function Digest({ value, label, copy = true, className = '' }: {
  value?: string | null;
  /** What the value is, for the Copy button's accessible name ("approval digest"). */
  label: string;
  copy?: boolean;
  className?: string;
}) {
  if (!value) return <span className="text-surface-400">Not recorded</span>;
  const groups = value.match(/.{1,4}/g) ?? [value];
  return <span className={`inline-flex max-w-full flex-wrap items-baseline gap-x-3 gap-y-1 ${className}`.trim()}>
    <span data-digest={value} className="min-w-0 font-mono text-[13px] text-surface-100">
      {groups.map((group, index) => <Fragment key={index}>
        {index > 0 && <wbr />}
        <span className={index < groups.length - 1 ? 'mr-[0.4em]' : undefined}>{group}</span>
      </Fragment>)}
    </span>
    {copy && <CopyButton value={value} label={`Copy ${label}`} />}
  </span>;
}
