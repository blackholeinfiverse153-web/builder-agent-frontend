import type { AimLineState, AimPreviewLine, DailyToday } from '../../types/daily';

/*
 * The AIM merge of Stage 1 contract 2.17.4, mirrored for the preview: Builder appends its lines to
 * the existing aim text and changes nothing else. The server merges again from a fresh read just
 * before it posts, and its answer (sent, unverified, outcome unknown) is what counts.
 */

/** existing.rstrip() + "\n" + lines, or the lines alone when there is no aim or its text is empty. */
export function mergeAim(existing: string | null | undefined, lines: string[]): string {
  const added = lines.join('\n');
  if (!existing) return added;
  return `${existing.replace(/\s+$/, '')}\n${added}`;
}

/** At most 150 characters, like the server's line rule (2.17.3). */
export const AIM_LINE_MAX = 150;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;

/** "[Builder <ref>]": how Builder recognises its own line in the aim later. */
export const aimMarker = (ref: string) => `[Builder ${ref}]`;

/**
 * Why an edited line cannot be posted (empty when it can). The server checks again (422
 * aim_line_invalid): ASCII only, one line, at most 150 characters, no email addresses or code, and
 * the marker kept at the start so Builder can tell its line apart from your own text.
 */
export function aimLineProblems(text: string, ref: string): string[] {
  const problems: string[] = [];
  const line = text.trim();
  if (!line) problems.push('Write the line, or untick it.');
  if (/[\r\n]/.test(text)) problems.push('Keep the line on one line.');
  if (line.length > AIM_LINE_MAX) problems.push(`Shorten the line to at most ${AIM_LINE_MAX} characters (now ${line.length}).`);
  if (/[^\x20-\x7E]/.test(line.replace(/[\r\n]/g, '')))
    problems.push('Use plain ASCII characters only (Niyantran stores other characters incorrectly).');
  if (EMAIL.test(line)) problems.push('Remove email addresses: the aim is visible across the organisation.');
  if (/`/.test(line)) problems.push('Remove code and backticks.');
  // As the server's line_problem: the marker, a space, then text. `line` is trimmed, so a line that
  // starts with the marker and a space always has text after it.
  const marker = aimMarker(ref);
  if (!line.startsWith(`${marker} `))
    problems.push(`Keep “${marker}” at the start, followed by a space and the line’s text, so Builder can recognise its line later.`);
  return problems;
}

/** What a preview line's state means, in words (contract 3.5). */
export const PREVIEW_STATE_TEXT: Record<AimPreviewLine['state'], string> = {
  new: 'New',
  already_present: 'Already in your aim',
  removed_by_user: 'You removed this line today; Builder will not add it again.',
  skipped_closed: 'Your aim is closed for today; copy the line instead.',
};

/** Builder's ledger state of a line, in words, for the Today page. */
export const LEDGER_STATE_TEXT: Record<AimLineState, string> = {
  draft: 'Drafted, not posted',
  pending: 'Being posted',
  sent: 'Posted to Niyantran (Niyantran showed the text Builder sent)',
  unverified: "Posted, but Niyantran's text differs from what Builder sent",
  outcome_unknown: 'Outcome unknown: Niyantran may have stored it; preview again to check',
  failed: 'Not posted (the attempt failed)',
  removed_by_user: PREVIEW_STATE_TEXT.removed_by_user,
  skipped_closed: PREVIEW_STATE_TEXT.skipped_closed,
  copy_only: 'Copied by hand (Builder did not post it)',
};
export const ledgerStateText = (state: string) => LEDGER_STATE_TEXT[state as AimLineState] ?? state.replace(/_/g, ' ');

/** Lines the merge can add: new lines only (others are already there, removed or closed). */
export const addable = (line: Pick<AimPreviewLine, 'state'>) => line.state === 'new';

/** Why the aim cannot be posted from Builder, in words. */
const CANNOT_POST_TEXT: Record<string, string> = {
  integration_disabled: 'The Niyantran integration is off on this server, so copy the lines into your aim yourself.',
  niyantran_off: 'The Niyantran integration is off on this server, so copy the lines into your aim yourself.',
  niyantran_not_linked: 'Link your Niyantran account in Settings → Connected accounts to post from Builder, or copy the lines.',
  not_linked: 'Link your Niyantran account in Settings → Connected accounts to post from Builder, or copy the lines.',
  niyantran_relink_required: 'Your Niyantran link expired: link your account again in Settings → Connected accounts, or copy the lines.',
  relink_required: 'Your Niyantran link expired: link your account again in Settings → Connected accounts, or copy the lines.',
  aim_closed: PREVIEW_STATE_TEXT.skipped_closed,
};
export const cannotPostText = (code: string) => CANNOT_POST_TEXT[code] ?? `Not postable now: ${code.replace(/_/g, ' ')}.`;

/** Why "Preview and post AIM" is unavailable (null when Builder can read and post the aim). */
export function aimPostBlocker(today: Pick<DailyToday, 'niyantran' | 'tasks'>): string | null {
  if (!today.tasks.some((task) => task.aim_line)) return 'No AIM line is drafted today yet.';
  if (today.niyantran.mode === 'off') return cannotPostText('niyantran_off');
  if (!today.niyantran.linked) return cannotPostText('not_linked');
  if (today.niyantran.relink_required) return cannotPostText('relink_required');
  return null;
}
