import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bot, ChevronDown, ClipboardList, Cpu, Download, FileDiff, FolderGit2, FolderTree, GitCommitHorizontal, ListChecks, Loader2,
  Plus, RefreshCw, ScrollText, SquareTerminal, X,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { CodingEvidence, CodingFailureNotice, CodingPlanPanel, CodingTestsPanel } from '../components/editor/CodingEvidence';
import { activitySummary as summarizeActivity, formatWhen, registryTag } from '../components/coding/activity';
import { parseUnifiedDiff } from '../components/coding/diff';
import { diffAnchor, DiffCounts, DiffView } from '../components/coding/DiffView';
import { downloadExecutionEvent, downloadJson, safeFileName } from '../components/coding/download';
import { FilesView } from '../components/coding/FilesView';
import { IntakeForm } from '../components/coding/IntakeForm';
import { AgentIdentity, ExecutionSummary, IntegrityFlags, RunTimeline } from '../components/coding/RunActivity';
import {
  feedbackFor, finishAction, finishExport, initialActions, PAGE_KEY, relabelAction, scopeKey, setMessage, startAction, startExport,
  type ActionState, type Scope,
} from '../components/coding/runActions';
import { defaultTabFor, pinnedVersionInactive, runFacts, stepperFor, type RunTab } from '../components/coding/runStages';
import { RunStepper } from '../components/coding/RunStepper';
import { chipClass, codeClass, fieldClass, hintClass, labelClass } from '../components/coding/ui';
import { useAuth } from '../context/AuthContext';
import { ApiError, projectsApi } from '../services/api';
import { AGENT_STOP_CODES, codingApi, codingStatus, errorCode, errorText, outcomeUncertain, type RepeatOptions } from '../services/coding';
import { personLabel, usersApi } from '../services/users';
import type { CodingCapabilities, CodingRepository, CodingRun, CodingRunSummary } from '../types/coding';

const TABS: { id: RunTab; label: string; icon: typeof ListChecks }[] = [
  { id: 'plan', label: 'Plan', icon: ListChecks },
  { id: 'diff', label: 'Diff', icon: FileDiff },
  { id: 'tests', label: 'Tests & terminal', icon: SquareTerminal },
  { id: 'files', label: 'Files', icon: FolderTree },
  { id: 'evidence', label: 'Evidence', icon: ScrollText },
];
const CANCELLABLE = ['inspected', 'planning', 'awaiting_approval', 'approved', 'running', 'blocked'];
const REVIEWABLE = ['completed_pending_review', 'blocked', 'test_failed', 'timed_out'];
const REVISABLE = ['revision_requested', 'rejected', 'blocked', 'test_failed', 'timed_out', 'cancelled'];
/** Owner steps the Builder Studio kill switch refuses once a pinned version is suspended or retired. */
const AGENT_GATED = ['inspected', 'awaiting_approval', 'approved', ...REVISABLE];
const AGENT_INACTIVE_TITLE = 'Disabled: the pinned Builder Studio version is suspended or retired (the server refuses this step).';
const UNCERTAIN: Partial<Record<Scope, string>> = {
  intake: ' Reload to confirm the outcome. Submitting the same input again retries the saved request; edited input is sent as a new request.',
  revise: ' Reload to confirm the outcome. Submitting the same revision again retries the saved request.',
  step: ' Reload to confirm the outcome. Retrying reuses the saved request.',
};
const RETRIED = 'Retried the previous request with its saved key; the server returned its recorded outcome.';

const OWNER_NEXT: Record<string, string> = {
  inspected: 'Next: generate a structured plan from the pinned files. Nothing is written or executed at this step.',
  planning: 'The model is preparing the plan. This view refreshes automatically.',
  awaiting_approval: 'Next: check the plan and diff, then approve the exact plan digest and file scope. Nothing runs before approval.',
  approved: 'Approved. The operator’s fixed commands run against the approved files in an isolated workspace.',
  running: 'Isolated execution in progress. This view refreshes automatically.',
  completed_pending_review: 'Waiting for the assigned reviewer. The run owner cannot review their own work.',
  test_failed: 'The tests did not pass. The reviewer can request a revision, or you can start a revised attempt now.',
  timed_out: 'Execution timed out. The reviewer can request a revision, or you can start a revised attempt now.',
  blocked: 'The run is blocked. Generate again while model attempts remain, or start a revised attempt.',
  revision_requested: 'The reviewer requested a revision. Describe the revised assignment to start a new linked attempt.',
  rejected: 'The reviewer rejected this attempt. You can start a new reviewed attempt.',
  cancelled: 'This run was cancelled and revoked. You can start a new reviewed attempt.',
  accepted_local_review: 'PARIKSHAK validation and SETU closure remain external and pending.',
};
const REVIEWER_NEXT: Record<string, string> = {
  completed_pending_review: 'The fixed tests passed. Record your decision below; acceptance stays local and BHIV validation remains pending.',
  test_failed: 'This attempt did not pass, so acceptance is disabled. You can reject it or request a revision.',
  timed_out: 'This attempt timed out, so acceptance is disabled. You can reject it or request a revision.',
  blocked: 'This attempt is blocked, so acceptance is disabled. You can reject it or request a revision.',
  inspected: 'Waiting for the run owner: planning, plan approval and execution are owner actions.',
  planning: 'Waiting for the run owner: planning, plan approval and execution are owner actions.',
  awaiting_approval: 'Waiting for the run owner: planning, plan approval and execution are owner actions.',
  approved: 'Waiting for the run owner: planning, plan approval and execution are owner actions.',
  running: 'Isolated execution in progress. This view refreshes automatically.',
  revision_requested: 'Your decision is recorded.',
  rejected: 'Your decision is recorded.',
  accepted_local_review: 'Your decision is recorded. PARIKSHAK validation and SETU closure remain external.',
  cancelled: 'This run was cancelled and revoked.',
};

