import React, { useState, useEffect } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '../components/common/Button';
import { ButtonLink } from '../components/common/ButtonLink';
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../components/common/fieldStyles';
import { PageEmpty } from '../components/dashboard/PageEmpty';
import { useProjects } from '../hooks/useProjects';
import { testingApi } from '../services/api';
import { TestResultRecord } from '../types';

/**
 * Recorded test results for a Builder Workspace project. Nothing here runs tests: the button
 * reloads the records. Results are shown as words with a mark, not in pass/fail colours, because
 * this page cannot tell how a recorded result was produced.
 */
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
        if (!cancelled) setError(err.message || 'The server did not answer.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  const handleReload = async () => {
    if (!activeProject) return;
    setIsRunning(true);
    setError(null);
    try {
      const data = await testingApi.getResults(activeProject.id);
      setTestResults(data);
    } catch (err: any) {
      setError(err.message || 'The server did not answer.');
    } finally {
      setIsRunning(false);
    }
  };

  const totalPassed = testResults.reduce((acc, t) => acc + (t.passed_count || 0), 0);
  const totalFailed = testResults.reduce((acc, t) => acc + (t.failed_count || 0), 0);
  const totalDuration = testResults.reduce((acc, t) => acc + (t.duration_seconds || 0), 0);

  return (
    <div className="max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-xl font-semibold text-white">Test runs</h2>
          <p className="max-w-prose text-base text-surface-300">
            Test results recorded for a Builder Workspace project. Nothing on this page runs tests. Fixed tests run in
            Coding Runtime, for tasks with an approved plan.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {projects.length > 0 && (
            <div>
              <label htmlFor="testing-project" className={FIELD_LABEL_CLASS}>
                Project
              </label>
              <select
                id="testing-project"
                value={activeProject?.id || ''}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className={`${FIELD_CLASS} mt-1.5 py-2`}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Button
            variant="outline"
            loading={isRunning}
            disabled={!activeProject}
            aria-describedby={!activeProject ? 'testing-no-project' : undefined}
            onClick={handleReload}
          >
            {isRunning ? 'Reloading…' : 'Reload recorded results'}
          </Button>
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          Recorded results did not load: {error} Use Reload recorded results to try again.
        </p>
      )}

      {loading ? (
        <p role="status" className="flex items-center gap-2 text-sm text-surface-300">
          <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
          Loading recorded results…
        </p>
      ) : !activeProject ? (
        <PageEmpty
          id="testing-no-project"
          title="No project selected"
          action={
            <ButtonLink to="/projects" variant="outline">
              Open Projects
            </ButtonLink>
          }
        >
          <p>Recorded results belong to a project. Choose one above, or create one on the Projects page.</p>
        </PageEmpty>
      ) : testResults.length === 0 ? (
        !error && (
          <PageEmpty
            title={`No test runs recorded for ${activeProject.name}`}
            action={
              <ButtonLink to="/coding" variant="outline">
                Open Coding Runtime
              </ButtonLink>
            }
          >
            <p>Fixed tests run in Coding Runtime for tasks with an approved plan.</p>
          </PageEmpty>
        )
      ) : (
        <section aria-labelledby="testing-results-title" className="space-y-3">
          <div className="space-y-1">
            <h3 id="testing-results-title" className="text-base font-semibold text-white">
              Recorded results for {activeProject.name}
            </h3>
            <p className="text-sm text-surface-300">
              {testResults.length} suite{testResults.length === 1 ? '' : 's'}: {totalPassed} passed, {totalFailed} failed,{' '}
              {totalDuration.toFixed(2)} s in total. Recorded results only; this page does not run tests.
            </p>
          </div>
          {/* Scrolls sideways on narrow screens; focusable so keyboard users can scroll it too. */}
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="testing-results-title"
            className="overflow-x-auto rounded-lg border border-surface-800 bg-surface-900"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Recorded test runs for {activeProject.name}</caption>
              <thead>
                <tr className="border-b border-surface-800 text-surface-400">
                  <th scope="col" className="px-4 py-2.5 font-medium">Result</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Suite</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Passed</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Failed</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {testResults.map((item) => {
                  const isPassed = item.failed_count === 0;
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                          {isPassed ? (
                            <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <XCircle aria-hidden="true" className="h-4 w-4" />
                          )}
                          {isPassed ? 'Passed' : 'Failed'}
                        </span>
                      </td>
                      <td className="break-all px-4 py-2.5 font-mono text-surface-200">{item.test_suite}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-surface-200">{item.passed_count}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-surface-200">{item.failed_count}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-surface-400">
                        {item.duration_seconds.toFixed(2)} s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
