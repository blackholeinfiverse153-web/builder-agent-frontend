import { useCallback, useEffect, useRef, useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { FIELD_CLASS } from '../common/fieldStyles';
import { absoluteTime } from '../../services/notifications';
import {
  configurationText,
  integrationFailure,
  integrationOn,
  linkedAccountLabel,
  modeLabel,
  niyantranApi,
  niyantranErrorText,
  type IntegrationState,
} from '../../services/niyantran';

/** Shown above the link form, word for word (Phase B contract B3). */
export const LINK_WARNING =
  'Local test accounts only — your password is sent once to the local Niyantran by the Builder server and never stored';

export interface LinkForm {
  email: string;
  password: string;
}
export interface ConnectedMessage {
  kind: 'notice' | 'error';
  text: string;
}

const labelClass = 'flex flex-col gap-1.5 text-sm font-medium text-surface-200';
const inputClass = `${FIELD_CLASS} py-2`;

type BadgeVariant = 'brand' | 'success' | 'warning' | 'error' | 'neutral' | 'cyan';

/**
 * The badge next to "Niyantran": what the account's connection is right now. A link is a
 * configured state, not an outcome, so it is never success green; amber asks you to act.
 */
export function connectionBadge(state: IntegrationState): { label: string; variant: BadgeVariant } {
  if (state.status === 'loading') return { label: 'Checking', variant: 'neutral' };
  if (state.status === 'error') return { label: 'Status unknown', variant: 'error' };
  if (state.status === 'unavailable') return { label: 'Unavailable', variant: 'neutral' };
  if (!integrationOn(state.value)) return { label: 'Off', variant: 'neutral' };
  if (state.value.configured === false) return { label: 'Not configured', variant: 'error' };
  if (!state.value.linked) return { label: 'Not linked', variant: 'warning' };
  return state.value.account?.relink_required
    ? { label: 'Link again', variant: 'warning' }
    : { label: 'Linked', variant: 'neutral' };
}

const reachableText = (value: boolean | null) =>
  value === null ? 'Not reported' : value ? 'Reachable' : 'Not reachable';

/** The Connected accounts card's content. No hooks, so each state renders in tests. */
export function ConnectedAccountsView({
  state,
  form,
  busy,
  message,
  onForm,
  onLink,
  onUnlink,
  onRetry,
}: {
  state: IntegrationState;
  form: LinkForm;
  busy: boolean;
  message: ConnectedMessage | null;
  onForm: (form: LinkForm) => void;
  onLink: () => void;
  onUnlink: () => void;
  onRetry: () => void;
}) {
  const badge = connectionBadge(state);
  const status = state.status === 'ready' ? state.value : null;
  return (
    <div className="space-y-4" data-testid="connected-accounts">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-white">Niyantran</h4>
          <p className="text-sm text-surface-400">
            Import your Niyantran tasks, then send reviewed work back to Niyantran for its
            Parikshak review.
          </p>
        </div>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>
      {state.status === 'loading' && (
        <p role="status" className="text-sm text-surface-400">
          Checking the Niyantran connection…
        </p>
      )}
      {state.status === 'unavailable' && <p className="text-sm text-surface-400">{state.message}</p>}
      {state.status === 'error' && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-rose-300">
            The Niyantran status could not load: {state.message}
          </p>
          <Button variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
      {status && !integrationOn(status) && (
        <div className="space-y-2">
          <p className="text-sm text-surface-300">
            The Niyantran integration is off on this server, so nothing is sent to Niyantran.
          </p>
          <details>
            <summary className="cursor-pointer text-sm font-medium text-brand-300">For operators</summary>
            <p className="mt-2 max-w-prose text-sm text-surface-300">
              The operator turns it on for a local test stack with{' '}
              <code className="font-mono text-surface-100">NIYANTRAN_MODE=local_test_account</code>.
            </p>
          </details>
        </div>
      )}
      {status && integrationOn(status) && (
        <>
          <dl className="space-y-1 rounded-md border border-surface-800 bg-surface-950 p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-surface-400">Mode</dt>
              <dd className="text-white">{modeLabel(String(status.mode))}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-surface-400">Niyantran API</dt>
              <dd className="break-all font-mono text-white">{status.base_url ?? 'Not reported'}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-surface-400">Connection</dt>
              <dd className="text-white">{reachableText(status.reachable)}</dd>
            </div>
          </dl>
          {status.configured === false && (
            <p role="alert" className="text-sm text-rose-300">
              The Niyantran integration is on but not configured on this server:{' '}
              {configurationText(status.configuration_error)} The operator must fix this before
              accounts can be linked.
            </p>
          )}
          {status.linked && (
            <div
              data-testid="niyantran-linked-account"
              className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm ${
                status.account?.relink_required
                  ? 'border-amber-700/60 bg-amber-950/30'
                  : 'border-surface-700 bg-surface-950'
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-surface-400">Linked Niyantran account</p>
                <p className="break-words font-medium text-white">{linkedAccountLabel(status.account)}</p>
                {status.account && (
                  <dl className="flex flex-wrap gap-x-4 gap-y-0.5">
                    <div className="flex gap-1.5">
                      <dt className="text-surface-400">Role</dt>
                      <dd className="text-surface-200">{status.account.role || 'not reported'}</dd>
                    </div>
                    <div className="flex min-w-0 gap-1.5">
                      <dt className="text-surface-400">Niyantran user ID</dt>
                      <dd className="break-all font-mono text-surface-200">{status.account.subject || 'not reported'}</dd>
                    </div>
                  </dl>
                )}
                {status.account?.relink_required ? (
                  <p className="text-amber-200">
                    Builder&apos;s copy of the Niyantran token expired or was refused. Link the
                    account again below.
                  </p>
                ) : status.account?.token_expires_at ? (
                  <p className="text-surface-400">
                    Builder uses this link until {absoluteTime(status.account.token_expires_at)}.
                  </p>
                ) : null}
              </div>
              <Button
                variant="outline"
                disabled={busy}
                onClick={onUnlink}
                icon={<Unlink className="h-4 w-4" />}
              >
                Unlink
              </Button>
            </div>
          )}
          {status.configured !== false && (!status.linked || status.account?.relink_required) && (
            <form
              aria-label="Link a Niyantran account"
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!busy && form.email.trim() && form.password) onLink();
              }}
            >
              <p
                role="note"
                data-testid="niyantran-link-warning"
                className="rounded-md border border-amber-700/60 bg-amber-950/30 p-3 text-sm text-amber-200"
              >
                {LINK_WARNING}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Niyantran email
                  <input
                    type="email"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    className={inputClass}
                    value={form.email}
                    disabled={busy}
                    onChange={(event) => onForm({ ...form, email: event.target.value })}
                  />
                </label>
                <label className={labelClass}>
                  Niyantran password
                  <input
                    type="password"
                    required
                    autoComplete="off"
                    className={inputClass}
                    value={form.password}
                    disabled={busy}
                    onChange={(event) => onForm({ ...form, password: event.target.value })}
                  />
                </label>
              </div>
              <Button
                type="submit"
                loading={busy}
                disabled={!form.email.trim() || !form.password}
                icon={<Link2 className="h-4 w-4" />}
              >
                {status.linked ? 'Link Niyantran account again' : 'Link Niyantran account'}
              </Button>
            </form>
          )}
        </>
      )}
      {message && (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm ${message.kind === 'error' ? 'text-rose-300' : 'text-surface-100'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

/** Settings → Connected accounts: status, link form, linked account and Unlink. */
export function ConnectedAccountsCard() {
  const { user } = useAuth();
  const candidate = user?.role === 'candidate';
  const [state, setState] = useState<IntegrationState>({ status: 'loading' });
  const [form, setForm] = useState<LinkForm>({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ConnectedMessage | null>(null);
  const live = useRef(true);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const seq = ++sequence.current;
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }));
    try {
      const value = await niyantranApi.status();
      if (live.current && seq === sequence.current) setState({ status: 'ready', value });
    } catch (error) {
      if (live.current && seq === sequence.current) setState(integrationFailure(error));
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

  const link = async () => {
    const { email, password } = form;
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setMessage(null);
    // The password leaves the form at once: it is sent in this one request and kept nowhere.
    setForm({ email, password: '' });
    try {
      const linked = await niyantranApi.link(email, password);
      if (!live.current) return;
      sequence.current += 1; // An older status read must not replace this answer.
      if (linked.linked) setState({ status: 'ready', value: linked });
      setMessage({
        kind: 'notice',
        text: linked.account ? `Linked as ${linkedAccountLabel(linked.account)}.` : 'Niyantran account linked.',
      });
      await load();
    } catch (error) {
      if (live.current) setMessage({ kind: 'error', text: `Not linked: ${niyantranErrorText(error)}` });
    } finally {
      if (live.current) setBusy(false);
    }
  };
  const unlink = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await niyantranApi.unlink();
      if (!live.current) return;
      setMessage({
        kind: 'notice',
        text: 'Niyantran account unlinked. Builder no longer holds a Niyantran token for you.',
      });
      await load();
    } catch (error) {
      if (live.current) setMessage({ kind: 'error', text: `Not unlinked: ${niyantranErrorText(error)}` });
    } finally {
      if (live.current) setBusy(false);
    }
  };

  if (candidate)
    return (
      <p className="text-sm text-surface-400" data-testid="connected-accounts">
        Connected accounts are available to builder accounts.
      </p>
    );
  return (
    <ConnectedAccountsView
      state={state}
      form={form}
      busy={busy}
      message={message}
      onForm={setForm}
      onLink={() => void link()}
      onUnlink={() => void unlink()}
      onRetry={() => void load()}
    />
  );
}
