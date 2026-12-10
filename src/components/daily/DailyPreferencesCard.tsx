import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';
import { CopyButton } from '../common/CopyButton';
import { FIELD_CLASS, FIELD_HINT_CLASS, FIELD_LABEL_CLASS } from '../common/fieldStyles';
import { ApiError } from '../../services/api';
import { errorText } from '../../services/coding';
import { dailyApi } from '../../services/daily';
import { bothClocks, COMPANY_TIMEZONE, computerZone, minutesOf, nowInBothClocks, zoneLabel } from './clocks';
import { FILL_HELPER_NIYANTRAN_COMMIT, FILL_HELPER_SHA256, FILL_HELPER_SOURCE } from './fillHelper';
import type { DailyPreferences, DailyPreferencesUpdate } from '../../types/daily';

export const DAILY_CARD_TITLE = 'Daily AIM and end of day';

export type DailyPrefsState =
  | { status: 'loading' }
  | { status: 'ready'; prefs: DailyPreferences }
  | { status: 'error'; message: string };

/** The clock choice a person sees: company time, this computer's zone, or another zone set elsewhere. */
export function clockChoice(prefs: Pick<DailyPreferences, 'timezone'>, computer: string): 'company' | 'computer' | 'other' {
  if (!prefs.timezone || prefs.timezone === COMPANY_TIMEZONE) return 'company';
  return prefs.timezone === computer ? 'computer' : 'other';
}

/** One step of the fill helper's instructions. */
const HELPER_STEPS = [
  'Press Copy helper, create a new bookmark in your browser and paste the copied text as its address (URL).',
  'On Today, press Copy fill code on the task’s end-of-day card.',
  'Press Open Niyantran Progress and wait until Niyantran shows that task on its Progress page, in your own signed-in tab.',
  'Click the bookmark, paste the fill code into its box and press Fill.',
  'Check the three texts, choose the percentage yourself and press Submit in Niyantran.',
];

export interface DailyPreferencesViewProps {
  state: DailyPrefsState;
  saving: boolean;
  message: { kind: 'notice' | 'error'; text: string } | null;
  computer?: string;
  now?: Date;
  onSave: (change: DailyPreferencesUpdate) => void;
  onRetry: () => void;
}

