import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useHealth } from '../hooks/useHealth';
import { useProjects } from '../hooks/useProjects';
import { Button } from '../components/common/Button';
import { ButtonLink } from '../components/common/ButtonLink';
import { HolderMarker, runsByTurn } from '../components/route';
import { TaskRow } from '../components/dashboard/TaskRow';
import { useLoaded, useRouteContext } from '../components/dashboard/useWork';
import { TodayAimAction, TodayBody, TodayFooter, useMinuteClock } from '../components/daily/TodaySection';
import { dailyApi } from '../services/daily';
import { RUNS_LIMIT, laneOf, stackText, studioSteps } from '../components/dashboard/work';
import { STUDIO_LABEL, agentsApi } from '../services/agents';
import { codingStatus } from '../services/coding';
import {
  absoluteTime,
  notificationKindLabel,
  notificationLink,
  notificationsApi,
  relativeTime,
} from '../services/notifications';
import { tasksApi } from '../services/tasks';
import type { AppNotification } from '../types/notifications';
import type { BuilderTask } from '../types/tasks';
import { getAiProviderStatus, getApprovalPolicyStatus, type StatusBadgeVariant } from '../utils/aiWorkflow';

/** Rows shown per section; the rest are one link away. */
const SHOWN = 5;
/** GET /tasks returns at most this many tasks per page. */
const TASK_PAGE = 50;

/**
 * A configured setting is not a verified outcome: a set-up provider or approval rule reads in
 * ink, never success green. Amber means a setting is off and someone must act; rose that the
 * request failed.
 */
const SETTING_TONE: Record<StatusBadgeVariant, string> = {
  success: 'text-white',
  cyan: 'text-white',
  brand: 'text-white',
  neutral: 'text-surface-300',
  warning: 'text-amber-300',
  error: 'text-rose-300',
};

const ROW_LINK = 'block px-4 py-3.5 transition-colors hover:bg-surface-800/50 focus-visible:-outline-offset-2 sm:px-5';
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function NeedsSection({
  id,
  title,
  count,
  children,
  footer,
}: {
  id: string;
  title: string;
  count: number | null;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-surface-800 bg-surface-900"
    >
      <h3 id={`${id}-title`} className="border-b border-surface-800 px-4 py-3 text-base font-semibold text-white sm:px-5">
        {title}
        {count !== null && <span className="font-normal tabular-nums text-surface-400"> ({count})</span>}
      </h3>
      <div className="flex-1">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-surface-800 px-4 py-3 text-sm text-surface-400 sm:px-5">
          {footer}
        </div>
      )}
    </section>
  );
}

/** A section's state line: loading, empty, unavailable or a failed request (with how to retry). */
function Note({ children, tone = 'quiet', live }: { children: React.ReactNode; tone?: 'quiet' | 'error'; live?: 'status' | 'alert' }) {
  return (
    <p role={live} className={`px-4 py-4 text-sm sm:px-5 ${tone === 'error' ? 'text-rose-300' : 'text-surface-300'}`}>
      {children}
    </p>
  );
}

const FooterLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <Link to={to} className="font-medium text-brand-300 hover:underline">
    {children}
  </Link>
);

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4 sm:px-5">
      <dt className="text-sm font-medium text-surface-400">{label}</dt>
      <dd className="min-w-0 space-y-1 text-sm text-surface-100">{children}</dd>
    </div>
  );
}

/** Opening a notification here marks it read, as the bell does; the bell's count catches up on its next check. */
function openNotification(item: AppNotification) {
  if (!item.read_at) void notificationsApi.markRead(item.id).catch(() => undefined);
}

/**
 * The landing page: what needs you (tasks and coding runs whose next step is yours, agent
 * versions waiting for approval or activation, your newest notifications), the environment in
 * plain words, and recent projects.
 * Every line comes from a record the API returned; a section that did not load says so.
 */
