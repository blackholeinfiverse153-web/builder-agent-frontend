import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Settings, Server, Cpu, Shield, Save, Sun, Moon, Palette, Bell, Link2 } from 'lucide-react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ConnectedAccountsCard } from '../components/niyantran/ConnectedAccounts';
import { useHealth } from '../hooks/useHealth';
import { useTheme, type Theme } from '../context/ThemeContext';
import { ApiError, fetchReadiness, getApiBaseUrl, setApiBaseUrl } from '../services/api';
import { notificationsApi } from '../services/notifications';
import type { NotificationPreferences } from '../types/notifications';
import { getAiProviderStatus, getApprovalPolicyStatus } from '../utils/aiWorkflow';

const THEME_OPTIONS: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

/** Light/dark choice for Settings; the same ThemeContext drives the top-bar toggle. */
export const ThemeSelector: React.FC<{ theme: Theme; onSelect: (theme: Theme) => void }> = ({
  theme,
  onSelect,
}) => (
  <fieldset>
    <legend className="mb-2 text-sm font-medium text-surface-300">Theme</legend>
    <div className="flex flex-wrap gap-2">
      {THEME_OPTIONS.map(({ value, label, Icon }) => {
        const selected = theme === value;
        return (
          <label
            key={value}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
              selected
                ? 'border-brand-500/60 bg-brand-500/15 text-brand-300'
                : 'border-surface-700 text-surface-300 hover:bg-surface-800 hover:text-white'
            }`}
          >
            <input
              type="radio"
              name="color-theme"
              value={value}
              checked={selected}
              onChange={() => onSelect(value)}
              className="h-4 w-4 accent-brand-500"
            />
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </label>
        );
      })}
    </div>
  </fieldset>
);

const EMAIL_MODE_NAMES: Record<string, string> = {
  off: 'Off',
  file: 'File (local outbox)',
  smtp: 'SMTP',
};

/** What the operator's email mode means for this account. */
export function emailModeText(mode: string): string {
  switch (mode) {
    case 'off':
      return 'The server sends no email right now. Your choice is kept and applies once the operator turns email on.';
    case 'file':
      return 'Email is written as files to a local outbox folder on the server, for development. Nothing is sent over the network.';
    case 'smtp':
      return 'Email is sent through the mail server the operator configured.';
    default:
      return `The server reported the email mode “${mode}”.`;
  }
}

export type PreferencesState =
  | { status: 'loading' }
  | { status: 'ready'; prefs: NotificationPreferences }
  | { status: 'error'; message: string };
export interface PreferencesMessage {
  kind: 'notice' | 'error';
  text: string;
}

/** The saved preferences: the server's answer where it gave one, otherwise the requested value. */
export function applySavedPreferences(
  previous: NotificationPreferences,
  saved: Partial<NotificationPreferences> | null | undefined,
  requested: boolean,
): NotificationPreferences {
  return {
    email_notifications:
      typeof saved?.email_notifications === 'boolean' ? saved.email_notifications : requested,
    email_mode: typeof saved?.email_mode === 'string' && saved.email_mode ? saved.email_mode : previous.email_mode,
  };
}

/** The Notifications card's content. No hooks, so each state can be rendered in tests. */
export function NotificationPreferencesView({
  state,
  saving,
  message,
  onToggle,
  onRetry,
}: {
  state: PreferencesState;
  saving: boolean;
  message: PreferencesMessage | null;
  onToggle: (emailNotifications: boolean) => void;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-4" data-testid="notification-preferences">
      {state.status === 'loading' && (
        <p className="text-sm text-surface-400">Loading your notification settings…</p>
      )}
      {state.status === 'error' && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-rose-300">
            Notification settings could not load: {state.message}
          </p>
          <Button variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
      {state.status === 'ready' && (
        <>
          <div className="flex items-start gap-3">
            <input
              id="email-notifications"
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
              checked={state.prefs.email_notifications}
              disabled={saving}
              aria-describedby="email-notifications-help"
              onChange={(event) => onToggle(event.target.checked)}
            />
            <div className="min-w-0 space-y-1">
              <label htmlFor="email-notifications" className="text-sm font-medium text-white">
                Email me about assignments and reviews
              </label>
              <p id="email-notifications-help" className="text-sm text-surface-400">
                In-app notifications always appear under the bell in the top bar.
              </p>
            </div>
          </div>
          <div className="space-y-1 rounded-lg border border-surface-800 bg-surface-950/60 p-3 text-sm">
            <p className="flex flex-wrap justify-between gap-2">
              <span className="text-surface-400">Email delivery on this server:</span>
              <span data-testid="email-mode" className="font-medium text-white">
                {EMAIL_MODE_NAMES[state.prefs.email_mode] ?? state.prefs.email_mode}
              </span>
            </p>
            <p className="text-surface-400">{emailModeText(state.prefs.email_mode)}</p>
            <p className="text-surface-400">
              The operator sets the delivery mode on the server (off, file or SMTP); it cannot be
              changed here.
            </p>
          </div>
        </>
      )}
      {message && (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm ${message.kind === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

/** Settings card: the account's email choice and the server's email mode. */
export function NotificationPreferencesCard() {
  const [state, setState] = useState<PreferencesState>({ status: 'loading' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<PreferencesMessage | null>(null);
  const live = useRef(true);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const seq = ++sequence.current;
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }));
    try {
      const prefs = await notificationsApi.preferences();
      if (live.current && seq === sequence.current) setState({ status: 'ready', prefs });
    } catch (error) {
      if (live.current && seq === sequence.current)
        setState({ status: 'error', message: (error as Error).message });
    }
  }, []);
  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
      sequence.current += 1;
    };
  }, [load]);

  const toggle = async (next: boolean) => {
    if (state.status !== 'ready' || saving) return;
    const previous = state.prefs;
    sequence.current += 1; // A load still in flight must not overwrite this change.
    setSaving(true);
    setMessage(null);
    setState({ status: 'ready', prefs: { ...previous, email_notifications: next } });
    try {
      const saved = applySavedPreferences(previous, await notificationsApi.updatePreferences(next), next);
      if (!live.current) return;
      setState({ status: 'ready', prefs: saved });
      setMessage({
        kind: 'notice',
        text: saved.email_notifications
          ? 'Email about assignments and reviews is on.'
          : 'Email about assignments and reviews is off.',
      });
    } catch (error) {
      if (!live.current) return;
      setState({ status: 'ready', prefs: previous });
      setMessage({
        kind: 'error',
        text: `Your email choice could not be saved: ${(error as Error).message} The setting shows the last value the server confirmed.`,
      });
      void load();
    } finally {
      if (live.current) setSaving(false);
    }
  };

  return (
    <NotificationPreferencesView
      state={state}
      saving={saving}
      message={message}
      onToggle={(value) => void toggle(value)}
      onRetry={() => void load()}
    />
  );
}

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { health, loading: healthLoading, error: healthError, refetch } = useHealth();
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [databaseState, setDatabaseState] = useState('Checking database...');
  const readinessRequest = useRef(0);
  const checkDatabase = useCallback(async () => {
    const request = ++readinessRequest.current;
    setDatabaseState('Checking database...');
    let message: string;
    try {
      const data = await fetchReadiness();
      message =
        data.database && data.status === 'ready' ? 'Database ready' : 'Database unavailable';
    } catch (error) {
      message =
        error instanceof ApiError && error.data?.code === 'database_upgrade_required'
          ? 'Database upgrade required. Contact the service administrator.'
          : 'Database unavailable. Retry after the service recovers.';
    }
    if (request === readinessRequest.current) setDatabaseState(message);
    return message === 'Database ready';
  }, []);
  useEffect(() => {
    void checkDatabase();
    return () => {
      readinessRequest.current += 1;
    };
  }, [checkDatabase]);
  const aiStatus = getAiProviderStatus(health, healthLoading, healthError);
  const approvalStatus = getApprovalPolicyStatus(health, healthLoading, healthError);

  const handleSaveApiUrl = async () => {
    const trimmed = apiUrl.trim();
    if (!trimmed) {
      setTestResult({ ok: false, message: 'Please enter a valid API Base URL.' });
      return;
    }

    setApiBaseUrl(trimmed);
    setTestingConnection(true);
    setTestResult(null);

    const [result, databaseReady] = await Promise.all([refetch(), checkDatabase()]);
    setTestingConnection(false);

    if (result.ok && result.data && databaseReady) {
      setTestResult({
        ok: true,
        message: `Connected successfully to ${result.data.environment} v${result.data.version}.`,
      });
    } else {
      setTestResult({
        ok: false,
        message: result.error || 'The API is reachable, but the database is not ready.',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
          <Settings className="w-5 h-5 text-brand-400" />
          Platform Settings
        </h1>
        <p className="text-sm text-surface-400 mt-1">
          Test the API connection, check database, AI provider, and approval status, choose the
          colour theme, and manage notifications and connected accounts.
        </p>
      </div>

      {/* Backend API Configuration */}
      <Card
        title="Backend API Configuration"
        subtitle="Manage the connection to the FastAPI server."
        icon={<Server className="w-4 h-4 text-brand-400" />}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-surface-300 mb-1.5">
              API Base URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="http://localhost:8000/api/v1"
                className="flex-1 min-w-0 bg-surface-900 border border-surface-800 rounded-lg px-3.5 py-2 text-sm font-mono text-white placeholder:text-surface-400 focus:outline-none focus:border-brand-500"
              />
              <Button
                variant="primary"
                size="md"
                loading={testingConnection}
                onClick={handleSaveApiUrl}
                icon={<Save className="w-4 h-4" />}
              >
                {testingConnection ? 'Testing...' : 'Save & Test'}
              </Button>
            </div>
            {testResult && (
              <p
                className={`text-sm font-mono mt-2 ${
                  testResult.ok ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {testResult.message}
              </p>
            )}
          </div>

          <div className="p-3 rounded-lg bg-surface-950/60 border border-surface-800 text-sm font-mono space-y-1">
            <div className="flex justify-between">
              <span className="text-surface-400">Service Status:</span>
              <span
                className={
                  health ? 'text-emerald-400' : healthLoading ? 'text-amber-400' : 'text-rose-400'
                }
              >
                {health?.status || (healthLoading ? 'Checking...' : 'Offline')}
              </span>
            </div>
            {healthError && (
              <div className="text-sm text-rose-400 pt-1 break-all">Error: {healthError}</div>
            )}
            <div
              role="status"
              aria-live="polite"
              data-testid="database-readiness"
              className="pt-1 text-surface-300"
            >
              {databaseState}
            </div>
            <div className="flex justify-between">
              <span className="text-surface-400">Python Version:</span>
              <span className="text-surface-300">{health?.python_version || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-surface-400">Environment:</span>
              <span className="text-surface-300">{health?.environment || 'development'}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* AI Provider Configuration */}
      <Card
        title="AI Provider Adapter"
        subtitle="Pluggable inference service integration."
        icon={<Cpu className="w-4 h-4 text-cyan-400" />}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-surface-300">Configured AI Adapter:</span>
            <Badge variant={aiStatus.badgeVariant}>{aiStatus.badgeLabel}</Badge>
          </div>
          <p className="text-sm text-surface-400 leading-relaxed">{aiStatus.description}</p>
        </div>
      </Card>

      {/* Sandbox Security Configuration */}
      <Card
        title="Sandbox Isolation Policy"
        subtitle="Source approval policy; runtime execution is unavailable."
        icon={<Shield className="w-4 h-4 text-emerald-400" />}
      >
        <div className="space-y-3 text-sm font-mono">
          <div className="flex items-center justify-between py-1 border-b border-surface-800/60">
            <span className="text-surface-400">Require Human Approval:</span>
            <span className={`font-semibold ${approvalStatus.textClass}`}>
              {approvalStatus.settingsValue}
            </span>
          </div>
          <div className="flex items-center justify-between py-1 border-b border-surface-800/60">
            <span className="text-surface-400">Container Execution Timeout:</span>
            <span className="text-surface-200">Not implemented</span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-surface-400">Memory Capping:</span>
            <span className="text-surface-200">Not implemented</span>
          </div>
        </div>
      </Card>

      {/* Appearance: the same setting as the sun/moon button in the top bar */}
      <Card
        title="Appearance"
        subtitle="Light or dark colour theme. The sun/moon button in the top bar switches the same setting."
        icon={<Palette className="w-4 h-4 text-brand-400" />}
      >
        <div className="space-y-3">
          <ThemeSelector theme={theme} onSelect={setTheme} />
          <p className="text-sm text-surface-400">
            Saved in this browser only. Until you choose, the theme follows your system setting.
          </p>
        </div>
      </Card>

      {/* Notifications: the account's own email choice; the delivery mode is the operator's */}
      <Card
        title="Notifications"
        subtitle="Assignments and reviews that need you. Your email choice is saved to your account."
        icon={<Bell className="w-4 h-4 text-brand-400" />}
      >
        <NotificationPreferencesCard />
      </Card>

      {/* Connected accounts: the local Niyantran test account (server-side link, no token here) */}
      <Card
        title="Connected accounts"
        subtitle="Link a local Niyantran test account to import tasks and submit reviewed work."
        icon={<Link2 className="w-4 h-4 text-brand-400" />}
      >
        <ConnectedAccountsCard />
      </Card>
    </div>
  );
};
