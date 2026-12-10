import { apiRequest } from './api';
import { definiteAnswer, dropTicket, ticketFor } from './niyantran';
import type {
  AimConfirmRequest,
  AimConfirmResult,
  AimPreview,
  DailyPreferences,
  DailyPreferencesUpdate,
  DailyStartResult,
  DailyStateRequest,
  DailyStopResult,
  DailyTaskView,
  DailyToday,
  EodDrafts,
} from '../types/daily';

/*
 * Daily AIM and end of day (Stage 1 contract 2.17 and 2.19 E11–E18; backend app/api/routes/daily.py
 * and the two AIM routes of app/api/routes/niyantran.py). Builder records the work day itself; the
 * only Niyantran writes are an AIM line group and a progress note, each sent after the user's
 * preview and confirmation. Nothing here starts or ends the Niyantran attendance day.
 */

const DAILY = '/daily';
const AIM = '/integrations/niyantran/aim';
/** The AIM routes read Niyantran's aim once (preview) or re-read then write it (confirm). */
const AIM_TIMEOUT_MS = 45000;
const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

export const dailyApi = {
  /** GET /daily/today (E11): today's tasks in the user's work-day clock (or a day of the last week). */
  today: (workDay?: string | null, signal?: AbortSignal) =>
    apiRequest<DailyToday>(`${DAILY}/today${workDay ? `?work_day=${encodeURIComponent(workDay)}` : ''}`, { signal }),
  /** POST /daily/start (E12): records the task as started today; returns the AIM preview to confirm. */
  start: (body: { task_id: string; focus?: string | null }) =>
    apiRequest<DailyStartResult>(`${DAILY}/start`, { ...json('POST', body), timeoutMs: AIM_TIMEOUT_MS, externalAuth: true }),
  /** POST /daily/stop (E13): builds end-of-day drafts; sends nothing to Niyantran. */
  stop: (body: { task_id: string | null; note?: string | null }) =>
    apiRequest<DailyStopResult>(`${DAILY}/stop`, json('POST', body)),
  /** POST /daily/eod/drafts (E14): template drafts for the day's work-log tasks (overwrites own drafts). */
  eodDrafts: (body: { work_day?: string | null; task_ids?: string[] | null; source?: 'auto' | 'template' }) =>
    apiRequest<EodDrafts>(`${DAILY}/eod/drafts`, json('POST', { source: 'auto', ...body })),
  /** POST /daily/state (E15): "posted it myself" (copied), "skip today", or an AIM line copied by hand. */
  setState: (body: DailyStateRequest) => apiRequest<DailyTaskView>(`${DAILY}/state`, json('POST', body)),
  /** GET /daily/preferences (E16). */
  preferences: () => apiRequest<DailyPreferences>(`${DAILY}/preferences`),
  /** PATCH /daily/preferences (E16): the work-day clock and the end-of-day reminder. */
  updatePreferences: (body: DailyPreferencesUpdate) =>
    apiRequest<DailyPreferences>(`${DAILY}/preferences`, json('PATCH', body)),
  /**
   * POST /integrations/niyantran/aim/preview (E17): reads the linked account's aim for today and
   * returns the lines Builder would add and the merged text. Writes nothing.
   */
  aimPreview: (body: { task_ids?: string[] | null; focus?: string | null }) =>
    apiRequest<AimPreview>(`${AIM}/preview`, { ...json('POST', body), timeoutMs: AIM_TIMEOUT_MS, externalAuth: true }),
  /**
   * POST /integrations/niyantran/aim/confirm (E18) with the given Idempotency-Key. The server re-reads
   * the aim and refuses (aim_changed) if it changed since the preview; otherwise it posts once.
   */
  aimConfirm: (body: AimConfirmRequest, key: string) =>
    apiRequest<AimConfirmResult>(`${AIM}/confirm`, {
      ...json('POST', body),
      headers: { 'Idempotency-Key': key },
      timeoutMs: AIM_TIMEOUT_MS,
      externalAuth: true,
    }),
};

/**
 * Confirms AIM lines with a request key that is reused for the same confirmation until the server
 * answers definitely, so a retry after a lost answer cannot post the lines twice.
 *
 * `intent` names the preview the person confirmed (AimPreviewDialog makes a new one for every
 * preview it shows). A retry from the same preview reuses the key; after a new preview the key is
 * new, even when the body is identical: the server keeps an outcome-unknown group pending for
 * good and answers its key with 409 request_in_progress, so only a new key lets the server re-read
 * the aim, find Builder's markers and decide. That is safe for the aim: Niyantran replaces its whole
 * text, and the server adds only lines whose marker it does not find.
 */
export async function confirmAim(actor: string, body: AimConfirmRequest, intent?: string): Promise<AimConfirmResult> {
  const scope = `${actor}:aim:${body.work_day}`;
  const ticket = ticketFor(scope, intent ? { body, intent } : body);
  try {
    const result = await dailyApi.aimConfirm(body, ticket.key);
    dropTicket(scope, ticket.key);
    return result;
  } catch (error) {
    if (definiteAnswer(error)) dropTicket(scope, ticket.key);
    throw error;
  }
}
