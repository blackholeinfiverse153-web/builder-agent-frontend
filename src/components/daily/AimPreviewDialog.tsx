import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { CopyButton } from '../common/CopyButton';
import { FIELD_CLASS } from '../common/fieldStyles';
import { Modal, preventRepeatedEnter } from '../common/Modal';
import { ApiError } from '../../services/api';
import { confirmAim } from '../../services/daily';
import { niyantranErrorCode, niyantranErrorText, writeOutcomeUncertain } from '../../services/niyantran';
import { AIM_LINE_MAX, PREVIEW_STATE_TEXT, addable, aimLineProblems, cannotPostText, mergeAim } from './aimMerge';
import type { AimConfirmRequest, AimConfirmResult, AimPreview, AimPreviewLine } from '../../types/daily';

export const AIM_DIALOG_ID = 'aim-preview-dialog';
export const AIM_DIALOG_TITLE = 'Preview your Niyantran aim';
export const AIM_CONFIRM_LABEL = 'Confirm and post to Niyantran';
export const VISIBILITY_NOTE = 'Anyone signed in to Niyantran can read this.';

export interface LineDraft extends AimPreviewLine {
  /** Ticked to be added (only new lines can be). */
  included: boolean;
}

/** New lines start ticked when the server includes them by default (imported tasks); others are opt-in. */
export const initialLineDrafts = (preview: Pick<AimPreview, 'lines'>): LineDraft[] =>
  preview.lines.map((line) => ({ ...line, included: addable(line) && line.included_by_default }));

export const includedLines = (drafts: LineDraft[]) => drafts.filter((line) => line.included && addable(line));

/** A fresh confirmation intent for one preview (part of the AIM confirm's request-key identity). */
export const newIntent = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/** Whether Builder can post from this preview (otherwise the lines are offered for copying). */
export const postable = (preview: Pick<AimPreview, 'copy_only' | 'can_post'>) => !preview.copy_only && preview.can_post;

/** The confirm body: the ticked lines as edited, against the aim text the preview showed. */
export function confirmRequest(preview: AimPreview, drafts: LineDraft[]): AimConfirmRequest {
  return {
    confirm: true,
    work_day: preview.work_day,
    expected_aim_sha256: preview.existing_sha256,
    expected_updated_at: preview.expected_updated_at,
    lines: includedLines(drafts).map((line) => ({ task_id: line.task_id, text: line.text.trim() })),
  };
}

/** What a confirmation did, in words. "Posted" only when Niyantran echoed exactly what Builder sent. */
export function aimResultText(result: Pick<AimConfirmResult, 'state' | 'replayed' | 'lines'>): { tone: 'notice' | 'warning'; text: string } {
  const count = result.lines.length;
  const lines = `${count} line${count === 1 ? '' : 's'}`;
  const replay = result.replayed ? ' (the server answered from its record of this same request; nothing new was sent)' : '';
  if (result.state === 'sent')
    return { tone: 'notice', text: `Posted ${lines} to your Niyantran aim${replay}. Niyantran showed exactly the text Builder sent.` };
  if (result.state === 'unverified')
    return {
      tone: 'warning',
      text: `Niyantran accepted the post${replay}, but its aim text differs from what Builder sent. Check your aim in Niyantran.`,
    };
  return {
    tone: 'warning',
    text: `The outcome is not known${replay}: Niyantran may have stored the ${lines}. Preview again before posting again; Builder looks for its lines first.`,
  };
}

/** Why a confirmation failed, and whether a fresh preview is the way on. */
export function aimErrorText(error: unknown): { text: string; repreview: boolean } {
  const code = niyantranErrorCode(error);
  switch (code) {
    case 'aim_changed':
      return { text: 'Your Niyantran aim changed since this preview, so nothing was sent. Preview again to see the current text.', repreview: true };
    case 'aim_closed':
      return { text: `Your aim is closed for today in Niyantran, so nothing was sent. ${PREVIEW_STATE_TEXT.skipped_closed}`, repreview: false };
    case 'aim_line_removed_by_user':
      return { text: `${PREVIEW_STATE_TEXT.removed_by_user} Nothing was sent.`, repreview: true };
    case 'request_key_conflict':
      return { text: 'This request key was already used for other lines, so nothing was sent. Preview again.', repreview: true };
    case 'request_in_progress':
      return {
        text: 'The Builder server has no recorded outcome for this same request yet. Wait a moment, then preview again: Builder looks for its lines before posting.',
        repreview: true,
      };
  }
  if (writeOutcomeUncertain(error))
    return {
      text: `${niyantranErrorText(error)} The outcome is not known: Niyantran may have stored the lines. Preview again before posting again (a retry of this same post reuses its request key).`,
      repreview: true,
    };
  const tail = error instanceof ApiError && error.status >= 400 && error.status < 500 ? ' Nothing was sent.' : '';
  return { text: `${niyantranErrorText(error)}${tail}`, repreview: false };
}

