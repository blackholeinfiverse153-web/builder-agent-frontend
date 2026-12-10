import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ExternalLink, RefreshCw, Send, Workflow } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { FIELD_CLASS } from '../common/fieldStyles';
import { Modal, preventRepeatedEnter } from '../common/Modal';
import { ApiError } from '../../services/api';
import { absoluteTime } from '../../services/notifications';
import {
  STATUS_POLL_INTERVAL_MS,
  STATUS_POLL_LIMIT_MS,
  STAND_IN_LABEL,
  PROGRESS_MAX,
  PROGRESS_MIN,
  PROGRESS_TEXT_MAX,
  emptyProgressDraft,
  integrationFailure,
  integrationOn,
  isIntegrationDisabled,
  niyantranApi,
  niyantranErrorCode,
  niyantranErrorText,
  niyantranTaskUrl,
  progressGate,
  progressProblems,
  progressRequest,
  reviewFinished,
  startStatusPolling,
  submitGate,
  verdictSummary,
  writeOutcomeUncertain,
  writeRetryAdvice,
  type IntegrationState,
  type PollEnd,
  type RunsView,
  type SubmitGate,
  type VerdictTone,
  type WriteGate,
} from '../../services/niyantran';
import type {
  NiyantranActionResult,
  NiyantranProgressDraft,
  NiyantranProgressRequest,
  NiyantranSubmissionPreview,
  NiyantranTaskStatus,
} from '../../types/niyantran';

// A flat sheet inside the task page's Hand-over station; fields use the shared 3:1 field edge.
const card = 'rounded-lg border border-surface-800 bg-surface-900 p-4 sm:p-5';
const labelClass = 'flex flex-col gap-1.5 text-sm font-medium text-surface-200';
const inputClass = `${FIELD_CLASS} py-2`;

export const PROGRESS_DIALOG_ID = 'niyantran-progress-preview';
export const SUBMISSION_DIALOG_ID = 'niyantran-submission-preview';
export const PANEL_TITLE_ID = 'niyantran-panel-title';
/** The buttons that open the dialogs: focus returns to them when a dialog closes. */
export const POST_PROGRESS_BUTTON_ID = 'niyantran-post-progress';
export const SUBMIT_BUTTON_ID = 'niyantran-submit';
/**
 * What the preview's digest is: the server hashes the JSON-encoded notes string, so a plain
 * SHA-256 of the notes text shown in the dialog gives a different value.
 */
export const NOTES_DIGEST_LABEL = 'Notes digest (SHA-256 of the JSON-encoded notes, as the server compares it)';

// ------------------------------------------------------------------ states and texts

/** The task's Niyantran status as the panel knows it. */
export type PanelStatusState =
  | { status: 'loading' }
  | { status: 'ready'; value: NiyantranTaskStatus; refreshing?: boolean }
  /** No import record for this task (404): the panel is not shown. */
  | { status: 'not_imported' }
  /** The operator left the integration off (503 integration_disabled). */
  | { status: 'off' }
  /** The last read failed; the previous values stay visible when there were any. */
  | { status: 'error'; message: string; value: NiyantranTaskStatus | null };

/**
 * The state after a failed status read, keeping what was already shown. A 404 means this
 * Builder task has no import record (or the server has no such route), except Niyantran's own
 * "record not found", which is shown as an error.
 */
export function statusFailure(error: unknown, current: PanelStatusState): PanelStatusState {
  if (isIntegrationDisabled(error)) return { status: 'off' };
  if (error instanceof ApiError && error.status === 404 && niyantranErrorCode(error) !== 'niyantran_not_found')
    return { status: 'not_imported' };
  const previous = current.status === 'ready' || current.status === 'error' ? current.value : null;
  return { status: 'error', message: niyantranErrorText(error), value: previous };
}

export type PollView =
  | { state: 'idle' }
  | { state: 'running'; checks: number; warning?: string }
  | { state: 'ended'; end: PollEnd; checks: number; message?: string };

/** What the polling line says (null when nothing is shown). */
export function pollText(poll: PollView): string | null {
  const seconds = STATUS_POLL_INTERVAL_MS / 1000;
  const minutes = STATUS_POLL_LIMIT_MS / 60000;
  if (poll.state === 'running')
    return `Waiting for the Parikshak result: checking Niyantran every ${seconds} s for up to ${minutes} minutes (check ${poll.checks}).${
      poll.warning ? ` The last check failed (${poll.warning}); retrying.` : ''
    }`;
  if (poll.state === 'ended' && poll.end === 'timeout')
    return `No final review result after ${minutes} minutes. Niyantran may still be reviewing: use Refresh status to check again.`;
  if (poll.state === 'ended' && poll.end === 'failed')
    // Server messages end with a full stop of their own.
    return `Automatic checking stopped: ${(poll.message ?? 'the status could not be read').replace(/[.\s]+$/, '')}. Use Refresh status to check again.`;
  if (poll.state === 'ended' && poll.end === 'final') return 'Niyantran finished the review.';
  return null;
}

export type PanelBusy = '' | 'refresh' | 'preview' | 'progress' | 'submit';
export interface PanelMessage {
  kind: 'notice' | 'error';
  text: string;
}

