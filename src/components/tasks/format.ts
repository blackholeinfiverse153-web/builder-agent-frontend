import { serverTime } from '../route/turn';

/**
 * Plain-language dates and names for the task pages: "9 Dec 2026 at 16:32" in the viewer's
 * locale instead of a raw locale string, and a person's name without the "<email>" that
 * personLabel appends (the email stays when no name is recorded).
 */

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

/** "9 Dec 2026 at 16:32". Server times without an offset are UTC. The input as given when it is not a time. */
export function whenText(value: string | null | undefined): string {
  const date = serverTime(value);
  if (!date) return value ?? '';
  return `${date.toLocaleDateString(undefined, DAY)} at ${date.toLocaleTimeString(undefined, TIME)}`;
}

/** A calendar day stored as YYYY-MM-DD, as "16 Dec 2026" (no time-zone shift); other text as given. */
export function dayText(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(undefined, DAY);
}

/** "Priya Rao" from "Priya Rao <priya@example.com>"; the label as given when it is only an email or an ID. */
export function shortName(label: string | null | undefined): string | null {
  const text = (label ?? '').trim();
  if (!text) return null;
  return text.replace(/\s*<[^<>]*>\s*$/, '').trim() || text;
}

/** "In progress" from "in_progress" or "IN_PROGRESS". */
export function sentenceCase(value: string | null | undefined): string {
  const text = (value ?? '').split('_').join(' ').trim().toLowerCase();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}
