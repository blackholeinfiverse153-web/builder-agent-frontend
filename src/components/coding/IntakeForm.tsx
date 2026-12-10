import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Link2 } from 'lucide-react';
import { Button } from '../common/Button';
import { PlacementButtons } from '../commands/CommandButton';
import { projectsApi } from '../../services/api';
import { errorText } from '../../services/coding';
import { tasksApi } from '../../services/tasks';
import { agentRuntimeApi } from '../../services/agentRuntime';
import type { DataUseView } from '../../types/agentRuntime';
import type { CodingAssignment, CodingCapabilities, CodingModelProfile } from '../../types/coding';
import {
  activeAgents, agentScopeNotes, buildAssignment, creatableRepositories, DEFAULT_NON_GOALS, defaultReviewer, LIMITS,
  parseAllowedPlaceholders, PLACEHOLDERS_HINT, reviewerOptions, selectableModels, taskPrefill, type TaskPrefill,
} from './intake';
import { fieldClass, hintClass, labelClass } from './ui';

// The pure parser lives in ./intake with the other intake rules; exported here as well.
export { parseAllowedPlaceholders } from './intake';

type Linked = Extract<TaskPrefill, { ok: true }>;
type Prefill =
  | { status: 'none' }
  | { status: 'loading'; taskId: string }
  | { status: 'linked'; value: Linked }
  | { status: 'blocked'; value: Extract<TaskPrefill, { ok: false }> }
  | { status: 'error'; taskId: string; message: string };

const taskPath = (id: string) => `/tasks/${encodeURIComponent(id)}`;

/** "gemini / gemini-2.5-flash, version 2.5 (not configured)": a model profile option in plain words. */
function modelOptionText(model: CodingModelProfile): string {
  const caveats = [!model.configured && 'not configured', model.native_inference_verified === false && 'native inference not verified'].filter(Boolean);
  return `${model.provider} / ${model.model}, version ${model.version}${caveats.length ? ` (${caveats.join('; ')})` : ''}`;
}
const readOnlyFieldClass = `${fieldClass.replace('bg-surface-950', 'bg-surface-900').replace('text-white', 'text-surface-300')} cursor-not-allowed`;

/** Shown when the prefill left out the task text (decision 9a: the Gemini key's tier is not confirmed). */
export const TASK_TEXT_WITHHELD_NOTE = 'Only the task title was filled in. The approved plan, description and non-goals were not copied, because the operator has not confirmed a paid Gemini tier (decision 9a), so task text is not sent to the model. Type what the model needs, or ask the operator to confirm the tier.';

/**
 * Whether the task's own text may be copied into the run; it is sent to the model as part of the
 * assignment. Allowed with the operator's paid-tier attestation, or when the operator marked task text
 * (and, for a Niyantran import, Niyantran text) as synthetic test material. Unknown: withheld.
 */
export function taskTextAllowed(view: DataUseView | null, externalRef?: string | null): boolean {
  if (!view) return false;
  if (view.paid_tier_attested) return true;
  const synthetic = view.synthetic_data_classes ?? [];
  const fromNiyantran = typeof externalRef === 'string' && externalRef.trim().toLowerCase().startsWith('niyantran:');
  return synthetic.includes('task_text') && (!fromNiyantran || synthetic.includes('niyantran_text'));
}

/**
 * What a task-prefilled run is linked to: the task, its SETU PMC/Niyantran ID when recorded, and the
 * delivery project by name (its ID only when the name cannot be read). The link is a record: the run
 * works on the operator-enrolled repository chosen in the form.
 */
export function LinkedTaskNotice({ linked, projectName, onManualRun }: { linked: Linked; projectName?: string; onManualRun: () => void }) {
  // A record of what the run is linked to: a quiet sheet (the register ink is kept for actions).
  return <div data-testid="task-prefill" className="space-y-2 rounded-lg border border-surface-700 bg-surface-800/50 p-3 text-sm text-surface-200">
    <p className="flex items-center gap-2 font-semibold text-white"><Link2 aria-hidden="true" className="h-4 w-4 shrink-0 text-surface-400" />Linked to an approved task</p>
    <p className="break-words">{linked.title}, revision {linked.revision}</p>
    {linked.externalRef && <p className="break-words">SETU PMC/Niyantran ID: <span className="font-mono text-[13px] text-white">{linked.externalRef}</span></p>}
    <p className="break-words">Project {projectName || <span className="break-all font-mono text-[13px]">{linked.projectId}</span>}</p>
    <p className="text-surface-300">The approved plan prefilled the assignment; edit it as needed. The task and project links are recorded with this run. The run reads and changes only the operator-enrolled repository you choose below; accepted changes are not written into this project.</p>
    <div className="flex flex-wrap gap-3">
      <Link to={taskPath(linked.taskId)} className="text-brand-300 underline-offset-2 hover:underline">Open task</Link>
      <button type="button" onClick={onManualRun} className="text-brand-300 underline-offset-2 hover:underline">Use a manual run instead</button>
    </div>
  </div>;
}