/** The card's content. Its only state is the unsaved reminder time; each state renders in tests. */
export function DailyPreferencesView({ state, saving, message, computer = computerZone(), now = new Date(), onSave, onRetry }: DailyPreferencesViewProps) {
  const savedTime = state.status === 'ready' ? state.prefs.eod_reminder_time : '18:00';
  const [time, setTime] = useState(savedTime);
  useEffect(() => setTime(savedTime), [savedTime]);
  if (state.status === 'loading') return <p className="text-sm text-surface-400">Loading your daily settings…</p>;
  if (state.status === 'error')
    return (
      <div className="space-y-2">
        <p role="alert" className="break-words text-sm text-rose-300">
          Your daily settings could not load: {state.message}
        </p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  const prefs = state.prefs;
  const choice = clockChoice(prefs, computer);
  const zone = prefs.effective_timezone || prefs.timezone || COMPANY_TIMEZONE;
  const timeValid = minutesOf(time) !== null;
  return (
    <div className="space-y-6" data-testid="daily-preferences">
      <fieldset className="space-y-2">
        <legend className={FIELD_LABEL_CLASS}>Work-day clock</legend>
        <p className={FIELD_HINT_CLASS}>
          Which day a task counts for, and when the reminder is due. Niyantran’s compliance checks use company time.
        </p>
        <div className="flex flex-col gap-2">
          <label className="inline-flex items-center gap-2 text-sm text-surface-100">
            <input
              type="radio"
              name="work-day-clock"
              value="company"
              className="h-4 w-4 accent-brand-500"
              checked={choice === 'company'}
              disabled={saving}
              onChange={() => onSave({ timezone: null })}
            />
            Company time (IST)
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-surface-100">
            <input
              type="radio"
              name="work-day-clock"
              value="computer"
              className="h-4 w-4 accent-brand-500"
              checked={choice === 'computer'}
              disabled={saving || computer === COMPANY_TIMEZONE}
              onChange={() => onSave({ timezone: computer })}
            />
            This computer's time zone ({zoneLabel(computer, now)}, {computer})
          </label>
          {choice === 'other' && prefs.timezone && (
            <label className="inline-flex items-center gap-2 text-sm text-surface-100">
              <input type="radio" name="work-day-clock" value="other" className="h-4 w-4 accent-brand-500" checked readOnly />
              Saved earlier: {prefs.timezone} ({zoneLabel(prefs.timezone, now)})
            </label>
          )}
        </div>
        <p className="text-sm text-surface-300" data-testid="clock-now">
          Now: {nowInBothClocks(zone, { now, computer })}
        </p>
      </fieldset>

      <div className="space-y-2">
        <p className={FIELD_LABEL_CLASS}>End-of-day reminder</p>
        <label className="inline-flex items-center gap-2 text-sm text-surface-100">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand-500"
            checked={prefs.eod_reminder_enabled}
            disabled={saving}
            onChange={(event) => onSave({ eod_reminder_enabled: event.target.checked })}
          />
          Show “End of day not done” on the Dashboard after this time
        </label>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (timeValid && time !== prefs.eod_reminder_time) onSave({ eod_reminder_time: time });
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-medium text-surface-200">
            Reminder time (work-day clock)
            <input
              type="time"
              step={60}
              required
              className={`${FIELD_CLASS} w-36 py-2`}
              value={time}
              disabled={saving}
              onChange={(event) => setTime(event.target.value)}
            />
          </label>
          <Button type="submit" variant="outline" disabled={saving || !timeValid || time === prefs.eod_reminder_time}>
            Save time
          </Button>
        </form>
        <p className="text-sm text-surface-300" data-testid="reminder-clocks">
          {prefs.eod_reminder_enabled ? 'Reminder at ' : 'Reminder off; it would show at '}
          {bothClocks(prefs.eod_reminder_time, zone, { now, computer })}.
        </p>
        <p className={FIELD_HINT_CLASS}>
          Shown on the Dashboard while Builder is open, when a task you worked on today has no end-of-day note posted,
          copied or skipped. This version sends no notification or email for it.
        </p>
      </div>

      <div className="space-y-1">
        <p className={FIELD_LABEL_CLASS}>Posting your aim</p>
        <p className="text-sm text-surface-300">
          Builder shows every AIM line for you to preview and confirm before it posts; it never posts your aim on its own.
          Start today and Stop for today never start or end your Niyantran attendance day: use Niyantran’s own dashboard
          for that.
        </p>
      </div>

      {prefs.fill_helper_available && (
        <div className="space-y-3 rounded-lg border border-surface-800 bg-surface-950/60 p-4" data-testid="fill-helper">
          <p className="text-base font-semibold text-white">Fill helper (bookmarklet)</p>
          <p className="text-sm text-surface-200">
            Optional. It fills only Niyantran’s three text fields (Today's Progress Notes, Key Achievements and Blockers
            or Challenges) on Niyantran’s own Progress page, in your signed-in tab. It never touches the percentage slider
            or the Submit button, makes no network requests, reads no storage or cookies and needs no password.
          </p>
          <p className="text-sm text-amber-200">
            Fragile: written for Niyantran {FILL_HELPER_NIYANTRAN_COMMIT}. If Niyantran’s page changes, it refuses to fill
            and says why; then copy the texts instead.
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-surface-200">
            {HELPER_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <CopyButton label="Copy helper" variant="secondary" text={FILL_HELPER_SOURCE} copiedText="Helper copied. Paste it as a new bookmark's address." />
          <dl className="text-sm">
            <dt className="text-surface-400">SHA-256</dt>
            <dd className="break-all font-mono text-[13px] text-surface-200" data-testid="fill-helper-sha256">
              {FILL_HELPER_SHA256}
            </dd>
          </dl>
          <p className={FIELD_HINT_CLASS}>
            The digest of the exact helper text, so a reviewer can check the copy in your bookmark. The helper’s source is
            in this repository (src/components/daily/fillHelper.ts).
          </p>
        </div>
      )}

      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${message.kind === 'error' ? 'text-rose-300' : 'text-surface-100'}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

/** What a saved change says (a setting, so ink, never green). */
export function savedText(change: DailyPreferencesUpdate, prefs: DailyPreferences): string {
  if ('timezone' in change)
    return prefs.timezone ? `Work-day clock: ${prefs.timezone} (${zoneLabel(prefs.timezone)}).` : 'Work-day clock: company time (IST).';
  if ('eod_reminder_enabled' in change) return prefs.eod_reminder_enabled ? 'End-of-day reminder on.' : 'End-of-day reminder off.';
  return `Reminder time saved: ${prefs.eod_reminder_time}.`;
}

/** Settings → Your preferences → "Daily AIM and end of day" (GET and PATCH /daily/preferences). */
export function DailyPreferencesCard() {
  const { user } = useAuth();
  const candidate = user?.role === 'candidate';
  const [state, setState] = useState<DailyPrefsState>({ status: 'loading' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<DailyPreferencesViewProps['message']>(null);
  const live = useRef(true);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const seq = ++sequence.current;
    try {
      const prefs = await dailyApi.preferences();
      if (live.current && seq === sequence.current) setState({ status: 'ready', prefs });
    } catch (error) {
      if (!live.current || seq !== sequence.current) return;
      setState({
        status: 'error',
        message:
          error instanceof ApiError && error.status === 404
            ? 'this Builder server has no daily settings yet (it needs the Stage 1 backend).'
            : errorText(error),
      });
    }
  }, []);
  useEffect(() => {
    live.current = true;
    if (!candidate) void load();
    return () => {
      live.current = false;
      sequence.current += 1;
    };
  }, [load, candidate]);
  const save = async (change: DailyPreferencesUpdate) => {
    if (saving) return;
    sequence.current += 1; // A load still in flight must not overwrite the saved answer.
    setSaving(true);
    setMessage(null);
    try {
      const prefs = await dailyApi.updatePreferences(change);
      if (!live.current) return;
      setState({ status: 'ready', prefs });
      setMessage({ kind: 'notice', text: savedText(change, prefs) });
    } catch (error) {
      if (!live.current) return;
      setMessage({ kind: 'error', text: `Not saved: ${errorText(error)} The card shows the last values the server confirmed.` });
      void load();
    } finally {
      if (live.current) setSaving(false);
    }
  };
  if (candidate) return <p className="text-sm text-surface-300">Daily AIM and end of day are available to builder accounts.</p>;
  return <DailyPreferencesView state={state} saving={saving} message={message} onSave={(change) => void save(change)} onRetry={() => void load()} />;
}