/** Why Builder did not read the aim, for the "Your aim now" block of a copy-only preview. */
const NOT_READ_REASON: Record<string, string> = {
  integration_disabled: 'the Niyantran integration is off on this server',
  niyantran_off: 'the Niyantran integration is off on this server',
  niyantran_not_linked: 'your Niyantran account is not linked',
  not_linked: 'your Niyantran account is not linked',
  niyantran_relink_required: 'your Niyantran link must be renewed',
  relink_required: 'your Niyantran link must be renewed',
};

/**
 * "Your aim now", as far as Builder knows it. A copy-only preview without an aim was built without
 * reading Niyantran (off, not linked, relink needed, or the read failed), so whether you have an
 * aim today is unknown: only a real read that found none says "(no aim yet today)".
 */
export function currentAimText(preview: Pick<AimPreview, 'aim' | 'copy_only' | 'existing_text' | 'cannot_post_reasons'>): string {
  if (preview.aim !== null) return preview.existing_text || '(empty)';
  if (!preview.copy_only) return '(no aim yet today)';
  const reasons = [...new Set(preview.cannot_post_reasons.map((code) => NOT_READ_REASON[code] ?? code.replace(/_/g, ' ')))];
  return `Not read: Builder did not read your Niyantran aim${reasons.length ? ` (${reasons.join('; ')})` : ''}, so whether you have one today is not known.`;
}

/** The merged aim with Builder's new lines marked, as it would read after posting. */
function MergedText({ existing, lines }: { existing: string; lines: string[] }) {
  const head = existing ? existing.replace(/\s+$/, '') : '';
  return (
    <pre
      aria-label="Your aim after posting"
      className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md border border-surface-800 bg-surface-950 p-3 text-sm text-surface-100"
    >
      {head}
      {head && lines.length ? '\n' : ''}
      {lines.map((line, index) => (
        <span key={index}>
          {index > 0 ? '\n' : ''}
          <mark className="rounded-sm bg-brand-500/15 text-white">{line}</mark>
        </span>
      ))}
    </pre>
  );
}

export interface AimPreviewViewProps {
  preview: AimPreview;
  drafts: LineDraft[];
  busy: boolean;
  error: { text: string; repreview: boolean } | null;
  repreviewing?: boolean;
  onToggle: (lineId: string, included: boolean) => void;
  onEdit: (lineId: string, text: string) => void;
  onConfirm: () => void;
  onRepreview?: () => void;
  onClose: () => void;
  onCopied?: (line: LineDraft) => void;
  /** A line above everything, for example what /start just recorded. */
  intro?: string | null;
  /** The answer of a confirmation: shown in place of the confirm button (the app has no toasts). */
  result?: { tone: 'notice' | 'warning'; text: string } | null;
  /** Where focus goes on close when the element that opened the dialog is gone. */
  returnFocus?: () => (HTMLElement | null)[];
}

