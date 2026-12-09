export type DiffLineKind = 'add' | 'del' | 'context' | 'hunk' | 'meta';
export interface DiffLine { kind: DiffLineKind; text: string }
export interface DiffFile { path: string; additions: number; deletions: number; lines: DiffLine[] }

const HUNK = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/;
const strip = (name: string) => name.replace(/^[ab]\//, '');

/**
 * Splits the backend's unified diff (difflib, `a/` and `b/` prefixes) into files.
 * Hunk line counts decide where a hunk ends, so source lines that begin with
 * `---`/`+++` are never mistaken for file headers. The text stays inert.
 */
export function parseUnifiedDiff(diff: string): DiffFile[] {
  const lines = diff.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  const files: DiffFile[] = [];
  let file: DiffFile | null = null;
  let oldLeft = 0;
  let newLeft = 0;
  const current = () => {
    if (!file) {
      file = { path: '', additions: 0, deletions: 0, lines: [] };
      files.push(file);
    }
    return file;
  };
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (oldLeft > 0 || newLeft > 0) {
      const target = current();
      if (line.startsWith('\\')) target.lines.push({ kind: 'meta', text: line });
      else if (line.startsWith('+')) { newLeft -= 1; target.additions += 1; target.lines.push({ kind: 'add', text: line }); }
      else if (line.startsWith('-')) { oldLeft -= 1; target.deletions += 1; target.lines.push({ kind: 'del', text: line }); }
      else { oldLeft -= 1; newLeft -= 1; target.lines.push({ kind: 'context', text: line }); }
      continue;
    }
    if (line.startsWith('--- ') && lines[index + 1]?.startsWith('+++ ')) {
      const before = strip(line.slice(4).trim());
      const after = strip(lines[index + 1].slice(4).trim());
      file = { path: after === '/dev/null' ? before : after, additions: 0, deletions: 0, lines: [{ kind: 'meta', text: line }, { kind: 'meta', text: lines[index + 1] }] };
      files.push(file);
      index += 1;
      continue;
    }
    const hunk = HUNK.exec(line);
    if (hunk) {
      oldLeft = hunk[1] === undefined ? 1 : Number(hunk[1]);
      newLeft = hunk[2] === undefined ? 1 : Number(hunk[2]);
      current().lines.push({ kind: 'hunk', text: line });
      continue;
    }
    current().lines.push({ kind: 'meta', text: line });
  }
  return files;
}