function statusTone(status: string) {
  if (['test_failed', 'timed_out', 'blocked', 'cancelled', 'rejected'].includes(status)) return { text: 'text-rose-300', dot: 'bg-rose-500' };
  if (['awaiting_approval', 'completed_pending_review', 'revision_requested'].includes(status)) return { text: 'text-amber-300', dot: 'bg-amber-500' };
  if (status === 'accepted_local_review') return { text: 'text-emerald-300', dot: 'bg-emerald-500' };
  if (['planning', 'running'].includes(status)) return { text: 'text-brand-300', dot: 'bg-brand-500 animate-pulse' };
  return { text: 'text-surface-200', dot: 'bg-surface-500' };
}

/** Busy, error and retry notices for one action; rendered next to the control that caused them. */
function Feedback({ busy, error, notice }: { busy?: string; error?: string; notice?: string }) {
  if (!busy && !error && !notice) return null;
  return <div className="min-w-0 space-y-1">
    {busy && <p role="status" className="flex items-center gap-2 text-sm text-brand-300"><Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" />{busy}…</p>}
    {error && <p role="alert" className="break-words text-sm text-rose-300">{error}</p>}
    {notice && <p className="text-sm text-surface-300">{notice}</p>}
  </div>;
}

/** "Name <email>" of an enrolled reviewer of the run's repository, from the loaded capabilities. */
export function enrolledReviewerLabel(repository: Pick<CodingRepository, 'reviewers'> | null | undefined, accountId: string): string | null {
  const reviewer = repository?.reviewers?.find(item => item.id === accountId && !!item.email?.trim());
  return reviewer ? personLabel({ id: accountId, email: reviewer.email, display_name: reviewer.display_name }) : null;
}

/**
 * Who recorded a run's review, as "Name <email>" (" (you)" for the viewer): the repository's
 * enrolled reviewers first, then the account lookup (`lookedUp`); the full account ID when
 * neither knows the account.
 */
export function reviewerName(accountId: string, enrolled: string | null, lookedUp: string | null | undefined, viewerId?: string | null): string {
  const name = enrolled || lookedUp;
  if (!name) return `account ${accountId}`;
  return name + (viewerId && viewerId === accountId ? ' (you)' : '');
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** Keeps the newer of two copies of the same run (a slow response never rolls the view back). */
const newer = (previous: CodingRun | null, next: CodingRun) => (previous && previous.id === next.id && previous.revision > next.revision ? previous : next);

export function CodingPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const taskParam = params.get('task');
  const runParam = params.get('run');
  const [capabilities, setCapabilities] = useState<CodingCapabilities | null>(null);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const [runs, setRuns] = useState<CodingRunSummary[]>([]);
  const [runsLoaded, setRunsLoaded] = useState(false);
  const [run, setRun] = useState<CodingRun | null>(null);
  const [loadingRun, setLoadingRun] = useState(false);
  // Busy/error/notice state per run (and for the page), so one run's state never shows on another.
  const [actions, setActions] = useState<ActionState>(initialActions);
  // The confirmed result of an action on a run the user has since left.
  const [update, setUpdate] = useState<{ runId: string; text: string } | null>(null);
  // null: automatic (open while there are no runs, or when a task is being started); otherwise the user's choice.
  const [intakeChoice, setIntakeChoice] = useState<boolean | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [tabChoice, setTabChoice] = useState<{ stage: string; tab: RunTab } | null>(null);
  const [tabJump, setTabJump] = useState<{ count: number; anchor?: string }>({ count: 0 });
  const [stuck, setStuck] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [revisionGoal, setRevisionGoal] = useState('');
  const [reveal, setReveal] = useState(0);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  // "Name <email>" of review authors who are not (or no longer) enrolled reviewers, by account ID.
  const [accountNames, setAccountNames] = useState<Record<string, string>>({});
  const requestedNames = useRef(new Set<string>());
  const session = useRef(0);
  const selection = useRef(0);
  const loads = useRef(0);
  const operation = useRef(0);
  const latest = useRef<Record<string, number>>({});
  const currentId = useRef<string | null>(null);
  const deepLinked = useRef<string | null>(null);
  const mounted = useRef(true);
  const runPanel = useRef<HTMLElement>(null);
  const runHeading = useRef<HTMLHeadingElement>(null);
  const tabsTop = useRef<HTMLDivElement>(null);
  const tabBody = useRef<HTMLDivElement>(null);
  const owner = !!run && run.owner_id === user?.id;
  const reviewer = !!run && run.reviewer_id === user?.id && !owner;
  const attemptsLeft = !!run && run.details.model_attempts < run.details.assignment.model_attempt_budget;
  const runBusy = run ? actions.busy[run.id] : undefined;
  const polls = !!runBusy?.polls;
  const projectId = run?.details.assignment.project_id;
  const reviewActor = run?.details.review?.actor_id || '';
  const enrolledReviewer = run && reviewActor
    ? enrolledReviewerLabel(capabilities?.repositories.find(item => item.id === run.details.assignment.repository_id), reviewActor)
    : null;
  // A run pinned to a Builder Studio version that is no longer advertised as active (suspended or
  // retired): the server refuses its owner steps, so the page says so up front. Unknown on old servers.
  const agentInactive = !!run && pinnedVersionInactive(run, capabilities);
  const agentBlocked = !!run && agentInactive && AGENT_GATED.includes(run.status);
  const intakeOpen = intakeChoice ?? (!!taskParam || (runsLoaded && !runs.length));
  // The newest evidence is shown whenever a different run or a new status appears;
  // a tab the user picks applies until then (derived synchronously, no effect race).
  const stage = run ? `${run.id}:${run.status}` : '';
  const tab: RunTab = run ? (tabChoice?.stage === stage ? tabChoice.tab : defaultTabFor(run)) : 'plan';
  /** A tab the user picks also brings the tab bar to the top of the run panel (lg) and, optionally, an anchor into view. */
  const chooseTab = (next: RunTab, anchor?: string) => {
    setTabChoice({ stage, tab: next });
    setTabJump(previous => ({ count: previous.count + 1, anchor }));
  };

  const load = useCallback(async () => {
    const current = session.current;
    const request = ++loads.current;
    const fresh = () => mounted.current && current === session.current && request === loads.current;
    try {
      const next = await codingApi.capabilities();
      if (!fresh()) return;
      setCapabilities(next);
      setActions(state => (state.errors[PAGE_KEY]?.load ? setMessage(state, PAGE_KEY, 'load') : state));
      if (!next.repositories.length) { setRuns([]); setRunsLoaded(true); return; }
      const items = await codingApi.list();
      if (fresh()) { setRuns(items); setRunsLoaded(true); }
    } catch (failure) { if (fresh()) setActions(state => setMessage(state, PAGE_KEY, 'load', errorText(failure))); }
  }, []);

  useEffect(() => {
    mounted.current = true;
    session.current += 1; selection.current += 1;
    currentId.current = null; deepLinked.current = null; latest.current = {};
    setRun(null); setRuns([]); setRunsLoaded(false); setActions(initialActions()); setUpdate(null); setIntakeChoice(null);
    void load();
    return () => { mounted.current = false; session.current += 1; };
  }, [user?.id, load]);

  // Arriving with (or switching to) ?task= reopens the intake for that task.
  useEffect(() => { setIntakeChoice(null); }, [taskParam]);

  // Deep link /coding?run=<id>: select that run once the page has loaded (once per link value).
  useEffect(() => {
    if (!capabilities || !runParam || deepLinked.current === runParam) return;
    deepLinked.current = runParam;
    if (currentId.current !== runParam) void selectRun(runParam);
  }, [capabilities, runParam]);

  // Poll while the server reports planning/running or a plan/execute request for this run is in flight.
  useEffect(() => {
    if (!run || (!['running', 'planning'].includes(run.status) && !polls)) return;
    const id = run.id;
    const current = session.current;
    const timer = setInterval(() => {
      void codingApi.get(id).then(next => {
        if (mounted.current && session.current === current && currentId.current === id) setRun(previous => newer(previous, next));
      }).catch(() => { /* the explicit request/reload reports failures */ });
    }, 1500);
    return () => clearInterval(timer);
  }, [run?.id, run?.status, polls]);

  // After create, select and every action: bring the selected run into view and move focus to it.
  // The panel's scroll margin keeps its title clear of the sticky top bar on phones.
  useEffect(() => {
    const panel = runPanel.current;
    if (!reveal || !panel) return;
    const top = panel.getBoundingClientRect().top;
    const margin = parseFloat(getComputedStyle(panel).scrollMarginTop) || 0;
    panel.scrollTo?.({ top: 0 });
    setStuck(false);
    if (top < margin - 1 || top > window.innerHeight * 0.5) panel.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
    runHeading.current?.focus({ preventScroll: true });
  }, [reveal]);

  // On wide screens the run panel is the only scroll container. A chosen tab that does not fit below
  // the tab bar (or is chosen while the bar is stuck) starts right below the sticky tab bar; a tab that
  // already fits leaves the panel where it is, so large screens keep the run header in view.
  useEffect(() => {
    const panel = runPanel.current;
    const marker = tabsTop.current;
    const body = tabBody.current;
    if (!tabJump.count || !panel || !marker || !body) return;
    if (getComputedStyle(panel).overflowY !== 'visible' && panel.scrollHeight > panel.clientHeight + 1) {
      const view = panel.getBoundingClientRect();
      const viewTop = view.top + panel.clientTop;
      const markerTop = marker.getBoundingClientRect().top;
      const fits = markerTop >= viewTop && body.getBoundingClientRect().bottom <= viewTop + panel.clientHeight + 1;
      if (!fits) panel.scrollTo?.({ top: panel.scrollTop + markerTop - viewTop });
    }
    if (tabJump.anchor) document.getElementById(tabJump.anchor)?.scrollIntoView({ block: 'start' });
  }, [tabJump]);

  useEffect(() => {
    if (!projectId || projectNames[projectId] !== undefined) return;
    let active = true;
    projectsApi.get(projectId)
      .then(project => { if (active) setProjectNames(previous => ({ ...previous, [projectId]: project.name })); })
      .catch(() => { if (active) setProjectNames(previous => ({ ...previous, [projectId]: '' })); });
    return () => { active = false; };
  }, [projectId, projectNames]);

  // The recorded review names its reviewer: enrolled reviewers come with the capabilities; any
  // other account is looked up once (builder accounts; the account ID stays if that fails).
  useEffect(() => {
    if (!reviewActor || enrolledReviewer || user?.role === 'candidate' || requestedNames.current.has(reviewActor)) return;
    requestedNames.current.add(reviewActor);
    usersApi.lookup([reviewActor])
      .then(accounts => {
        const account = Array.isArray(accounts) ? accounts.find(item => item?.id === reviewActor) : undefined;
        if (mounted.current && account?.email) setAccountNames(previous => ({ ...previous, [reviewActor]: personLabel(account) }));
      })
      .catch(() => { /* names are a convenience: the review keeps the account ID */ });
  }, [reviewActor, enrolledReviewer, user?.role]);

  /** The tab bar is stuck once the run header has scrolled away; it then also names the run. */
  function onPanelScroll() {
    const panel = runPanel.current;
    const marker = tabsTop.current;
    if (!panel || !marker) return;
    const next = panel.scrollTop > 0 && marker.getBoundingClientRect().top <= panel.getBoundingClientRect().top + panel.clientTop + 0.5;
    setStuck(previous => (previous === next ? previous : next));
  }

  async function selectRun(id: string) {
    const current = session.current;
    const request = ++selection.current;
    if (id !== currentId.current) { setRun(null); setReviewComment(''); setRevisionGoal(''); }
    currentId.current = id;
    setUpdate(previous => (previous?.runId === id ? null : previous));
    setLoadingRun(true); setActions(state => setMessage(state, PAGE_KEY, 'select'));
    const fresh = () => mounted.current && current === session.current && request === selection.current;
    try {
      const next = await codingApi.get(id);
      if (fresh()) { setRun(previous => newer(previous, next)); setReveal(value => value + 1); }
    } catch (failure) {
      if (fresh()) setActions(state => setMessage(state, PAGE_KEY, 'select', errorText(failure)));
    } finally {
      if (fresh()) setLoadingRun(false);
    }
  }

  /**
   * Runs one action for a run (`runId`) or for the intake form (null). Its busy, error and retry
   * state stays on that run. Resolves true only when its confirmed result is now displayed; a result
   * for a run the user has since left still refreshes the list and is announced instead.
   */
  async function act(runId: string | null, scope: Scope, label: string, request: (options: RepeatOptions) => Promise<CodingRun>, pollWhileBusy = false): Promise<boolean> {
    const current = session.current;
    const key = runId ?? PAGE_KEY;
    const action = ++operation.current;
    latest.current[key] = action;
    const origin = currentId.current;
    const reference = (runId && (run?.id === runId ? run.details.assignment.task_ref : runs.find(item => item.id === runId)?.task_ref)) || 'this run';
    const live = () => mounted.current && current === session.current;
    const newest = () => latest.current[key] === action;
    let replayed = false;
    setActions(state => startAction(state, key, { scope, label, polls: pollWhileBusy }));
    const options: RepeatOptions = {
      onReplay: () => {
        replayed = true;
        if (live() && newest()) setActions(state => relabelAction(state, key, { scope, label: 'Retrying the previous request', polls: pollWhileBusy }));
      },
    };
    try {
      const next = await request(options);
      if (!live()) return false;
      void load(); // a confirmed result always refreshes the list
      if (!newest()) return false;
      if (replayed) setActions(state => setMessage(state, key, scope, '', RETRIED));
      if (currentId.current === origin) {
        currentId.current = next.id;
        setRun(previous => newer(previous, next));
        if (next.id !== origin) { setReviewComment(''); setRevisionGoal(''); }
        setReveal(value => value + 1);
        return true;
      }
      setUpdate({ runId: next.id, text: `${next.details.assignment.task_ref}: ${codingStatus(next.status)}.` });
      return false;
    } catch (failure) {
      if (!live()) return false;
      // A kill-switch refusal means the advertised active versions are stale: reload them.
      if (AGENT_STOP_CODES.includes(errorCode(failure) || '')) void load();
      if (!newest()) return false;
      setActions(state => setMessage(state, key, scope, errorText(failure) + (outcomeUncertain(failure) ? UNCERTAIN[scope] || '' : '')));
      if (runId && currentId.current !== runId) setUpdate({ runId, text: `${label} did not complete for ${reference}. Open the run to see why.` });
      return false;
    } finally {
      if (live() && newest()) setActions(state => finishAction(state, key));
    }
  }

  /** Local JSON downloads; tracked apart from run actions so neither clears the other's state. */
  async function exportFile(runId: string | null, scope: 'export' | 'dataset', label: string, request: () => Promise<unknown>) {
    const current = session.current;
    const key = runId ?? PAGE_KEY;
    const live = () => mounted.current && current === session.current;
    setActions(state => startExport(state, key, { scope, label }));
    try { await request(); }
    catch (failure) {
      const missing = failure instanceof ApiError && failure.status === 404;
      if (live()) setActions(state => setMessage(state, key, scope, missing ? 'This backend does not provide that export yet (404).' : errorText(failure)));
    } finally { if (live()) setActions(state => finishExport(state, key, scope)); }
  }

  /** Feedback for one control: run scopes show only the selected run's state. */
  const feedback = (scope: Scope) => <Feedback {...feedbackFor(actions, scopeKey(scope, run?.id), scope)} />;
  const selectError = actions.errors[PAGE_KEY]?.select;
  const exportingRun = !!run && actions.exporting[run.id]?.scope === 'export';

  function moveTab(event: KeyboardEvent<HTMLButtonElement>) {
    const order = TABS.map(item => item.id);
    const index = order.indexOf(tab);
    const next = event.key === 'ArrowRight' ? order[(index + 1) % order.length]
      : event.key === 'ArrowLeft' ? order[(index - 1 + order.length) % order.length]
      : event.key === 'Home' ? order[0] : event.key === 'End' ? order[order.length - 1] : null;
    if (!next) return;
    event.preventDefault();
    chooseTab(next);
    document.getElementById(`coding-tab-${next}`)?.focus();
  }

  const diffFiles = run?.details.diff ? parseUnifiedDiff(run.details.diff) : [];
  const results = run?.details.execution?.commands || [];
  const passed = results.filter(item => item.status === 'passed').length;
  const guidance = run ? (owner ? (agentBlocked ? '' : OWNER_NEXT[run.status]) : reviewer ? REVIEWER_NEXT[run.status] : '') || '' : '';
  const activitySummary = run ? summarizeActivity(run) : '';
  const canGenerate = owner && !!run && (['inspected', 'planning'].includes(run.status) || run.status === 'blocked' && !run.details.execution && attemptsLeft);
  // Owner steps refused by the kill switch stay visible but disabled, with the reason.
  const gate = agentBlocked ? { title: AGENT_INACTIVE_TITLE, 'aria-describedby': 'coding-agent-inactive' } : {};
  const ownerStepDisabled = !!runBusy || agentBlocked;

  return <div className="flex min-w-0 flex-col gap-3 text-sm text-surface-200 lg:h-[calc(100dvh-6.5rem)] lg:min-h-[34rem]">
    <header className="shrink-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-xl font-semibold text-white">Coding Runtime</h1>
          <p className="min-w-0 break-all text-surface-400">Your account ID: <span className="font-mono">{user?.id}</span></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {capabilities && <Button variant="outline" aria-expanded={showCapabilities} aria-controls="coding-capabilities" onClick={() => setShowCapabilities(value => !value)}
            icon={<ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${showCapabilities ? 'rotate-180' : ''}`} />}>Available capabilities</Button>}
          <Button variant="outline" icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />} onClick={() => { setActions(state => setMessage(state, PAGE_KEY, 'load')); void load(); }}>Refresh capabilities</Button>
        </div>
      </div>
      <p className="rounded-lg border border-amber-800 bg-amber-950/20 px-3 py-1.5 text-amber-200"><strong>Development test workflow.</strong> BHIV platform handoffs are pending. This workspace cannot deploy code, approve its own work or close SETU assignments.</p>
      {feedback('load')}
      {!capabilities && !actions.errors[PAGE_KEY]?.load && <p role="status" className="text-surface-300">Loading server capabilities…</p>}
      {capabilities?.blockers.map(item => <p key={item.code} className="text-amber-300">{item.message}</p>)}
      {capabilities && showCapabilities && <section id="coding-capabilities" aria-label="Runtime configuration" className="ide-panel max-h-72 space-y-3 overflow-y-auto p-4">
        <p>Runtime enabled: {capabilities.enabled ? 'yes' : 'no'}. Toolchain configuration alone does not prove a successful execution.</p>
        {capabilities.agent && <p>Built-in agent: {capabilities.agent.id} · version {capabilities.agent.version} · supervisor {capabilities.agent.supervisor} · {registryTag(capabilities.agent.registry_status)}</p>}
        <p>Builder Studio: {capabilities.agents === undefined ? 'not provided by this server version' : `${capabilities.agents.length} active agent version${capabilities.agents.length === 1 ? '' : 's'}`} (local development stand-in, not BHIV Agent Builder/Registry approved).</p>
        {capabilities.repositories.length > 0 && <ul aria-label="Permission summary" className="space-y-1">{capabilities.repositories.map(item => <li key={item.id} className="break-words">
          <strong className="text-white">{item.name}</strong> · your role: {item.can_create ? 'owner' : 'reviewer'} · owner operations: {(item.owner_operations || []).join(', ') || 'not reported'} · writable files: {item.write_paths.join(', ')} · fixed commands: {item.commands.length} · external context: {item.allow_external_context ? 'allowed' : 'blocked'}
        </li>)}</ul>}
        <div className="flex flex-wrap gap-2">{capabilities.toolchains.map(tool => <span key={tool.language} className={chipClass}>{tool.language}: {tool.status.replace(/_/g, ' ')}</span>)}</div>
        <details><summary className="cursor-pointer">BHIV integration status</summary><ul className="mt-2 grid gap-1 sm:grid-cols-2">{capabilities.integration_status.map(item => <li key={item.component} className="break-words">{item.component}: {item.status.replace(/_/g, ' ')}</li>)}</ul></details>
      </section>}
    </header>

    {capabilities && <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto] 2xl:grid-cols-[18rem_minmax(0,1fr)_21rem] 2xl:grid-rows-[minmax(0,1fr)]">
      <aside aria-label="Coding runs" className="ide-panel flex min-w-0 flex-col overflow-hidden lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 2xl:row-span-1 2xl:row-start-1">
        {/* The open intake is capped at 45% of the rail (its header stays visible), so the runs list always keeps room. */}
        <details open={intakeOpen} onToggle={event => setIntakeChoice(event.currentTarget.open)} className="shrink-0 border-b border-surface-800 lg:max-h-[45%] lg:overflow-y-auto">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-semibold text-white lg:sticky lg:top-0 lg:z-10 lg:bg-surface-900 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2"><Plus aria-hidden="true" className="h-4 w-4" />New run</span>
            <ChevronDown aria-hidden="true" className={`h-4 w-4 text-surface-400 transition-transform ${intakeOpen ? 'rotate-180' : ''}`} />
          </summary>
          <div className="min-w-0 border-t border-surface-800">
            <IntakeForm capabilities={capabilities} userId={user?.id || ''} busy={!!actions.busy[PAGE_KEY]} feedback={feedback('intake')}
              onSubmit={body => {
                if (!user) return;
                // A created run takes focus; folding the form brings the runs list and the run into view.
                void act(null, 'intake', 'Inspecting repository', options => codingApi.create(user.id, body, options)).then(shown => { if (shown && mounted.current) setIntakeChoice(false); });
              }} />
          </div>
        </details>
        <div className="min-w-0 lg:min-h-[8rem] lg:flex-1 lg:overflow-y-auto">
          <section aria-labelledby="coding-runs-title" className="space-y-2 p-3">
            <h2 id="coding-runs-title" className="px-1 font-semibold text-white">Your runs and reviews <span className="font-normal text-surface-400">({runs.length})</span></h2>
            <div aria-live="polite">{update && <div data-testid="coding-run-update" className="flex items-start gap-2 rounded-lg border border-brand-700 bg-brand-950/40 p-2.5 text-brand-100">
              <p className="min-w-0 flex-1 break-words">Update: {update.text}</p>
              <button type="button" className="shrink-0 font-medium text-brand-300 underline-offset-2 hover:underline" onClick={() => void selectRun(update.runId)}>Open run</button>
              <button type="button" aria-label="Dismiss update" className="shrink-0 rounded p-0.5 text-surface-400 hover:text-white" onClick={() => setUpdate(null)}><X aria-hidden="true" className="h-4 w-4" /></button>
            </div>}</div>
            {!runs.length && <p className="px-1 text-surface-400">No visible development runs.</p>}
            <ul className="max-h-96 space-y-2 overflow-y-auto lg:max-h-none lg:overflow-visible">{runs.map(item => {
              const selected = run?.id === item.id || currentId.current === item.id;
              const tone = statusTone(item.status);
              const working = actions.busy[item.id];
              return <li key={item.id}><button type="button" aria-current={selected ? 'true' : undefined} onClick={() => void selectRun(item.id)}
                className={`block w-full rounded-lg border p-3 text-left transition-colors ${selected ? 'border-brand-500 bg-brand-950/40' : 'border-surface-800 hover:border-surface-600 hover:bg-surface-900'}`}>
                <span className="block break-words font-medium text-white">{item.task_ref}</span>
                <span className={`mt-1 flex items-center gap-2 ${tone.text}`}><i aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />{codingStatus(item.status)}</span>
                {working && <span className="mt-0.5 flex items-center gap-2 text-brand-300"><Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin" />{working.label}…</span>}
                <span className="mt-0.5 block break-words text-surface-400">{item.repository_id}{item.task_id ? ' · task linked' : ''} · <time dateTime={item.updated_at}>{formatWhen(item.updated_at)}</time></span>
              </button></li>;
            })}</ul>
          </section>
        </div>
        <div className="shrink-0 space-y-2 border-t border-surface-800 p-3">
          <Button variant="outline" className="w-full" icon={<Download aria-hidden="true" className="h-4 w-4" />} disabled={!runs.length || actions.exporting[PAGE_KEY]?.scope === 'dataset'}
            onClick={() => void exportFile(null, 'dataset', 'Preparing feedback dataset', async () => downloadJson(await codingApi.dataset(), 'coding-feedback.json'))}>Export feedback dataset</Button>
          <p className={hintClass}>Feedback and evaluation visibility only. RL training, native inference verification and model promotion remain pending.</p>
          {feedback('dataset')}
        </div>
      </aside>

      {/* On wide screens this panel is the single scroll container: the header and next step scroll away,
          the tab bar sticks to its top, and the tab content uses the rest of the height. Scroll anchoring
          is off so the run line that appears in the stuck bar pushes the content down instead of under it. */}
      {run ? <section ref={runPanel} onScroll={onPanelScroll} aria-label="Selected coding run" className="ide-panel relative flex min-w-0 scroll-mt-16 flex-col [overflow-anchor:none] lg:col-start-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto">
        <header className="shrink-0 space-y-3 border-b border-surface-800 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 ref={runHeading} tabIndex={-1} className="min-w-0 max-w-full break-words text-lg font-semibold text-white decoration-brand-500 decoration-2 underline-offset-4 focus:outline-none focus-visible:underline">{run.details.assignment.task_ref}</h2>
              <p className="text-surface-300"><span className={`font-medium ${statusTone(run.status).text}`}>{codingStatus(run.status)}</span> · attempt {run.details.attempt_number}</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button variant="outline" icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />} onClick={() => void selectRun(run.id)}>Reload run</Button>
              {CANCELLABLE.includes(run.status) && <Button variant="danger" disabled={runBusy?.scope === 'cancel'} onClick={() => void act(run.id, 'cancel', 'Cancelling run', () => codingApi.cancel(run))}>Cancel and revoke run</Button>}
            </div>
          </div>
          {feedback('cancel')}
          {loadingRun && <p role="status" className="text-surface-300">Reloading run…</p>}
          {selectError && <p role="alert" className="break-words text-rose-300">{selectError}</p>}
          <ul aria-label="Run context" className="flex min-w-0 flex-wrap gap-2">
            {run.details.assignment.task_id && <li className="min-w-0 max-w-full"><Link to={`/tasks/${encodeURIComponent(run.details.assignment.task_id)}`} className={`${chipClass} text-brand-300 hover:border-brand-500`}>
              <ClipboardList aria-hidden="true" className="h-4 w-4 shrink-0" />Task {run.details.assignment.task_id.slice(0, 8)}</Link></li>}
            {projectId && <li className="min-w-0 max-w-full"><Link to={`/workspace?project=${encodeURIComponent(projectId)}`} className={`${chipClass} text-brand-300 hover:border-brand-500`}>
              <FolderGit2 aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="break-all">Project {projectNames[projectId] || projectId.slice(0, 8)}</span></Link></li>}
            <li className={chipClass}><GitCommitHorizontal aria-hidden="true" className="h-4 w-4 shrink-0" /><span className={`${codeClass} break-all`}>{run.details.assignment.repository_id}@{run.details.snapshot.commit.slice(0, 12)}</span></li>
            <li className={`${chipClass} flex-wrap`}><Bot aria-hidden="true" className="h-4 w-4 shrink-0" /><span className={`${codeClass} break-all`}>{run.details.agent.id}@{run.details.agent.version}</span><span className="text-amber-300">{registryTag(run.details.agent.registry_status)}</span></li>
            <li className={chipClass}><Cpu aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="break-all">{run.details.model.id ? `${run.details.model.id} · ` : ''}{run.details.model.provider}/{run.details.model.model}</span></li>
          </ul>
          <RunStepper views={stepperFor(run.status, { ...runFacts(run), agentInactive })} />
        </header>

        <section aria-label="Next step" className="shrink-0 space-y-3 border-b border-surface-800 bg-surface-900/40 p-4">
          {agentBlocked && <p id="coding-agent-inactive" role="note" className="rounded-lg border border-amber-700 bg-amber-950/30 p-3 text-amber-200">
            <strong className="font-semibold">Pinned agent version is no longer active.</strong> Builder Studio version <span className={`${codeClass} break-all`}>{run.details.agent.id} v{run.details.agent.version}</span> was suspended or retired, so plan generation, plan approval, execution and revised attempts are disabled for this run; the server refuses them (agent_suspended). Start a new run with an active agent version.
          </p>}
          {guidance && <p className="text-surface-300">{guidance}</p>}
          {run.details.failure && <CodingFailureNotice failure={run.details.failure} />}
          {run.details.review && <div className="space-y-0.5 border-l-2 border-surface-600 pl-3">
            <p className="break-words"><span className="font-medium text-white">Recorded review: {run.details.review.decision.replace(/_/g, ' ')}</span> — <span className="whitespace-pre-wrap">{run.details.review.comment}</span></p>
            <p data-testid="coding-review-author" className="break-words text-surface-400">Reviewed by {reviewerName(run.details.review.actor_id, enrolledReviewer, accountNames[run.details.review.actor_id], user?.id)} · <time dateTime={run.details.review.at}>{formatWhen(run.details.review.at)}</time></p>
          </div>}
          {owner && (canGenerate || ['awaiting_approval', 'approved', 'running'].includes(run.status)) && <div className="flex flex-wrap items-center gap-3">
            {canGenerate && <Button disabled={ownerStepDisabled} {...gate} onClick={() => void act(run.id, 'step', 'Generating plan', options => codingApi.plan(run.owner_id, run, options), true)}>Generate implementation plan</Button>}
            {run.status === 'awaiting_approval' && <Button disabled={ownerStepDisabled} {...gate} onClick={() => void act(run.id, 'step', 'Approving exact plan', () => codingApi.approve(run))}>Approve this plan and file scope</Button>}
            {['approved', 'running'].includes(run.status) && <Button disabled={ownerStepDisabled} {...gate} onClick={() => void act(run.id, 'step', 'Executing commands', options => codingApi.execute(run.owner_id, run, options), true)}>Run approved changes and tests</Button>}
          </div>}
          {feedback('step')}
          {owner && run.status === 'blocked' && !run.details.execution && !attemptsLeft && <p className="text-amber-300">Model-attempt budget used ({run.details.model_attempts}/{run.details.assignment.model_attempt_budget}). Review the recorded cause, then create a new reviewed attempt below.</p>}
          {reviewer && REVIEWABLE.includes(run.status) && <div className="space-y-3 rounded-lg border border-surface-700 p-3">
            <h3 className="text-base font-semibold text-white">Reviewer decision</h3>
            <label className={labelClass}>Review feedback<textarea minLength={3} maxLength={2000} rows={3} className={fieldClass} value={reviewComment} onChange={event => setReviewComment(event.target.value)} /></label>
            <div className="flex flex-wrap gap-2">{(['accept', 'reject', 'request_revision'] as const).map(decision => <Button key={decision}
              disabled={!!runBusy || reviewComment.trim().length < 3 || decision === 'accept' && run.status !== 'completed_pending_review'}
              variant={decision === 'accept' ? 'primary' : decision === 'reject' ? 'danger' : 'outline'}
              onClick={() => void act(run.id, 'review', 'Recording review', () => codingApi.review(run, decision, reviewComment))}>
              {decision === 'accept' ? 'Accept local result' : decision === 'reject' ? 'Reject' : 'Request revision'}
            </Button>)}</div>
            {feedback('review')}
            <p className={hintClass}>Local review does not replace PARIKSHAK validation or close a SETU assignment.</p>
          </div>}
          {owner && REVISABLE.includes(run.status) && <div className="space-y-3 rounded-lg border border-surface-700 p-3">
            <label className={labelClass}>Revised assignment<textarea minLength={10} maxLength={6000} rows={3} className={fieldClass} value={revisionGoal} onChange={event => setRevisionGoal(event.target.value)} /></label>
            <Button disabled={ownerStepDisabled || revisionGoal.trim().length < 10} {...gate} onClick={() => void act(run.id, 'revise', 'Creating revision', options => codingApi.revise(run.owner_id, run, revisionGoal, options))}>Create a new reviewed attempt</Button>
            {feedback('revise')}
          </div>}
        </section>

        <div ref={tabsTop} aria-hidden="true" className="h-0 shrink-0" />
        <div data-testid="coding-tab-bar" className="shrink-0 border-b border-surface-800 lg:sticky lg:top-0 lg:z-10 lg:bg-surface-900 lg:shadow-sm">
          {stuck && <p className="hidden min-w-0 truncate px-4 pt-2 text-surface-300 lg:block">
            <span className="font-medium text-white">{run.details.assignment.task_ref}</span> · <span className={statusTone(run.status).text}>{codingStatus(run.status)}</span>
          </p>}
          <div role="tablist" aria-label="Run views" className="flex flex-wrap gap-x-1 px-2">
            {TABS.map(item => {
              const selected = tab === item.id;
              const Icon = item.icon;
              return <button key={item.id} type="button" role="tab" id={`coding-tab-${item.id}`} aria-selected={selected} aria-controls="coding-tab-panel" tabIndex={selected ? 0 : -1}
                onClick={() => chooseTab(item.id)} onKeyDown={moveTab}
                className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 font-medium transition-colors ${selected ? 'border-brand-500 text-white' : 'border-transparent text-surface-400 hover:text-white'}`}>
                <Icon aria-hidden="true" className="h-4 w-4" />{item.label}
                {item.id === 'diff' && diffFiles.length > 0 && <DiffCounts additions={diffFiles.reduce((sum, file) => sum + file.additions, 0)} deletions={diffFiles.reduce((sum, file) => sum + file.deletions, 0)} />}
                {item.id === 'tests' && results.length > 0 && <span className={`${codeClass} ${passed === results.length ? 'text-emerald-300' : 'text-rose-300'}`}>{passed}/{results.length}</span>}
              </button>;
            })}
          </div>
        </div>
        <div ref={tabBody} role="tabpanel" id="coding-tab-panel" aria-labelledby={`coding-tab-${tab}`} tabIndex={0} className="min-w-0 p-4 lg:shrink-0 lg:grow">
          {tab === 'plan' && <CodingPlanPanel run={run} />}
          {tab === 'diff' && <div className="space-y-3">
            <p className={hintClass}>Proposed changes only. Files change in an isolated workspace, and only after exact-plan approval.</p>
            <DiffView diff={run.details.diff} />
          </div>}
          {tab === 'tests' && <CodingTestsPanel run={run} />}
          {tab === 'files' && <FilesView run={run} onOpenDiff={path => chooseTab('diff', diffAnchor(path))} />}
          {tab === 'evidence' && <div className="space-y-5">
            <div className="flex flex-wrap items-start gap-3">
              <Button variant="outline" icon={<Download aria-hidden="true" className="h-4 w-4" />} disabled={exportingRun}
                onClick={() => void exportFile(run.id, 'export', 'Preparing evidence', async () => downloadJson(await codingApi.evidence(run), `coding-${safeFileName(run.id)}.json`))}>Export evidence</Button>
              <div className="space-y-1">
                <Button variant="outline" icon={<Download aria-hidden="true" className="h-4 w-4" />} disabled={exportingRun} aria-describedby="coding-execution-event-note"
                  title="Proposed TANTRA mapping - not sent" onClick={() => void exportFile(run.id, 'export', 'Preparing execution event', () => downloadExecutionEvent(run.id))}>Export execution event</Button>
                <p id="coding-execution-event-note" className="text-sm text-amber-300">Proposed TANTRA mapping - not sent</p>
              </div>
            </div>
            {feedback('export')}
            <CodingEvidence run={run} />
          </div>}
        </div>
      </section> : <section aria-label="Run workspace" className="ide-panel flex min-h-[12rem] min-w-0 items-center justify-center p-6 text-center lg:col-start-2 lg:row-start-1">
        {loadingRun ? <p role="status" className="text-surface-300">Loading run…</p>
          : selectError ? <p role="alert" className="break-words text-rose-300">{selectError}</p>
          : <div className="max-w-md space-y-1">
            <p className="text-base font-semibold text-white">No run selected</p>
            <p className="text-surface-400">Inspect approved source, review a plan, run isolated tests and submit the result for review. Start a new run, or select one of your runs or reviews to see its plan, diff, tests and evidence.</p>
          </div>}
      </section>}

      {/* A column at 2xl; under the run at lg, folded to a one-line summary unless opened; stacked on phones. */}
      <section aria-label="Run activity" className="ide-panel flex min-w-0 flex-col overflow-hidden lg:col-start-2 lg:row-start-2 2xl:col-start-3 2xl:row-start-1 2xl:min-h-0">
        <div className="flex shrink-0 items-center gap-3 border-b border-surface-800 px-4 py-2">
          <h2 className="shrink-0 text-xs font-semibold uppercase tracking-wider text-surface-400">Activity</h2>
          {run && !activityOpen && <p className="hidden min-w-0 flex-1 truncate text-surface-400 lg:block 2xl:hidden" title={activitySummary}>{activitySummary}</p>}
          <button type="button" aria-expanded={activityOpen} aria-controls="coding-activity-body" onClick={() => setActivityOpen(value => !value)}
            className="ml-auto hidden shrink-0 items-center gap-1 rounded-md px-2 py-1 text-surface-300 hover:bg-surface-800 hover:text-white lg:inline-flex 2xl:hidden">
            <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${activityOpen ? 'rotate-180' : ''}`} />{activityOpen ? 'Hide' : 'Show'}
          </button>
        </div>
        <div id="coding-activity-body" className={`min-w-0 space-y-5 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto ${activityOpen ? 'lg:max-h-[16rem] 2xl:max-h-none' : 'lg:hidden 2xl:block'}`}>
          {run ? <>
            <ExecutionSummary run={run} />
            <RunTimeline run={run} />
            <IntegrityFlags run={run} />
            <AgentIdentity run={run} />
          </> : <p className={hintClass}>Select a run to see its timeline, integrity flags and agent identity.</p>}
        </div>
      </section>
    </div>}
  </div>;
}