/** The notice after Niyantran accepted a submission or resubmission. */
export function submittedText(preview: Pick<NiyantranSubmissionPreview, 'action'>, result: NiyantranActionResult) {
  const verb = preview.action === 'resubmission' ? 'Resubmitted' : 'Submitted';
  const id = result.external_submission_id ? ` (submission ${result.external_submission_id})` : '';
  if (result.replayed)
    return `${verb} to Niyantran earlier with this same request${id}; nothing new was sent. Checking the review result.`;
  return `${verb} to Niyantran${id}. Niyantran now runs its Parikshak review.`;
}

/**
 * The error after a failed write. When its outcome is uncertain (it may still have reached
 * Niyantran) the line starts with `uncertainPrefix` instead of a plain "not sent", and says
 * whether a retry reuses the request key or is a new request (writeRetryAdvice).
 */
export function writeFailureText(prefix: string, error: unknown, uncertainPrefix = prefix) {
  return `${writeOutcomeUncertain(error) ? uncertainPrefix : prefix}: ${niyantranErrorText(error)}${writeRetryAdvice(error)}`;
}

/** A progress note whose outcome is unknown (a Niyantran 5xx or timeout, a lost answer): never "not posted". */
export const PROGRESS_OUTCOME_UNKNOWN = 'outcome unknown — it may have been stored; check Niyantran before re-sending.';
/** 409 progress_already_recorded: the answer to a re-send that Niyantran already had (nothing new was sent). */
export const PROGRESS_ALREADY_RECORDED =
  'Niyantran already has this note: an earlier send that Builder could not confirm reached it. Nothing new was sent, and Builder recorded the note as sent.';

/** The server found this exact note among your Niyantran progress entries and sent nothing (a success). */
export const progressAlreadyRecorded = (error: unknown) => niyantranErrorCode(error) === 'progress_already_recorded';

/**
 * Why a progress note did not post, in words. "Not posted" only for a definite refusal; an unknown
 * outcome (the server's `outcome_unknown: true`, request_in_progress, a lost answer) is "not
 * confirmed": the note may be stored, so the person checks Niyantran before sending it again. The
 * server's own words follow.
 */
export function progressFailureText(error: unknown): string {
  if (writeOutcomeUncertain(error)) return `Progress note not confirmed: ${PROGRESS_OUTCOME_UNKNOWN} ${niyantranErrorText(error)}`;
  return `Progress note not posted: ${niyantranErrorText(error)}`;
}

/** Why the shown values are the last stored observation, not a live read (null when live). */
export function staleText(value: NiyantranTaskStatus, readOnly: boolean): string | null {
  if (value.live !== false) return null;
  const when = value.fetched_at ? ` from ${absoluteTime(value.fetched_at)}` : '';
  if (readOnly) return `Showing the last observation${when}, recorded when a linked builder checked Niyantran.`;
  return `Showing the last observation${when}. ${value.message ?? 'Niyantran was not read live.'}`;
}

/** The link the user previewed for githubLink ('' when the Builder run link is sent). */
export const previewedLink = (preview: NiyantranSubmissionPreview) =>
  preview.github_link_source === 'provided' ? (preview.github_link ?? '') : '';

const TONE_CLASS: Record<VerdictTone, string> = {
  success: 'text-emerald-300',
  error: 'text-rose-300',
  warning: 'text-amber-300',
  neutral: 'text-surface-100',
};

/**
 * The colour a review line earns. A local Parikshak stand-in result is not a verdict, so it stays
 * in neutral ink whatever it says (its words carry the stand-in label); only a real Parikshak or
 * Niyantran reviewer outcome is coloured.
 */
export function verdictTone(tone: VerdictTone, standIn: boolean): VerdictTone {
  return standIn ? 'neutral' : tone;
}

/** "In Progress", "Approved": a Niyantran value joined by commas, never middle dots. */
const joined = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(', ');

// ------------------------------------------------------------------ views

function Reasons({ id, reasons }: { id: string; reasons: string[] }) {
  if (!reasons.length) return null;
  return (
    <ul id={id} className="list-disc space-y-1 pl-5 text-sm text-surface-300">
      {reasons.map((reason) => (
        <li key={reason}>{reason}</li>
      ))}
    </ul>
  );
}

/** The three text fields' labels: the panel's own by default; the Today page uses Niyantran's. */
export interface ProgressFieldLabels {
  notes: string;
  achievements: string;
  blockers: string;
}
export const PANEL_PROGRESS_LABELS: ProgressFieldLabels = {
  notes: 'Notes',
  achievements: 'Achievements',
  blockers: 'Blockers (“None” when there are none)',
};

export interface ProgressNoteFormProps {
  draft: NiyantranProgressDraft;
  problems: string[];
  busy: boolean;
  onDraft: (draft: NiyantranProgressDraft) => void;
  onPreview: () => void;
  /** Without it the form has no Cancel button (the Today page's end-of-day cards stay open). */
  onCancel?: () => void;
  /** Field labels; defaults to the panel's labels, which the browser checks wait for. */
  labels?: ProgressFieldLabels;
  /** Gives the fields and the preview button ids (`${idPrefix}-notes` …), for several forms on a page. */
  idPrefix?: string;
}