interface IntakeFormProps {
  capabilities: CodingCapabilities;
  userId: string;
  /** Another action is in flight. */
  busy: boolean;
  /** Busy/error/retry feedback for this form, rendered beside its submit button. */
  feedback?: ReactNode;
  onSubmit: (body: CodingAssignment) => void;
}

/**
 * "New run" intake: a manual development assignment, or one prefilled from an approved task (/coding?task=<id>).
 * The form is remounted whenever the ?task value changes, so no reference or text from one task can
 * survive into a run for another task (or into a manual run).
 */
export function IntakeForm(props: IntakeFormProps) {
  const [params] = useSearchParams();
  const taskParam = params.get('task');
  return <TaskIntakeForm key={taskParam ?? ''} taskParam={taskParam} {...props} />;
}

function TaskIntakeForm({ capabilities, userId, busy, feedback, onSubmit, taskParam }: IntakeFormProps & { taskParam: string | null }) {
  const [, setParams] = useSearchParams();
  const [prefill, setPrefill] = useState<Prefill>({ status: 'none' });
  const [taskRef, setTaskRef] = useState('');
  const [agentVersionId, setAgentVersionId] = useState('');
  const [repositoryId, setRepositoryId] = useState('');
  const [modelId, setModelId] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const [scope, setScope] = useState<string[]>([]);
  const [goal, setGoal] = useState('');
  const [criteria, setCriteria] = useState('');
  const [nonGoals, setNonGoals] = useState(DEFAULT_NON_GOALS);
  // "path, marker, reason" lines: placeholders a person allows (the honesty checks skip only those).
  const [placeholderText, setPlaceholderText] = useState('');
  const [deadline, setDeadline] = useState('');
  /** Linked project's name: undefined while loading, '' when it could not be read. */
  const [projectName, setProjectName] = useState<string | undefined>(undefined);
  /** The user picked a reviewer themselves; defaults no longer replace it. */
  const reviewerChosen = useRef(false);

  const agents = activeAgents(capabilities);
  const agent = agents.find(item => item.version_id === agentVersionId) || null;
  const repositories = creatableRepositories(capabilities, agent);
  const models = selectableModels(capabilities, agent);
  const repository = repositories.find(item => item.id === repositoryId);
  const linked = prefill.status === 'linked' ? prefill.value : null;
  const mentorId = linked?.mentorId ?? null;

  useEffect(() => {
    if (!taskParam) { setPrefill({ status: 'none' }); return; }
    let active = true;
    setPrefill({ status: 'loading', taskId: taskParam });
    Promise.all([tasksApi.get(taskParam), agentRuntimeApi.dataUse().catch(() => null)]).then(([task, dataUse]) => {
      if (!active) return;
      const result = taskPrefill(task, userId, { includeTaskText: taskTextAllowed(dataUse, task.external_ref) });
      if (!result.ok) { setPrefill({ status: 'blocked', value: result }); return; }
      setPrefill({ status: 'linked', value: result });
      setTaskRef(result.taskRef);
      setGoal(result.goal);
      setCriteria(result.acceptanceCriteria);
      if (result.nonGoals) setNonGoals(result.nonGoals);
    }).catch(failure => { if (active) setPrefill({ status: 'error', taskId: taskParam, message: errorText(failure) }); });
    return () => { active = false; };
  }, [taskParam, userId]);

  // The prefill names the linked project by its name, as the run header does.
  const linkedProjectId = linked?.projectId;
  useEffect(() => {
    if (!linkedProjectId) return;
    let active = true;
    setProjectName(undefined);
    projectsApi.get(linkedProjectId)
      .then(project => { if (active) setProjectName(project.name || ''); })
      .catch(() => { if (active) setProjectName(''); });
    return () => { active = false; };
  }, [linkedProjectId]);

  // A version that is no longer active falls back to the built-in agent.
  useEffect(() => {
    if (agentVersionId && !agent) setAgentVersionId('');
  }, [agentVersionId, agent]);

  // When the task loads after a repository was chosen, prefer its mentor unless the user picked a reviewer.
  // Only a newly loaded mentor triggers this; repository changes go through chooseRepository.
  useEffect(() => {
    if (mentorId && repository && !reviewerChosen.current) setReviewerId(defaultReviewer(repository, mentorId, userId));
  }, [mentorId]);

  function chooseRepository(id: string) {
    const next = repositories.find(item => item.id === id);
    reviewerChosen.current = false;
    setRepositoryId(id); setScope(next?.write_paths || []); setReviewerId(defaultReviewer(next, mentorId, userId));
  }

  function chooseAgent(id: string) {
    const next = agents.find(item => item.version_id === id) || null;
    setAgentVersionId(id);
    // Grants only narrow the manifest: drop choices the version does not allow.
    if (repositoryId && !creatableRepositories(capabilities, next).some(item => item.id === repositoryId)) chooseRepository('');
    if (modelId && !selectableModels(capabilities, next).some(item => item.id === modelId)) setModelId('');
  }

  // Removing ?task remounts the form (see IntakeForm), so the manual form starts blank.
  function switchToManualRun() {
    setParams(previous => { const next = new URLSearchParams(previous); next.delete('task'); return next; }, { replace: true });
  }

  const placeholders = parseAllowedPlaceholders(placeholderText);
  // An allowance only applies to a file the run may change: a note, not a refusal (the server decides).
  const outsideScope = repository ? placeholders.items.filter(item => !scope.includes(item.path)).map(item => item.path) : [];
  const blockedReason = !capabilities.enabled ? 'The operator has not enabled the coding runtime.'
    : capabilities.blockers.length ? 'Resolve the runtime blockers listed above first (operator action).'
    : !repositories.length ? (agent ? 'The chosen agent version has no repository you can start runs in.' : 'Your account does not own an approved repository.')
    : prefill.status === 'loading' ? 'Loading the linked task…'
    : repository && !scope.length ? 'Select at least one permitted file.'
    : placeholders.problems.length ? 'Correct the placeholders you allow (see the problems listed under that field).'
    : '';

  return <form className="space-y-4 p-4" onSubmit={event => {
    event.preventDefault();
    if (!repository || !deadline || prefill.status === 'loading' || placeholders.problems.length) return;
    onSubmit(buildAssignment(
      { taskRef, repositoryId, modelId, reviewerId, goal, criteria, nonGoals, scope, deadline, placeholders: placeholders.items },
      linked ? { taskId: linked.taskId, projectId: linked.projectId } : null,
      agent?.version_id,
    ));
  }}>
    {prefill.status === 'loading' && <p role="status" className={hintClass}>Loading task {prefill.taskId}…</p>}
    {linked && <LinkedTaskNotice linked={linked} projectName={projectName} onManualRun={switchToManualRun} />}
    {linked?.taskTextWithheld && <p role="note" className={hintClass}>{TASK_TEXT_WITHHELD_NOTE}</p>}
    {prefill.status === 'blocked' && <div role="alert" className="space-y-2 rounded-lg border border-amber-700 bg-amber-950/30 p-3 text-sm text-amber-200">
      <p className="font-medium">Task “{prefill.value.title}” cannot start a coding run yet.</p>
      <p>{prefill.value.reason}</p>
      <p>You can still start an unlinked manual run below.</p>
      <Link to={taskPath(prefill.value.taskId)} className="inline-block font-medium underline underline-offset-2">Back to the task</Link>
    </div>}
    {prefill.status === 'error' && <div role="alert" className="space-y-2 rounded-lg border border-rose-800 bg-rose-950/30 p-3 text-sm text-rose-200">
      <p>Could not load the linked task: {prefill.message}. Reload the page, or start an unlinked manual run below.</p>
      <Link to={taskPath(prefill.taskId)} className="inline-block font-medium underline underline-offset-2">Back to the task</Link>
    </div>}

    <label className={labelClass}>{linked ? 'Linked task reference' : 'Manual test reference'}
      <input required maxLength={LIMITS.taskRef} readOnly={!!linked} value={taskRef} onChange={event => setTaskRef(event.target.value)}
        className={linked ? readOnlyFieldClass : fieldClass} placeholder="Your approved development task reference" />
    </label>
    <label className={labelClass}>Agent version
      <select className={fieldClass} value={agentVersionId} onChange={event => chooseAgent(event.target.value)}>
        <option value="">Built-in development agent</option>
        {agents.map(item => <option key={item.version_id} value={item.version_id}>{item.name} ({item.slug}), version {item.version_no}</option>)}
      </select>
    </label>
    {/* Modes (WS5) from the command registry: disabled with their reason until packs ship. */}
    <PlacementButtons placement="intake.agent_version" context={null} label="Agent modes" />
    <p className={hintClass}>
      {agent ? `Builder Studio version (not Registry approved). Operations: ${agent.operations.join(', ') || 'none'}.`
        : capabilities.agent ? `Built-in agent ${capabilities.agent.id}, version ${capabilities.agent.version} (not Registry approved).` : 'Server default development agent.'}
      {!agents.length && ' No active Builder Studio agent versions are advertised.'}
    </p>
    {agentScopeNotes(agent).map(note => <p key={note} className="text-sm text-amber-300">{note}</p>)}
    <label className={labelClass}>Approved repository
      <select required className={fieldClass} value={repositoryId} onChange={event => chooseRepository(event.target.value)}>
        <option value="">Select repository</option>
        {repositories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    <label className={labelClass}>Server model profile
      <select required className={fieldClass} value={modelId} onChange={event => setModelId(event.target.value)}>
        <option value="">Select provider/model</option>
        {models.map(model => <option key={model.id} value={model.id} disabled={!model.configured}>
          {modelOptionText(model)}
        </option>)}
      </select>
    </label>
    <p className={hintClass}>Model profiles and credentials are configured by the backend operator. Keys never belong in this form.</p>
    <label className={labelClass}>Distinct reviewer account
      <select required className={fieldClass} value={reviewerId} onChange={event => { reviewerChosen.current = true; setReviewerId(event.target.value); }}>
        <option value="">Select approved reviewer</option>
        {reviewerOptions(repository, mentorId, userId).map(item => <option key={item.id} value={item.id} disabled={item.disabled}>{item.label}</option>)}
      </select>
    </label>
    {repository && mentorId && mentorId !== userId && !repository.reviewer_ids.includes(mentorId) && <p className={hintClass}>
      The task’s mentor is not an enrolled reviewer for this repository; choose one of its enrolled reviewers.
    </p>}
    {repository && <fieldset className="space-y-2">
      <legend className={labelClass}>Permitted file changes</legend>
      {repository.write_paths.map(name => <label key={name} className="flex min-w-0 items-center gap-3 text-sm text-surface-200">
        <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand-600" checked={scope.includes(name)} onChange={event => setScope(current => event.target.checked ? [...current, name] : current.filter(item => item !== name))} />
        <span className="min-w-0 break-all font-mono text-[13px]">{name}</span>
      </label>)}
    </fieldset>}
    <label className={labelClass}>Assignment
      <textarea required minLength={10} maxLength={LIMITS.goal} rows={4} className={fieldClass} value={goal} onChange={event => setGoal(event.target.value)} />
    </label>
    <label className={labelClass}>Acceptance criteria
      <textarea required minLength={5} maxLength={LIMITS.criteria} rows={3} className={fieldClass} value={criteria} onChange={event => setCriteria(event.target.value)} />
    </label>
    <label className={labelClass}>Out of scope
      <textarea required maxLength={LIMITS.nonGoals} rows={2} className={fieldClass} value={nonGoals} onChange={event => setNonGoals(event.target.value)} />
    </label>
    <label className={labelClass}>Placeholders you allow (optional)
      <textarea rows={2} maxLength={6000} spellCheck={false} className={`${fieldClass} font-mono text-[13px]`} value={placeholderText}
        aria-describedby={`coding-placeholders-hint${placeholders.problems.length ? ' coding-placeholders-problems' : ''}`} aria-invalid={placeholders.problems.length > 0 || undefined}
        onChange={event => setPlaceholderText(event.target.value)} />
    </label>
    <p id="coding-placeholders-hint" className={hintClass}>{PLACEHOLDERS_HINT}</p>
    {placeholders.problems.length > 0 && <ul id="coding-placeholders-problems" className="list-disc space-y-0.5 pl-5 text-sm text-rose-300">
      {placeholders.problems.map(problem => <li key={problem}>{problem}</li>)}
    </ul>}
    {outsideScope.length > 0 && <p className="text-sm text-amber-300">Not among the permitted file changes, so the allowance cannot apply: {outsideScope.join(', ')}.</p>}
    <label className={labelClass}>Deadline (your local time)
      <input required type="datetime-local" className={fieldClass} value={deadline} onChange={event => setDeadline(event.target.value)} />
    </label>
    <p className={hintClass}>Budget: at most two model calls and 90 seconds of execution, subject to operator caps.</p>
    <div className="space-y-2">
      <Button type="submit" className="w-full" disabled={busy || !!blockedReason} aria-describedby={blockedReason ? 'coding-intake-blocked' : undefined}>Inspect approved repository</Button>
      {blockedReason && <p id="coding-intake-blocked" className={hintClass}>{blockedReason}</p>}
      {feedback}
    </div>
  </form>;
}
