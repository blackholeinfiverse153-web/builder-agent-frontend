import { parseUnifiedDiff, type DiffLineKind } from './diff';
import { codeClass } from './ui';

// Mid-tone tints at 10% (as in Builder Studio's instruction diff) stay visible on light
// backgrounds and subtle on dark ones; the text steps swap with the theme.
const row: Record<DiffLineKind, string> = {
  add: 'bg-emerald-500/10 text-emerald-200',
  del: 'bg-rose-500/10 text-rose-200',
  hunk: 'bg-sky-500/10 text-sky-300',
  context: 'text-surface-300',
  meta: 'text-surface-400',
};
const marker: Record<DiffLineKind, string> = { add: '+', del: '−', hunk: '', context: '', meta: '' };
/** Element id of one file's section in the diff (also used by the Files tab). */
export const diffAnchor = (path: string) => `coding-diff-${encodeURIComponent(path || 'diff')}`;

/** Counts as text, so colour is never the only signal. */
export function DiffCounts({ additions, deletions }: { additions: number; deletions: number }) {
  return <span className={`${codeClass} whitespace-nowrap`}>
    <span className="text-emerald-300">+{additions}</span> <span className="text-rose-300">−{deletions}</span>
  </span>;
}

/** Unified source diff rendered as inert text with +/− markers, colouring and per-file counts. */
export function DiffView({ diff }: { diff?: string }) {
  if (!diff) return <p className="text-sm text-surface-400">No diff recorded.</p>;
  const files = parseUnifiedDiff(diff);
  return <div className="space-y-4">
    {files.length > 1 && <ul aria-label="Changed files" className="space-y-1 text-sm">
      {files.map((file, index) => <li key={`${file.path}:${index}`} className="flex min-w-0 items-center justify-between gap-3">
        <button type="button" onClick={() => document.getElementById(diffAnchor(file.path))?.scrollIntoView({ block: 'start' })} className={`${codeClass} min-w-0 break-all text-left text-brand-300 hover:underline`}>{file.path || 'diff'}</button>
        <DiffCounts additions={file.additions} deletions={file.deletions} />
      </li>)}
    </ul>}
    <div aria-label="Source diff" className="space-y-4">
      {/* Scroll margins keep a file header clear of the sticky top bar (phones) or tab bar (lg). */}
      {files.map((file, index) => <section key={`${file.path}:${index}`} id={diffAnchor(file.path)} className="scroll-mt-20 overflow-hidden rounded-lg border border-surface-800 lg:scroll-mt-28">
        <header className="flex min-w-0 items-center justify-between gap-3 border-b border-surface-800 bg-surface-900 px-3 py-2">
          <span className={`${codeClass} min-w-0 break-all font-semibold text-white`}>{file.path || 'Unlabelled diff'}</span>
          <DiffCounts additions={file.additions} deletions={file.deletions} />
        </header>
        <div className={`${codeClass} bg-surface-950 py-1 leading-relaxed`}>
          {file.lines.map((line, index) => {
            const body = line.kind === 'add' || line.kind === 'del' || line.kind === 'context' ? line.text.slice(1) : line.text;
            return <div key={index} className={`flex ${row[line.kind]}`}>
              <span className="w-6 shrink-0 select-none text-center">{marker[line.kind]}</span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-3">{body || ' '}</span>
            </div>;
          })}
        </div>
      </section>)}
    </div>
  </div>;
}