/** The progress note form; nothing is sent until its preview is confirmed. */
export function ProgressNoteForm({
  draft,
  problems,
  busy,
  onDraft,
  onPreview,
  onCancel,
  labels = PANEL_PROGRESS_LABELS,
  idPrefix,
}: ProgressNoteFormProps) {
  const id = (name: string) => (idPrefix ? `${idPrefix}-${name}` : undefined);
  return (
    <form
      aria-label="Progress note for Niyantran"
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onPreview();
      }}
    >
      <p role="note" className="rounded-lg border border-amber-700/60 bg-amber-950/30 p-3 text-sm text-amber-200">
        Sent to the local Niyantran as written. Do not include source code, secrets or email
        addresses.
      </p>
      <label className={labelClass}>
        {`Progress (${PROGRESS_MIN}–${PROGRESS_MAX}%)`}
        <input
          id={id('percentage')}
          type="number"
          min={PROGRESS_MIN}
          max={PROGRESS_MAX}
          step={1}
          required
          className={inputClass}
          value={draft.progress_percentage}
          disabled={busy}
          onChange={(event) =>
            onDraft({
              ...draft,
              progress_percentage: event.target.value === '' ? '' : Number(event.target.value),
            })
          }
        />
      </label>
      <label className={labelClass}>
        {labels.notes}
        <textarea
          id={id('notes')}
          rows={3}
          required
          maxLength={PROGRESS_TEXT_MAX}
          className={inputClass}
          value={draft.notes}
          disabled={busy}
          onChange={(event) => onDraft({ ...draft, notes: event.target.value })}
        />
      </label>
      <label className={labelClass}>
        {labels.achievements}
        <textarea
          id={id('achievements')}
          rows={2}
          required
          maxLength={PROGRESS_TEXT_MAX}
          className={inputClass}
          value={draft.achievements}
          disabled={busy}
          onChange={(event) => onDraft({ ...draft, achievements: event.target.value })}
        />
      </label>
      <label className={labelClass}>
        {labels.blockers}
        <textarea
          id={id('blockers')}
          rows={2}
          maxLength={PROGRESS_TEXT_MAX}
          className={inputClass}
          value={draft.blockers}
          disabled={busy}
          onChange={(event) => onDraft({ ...draft, blockers: event.target.value })}
        />
      </label>
      {problems.length > 0 && (
        <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-rose-300">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button id={id('preview')} type="submit" variant="secondary" disabled={busy}>
          Preview progress note
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

/**
 * Confirms a progress note: exactly the fields Builder sends. The dialog itself takes focus
 * (not Confirm), so a quick second Enter after the one that opened it sends nothing.
 */
export function ProgressPreviewDialog({
  request,
  displayId,
  busy,
  onConfirm,
  onClose,
  returnFocus,
  warnings = [],
  labels,
}: {
  request: NiyantranProgressRequest;
  displayId: string | null;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** Where focus goes on close if the form that opened the dialog is gone. */
  returnFocus?: () => (HTMLElement | null)[];
  /** What Niyantran will do besides storing the note (for example create today's aim), read before confirming. */
  warnings?: string[];
  /** The field labels the form used (the Today page uses Niyantran's own). */
  labels?: ProgressFieldLabels;
}) {
  const rows: [string, string][] = [
    ['Niyantran task', displayId ?? 'not recorded'],
    ['Progress', `${request.progress_percentage}%`],
    [labels?.notes ?? 'Notes', request.notes],
    [labels?.achievements ?? 'Achievements', request.achievements],
    [labels?.blockers ?? 'Blockers', request.blockers],
  ];
  return (
    <Modal
      id={PROGRESS_DIALOG_ID}
      title="Confirm progress note"
      description="Builder sends exactly these fields to Niyantran's progress endpoint for this task."
      busy={busy}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      <dl className="space-y-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-surface-400">{label}</dt>
            <dd className="mt-0.5 whitespace-pre-wrap break-words text-white">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-surface-400">
        Niyantran sets the task&apos;s progress to this value; a Pending or Approved task moves to
        In Progress. Builder never sends 100%, which would mark the task Completed.
      </p>
      {warnings.length > 0 && (
        <ul data-testid="progress-preview-warnings" className="list-disc space-y-1 rounded-lg border border-amber-700/60 bg-amber-950/30 py-3 pl-8 pr-3 text-sm text-amber-200">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button loading={busy} onClick={onConfirm} onKeyDown={preventRepeatedEnter} icon={<Send className="h-4 w-4" />}>
          Confirm and post
        </Button>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Back to edit
        </Button>
      </div>
    </Modal>
  );
}

export interface SubmissionPreviewDialogProps {
  preview: NiyantranSubmissionPreview;
  /** The GitHub link typed in the dialog ('' sends the Builder run link). */
  link: string;
  /** Why the last preview with a typed link failed (for example an invalid link). */
  linkProblem: string | null;
  busy: boolean;
  repreviewing: boolean;
  onLink: (link: string) => void;
  onRepreview: () => void;
  onConfirm: () => void;
  onClose: () => void;
  /** Where focus goes on close: the Submit button was disabled while the preview loaded. */
  returnFocus?: () => (HTMLElement | null)[];
}

/**
 * Confirms a submission: the exact notes and payload the Builder server prepared. The dialog
 * opens at its top with focus on itself (not on Confirm), so the notes are seen first.
 */
export function SubmissionPreviewDialog({
  preview,
  link,
  linkProblem,
  busy,
  repreviewing,
  onLink,
  onRepreview,
  onConfirm,
  onClose,
  returnFocus,
}: SubmissionPreviewDialogProps) {
  const resubmission = preview.action === 'resubmission';
  const empty = !preview.notes.trim();
  // Only what was previewed is sent: a changed link needs a fresh preview first.
  const linkChanged = link.trim() !== previewedLink(preview);
  return (
    <Modal
      id={SUBMISSION_DIALOG_ID}
      title={resubmission ? 'Confirm resubmission to Niyantran' : 'Confirm submission to Niyantran'}
      description="Exactly what Builder sends. Niyantran then runs its Parikshak review and decides the outcome."
      busy={busy || repreviewing}
      wide
      onClose={onClose}
      returnFocus={returnFocus}
    >
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-surface-400">Request</dt>
          <dd className="text-white">
            {resubmission ? 'Resubmission of the submission Niyantran rejected' : 'New submission for review'}
            {preview.method && preview.path ? (
              <span className="block break-all font-mono text-surface-300">
                {preview.method} {preview.path}
              </span>
            ) : null}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-surface-400">githubLink sent</dt>
          <dd className="break-all font-mono text-white">{preview.github_link || 'none (empty)'}</dd>
          <dd className="text-surface-400">
            {preview.github_link_source === 'provided'
              ? 'The GitHub link you entered.'
              : preview.github_link_source === 'builder_run'
                ? 'The Builder coding run link.'
                : null}
          </dd>
        </div>
        <div>
          <dt className="text-surface-400">Notes</dt>
          <dd className="text-white">{preview.word_count} words</dd>
        </div>
        {preview.coding_run_id && (
          <div className="min-w-0">
            <dt className="text-surface-400">Accepted coding run</dt>
            <dd className="break-all font-mono text-white">{preview.coding_run_id}</dd>
          </div>
        )}
        {preview.tests && (
          <div>
            <dt className="text-surface-400">Tests reported</dt>
            <dd className="text-white">
              {preview.tests.passed} passed, {preview.tests.failed} failed (of {preview.tests.total})
            </dd>
          </div>
        )}
        {preview.notes_sha256 && (
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-surface-400">{NOTES_DIGEST_LABEL}</dt>
            <dd className="break-all font-mono text-surface-300">{preview.notes_sha256}</dd>
          </div>
        )}
      </dl>
      <div className="space-y-1">
        <p className="text-base font-semibold text-white">Notes as they will be sent</p>
        <pre aria-label="Submission notes" tabIndex={0} className="ide-terminal max-h-80 overflow-auto">
          {preview.notes || '(no notes)'}
        </pre>
      </div>
      {preview.payload && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-brand-300">Full request payload (JSON)</summary>
          <pre className="ide-terminal mt-2 max-h-64 overflow-auto">{JSON.stringify(preview.payload, null, 2)}</pre>
        </details>
      )}
      <form
        aria-label="GitHub link for the submission"
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!repreviewing && !busy) onRepreview();
        }}
      >
        <label className={labelClass}>
          GitHub link (optional)
          <input
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://github.com/<owner>/<repository>"
            className={`${inputClass} font-mono`}
            value={link}
            disabled={busy || repreviewing}
            onChange={(event) => onLink(event.target.value)}
          />
        </label>
        <p className="text-sm text-surface-400">
          Leave it empty to send the Builder coding run link. After changing it, preview again: only
          a previewed request can be sent.
        </p>
        {linkProblem && (
          <p role="alert" className="text-sm text-rose-300">
            {linkProblem}
          </p>
        )}
        <Button type="submit" variant="outline" loading={repreviewing} disabled={busy || !linkChanged}>
          Preview with this link
        </Button>
      </form>
      <p className="text-sm text-surface-400">
        The Builder server prepared these notes from this task, its plan approval, the accepted
        coding run and its test evidence. Check them before sending: Niyantran keeps what you send.
      </p>
      {empty && (
        <p role="alert" className="text-sm text-rose-300">
          The server returned no notes to send. Close this dialog and refresh the status.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          loading={busy}
          disabled={empty || linkChanged || repreviewing}
          onClick={onConfirm}
          onKeyDown={preventRepeatedEnter}
          icon={<Send className="h-4 w-4" />}
        >
          {resubmission ? 'Confirm and resubmit' : 'Confirm and submit'}
        </Button>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
      </div>
      {linkChanged && !empty && (
        <p className="text-sm text-amber-200">Preview the changed link before confirming.</p>
      )}
    </Modal>
  );
}

/** One fact of the panel: a label, then its value. */
function PanelFact({ label, wide = false, testId, valueClass = 'text-white', children }: {
  label: string;
  wide?: boolean;
  testId?: string;
  valueClass?: string;
  children: ReactNode;
}) {
  return (
    <div className={`min-w-0 ${wide ? 'sm:col-span-2' : ''}`.trim()}>
      <dt className="text-surface-400">{label}</dt>
      <dd data-testid={testId} className={`break-words ${valueClass}`}>
        {children}
      </dd>
    </div>
  );
}

export interface NiyantranPanelViewProps {
  externalRef: string | null;
  integration: IntegrationState;
  status: PanelStatusState;
  /** Candidates see the status only. */
  readOnly: boolean;
  progress: WriteGate;
  submit: SubmitGate;
  busy: PanelBusy;
  message: PanelMessage | null;
  poll: PollView;
  progressOpen: boolean;
  progressForm: Omit<ProgressNoteFormProps, 'busy'>;
  onRefresh: () => void;
  onOpenProgress: () => void;
  onPreviewSubmission: () => void;
  onStopPolling: () => void;
}

/** The panel's content. No hooks, so every state renders in tests. */
export function NiyantranPanelView({
  externalRef,
  integration,
  status,
  readOnly,
  progress,
  submit,
  busy,
  message,
  poll,
  progressOpen,
  progressForm,
  onRefresh,
  onOpenProgress,
  onPreviewSubmission,
  onStopPolling,
}: NiyantranPanelViewProps) {
  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        {/* Focusable by script only: focus returns here when a dialog closes and its opener is disabled. */}
        <h3
          id={PANEL_TITLE_ID}
          tabIndex={-1}
          className="flex items-center gap-2 rounded-sm text-lg font-semibold text-white"
        >
          <Workflow aria-hidden="true" className="h-5 w-5 text-surface-400" />
          Niyantran
        </h3>
        <p className="mt-1 max-w-prose text-sm text-surface-300">
          Imported from the local Niyantran (local test account). Builder shows what it last
          observed there. Progress notes and review submissions go to Niyantran only after you
          preview and confirm them; Niyantran and its Parikshak review decide the outcome.
        </p>
      </div>
      {status.status !== 'off' && (
        <Button
          variant="outline"
          icon={<RefreshCw className="h-4 w-4" />}
          disabled={busy !== '' || status.status === 'loading'}
          onClick={onRefresh}
        >
          Refresh status
        </Button>
      )}
    </div>
  );
  if (status.status === 'off')
    return (
      <section aria-labelledby={PANEL_TITLE_ID} data-testid="niyantran-panel" className={card}>
        {header}
        <p className="mt-4 text-sm text-surface-400">
          This task records the reference{' '}
          <span className="break-all font-mono text-surface-200">{externalRef}</span>. The Niyantran
          integration is off on this server, so Builder does not contact Niyantran and cannot show
          its status.
        </p>
      </section>
    );
  const value = status.status === 'ready' || status.status === 'error' ? status.value : null;
  const webUrl = integration.status === 'ready' ? integration.value.web_url : null;
  const link = value ? niyantranTaskUrl(webUrl, value.external_id, value.web_link) : null;
  const verdict = verdictSummary(value);
  const parikshak = value?.parikshak ?? null;
  const tone = verdictTone(verdict.tone, !!parikshak?.stand_in);
  const stale = value ? staleText(value, readOnly) : null;
  const pollLine = pollText(poll);
  const lastAction = value?.last_action ?? null;
  const submitLabel = submit.action === 'resubmission' ? 'Resubmit to Niyantran' : 'Submit to Niyantran for review';
  return (
    <section aria-labelledby={PANEL_TITLE_ID} data-testid="niyantran-panel" className={card}>
      {header}
      {status.status === 'loading' && (
        <p role="status" className="mt-4 text-sm text-surface-400">
          Loading the Niyantran status…
        </p>
      )}
      {status.status === 'error' && (
        <p role="alert" className="mt-4 text-sm text-rose-300">
          The Niyantran status could not load: {status.message}
          {value ? ' The values below were observed earlier.' : ''}
        </p>
      )}
      {integration.status === 'error' && (
        <p role="alert" className="mt-4 text-sm text-rose-300">
          The Niyantran connection status could not load: {integration.message}
        </p>
      )}
      {stale && (
        <p data-testid="niyantran-stale" className="mt-4 rounded-lg border border-amber-700/60 bg-amber-950/30 p-3 text-sm text-amber-200">
          {stale}
        </p>
      )}
      {value && (
        <dl data-testid="niyantran-facts" className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <PanelFact label="Niyantran ID">
            <span className="block break-all font-mono">{value.display_id ?? externalRef ?? 'not recorded'}</span>
            {link && (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-brand-300 hover:underline"
              >
                Open in local Niyantran
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </PanelFact>
          <PanelFact label="Niyantran status (last observed)">{value.task_status ?? 'not recorded'}</PanelFact>
          {value.progress !== null && <PanelFact label="Progress in Niyantran">{value.progress}%</PanelFact>}
          <PanelFact label="Observed at">
            {value.fetched_at ? absoluteTime(value.fetched_at) : 'not recorded'}
            {status.status === 'ready' && status.refreshing ? ' (refreshing…)' : ''}
          </PanelFact>
          <PanelFact label="Review" testId="niyantran-verdict" valueClass={TONE_CLASS[tone]}>
            {verdict.text}
          </PanelFact>
          {parikshak && (
            <PanelFact label="Parikshak result (via Niyantran)" wide>
              <div className="mt-0.5 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span>
                    {joined(
                      `${parikshak.status ?? 'No verdict yet'}${parikshak.state ? ` (${parikshak.state.split('_').join(' ')})` : ''}`,
                      parikshak.score !== null && `score ${parikshak.score}/100`,
                      parikshak.readiness,
                      parikshak.result && parikshak.result !== parikshak.status && `result ${parikshak.result}`,
                    )}
                  </span>
                  {/* A stand-in is not a verdict: graphite, never success or warning colours. */}
                  {parikshak.stand_in ? (
                    <Badge variant="neutral">{STAND_IN_LABEL}</Badge>
                  ) : (
                    <span className="text-surface-400">as reported by Niyantran</span>
                  )}
                </p>
                {parikshak.decided_by === 'niyantran_human_review' && (
                  <p className="text-surface-300">Decided by a reviewer in Niyantran.</p>
                )}
                {parikshak.reviewed_at && (
                  <p className="text-surface-400">Reviewed {absoluteTime(parikshak.reviewed_at)}</p>
                )}
                {parikshak.review && (
                  <details>
                    <summary className="cursor-pointer text-sm font-medium text-brand-300">
                      Review text stored in Niyantran
                    </summary>
                    <p className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md border border-surface-800 bg-surface-950 p-3 text-surface-200">
                      {parikshak.review}
                    </p>
                  </details>
                )}
              </div>
            </PanelFact>
          )}
          {value.human_review && (
            <PanelFact label="Human review in Niyantran" wide>
              {joined(
                `${value.human_review.status ?? 'recorded'}${value.human_review.reviewer ? ` by ${value.human_review.reviewer}` : ''}`,
                value.human_review.reviewed_at && absoluteTime(value.human_review.reviewed_at),
              )}
            </PanelFact>
          )}
          {lastAction && (
            <PanelFact label="Last request Builder sent" wide>
              {joined(
                `${(lastAction.action ?? 'request').split('_').join(' ')} (${lastAction.status ?? 'status not recorded'})`,
                lastAction.created_at && absoluteTime(lastAction.created_at),
              )}
              {lastAction.trace_id ? (
                <span className="block break-all font-mono text-surface-400">trace {lastAction.trace_id}</span>
              ) : null}
            </PanelFact>
          )}
        </dl>
      )}
      {pollLine && (
        <div
          role="status"
          aria-live="polite"
          data-testid="niyantran-polling"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-surface-800 bg-surface-950 p-3 text-sm text-surface-200"
        >
          <span>{pollLine}</span>
          {poll.state === 'running' && (
            <Button variant="outline" onClick={onStopPolling}>
              Stop checking
            </Button>
          )}
        </div>
      )}
      {message && (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-md border p-3 text-sm ${
            message.kind === 'error'
              ? 'border-rose-800 bg-rose-950/30 text-rose-200'
              : 'border-surface-700 bg-surface-950 text-surface-100'
          }`}
        >
          {message.text}
        </p>
      )}
      {!readOnly && (
        <div className="mt-5 grid gap-5 border-t border-surface-800 pt-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <h4 className="text-base font-semibold text-white">Progress note</h4>
            {progressOpen && progress.enabled ? (
              <ProgressNoteForm {...progressForm} busy={busy !== ''} />
            ) : (
              <>
                <Button
                  id={POST_PROGRESS_BUTTON_ID}
                  variant="secondary"
                  disabled={!progress.enabled || busy !== ''}
                  aria-describedby={progress.enabled ? undefined : 'niyantran-progress-blockers'}
                  onClick={onOpenProgress}
                >
                  Post progress note
                </Button>
                <Reasons id="niyantran-progress-blockers" reasons={progress.reasons} />
              </>
            )}
          </div>
          <div className="min-w-0 space-y-3">
            <h4 className="text-base font-semibold text-white">Review submission</h4>
            <Button
              id={SUBMIT_BUTTON_ID}
              disabled={!submit.enabled || busy !== '' || poll.state === 'running'}
              loading={busy === 'preview'}
              aria-describedby={submit.enabled ? undefined : 'niyantran-submit-blockers'}
              onClick={onPreviewSubmission}
              icon={<Send className="h-4 w-4" />}
            >
              {submitLabel}
            </Button>
            <Reasons id="niyantran-submit-blockers" reasons={submit.reasons} />
            <p className="text-sm text-surface-300">
              You see the exact notes before anything is sent. Builder never approves, closes or
              reviews Niyantran tasks.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ container

export interface NiyantranPanelProps {
  taskId: string;
  externalRef: string | null;
  archived: boolean;
  viewerId: string;
  /** Builder account that created the task or is its assignee. */
  canAct: boolean;
  candidate: boolean;
  /** The task's coding runs (an accepted one is required to submit). */
  runs: RunsView;
  /**
   * Reports what the panel last observed, for the task route: the Niyantran status (null when
   * none is loaded) and whether the panel is shown at all (false without an import record, on a
   * server without the integration, or for a candidate the status is not shared with). Read
   * only: it never changes what the panel loads or sends.
   */
  onStatus?: (value: NiyantranTaskStatus | null, shown: boolean) => void;
}

type DialogState =
  | null
  | { kind: 'progress'; request: NiyantranProgressRequest }
  | {
      kind: 'submission';
      preview: NiyantranSubmissionPreview;
      link: string;
      linkProblem: string | null;
      repreviewing: boolean;
    };

/** An element of this page by id, read when a dialog closes (null without a DOM). */
const byId = (id: string) => (typeof document === 'undefined' ? null : document.getElementById(id));

const CANDIDATE_INTEGRATION: IntegrationState = {
  status: 'unavailable',
  reason: 'forbidden',
  message: 'Connected accounts are available to builder accounts.',
};

/**
 * TaskDetail → Niyantran: shown for a task imported from the local Niyantran (its reference
 * starts with `niyantran:` and the server has an import record for it).
 */
export function NiyantranPanel({ taskId, externalRef, archived, viewerId, canAct, candidate, runs, onStatus }: NiyantranPanelProps) {
  const [integration, setIntegration] = useState<IntegrationState>(
    candidate ? CANDIDATE_INTEGRATION : { status: 'loading' },
  );
  const [status, setStatus] = useState<PanelStatusState>({ status: 'loading' });
  const [busy, setBusy] = useState<PanelBusy>('');
  const [message, setMessage] = useState<PanelMessage | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const [draft, setDraft] = useState<NiyantranProgressDraft>(emptyProgressDraft);
  const [problems, setProblems] = useState<string[]>([]);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [poll, setPoll] = useState<PollView>({ state: 'idle' });
  const live = useRef(true);
  const statusSequence = useRef(0);
  const integrationSequence = useRef(0);
  const stopPolling = useRef<(() => void) | null>(null);

  const loadIntegration = async () => {
    // Candidates cannot link an account (builder accounts only): no request is made.
    if (candidate) return;
    const seq = ++integrationSequence.current;
    try {
      const value = await niyantranApi.status();
      if (live.current && seq === integrationSequence.current) setIntegration({ status: 'ready', value });
    } catch (error) {
      if (live.current && seq === integrationSequence.current) setIntegration(integrationFailure(error));
    }
  };
  const loadStatus = async () => {
    const seq = ++statusSequence.current;
    setStatus((current) =>
      current.status === 'ready'
        ? { ...current, refreshing: true }
        : current.status === 'error'
          ? current
          : { status: 'loading' },
    );
    try {
      const value = await niyantranApi.taskStatus(taskId);
      if (live.current && seq === statusSequence.current) setStatus({ status: 'ready', value });
    } catch (error) {
      if (live.current && seq === statusSequence.current) setStatus((current) => statusFailure(error, current));
    }
  };
  useEffect(() => {
    live.current = true;
    void loadIntegration();
    void loadStatus();
    return () => {
      live.current = false;
      statusSequence.current += 1;
      integrationSequence.current += 1;
      stopPolling.current?.();
      stopPolling.current = null;
    };
  }, [taskId]);

  const refresh = async () => {
    setBusy('refresh');
    setMessage(null);
    try {
      await Promise.all([loadIntegration(), loadStatus()]);
    } finally {
      if (live.current) setBusy('');
    }
  };

  /**
   * Polls after a submission (or resubmission: `action`) sent at `since`; undefined when the
   * server replayed an earlier send. Only a live observation made after it, showing this
   * resubmission, can end the checks; a stored one is retried with its reason.
   */
  const beginPolling = (since: number | undefined, action: NiyantranSubmissionPreview['action']) => {
    stopPolling.current?.();
    let checks = 0;
    setPoll({ state: 'running', checks: 0 });
    stopPolling.current = startStatusPolling({
      load: () => niyantranApi.taskStatus(taskId),
      isFinal: (value) => reviewFinished(value, since, action),
      onStatus: (value, count) => {
        if (!live.current) return;
        checks = count;
        statusSequence.current += 1; // An older manual refresh must not replace this read.
        setStatus({ status: 'ready', value });
        setPoll({ state: 'running', checks: count });
      },
      onRetry: (error, count) => {
        checks = count;
        if (live.current) setPoll({ state: 'running', checks: count, warning: niyantranErrorText(error) });
      },
      onEnd: (end, error) => {
        stopPolling.current = null;
        if (live.current)
          setPoll({ state: 'ended', end, checks, message: error ? niyantranErrorText(error) : undefined });
      },
    });
  };

  const previewProgress = () => {
    const found = progressProblems(draft);
    setProblems(found);
    if (!found.length) setDialog({ kind: 'progress', request: progressRequest(draft) });
  };
  const confirmProgress = async (request: NiyantranProgressRequest) => {
    setBusy('progress');
    setMessage(null);
    try {
      const result = await niyantranApi.postProgress(viewerId, taskId, request);
      if (!live.current) return;
      setDialog(null);
      setProgressOpen(false);
      setDraft(emptyProgressDraft());
      setMessage({
        kind: 'notice',
        text: result.replayed
          ? 'This progress note was already posted with the same request; nothing new was sent.'
          : `Progress note posted to Niyantran (${request.progress_percentage}%).`,
      });
      void loadStatus();
    } catch (error) {
      if (!live.current) return;
      setDialog(null);
      if (progressAlreadyRecorded(error)) {
        // Niyantran already has this exact note: a success, nothing new was sent.
        setProgressOpen(false);
        setDraft(emptyProgressDraft());
        setMessage({ kind: 'notice', text: PROGRESS_ALREADY_RECORDED });
        void loadStatus();
        return;
      }
      // The draft stays in the form, so nothing typed is lost.
      setMessage({ kind: 'error', text: progressFailureText(error) });
    } finally {
      if (live.current) setBusy('');
    }
  };

  const previewSubmission = async () => {
    setBusy('preview');
    setMessage(null);
    try {
      const preview = await niyantranApi.previewSubmission(taskId);
      if (live.current)
        setDialog({ kind: 'submission', preview, link: previewedLink(preview), linkProblem: null, repreviewing: false });
    } catch (error) {
      if (live.current)
        setMessage({ kind: 'error', text: `The submission preview could not load: ${niyantranErrorText(error)}` });
    } finally {
      if (live.current) setBusy('');
    }
  };
  const repreview = async (link: string) => {
    setDialog((current) => (current?.kind === 'submission' ? { ...current, repreviewing: true, linkProblem: null } : current));
    try {
      const preview = await niyantranApi.previewSubmission(taskId, link);
      if (live.current)
        setDialog((current) =>
          current?.kind === 'submission'
            ? { ...current, preview, link: previewedLink(preview), repreviewing: false }
            : current,
        );
    } catch (error) {
      if (live.current)
        setDialog((current) =>
          current?.kind === 'submission'
            ? { ...current, repreviewing: false, linkProblem: niyantranErrorText(error) }
            : current,
        );
    }
  };
  const confirmSubmission = async (preview: NiyantranSubmissionPreview) => {
    setBusy('submit');
    setMessage(null);
    const sentAt = Date.now();
    try {
      const result = await niyantranApi.submit(viewerId, taskId, preview);
      if (!live.current) return;
      setDialog(null);
      setMessage({ kind: 'notice', text: submittedText(preview, result) });
      beginPolling(result.replayed ? undefined : sentAt, preview.action);
    } catch (error) {
      if (!live.current) return;
      setDialog(null);
      const resubmission = preview.action === 'resubmission';
      setMessage({
        kind: 'error',
        text: writeFailureText(
          resubmission ? 'Not resubmitted' : 'Not submitted',
          error,
          resubmission ? 'Resubmission not confirmed' : 'Submission not confirmed',
        ),
      });
      void loadStatus();
    } finally {
      if (live.current) setBusy('');
    }
  };

  const hidden =
    status.status === 'not_imported' ||
    (integration.status === 'unavailable' && integration.reason === 'not_supported') ||
    // Candidates see the panel only when the server shares the status with them.
    (candidate && status.status !== 'ready');
  const observed = status.status === 'ready' || status.status === 'error' ? status.value : null;
  const report = useRef(onStatus);
  report.current = onStatus;
  useEffect(() => {
    report.current?.(hidden ? null : observed, !hidden);
  }, [observed, hidden]);

  if (hidden) return null;

  const integrationValue = integration.status === 'ready' ? integration.value : null;
  const value = status.status === 'ready' || status.status === 'error' ? status.value : null;
  const gateInput = { integration: integrationValue, status: value, canAct, archived };
  const progress = progressGate(gateInput);
  const submit = submitGate({ ...gateInput, runs });
  const off = status.status === 'off' || (integrationValue !== null && !integrationOn(integrationValue));
  return (
    <>
      <NiyantranPanelView
        externalRef={externalRef}
        integration={integration}
        status={off ? { status: 'off' } : status}
        readOnly={candidate}
        progress={progress}
        submit={submit}
        busy={busy}
        message={message}
        poll={poll}
        progressOpen={progressOpen}
        progressForm={{
          draft,
          problems,
          onDraft: setDraft,
          onPreview: previewProgress,
          onCancel: () => {
            setProgressOpen(false);
            setProblems([]);
          },
        }}
        onRefresh={() => void refresh()}
        onOpenProgress={() => {
          setProgressOpen(true);
          setMessage(null);
        }}
        onPreviewSubmission={() => void previewSubmission()}
        onStopPolling={() => {
          stopPolling.current?.();
          stopPolling.current = null;
          setPoll({ state: 'idle' });
        }}
      />
      {dialog?.kind === 'progress' && (
        <ProgressPreviewDialog
          request={dialog.request}
          displayId={value?.display_id ?? null}
          busy={busy === 'progress'}
          onConfirm={() => void confirmProgress(dialog.request)}
          onClose={() => setDialog(null)}
          returnFocus={() => [byId(POST_PROGRESS_BUTTON_ID), byId(PANEL_TITLE_ID)]}
        />
      )}
      {dialog?.kind === 'submission' && (
        <SubmissionPreviewDialog
          preview={dialog.preview}
          link={dialog.link}
          linkProblem={dialog.linkProblem}
          busy={busy === 'submit'}
          repreviewing={dialog.repreviewing}
          onLink={(link) =>
            setDialog((current) => (current?.kind === 'submission' ? { ...current, link, linkProblem: null } : current))
          }
          onRepreview={() => void repreview(dialog.link)}
          onConfirm={() => void confirmSubmission(dialog.preview)}
          onClose={() => setDialog(null)}
          returnFocus={() => [byId(SUBMIT_BUTTON_ID), byId(PANEL_TITLE_ID)]}
        />
      )}
    </>
  );
}
