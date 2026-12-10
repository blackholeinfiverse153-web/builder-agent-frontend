import type { CodingRun } from '../../types/coding';
import { parseUnifiedDiff } from './diff';

/** One file in a run's scope: what the run could read, may write, and proposes to change. */
export interface ScopeFile {
  path: string;
  name: string;
  /** Pinned in the inspected snapshot (the read scope). */
  read: boolean;
  /** A permitted write path chosen at intake. */
  write: boolean;
  /** The plan's action for this file, when the plan lists it. */
  action: string | null;
  additions: number;
  deletions: number;
  /** In the proposed diff or the plan's file changes. */
  changed: boolean;
}
export interface ScopeDirectory { name: string; path: string; directories: ScopeDirectory[]; files: ScopeFile[] }
export interface RunScope {
  root: ScopeDirectory;
  files: ScopeFile[];
  counts: { read: number; write: number; changed: number };
}

const byName = <T extends { name: string }>(a: T, b: T) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * The run's file scope as a tree: the snapshot's read paths and the permitted
 * write paths, each with the +/- line counts of the proposed diff. Built only
 * from recorded run data; file contents are never evaluated.
 */
export function runScope(run: CodingRun): RunScope {
  const details = run.details;
  const snapshot = details.snapshot?.files || {};
  const writes = new Set(details.assignment?.write_paths || []);
  const counts = new Map(parseUnifiedDiff(details.diff || '').filter(file => file.path).map(file => [file.path, file]));
  const actions = new Map((details.plan?.changes || []).map(change => [change.path, change.action]));
  const paths = new Set([...Object.keys(snapshot), ...writes, ...counts.keys(), ...actions.keys()].filter(Boolean));

  const root: ScopeDirectory = { name: '', path: '', directories: [], files: [] };
  const files: ScopeFile[] = [];
  for (const path of [...paths].sort()) {
    const parts = path.split('/').filter(Boolean);
    let directory = root;
    for (const part of parts.slice(0, -1)) {
      const childPath = directory.path ? `${directory.path}/${part}` : part;
      let child = directory.directories.find(item => item.name === part);
      if (!child) {
        child = { name: part, path: childPath, directories: [], files: [] };
        directory.directories.push(child);
      }
      directory = child;
    }
    const diff = counts.get(path);
    const additions = diff?.additions || 0;
    const deletions = diff?.deletions || 0;
    const action = actions.get(path) || null;
    const file: ScopeFile = {
      path, name: parts[parts.length - 1] || path, read: Object.prototype.hasOwnProperty.call(snapshot, path), write: writes.has(path),
      action, additions, deletions, changed: additions + deletions > 0 || !!action,
    };
    directory.files.push(file);
    files.push(file);
  }
  const sort = (directory: ScopeDirectory) => {
    directory.directories.sort(byName).forEach(sort);
    directory.files.sort(byName);
  };
  sort(root);
  return {
    root,
    files,
    counts: {
      read: files.filter(file => file.read).length,
      write: files.filter(file => file.write).length,
      changed: files.filter(file => file.changed).length,
    },
  };
}
