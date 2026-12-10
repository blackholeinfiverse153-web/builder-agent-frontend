import type { EodState } from '../../types/daily';

/*
 * The work-day clock (Stage 1 contract 2.17.1, plan WS4 ACH-17). The company clock is IST
 * (Asia/Kolkata), which Niyantran's compliance checks use; a person may choose this computer's time
 * zone instead. Wherever a time appears, both clocks are shown, for example
 * "18:00 IST = 16:30 on this computer" on a UTC+4 computer. Pure functions over Intl, so the zones
 * are explicit and tests do not depend on the machine's own zone.
 */

export const COMPANY_TIMEZONE = 'Asia/Kolkata';

/** This computer's IANA zone as the browser reports it ("UTC" when it cannot tell). */
export function computerZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Whether the browser knows the zone name (the server checks again with zoneinfo). */
export function validZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone.length > 0 && zone.length <= 64;
  } catch {
    return false;
  }
}

interface Wall {
  /** YYYY-MM-DD in that zone. */
  date: string;
  /** HH:MM (24-hour) in that zone. */
  hhmm: string;
  /** Minutes since that zone's midnight. */
  minutes: number;
}

const two = (value: number) => String(value).padStart(2, '0');

/** The wall-clock date and time of an instant in a zone. */
export function wallClock(zone: string, at: Date): Wall {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value ?? '0');
  const hour = part('hour') % 24;
  const minute = part('minute');
  return {
    date: `${String(part('year')).padStart(4, '0')}-${two(part('month'))}-${two(part('day'))}`,
    hhmm: `${two(hour)}:${two(minute)}`,
    minutes: hour * 60 + minute,
  };
}

/** The zone's offset from UTC at an instant, in minutes (IST is +330). */
export function offsetMinutes(zone: string, at: Date): number {
  const wall = wallClock(zone, at);
  const [year, month, day] = wall.date.split('-').map(Number);
  const asUtc = Date.UTC(year, month - 1, day, Math.floor(wall.minutes / 60), wall.minutes % 60);
  const atMinute = Math.floor(at.getTime() / 60000) * 60000;
  return Math.round((asUtc - atMinute) / 60000);
}

/** The instant at which a zone's wall clock shows `date` `hhmm`. */
export function instantAt(zone: string, date: string, hhmm: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = hhmm.split(':').map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  // Two passes settle a daylight-saving change between the guess and the answer.
  let instant = guess - offsetMinutes(zone, new Date(guess)) * 60000;
  instant = guess - offsetMinutes(zone, new Date(instant)) * 60000;
  return new Date(instant);
}

/** "UTC+4:00" or "UTC-3:30" for an offset in minutes ("UTC" for zero). */
export function utcOffsetLabel(minutes: number): string {
  if (minutes === 0) return 'UTC';
  const sign = minutes > 0 ? '+' : '-';
  const total = Math.abs(minutes);
  return `UTC${sign}${Math.floor(total / 60)}:${two(total % 60)}`;
}

/**
 * The short name of a zone: Asia/Kolkata is always "IST"; other zones use Intl's short name when it
 * is an abbreviation (for example "CET"), otherwise "UTC±h:mm" (Intl's "GMT+4" becomes "UTC+4:00").
 */
export function zoneLabel(zone: string, at: Date = new Date()): string {
  if (zone === COMPANY_TIMEZONE) return 'IST';
  let short = '';
  try {
    short =
      new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' })
        .formatToParts(at)
        .find((part) => part.type === 'timeZoneName')?.value ?? '';
  } catch {
    short = '';
  }
  if (/^[A-Z]{2,5}$/.test(short) && short !== 'GMT' && short !== 'UTC') return short;
  return utcOffsetLabel(offsetMinutes(zone, at));
}

/** The work day (YYYY-MM-DD) of an instant in the work-day clock. */
export const workDayOf = (now: Date, zone: string) => wallClock(zone, now).date;

/** "HH:MM" to minutes since midnight, or null when it is not a valid 24-hour time. */
export function minutesOf(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const dayShift = (from: string, to: string) => (to > from ? ' (next day)' : to < from ? ' (previous day)' : '');

/**
 * Both clocks for a time of the work day: "18:00 IST = 16:30 on this computer". When the work-day
 * clock is this computer's own zone the company time is given instead:
 * "18:00 on this computer (UTC+4:00) = 19:30 IST".
 */
export function bothClocks(
  hhmm: string,
  zone: string,
  { now = new Date(), computer = computerZone() }: { now?: Date; computer?: string } = {},
): string {
  if (minutesOf(hhmm) === null) return hhmm;
  const day = workDayOf(now, zone);
  const instant = instantAt(zone, day, hhmm);
  if (zone === computer) {
    if (zone === COMPANY_TIMEZONE) return `${hhmm} IST (this computer uses IST too)`;
    const company = wallClock(COMPANY_TIMEZONE, instant);
    return `${hhmm} on this computer (${zoneLabel(zone, instant)}) = ${company.hhmm} IST${dayShift(day, company.date)}`;
  }
  const local = wallClock(computer, instant);
  return `${hhmm} ${zoneLabel(zone, instant)} = ${local.hhmm} on this computer${dayShift(day, local.date)}`;
}

/** The current time in the work-day clock and on this computer, for the Today page header. */
export function nowInBothClocks(zone: string, { now = new Date(), computer = computerZone() }: { now?: Date; computer?: string } = {}) {
  return bothClocks(wallClock(zone, now).hhmm, zone, { now, computer });
}

/** End-of-day states that still need the person: nothing posted, copied or skipped yet. */
const OPEN_EOD: EodState[] = ['none', 'drafted'];

export interface ReminderInput {
  enabled: boolean;
  /** HH:MM in the work-day clock. */
  time: string;
  /** The work-day clock (IANA zone). */
  timezone: string;
  /** The day the rows belong to; when the clock has moved on to another day, nothing is due. */
  work_day?: string | null;
  tasks: { eod_state: EodState | string }[];
}

/**
 * "End of day not done": the reminder is on, the work-day clock has reached its time, and a task
 * worked today has no posted, copied or skipped end of day (the server's reminder_due, mirrored).
 * Shown in the browser only; Stage 1 creates no notification or email.
 */
export function todayReminder(input: ReminderInput, now: Date = new Date()): boolean {
  const due = minutesOf(input.time);
  if (!input.enabled || due === null || !validZone(input.timezone)) return false;
  const wall = wallClock(input.timezone, now);
  if (input.work_day && wall.date !== input.work_day) return false;
  return wall.minutes >= due && input.tasks.some((task) => OPEN_EOD.includes(task.eod_state as EodState));
}
