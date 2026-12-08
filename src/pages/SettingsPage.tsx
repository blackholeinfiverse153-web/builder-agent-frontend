import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Settings, Server, Cpu, Shield, Save, Sun, Moon } from 'lucide-react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { useHealth } from '../hooks/useHealth';
import { useTheme } from '../context/ThemeContext';
import { ApiError, fetchReadiness, getApiBaseUrl, setApiBaseUrl } from '../services/api';
import { getAiProviderStatus, getApprovalPolicyStatus } from '../utils/aiWorkflow';

export const SettingsPage: React.FC = () => {
  const { health, loading: healthLoading, error: healthError, refetch } = useHealth();
  const { theme, setTheme } = useTheme();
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
        <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
          <Settings className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          Platform Settings
        </h1>
        <p className="text-xs text-ink-muted mt-1">
          Test the API connection, switch Light/Dark appearance, and inspect status.
        </p>
      </div>

      {/* Appearance & Theme */}
      <Card
        title="Appearance & Theme"
        subtitle="Switch between clean Light Mode and Dark Charcoal Mode."
        icon={
          theme === 'dark' ? (
            <Moon className="w-4 h-4 text-brand-400" />
          ) : (
            <Sun className="w-4 h-4 text-amber-500" />
          )
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-ink-muted leading-relaxed">
            Selected preference is saved in local storage and persists across reloads.
          </p>
          <div className="inline-flex items-center gap-2 shrink-0" role="group" aria-label="Color theme">
            <Button
              type="button"
              size="sm"
              variant={theme === 'light' ? 'primary' : 'outline'}
              onClick={() => setTheme('light')}
              icon={<Sun className="w-3.5 h-3.5" />}
              aria-pressed={theme === 'light'}
            >
              Light Mode
            </Button>
            <Button
              type="button"
              size="sm"
              variant={theme === 'dark' ? 'primary' : 'outline'}
              onClick={() => setTheme('dark')}
              icon={<Moon className="w-3.5 h-3.5" />}
              aria-pressed={theme === 'dark'}
            >
              Dark Mode
            </Button>
          </div>
        </div>
      </Card>

      {/* Backend API Configuration */}
      <Card
        title="Backend API Configuration"
        subtitle="Manage the connection to the FastAPI server."
        icon={<Server className="w-4 h-4 text-brand-600 dark:text-brand-400" />}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">
              API Base URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="http://localhost:8000/api/v1"
                className="flex-1 bg-elevated border border-line-strong rounded-lg px-3.5 py-2 text-xs font-mono text-ink focus:outline-none focus:border-brand-500"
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
                className={`text-xs font-mono mt-2 ${
                  testResult.ok
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {testResult.message}
              </p>
            )}
          </div>

          <div className="p-3 rounded-lg bg-elevated border border-line text-xs font-mono space-y-1">
            <div className="flex justify-between">
              <span className="text-ink-muted">Service Status:</span>
              <span
                className={
                  health
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : healthLoading
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-rose-700 dark:text-rose-400'
                }
              >
                {health?.status || (healthLoading ? 'Checking...' : 'Offline')}
              </span>
            </div>
            {healthError && (
              <div className="text-[11px] text-rose-700 dark:text-rose-400 pt-1 break-all">
                Error: {healthError}
              </div>
            )}
            <div
              role="status"
              aria-live="polite"
              data-testid="database-readiness"
              className="pt-1 text-ink-secondary"
            >
              {databaseState}
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Python Version:</span>
              <span className="text-ink-secondary">{health?.python_version || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Environment:</span>
              <span className="text-ink-secondary">{health?.environment || 'development'}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* AI Provider Configuration */}
      <Card
        title="AI Provider Adapter"
        subtitle="Pluggable inference service integration."
        icon={<Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-secondary">Configured AI Adapter:</span>
            <Badge variant={aiStatus.badgeVariant}>{aiStatus.badgeLabel}</Badge>
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">{aiStatus.description}</p>
        </div>
      </Card>

      {/* Sandbox Security Configuration */}
      <Card
        title="Sandbox Isolation Policy"
        subtitle="Source approval policy; runtime execution is unavailable."
        icon={<Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
      >
        <div className="space-y-3 text-xs font-mono">
          <div className="flex items-center justify-between py-1 border-b border-line">
            <span className="text-ink-muted">Require Human Approval:</span>
            <span className={`font-semibold ${approvalStatus.textClass}`}>
              {approvalStatus.settingsValue}
            </span>
          </div>
          <div className="flex items-center justify-between py-1 border-b border-line">
            <span className="text-ink-muted">Container Execution Timeout:</span>
            <span className="text-ink-secondary">Not implemented</span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-ink-muted">Memory Capping:</span>
            <span className="text-ink-secondary">Not implemented</span>
          </div>
        </div>
      </Card>
    </div>
  );
};
