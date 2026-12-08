import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  FolderGit2,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useProjects } from '../hooks/useProjects';
import { testingApi } from '../services/api';
import { TestResultRecord } from '../types';

export const TestingPage: React.FC = () => {
  const { activeProject, projects, setActiveProjectId } = useProjects();
  const [isRunning, setIsRunning] = useState(false);
  const [testResults, setTestResults] = useState<TestResultRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!activeProject) {
      setTestResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    testingApi
      .getResults(activeProject.id)
      .then((data) => {
        if (!cancelled) setTestResults(data);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || 'Failed to load test results');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  const handleRunTests = async () => {
    if (!activeProject) return;
    setIsRunning(true);
    setError(null);
    try {
      const data = await testingApi.getResults(activeProject.id);
      setTestResults(data);
    } catch (err: any) {
      setError(err.message || 'Failed to refresh test results');
    } finally {
      setIsRunning(false);
    }
  };

  const totalPassed = testResults.reduce((acc, t) => acc + (t.passed_count || 0), 0);
  const totalFailed = testResults.reduce((acc, t) => acc + (t.failed_count || 0), 0);
  const totalDuration = testResults.reduce((acc, t) => acc + (t.duration_seconds || 0), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            Test Suite & Verification
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Inspect previously recorded test results. Running generated code is unavailable in this
            release.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {projects.length > 0 && (
            <select
              value={activeProject?.id || ''}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="bg-panel border border-line-strong rounded-lg px-3 py-1.5 text-xs text-ink focus:outline-none focus:border-brand-500 font-mono"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <Button
            variant="primary"
            icon={<Play className="w-4 h-4" />}
            loading={isRunning}
            disabled={!activeProject}
            onClick={handleRunTests}
          >
            {isRunning ? 'Running Verification...' : 'Run Test Suite'}
          </Button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-mono flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Test Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card title="Total Test Suites">
          <div className="text-2xl font-bold font-mono text-ink">{testResults.length}</div>
        </Card>
        <Card title="Passed Cases">
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {totalPassed}
          </div>
        </Card>
        <Card title="Failed Cases">
          <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
            {totalFailed}
          </div>
        </Card>
        <Card title="Total Duration">
          <div className="text-2xl font-bold font-mono text-ink-secondary">
            {totalDuration.toFixed(2)}s
          </div>
        </Card>
      </div>

      {/* Test Results Table */}
      <Card title="Automated Test Runs" subtitle="Test outcomes recorded by the backend.">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center font-mono text-xs text-ink-muted gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-brand-500" />
            <p>Loading test records...</p>
          </div>
        ) : !activeProject ? (
          <div className="py-8 text-center font-mono text-xs text-ink-muted">
            <FolderGit2 className="w-6 h-6 text-ink-faint mx-auto mb-2" />
            <p>Select or create a project to view its test results.</p>
          </div>
        ) : testResults.length === 0 ? (
          <div className="py-8 text-center font-mono text-xs text-ink-muted space-y-2">
            <p>No test runs recorded for project '{activeProject.name}' in the database yet.</p>
            <p className="text-[11px] text-ink-faint">
              No generated application tests have been run by this release.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-line text-ink-muted">
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Suite Name</th>
                  <th className="py-2.5 px-3">Passed</th>
                  <th className="py-2.5 px-3">Failed</th>
                  <th className="py-2.5 px-3 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {testResults.map((item) => {
                  const isPassed = item.failed_count === 0;
                  return (
                    <tr key={item.id} className="hover:bg-elevated/60 transition-colors">
                      <td className="py-2.5 px-3">
                        {isPassed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> PASSED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold">
                            <XCircle className="w-3.5 h-3.5" /> FAILED
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-ink font-medium">{item.test_suite}</td>
                      <td className="py-2.5 px-3 text-emerald-700 dark:text-emerald-400">
                        {item.passed_count}
                      </td>
                      <td className="py-2.5 px-3 text-rose-700 dark:text-rose-400">
                        {item.failed_count}
                      </td>
                      <td className="py-2.5 px-3 text-right text-ink-muted">
                        {item.duration_seconds.toFixed(2)}s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
