import { FileCode2, Folder } from 'lucide-react';
import type { CodingRun } from '../../types/coding';
import { DiffCounts } from './DiffView';
import { runScope, type ScopeDirectory, type ScopeFile } from './scope';
import { codeClass, hintClass } from './ui';

/** Read/write access in words, so colour is never the only signal. */
function access(file: ScopeFile) {
  if (file.read && file.write) return 'read · write';
  if (file.read) return 'read-only';
  if (file.write) return 'write · not in the snapshot';
  return 'outside the recorded scope';
}

function FileRow({ file, onOpenDiff }: { file: ScopeFile; onOpenDiff?: (path: string) => void }) {
  return <li data-path={file.path} data-changed={file.changed ? 'true' : undefined}
    className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-md border-l-2 px-2 py-1 ${file.changed ? 'border-brand-500 bg-brand-500/10' : 'border-transparent'}`}>
    <FileCode2 aria-hidden="true" className="h-4 w-4 shrink-0 text-surface-400" />
    <span className={`${codeClass} min-w-0 break-all ${file.changed ? 'font-semibold text-white' : 'text-surface-200'}`}>{file.name}</span>
    <span className="text-surface-400">{access(file)}</span>
    {file.changed && <>
      <span className="font-medium text-brand-300">changed{file.action ? ` (${file.action})` : ''}</span>
      {file.additions + file.deletions > 0 && <DiffCounts additions={file.additions} deletions={file.deletions} />}
      {onOpenDiff && file.additions + file.deletions > 0 && <button type="button" onClick={() => onOpenDiff(file.path)}
        className="text-brand-300 underline-offset-2 hover:underline">Show in diff</button>}
    </>}
  </li>;
}

function DirectoryItems({ directory, onOpenDiff }: { directory: ScopeDirectory; onOpenDiff?: (path: string) => void }) {
  return <>
    {directory.directories.map(child => <li key={child.path} className="min-w-0">
      <p className="flex min-w-0 items-center gap-2 px-2 py-1 text-surface-300">
        <Folder aria-hidden="true" className="h-4 w-4 shrink-0 text-surface-400" /><span className={`${codeClass} break-all`}>{child.name}/</span>
      </p>
      <ul aria-label={`${child.path}/`} className="ml-3 space-y-0.5 border-l border-surface-800 pl-2">
        <DirectoryItems directory={child} onOpenDiff={onOpenDiff} />
      </ul>
    </li>)}
    {directory.files.map(file => <FileRow key={file.path} file={file} onOpenDiff={onOpenDiff} />)}
  </>;
}

/**
 * Files tab: the run's scope tree (pinned read paths and permitted write paths),
 * with changed files highlighted and their +/- counts from the proposed diff.
 */
export function FilesView({ run, onOpenDiff }: { run: CodingRun; onOpenDiff?: (path: string) => void }) {
  const scope = runScope(run);
  if (!scope.files.length) return <p className="text-sm text-surface-400">No files were recorded for this run.</p>;
  const { read, write, changed } = scope.counts;
  return <section aria-label="Run file scope" className="space-y-3 text-sm">
    <p className="text-surface-200">{read} file{read === 1 ? '' : 's'} pinned for reading · {write} permitted to change · {changed} in the proposed change</p>
    <p className={hintClass}>Read scope: files pinned when the repository was inspected. Write scope: files this run may change, chosen at intake. Changed files are highlighted with their +/− line counts from the proposed diff.</p>
    <ul aria-label="Repository files" className="space-y-0.5">
      <DirectoryItems directory={scope.root} onOpenDiff={onOpenDiff} />
    </ul>
  </section>;
}