/** The dialog's content. Only Modal's own hooks, so every state renders in tests. */
export function AimPreviewView({
  preview,
  drafts,
  busy,
  error,
  repreviewing = false,
  onToggle,
  onEdit,
  onConfirm,
  onRepreview,
  onClose,
  onCopied,
  intro = null,
  result = null,
  returnFocus,
}: AimPreviewViewProps) {
  const canPost = postable(preview) && !result;
  const chosen = includedLines(drafts);
  const problems = chosen.flatMap((line) => aimLineProblems(line.text, line.ref).map((problem) => ({ line, problem })));
  const merged = mergeAim(preview.existing_text, chosen.map((line) => line.text.trim()));
  const blocked = !canPost || !chosen.length || problems.length > 0 || repreviewing;
  const reasonId = `${AIM_DIALOG_ID}-blocked`;
  const blockedReason = !canPost
    ? 'Builder cannot post from here; copy the lines instead.'
    : !chosen.length
      ? 'Tick at least one new line to post.'
      : problems.length
        ? 'Correct the lines listed above first.'
        : '';
  return (
    <Modal
      id={AIM_DIALOG_ID}
      title={AIM_DIALOG_TITLE}
      description={`Builder adds its lines to your Niyantran aim for ${preview.work_day} and changes nothing else. Nothing is sent until you confirm.`}
      busy={busy}
      wide
      onClose={onClose}
      returnFocus={returnFocus}
    >
      {intro && (
        <p role="status" className="rounded-md border border-surface-700 bg-surface-950 p-3 text-sm text-surface-100">
          {intro}
        </p>
      )}
      <p role="note" className="rounded-lg border border-amber-700/60 bg-amber-950/30 p-3 text-sm text-amber-200">
        {preview.visibility_note?.trim() || VISIBILITY_NOTE}
      </p>
      {preview.warnings.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-amber-200">
          {preview.warnings.map((warning) => (
            <li key={warning.code}>{warning.message}</li>
          ))}
        </ul>
      )}
      {!canPost && !result && (
        <div className="space-y-1 text-sm text-surface-200">
          {(preview.cannot_post_reasons.length ? preview.cannot_post_reasons : ['niyantran_off']).map((code) => (
            <p key={code}>{cannotPostText(code)}</p>
          ))}
        </div>
      )}
      <fieldset className="space-y-3">
        <legend className="text-base font-semibold text-white">Lines Builder adds</legend>
        {drafts.length === 0 && <p className="text-sm text-surface-300">No task of today has a line to add.</p>}
        {drafts.map((line) => {
          const editable = canPost && addable(line);
          const lineProblems = line.included ? aimLineProblems(line.text, line.ref) : [];
          const problemId = `${AIM_DIALOG_ID}-${line.line_id}-problems`;
          return (
            <div key={line.line_id} className="space-y-2 rounded-lg border border-surface-800 p-3" data-aim-line={line.task_id}>
              <div className="flex flex-wrap items-center gap-2">
                {editable ? (
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-surface-200">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-500"
                      checked={line.included}
                      disabled={busy}
                      onChange={(event) => onToggle(line.line_id, event.target.checked)}
                    />
                    Add this line
                  </label>
                ) : null}
                <Badge variant="neutral">{PREVIEW_STATE_TEXT[line.state] ?? line.state}</Badge>
                {!line.imported && line.state === 'new' && (
                  <span className="text-sm text-surface-400">Not imported from Niyantran: added only when you tick it.</span>
                )}
              </div>
              {editable ? (
                <label className="flex flex-col gap-1.5 text-sm font-medium text-surface-200">
                  Line text
                  <input
                    type="text"
                    maxLength={AIM_LINE_MAX + 20}
                    spellCheck={false}
                    className={`${FIELD_CLASS} py-2`}
                    value={line.text}
                    disabled={busy || !line.included}
                    aria-invalid={lineProblems.length > 0 || undefined}
                    aria-describedby={lineProblems.length ? problemId : undefined}
                    onChange={(event) => onEdit(line.line_id, event.target.value)}
                  />
                </label>
              ) : (
                <p className="break-words text-sm text-surface-100">{line.text}</p>
              )}
              {lineProblems.length > 0 && (
                <ul id={problemId} className="list-disc space-y-0.5 pl-5 text-sm text-rose-300">
                  {lineProblems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              )}
              <CopyButton label="Copy line" text={line.text.trim()} onCopied={() => onCopied?.(line)} />
            </div>
          );
        })}
      </fieldset>
      <div className="space-y-1">
        <p className="text-base font-semibold text-white">Your aim now</p>
        <pre
          aria-label="Your aim now"
          className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md border border-surface-800 bg-surface-950 p-3 text-sm text-surface-200"
        >
          {currentAimText(preview)}
        </pre>
      </div>
      {canPost && (
        <div className="space-y-1">
          <p className="text-base font-semibold text-white">
            Your aim after posting <span className="font-normal text-surface-400">({merged.length} characters)</span>
          </p>
          <MergedText existing={preview.existing_text} lines={chosen.map((line) => line.text.trim())} />
        </div>
      )}
      <p className="text-sm text-surface-400">
        Niyantran replaces the whole aim text when Builder posts. Builder reads it again just before posting and
        sends nothing if it changed since this preview; an edit made in Niyantran after that moment can still be
        lost, so post when you are not editing your aim there.
      </p>
      {result && (
        <div
          role="status"
          data-testid="aim-result"
          className={`space-y-2 rounded-md border p-3 text-sm ${
            result.tone === 'warning' ? 'border-amber-700/60 bg-amber-950/30 text-amber-200' : 'border-surface-700 bg-surface-950 text-surface-100'
          }`}
        >
          <p>{result.text}</p>
          {result.tone === 'warning' && onRepreview && (
            <Button variant="outline" size="sm" loading={repreviewing} onClick={onRepreview}>
              Preview again
            </Button>
          )}
        </div>
      )}
      {error && (
        <div role="alert" className="space-y-2 rounded-md border border-rose-800 bg-rose-950/30 p-3 text-sm text-rose-200">
          <p>{error.text}</p>
          {error.repreview && onRepreview && (
            <Button variant="outline" size="sm" loading={repreviewing} onClick={onRepreview}>
              Preview again
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {canPost && (
          <Button
            loading={busy}
            disabled={blocked}
            aria-describedby={blockedReason ? reasonId : undefined}
            onClick={onConfirm}
            onKeyDown={preventRepeatedEnter}
            icon={<Send className="h-4 w-4" />}
          >
            {AIM_CONFIRM_LABEL}
          </Button>
        )}
        <Button variant="outline" disabled={busy} onClick={onClose}>
          {canPost ? 'Cancel' : 'Close'}
        </Button>
        {canPost && blockedReason && (
          <span id={reasonId} className="text-sm text-surface-400">
            {blockedReason}
          </span>
        )}
      </div>
    </Modal>
  );
}

/**
 * "Preview your Niyantran aim": the lines Builder would add (each can be unticked or edited), the
 * aim as it is now and as it would read after posting, and "Confirm and post to Niyantran". Nothing
 * is sent before that click; there is no automatic posting in Stage 1.
 */
export function AimPreviewDialog({
  preview: initial,
  actorId,
  onClose,
  onPosted,
  onRepreview,
  onCopied,
  intro = null,
  returnFocus,
}: {
  preview: AimPreview;
  actorId: string;
  onClose: () => void;
  /** After a definite answer (sent, unverified or outcome unknown). */
  onPosted: (result: AimConfirmResult) => void;
  /** Reads the aim again (POST /aim/preview); offered after aim_changed and uncertain outcomes. */
  onRepreview?: () => Promise<AimPreview>;
  /** A line was copied by hand (for example while Niyantran is off). */
  onCopied?: (line: LineDraft) => void;
  intro?: string | null;
  returnFocus?: () => (HTMLElement | null)[];
}) {
  const [preview, setPreview] = useState(initial);
  const [drafts, setDrafts] = useState<LineDraft[]>(() => initialLineDrafts(initial));
  // One confirmation intent per preview shown: retries from this preview reuse the request key, a
  // new preview (Preview again, or a new dialog) gets a new one (see confirmAim).
  const [intent, setIntent] = useState(newIntent);
  const [busy, setBusy] = useState(false);
  const [repreviewing, setRepreviewing] = useState(false);
  const [error, setError] = useState<{ text: string; repreview: boolean } | null>(null);
  const [result, setResult] = useState<{ tone: 'notice' | 'warning'; text: string } | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const update = (lineId: string, change: Partial<LineDraft>) =>
    setDrafts((current) => current.map((line) => (line.line_id === lineId ? { ...line, ...change } : line)));
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const answer = await confirmAim(actorId, confirmRequest(preview, drafts), intent);
      if (!live.current) return;
      setResult(aimResultText(answer));
      onPosted(answer);
    } catch (failure) {
      if (live.current) setError(aimErrorText(failure));
    } finally {
      if (live.current) setBusy(false);
    }
  };
  const repreview = onRepreview
    ? async () => {
        setRepreviewing(true);
        try {
          const next = await onRepreview();
          if (!live.current) return;
          setPreview(next);
          setDrafts(initialLineDrafts(next));
          setIntent(newIntent());
          setError(null);
          setResult(null);
        } catch (failure) {
          if (live.current) setError({ text: `The aim could not be read again: ${niyantranErrorText(failure)}`, repreview: true });
        } finally {
          if (live.current) setRepreviewing(false);
        }
      }
    : undefined;
  return (
    <AimPreviewView
      preview={preview}
      drafts={drafts}
      busy={busy}
      error={error}
      repreviewing={repreviewing}
      onToggle={(lineId, included) => update(lineId, { included })}
      onEdit={(lineId, text) => update(lineId, { text })}
      onConfirm={() => void confirm()}
      onRepreview={repreview ? () => void repreview() : undefined}
      onClose={onClose}
      onCopied={onCopied}
      intro={intro}
      result={result}
      returnFocus={returnFocus}
    />
  );
}
