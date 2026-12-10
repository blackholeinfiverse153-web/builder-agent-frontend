import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { Button } from '../common/Button';
import { ApiError } from '../../services/api';
import { dailyApi } from '../../services/daily';
import { isIntegrationDisabled, niyantranErrorText } from '../../services/niyantran';
import { AimPreviewDialog } from './AimPreviewDialog';
import { aimPostBlocker, cannotPostText, ledgerStateText } from './aimMerge';
import { bothClocks, todayReminder } from './clocks';
import { EOD_STATE_TEXT } from './EodTaskCard';
import type { AimPreview, DailyToday, EodState } from '../../types/daily';

export const REMINDER_TEXT = 'End of day not done';
/** The footer's "Open Today" link: always there, so focus can return to it after the AIM preview. */
export const OPEN_TODAY_LINK_ID = 'dashboard-open-today';

export type TodayLoad =
  | { status: 'loading' }
  | { status: 'ready'; value: DailyToday }
  | { status: 'error'; message: string; error?: unknown };

/** The current time, refreshed every minute while the page is open (the reminder can come due). */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Tasks whose end of day still needs the person (nothing posted, copied or skipped). */
export const openEodCount = (today: Pick<DailyToday, 'tasks'>) =>
  today.tasks.filter((task) => task.eod_state === 'none' || task.eod_state === 'drafted').length;

/**
 * The Dashboard "Today" section's body: the reminder when due ("End of day not done"), then the
 * day's tasks with their AIM line and end-of-day state. Shown while Builder is open only: Stage 1
 * creates no notification or email for it. No hooks.
 */
export function TodayBody({ load, now, computer, actions }: { load: TodayLoad | null; now: Date; computer?: string; actions?: ReactNode }) {
  if (!load || load.status === 'loading')
    return (
      <p role="status" className="px-4 py-4 text-sm text-surface-300 sm:px-5">
        Loading today…
      </p>
    );
  if (load.status === 'error')
    return (
      <p role="alert" className="px-4 py-4 text-sm text-rose-300 sm:px-5">
        {load.error instanceof ApiError && load.error.status === 404
          ? 'Today is not available on this Builder server yet (it needs the Stage 1 backend).'
          : `Today did not load: ${load.message} Press Refresh to try again.`}
      </p>
    );
  const today = load.value;
  const due = todayReminder({ ...today.reminder, timezone: today.timezone, work_day: today.work_day, tasks: today.tasks }, now);
  const open = openEodCount(today);
  return (
    <div className="divide-y divide-surface-800">
      {due && (
        <div role="status" data-testid="eod-reminder" className="space-y-1 bg-amber-950/30 px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-amber-200">{REMINDER_TEXT}</p>
          <p className="text-sm text-amber-200">
            {open} task{open === 1 ? '' : 's'} worked today {open === 1 ? 'has' : 'have'} no end-of-day note posted, copied or
            skipped (reminder at {bothClocks(today.reminder.time, today.timezone, { now, computer })}).
          </p>
        </div>
      )}
      {today.tasks.length === 0 ? (
        <p className="px-4 py-4 text-sm text-surface-300 sm:px-5">
          No task recorded today yet. Use Start today on a task, or /start in the command palette (Ctrl+K).
        </p>
      ) : (
        <ul className="divide-y divide-surface-800">
          {today.tasks.slice(0, 5).map((task) => (
            <li key={task.task_id} className="space-y-0.5 px-4 py-3 text-sm sm:px-5">
              <Link to={`/tasks/${encodeURIComponent(task.task_id)}`} className="block break-words font-semibold text-white hover:underline">
                {task.title}
              </Link>
              <span className="block text-surface-400">
                AIM: {task.aim_line ? ledgerStateText(task.aim_line.state) : 'no line drafted'}. End of day:{' '}
                {(EOD_STATE_TEXT[task.eod_state as EodState] ?? task.eod_state).replace(/\.$/, '')}.
              </span>
            </li>
          ))}
        </ul>
      )}
      {actions && <div className="px-4 py-3 sm:px-5">{actions}</div>}
    </div>
  );
}

/**
 * "Preview and post AIM" from the Dashboard: the same preview and confirmation as on Today (your
 * aim's text and Builder's lines, appended, never overwritten silently, nothing sent before you
 * confirm). Disabled with its reason while Builder cannot read or post your aim. `onPosted` runs
 * when the dialog closes after a post, so its answer stays readable until then.
 */
export function TodayAimAction({ today, actorId, onPosted }: { today: DailyToday; actorId: string; onPosted: () => void }) {
  const reasonId = `today-aim-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const buttonId = `${reasonId}-preview`;
  const [preview, setPreview] = useState<AimPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const posted = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const blocked = aimPostBlocker(today);
  const open = async () => {
    setBusy(true);
    setError('');
    try {
      const value = await dailyApi.aimPreview({ task_ids: null });
      if (live.current) setPreview(value);
    } catch (failure) {
      if (live.current)
        setError(
          isIntegrationDisabled(failure)
            ? cannotPostText('integration_disabled')
            : `Your Niyantran aim could not be read: ${niyantranErrorText(failure)}`,
        );
    } finally {
      if (live.current) setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          id={buttonId}
          size="sm"
          variant="secondary"
          loading={busy}
          disabled={!!blocked}
          aria-describedby={blocked ? reasonId : undefined}
          icon={<Send aria-hidden="true" className="h-4 w-4" />}
          onClick={() => void open()}
        >
          Preview and post AIM
        </Button>
        {blocked && (
          <span id={reasonId} className="text-sm text-surface-400">
            {blocked}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      {preview && (
        <AimPreviewDialog
          preview={preview}
          actorId={actorId}
          onClose={() => {
            setPreview(null);
            if (!posted.current) return;
            posted.current = false;
            onPosted();
          }}
          onPosted={() => {
            posted.current = true;
          }}
          onRepreview={() => dailyApi.aimPreview({ task_ids: null })}
          returnFocus={() => {
            // The button was disabled while the preview loaded (focus moved to the page itself), and
            // a post reloads this section; "Open Today" in the footer stays.
            if (typeof document === 'undefined') return [];
            return [document.getElementById(buttonId), document.getElementById(OPEN_TODAY_LINK_ID)];
          }}
        />
      )}
    </div>
  );
}

/** The footer line: the link to Today and the reminder setting, both clocks. */
export function TodayFooter({ load, now, computer }: { load: TodayLoad | null; now: Date; computer?: string }) {
  const today = load?.status === 'ready' ? load.value : null;
  return (
    <>
      <Link id={OPEN_TODAY_LINK_ID} to="/today" className="font-medium text-brand-300 hover:underline">
        Open Today
      </Link>
      {today && (
        <span>
          {today.reminder.enabled
            ? `Reminder at ${bothClocks(today.reminder.time, today.timezone, { now, computer })}.`
            : 'Reminder off (Settings → Daily AIM and end of day).'}
        </span>
      )}
    </>
  );
}