export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { health, loading: healthLoading, error: healthError } = useHealth();
  const { projects, setActiveProjectId, loading: projectsLoading } = useProjects();
  const [refresh, setRefresh] = useState(0);
  const builder = !!user && user.role !== 'candidate';
  const key = `${user?.id ?? ''}:${refresh}`;

  // Plans waiting for this account as mentor (complete), then the newest active tasks.
  const reviewTasks = useLoaded(builder ? () => tasksApi.list(false, 0, true) : null, key);
  const activeTasks = useLoaded(builder ? () => tasksApi.list(false, 0) : null, key);
  const agents = useLoaded(builder ? agentsApi.list : null, key);
  const notifications = useLoaded(user ? () => notificationsApi.list({ limit: SHOWN }) : null, key);
  // Today's work and the end-of-day reminder (shown here while Builder is open; no notification is
  // created). A posted AIM line reloads only this section.
  const [todayRefresh, setTodayRefresh] = useState(0);
  const today = useLoaded(builder ? () => dailyApi.today() : null, `${key}:${todayRefresh}`);
  const now = useMinuteClock();

  const tasks = useMemo(() => {
    const seen = new Set<string>();
    const list: BuilderTask[] = [];
    for (const state of [reviewTasks, activeTasks])
      if (state?.status === 'ready')
        for (const task of state.value)
          if (!seen.has(task.id)) {
            seen.add(task.id);
            list.push(task);
          }
    return list;
  }, [reviewTasks, activeTasks]);
  const tasksSettled = reviewTasks?.status !== 'loading' && activeTasks?.status !== 'loading';
  const work = useRouteContext({ user, tasks, tasksSettled, refreshKey: refresh });
  const yourTasks = useMemo(
    () => (work.ready ? tasks.filter((task) => laneOf(task, work.routeOf(task)) === 'yours') : []),
    [work.ready, work.routeOf, tasks],
  );
  const taskError = [reviewTasks, activeTasks].find((state) => state?.status === 'error');
  const activeFull = activeTasks?.status === 'ready' && activeTasks.value.length >= TASK_PAGE;

  const runs = work.runs;
  const yourRuns = useMemo(
    () => (runs?.status === 'ready' ? runsByTurn(runs.runs, user?.id, work.nameOf).yours : []),
    [runs, user?.id, work.nameOf],
  );
  const steps = agents?.status === 'ready' ? studioSteps(agents.value, user?.id ?? null) : [];

  const aiStatus = getAiProviderStatus(health, healthLoading, healthError);
  const approvalStatus = getApprovalPolicyStatus(health, healthLoading, healthError);
  const connected = !healthLoading && !healthError && health !== null;

  return (
    <div className="max-w-6xl space-y-10">
      <section aria-labelledby="needs-you-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="needs-you-title" className="text-xl font-semibold text-white">
              What needs you
            </h2>
            <p className="max-w-prose text-sm text-surface-400">
              Tasks and coding runs whose next step is yours, agent versions waiting for approval or activation, and
              your newest notifications.
            </p>
          </div>
          <Button variant="outline" size="sm" icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />} onClick={() => setRefresh((n) => n + 1)}>
            Refresh
          </Button>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          {builder && (
            <NeedsSection
              id="needs-today"
              title="Today"
              count={today?.status === 'ready' ? today.value.tasks.length : null}
              footer={<TodayFooter load={today} now={now} />}
            >
              <TodayBody
                load={today}
                now={now}
                actions={
                  today?.status === 'ready' && today.value.tasks.length > 0 ? (
                    <TodayAimAction today={today.value} actorId={user?.id ?? 'me'} onPosted={() => setTodayRefresh((n) => n + 1)} />
                  ) : null
                }
              />
            </NeedsSection>
          )}

          {builder && (
            <NeedsSection
              id="needs-tasks"
              title="Tasks waiting on you"
              count={taskError || !work.ready ? null : yourTasks.length}
              footer={
                <>
                  <FooterLink to="/tasks">Open Task Workspace</FooterLink>
                  {yourTasks.length > SHOWN && <span>{yourTasks.length - SHOWN} more are listed there.</span>}
                  {activeFull && <span>Checked your {TASK_PAGE} newest active tasks.</span>}
                </>
              }
            >
              {taskError?.status === 'error' ? (
                <Note tone="error" live="alert">
                  Tasks did not load: {taskError.message} Press Refresh to try again.
                </Note>
              ) : !work.ready ? (
                <Note live="status">Loading tasks…</Note>
              ) : yourTasks.length === 0 ? (
                <Note>
                  No task is waiting on you.{' '}
                  {tasks.length ? 'Task Workspace shows who holds the others.' : 'Start a task with New task in Task Workspace.'}
                </Note>
              ) : (
                <ul className="divide-y divide-surface-800">
                  {yourTasks.slice(0, SHOWN).map((task) => (
                    <li key={task.id}>
                      <TaskRow task={task} route={work.routeOf(task)} />
                    </li>
                  ))}
                </ul>
              )}
            </NeedsSection>
          )}

          {builder && (
            <NeedsSection
              id="needs-runs"
              title="Coding runs waiting on you"
              count={runs?.status === 'ready' ? yourRuns.length : null}
              footer={
                <>
                  <FooterLink to="/coding">Open Coding Runtime</FooterLink>
                  {yourRuns.length > SHOWN && <span>{yourRuns.length - SHOWN} more are listed there.</span>}
                  {runs?.status === 'ready' && !runs.complete && <span>Checked your {RUNS_LIMIT} newest runs.</span>}
                </>
              }
            >
              {!runs || runs.status === 'loading' ? (
                <Note live="status">Loading coding runs…</Note>
              ) : runs.status === 'unavailable' ? (
                <Note>{runs.message}.</Note>
              ) : runs.status === 'error' ? (
                <Note tone="error" live="alert">
                  Coding runs did not load: {runs.message} Press Refresh to try again.
                </Note>
              ) : yourRuns.length === 0 ? (
                <Note>No coding run is waiting on you. Runs you own or review appear here when the next step is yours.</Note>
              ) : (
                <ul className="divide-y divide-surface-800">
                  {yourRuns.slice(0, SHOWN).map(({ run, turn }) => (
                    <li key={run.id}>
                      <Link to={`/coding?run=${encodeURIComponent(run.id)}`} className={ROW_LINK}>
                        <span className="block break-words font-semibold text-white">{run.goal || run.task_ref}</span>
                        <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-surface-400">
                          <span className="break-all font-mono text-surface-300">{run.task_ref}</span>
                          <span>{codingStatus(run.status)}</span>
                        </span>
                        <span className="mt-1.5 flex items-start gap-2 text-sm font-semibold text-brand-300">
                          <HolderMarker state={turn.marker} size="dot" className="mt-1.5" />
                          <span>
                            {run.owner_id === user?.id ? 'Your turn as run owner' : 'Your turn as reviewer'}
                            {turn.action ? `: ${lowerFirst(turn.action)}` : ''}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </NeedsSection>
          )}

          {builder && (
            <NeedsSection
              id="needs-agents"
              title="Agent versions to approve or activate"
              count={agents?.status === 'ready' ? steps.length : null}
              footer={
                <>
                  <FooterLink to="/studio">Open Builder Studio</FooterLink>
                  <span>{STUDIO_LABEL}.</span>
                </>
              }
            >
              {!agents || agents.status === 'loading' ? (
                <Note live="status">Loading agent versions…</Note>
              ) : agents.status === 'error' ? (
                <Note tone="error" live="alert">
                  Agent versions did not load: {agents.message} Press Refresh to try again.
                </Note>
              ) : steps.length === 0 ? (
                <Note>No agent version is waiting for approval or activation.</Note>
              ) : (
                <ul className="divide-y divide-surface-800">
                  {steps.slice(0, SHOWN).map((step) => (
                    <li key={step.agent.id}>
                      <Link to={`/studio?agent=${encodeURIComponent(step.agent.id)}`} className={ROW_LINK}>
                        <span className="block break-words font-semibold text-white">{step.agent.name}</span>
                        <span className={`mt-1 block text-sm ${step.yours ? 'font-semibold text-brand-300' : 'text-surface-200'}`}>
                          {step.line}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </NeedsSection>
          )}

          <NeedsSection
            id="needs-notifications"
            title="Recent notifications"
            count={null}
            footer={<span>All your notifications are under the bell in the top bar.</span>}
          >
            {!notifications || notifications.status === 'loading' ? (
              <Note live="status">Loading notifications…</Note>
            ) : notifications.status === 'error' ? (
              <Note tone="error" live="alert">
                Notifications did not load: {notifications.message} Press Refresh to try again.
              </Note>
            ) : notifications.value.length === 0 ? (
              <Note>No notifications yet. Assignments and review requests appear here.</Note>
            ) : (
              <ul className="divide-y divide-surface-800">
                {notifications.value.slice(0, SHOWN).map((item) => {
                  const link = notificationLink(item);
                  const content = (
                    <span className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read_at ? '' : 'bg-brand-500'}`}
                      />
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-semibold text-white">{item.title}</span>
                        <span className="block text-sm text-surface-400">
                          {!item.read_at && <span className="sr-only">Unread. </span>}
                          {notificationKindLabel(item.kind)},{' '}
                          <time dateTime={item.created_at} title={absoluteTime(item.created_at)}>
                            {relativeTime(item.created_at)}
                          </time>
                        </span>
                      </span>
                    </span>
                  );
                  return (
                    <li key={item.id}>
                      {link ? (
                        <Link to={link} onClick={() => openNotification(item)} className={ROW_LINK}>
                          {content}
                        </Link>
                      ) : (
                        <div className="px-4 py-3.5 sm:px-5">{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </NeedsSection>
        </div>
      </section>

      <section aria-labelledby="environment-title" className="space-y-3">
        <h2 id="environment-title" className="text-xl font-semibold text-white">
          Environment
        </h2>
        <dl className="divide-y divide-surface-800 rounded-lg border border-surface-800 bg-surface-900">
          <Fact label="Builder API">
            {connected ? (
              <p>
                Connected
                <span className="text-surface-400">
                  {' '}
                  ({health!.environment}, version {health!.version})
                </span>
              </p>
            ) : healthLoading ? (
              <p className="text-surface-300">Checking…</p>
            ) : (
              <p className="text-rose-300">Not reachable{healthError ? `: ${healthError}` : ''}</p>
            )}
          </Fact>
          <Fact label="AI provider">
            <p className={SETTING_TONE[aiStatus.badgeVariant]}>{aiStatus.badgeLabel}</p>
            <p className={SETTING_TONE[aiStatus.badgeVariant]}>{aiStatus.gateLabel}</p>
            <p className="max-w-prose text-surface-400">{aiStatus.description}</p>
          </Fact>
          <Fact label="Human approval">
            <p className={SETTING_TONE[approvalStatus.badgeVariant]}>{approvalStatus.badgeLabel}</p>
            <p className="max-w-prose text-surface-400">The operator sets this on the server.</p>
          </Fact>
          <Fact label="Code execution">
            <p className="max-w-prose">
              Builder Workspace proposals are reviewed as text and never run. Coding Runtime runs fixed tests in an
              isolated container after the run owner approves the exact plan, when the operator has enabled it.
            </p>
          </Fact>
          <Fact label="Python version">
            <p>{health?.python_version ?? (healthLoading ? 'Checking…' : 'Unknown')}</p>
          </Fact>
          <Fact label="Database">
            <p>
              {!health
                ? healthLoading
                  ? 'Checking…'
                  : 'Unavailable'
                : health.database_url_configured
                  ? 'Configured'
                  : 'Not configured'}
            </p>
            <p className="max-w-prose text-surface-400">
              Configured means a database address is set. Settings checks whether the database is ready.
            </p>
          </Fact>
        </dl>
      </section>

      <section aria-labelledby="projects-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="projects-title" className="text-xl font-semibold text-white">
            Recent projects
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/projects" className="text-sm font-medium text-brand-300 hover:underline">
              All projects
            </Link>
            <ButtonLink to="/projects/new" variant="outline" size="sm" icon={<Plus aria-hidden="true" className="h-4 w-4" />}>
              New Project
            </ButtonLink>
          </div>
        </div>
        {projectsLoading ? (
          <p role="status" className="text-sm text-surface-300">
            Loading projects…
          </p>
        ) : projects.length === 0 ? (
          <p className="rounded-lg border border-dashed border-surface-700 px-4 py-4 text-sm text-surface-300 sm:px-5">
            No projects yet. A project holds the files a task is delivered in. Create one with New Project, or from a
            task’s Delivery project panel.
          </p>
        ) : (
          <ul className="divide-y divide-surface-800 rounded-lg border border-surface-800 bg-surface-900">
            {projects.slice(0, 3).map((project) => (
              <li key={project.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-white">{project.name}</p>
                  <p className="text-sm text-surface-400">{stackText(project)}</p>
                  {project.description && (
                    <p className="mt-0.5 max-w-prose text-sm text-surface-300 line-clamp-1">{project.description}</p>
                  )}
                </div>
                <Link
                  to="/workspace"
                  onClick={() => setActiveProjectId(project.id)}
                  className="shrink-0 text-sm font-medium text-brand-300 hover:underline"
                >
                  Open in Builder Workspace<span className="sr-only">: {project.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
