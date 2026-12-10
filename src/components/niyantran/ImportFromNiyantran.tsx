import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DownloadCloud, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AccountSelect, type KnownAccount } from '../common/AccountSelect';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ModulePicker, inputClass, labelClass } from '../tasks/TaskFields';
import { projectsApi } from '../../services/api';
import { tasksApi } from '../../services/tasks';
import { searchBuilders } from '../../services/users';
import {
  emptyImportForm,
  importBlocker,
  importFormProblems,
  importRequestBody,
  importedTaskId,
  integrationFailure,
  integrationOn,
  niyantranApi,
  niyantranDate,
  niyantranErrorText,
  niyantranRef,
  niyantranTaskUrl,
  verdictPhrase,
  type ImportForm,
  type ImportProjectChoice,
  type IntegrationState,
} from '../../services/niyantran';
import type { Project } from '../../types';
import type { NiyantranMyTask, NiyantranStatus } from '../../types/niyantran';
import type { Registry } from '../../types/tasks';

export const IMPORT_DIALOG_ID = 'niyantran-import';

const PROJECT_LANGUAGES: [string, string][] = [
  ['python', 'Python'],
  ['typescript', 'TypeScript'],
  ['javascript', 'JavaScript'],
  ['go', 'Go'],
  ['rust', 'Rust'],
];
const PROJECT_FRAMEWORKS: [string, string][] = [
  ['fastapi', 'FastAPI'],
  ['react', 'React'],
  ['express', 'Express'],
  ['node', 'Node.js Clean'],
  ['vanilla', 'Vanilla'],
];

export type MyTasksState =
  | { status: 'loading' }
  | { status: 'ready'; tasks: NiyantranMyTask[] }
  | { status: 'error'; message: string };

export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; message: string };

/** "Due 2026-12-17" (the UTC calendar day Niyantran stored) or "No due date". */
export const dueText = (value: string | null | undefined) => {
  const day = niyantranDate(value);
  return day ? `Due ${day}` : 'No due date';
};

/** A Niyantran task's status, priority, due date and department as label/value pairs. */
export function myTaskFacts(task: NiyantranMyTask): [string, string][] {
  return [
    ['Status', task.status],
    task.priority ? ['Priority', task.priority] : null,
    ['Due', niyantranDate(task.due_date) ?? 'No due date'],
    task.department ? ['Department', task.department] : null,
  ].filter((fact): fact is [string, string] => !!fact);
}

/** The facts of a Niyantran task, each a label and its value (no middle-dot strings). */
function TaskFacts({ task }: { task: NiyantranMyTask }) {
  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-0.5">
      {myTaskFacts(task).map(([label, value]) => (
        <div key={label} className="flex min-w-0 gap-1.5">
          <dt className="text-surface-400">{label}</dt>
          <dd className="break-words text-surface-200">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The latest submission of a listed task, as text (or null when there is none). A verdict from
 * the local stand-in says so: it is not an independent review.
 */
export function submissionFacts(task: NiyantranMyTask): string | null {
  const submission = task.latest_submission;
  if (!submission) return null;
  return `Latest submission: ${submission.status ?? 'status not recorded'}.${
    submission.parikshak_status
      ? ` Review: ${verdictPhrase(submission.parikshak_status, null, !!submission.parikshak_standin)}.`
      : ''
  }`;
}

/** A server-given Niyantran web link, only when it is a plain http(s) URL without credentials. */
export const safeWebLink = (value: string | null | undefined) => niyantranTaskUrl(null, null, value);

/** Why an account cannot be the imported task's mentor (the importer becomes its creator). */
export function importMentorProblem(account: KnownAccount, viewerId: string | null | undefined) {
  if (account.role && account.role !== 'builder') return 'not a builder';
  if (viewerId && account.id === viewerId) return 'you (task creator)';
  return null;
}

/** The linked account's own Niyantran tasks, each with Import, a link, or why not. */
export function MyTasksList({
  state,
  onChoose,
  onRetry,
}: {
  state: MyTasksState;
  onChoose: (task: NiyantranMyTask) => void;
  onRetry: () => void;
}) {
  if (state.status === 'loading')
    return (
      <p role="status" className="text-sm text-surface-400">
        Loading your Niyantran tasks…
      </p>
    );
  if (state.status === 'error')
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-rose-300">
          Your Niyantran tasks could not load: {state.message}
        </p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  if (!state.tasks.length)
    return (
      <p className="text-sm text-surface-400">
        No Niyantran tasks are assigned to your linked account.
      </p>
    );
  return (
    <ul aria-label="Your Niyantran tasks" className="divide-y divide-surface-800 rounded-lg border border-surface-800">
      {state.tasks.map((task) => {
        const blocker = importBlocker(task);
        const submission = submissionFacts(task);
        return (
          <li key={task.external_id} className="flex flex-wrap items-start justify-between gap-3 p-3 text-sm">
            <div className="min-w-0 flex-1 basis-64 space-y-1">
              <p className="break-words text-base font-medium text-white">{task.title}</p>
              <p className="break-all font-mono text-surface-200">{task.display_id}</p>
              <TaskFacts task={task} />
              {submission && <p className="break-words text-surface-300">{submission}</p>}
              {safeWebLink(task.web_link) && (
                <a
                  href={safeWebLink(task.web_link) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-300 hover:underline"
                >
                  Open in local Niyantran
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
            </div>
            <div className="shrink-0 space-y-1 text-right">
              {task.already_imported_task_id ? (
                <>
                  <p className="text-surface-400">Already imported</p>
                  <Link
                    to={`/tasks/${encodeURIComponent(task.already_imported_task_id)}`}
                    className="font-medium text-brand-300 hover:underline"
                  >
                    Open Builder task
                  </Link>
                </>
              ) : blocker ? (
                <p className="max-w-[16rem] text-surface-400">{blocker}</p>
              ) : (
                <Button
                  variant="secondary"
                  aria-label={`Import ${task.display_id}: ${task.title}`}
                  onClick={() => onChoose(task)}
                >
                  Import
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export interface ImportTaskFormProps {
  task: NiyantranMyTask;
  form: ImportForm;
  registry: Loadable<Registry>;
  projects: Loadable<Project[]>;
  viewerId: string | null;
  busy: boolean;
  /** Problems shown after a send attempt (form checks or the server's answer). */
  problems: string[];
  onForm: (form: ImportForm) => void;
  onSubmit: () => void;
  onBack: () => void;
  onRetryRegistry: () => void;
  onRetryProjects: () => void;
}

/** The import form for one task: modules, optional mentor, optional delivery project. */
export function ImportTaskForm({
  task,
  form,
  registry,
  projects,
  viewerId,
  busy,
  problems,
  onForm,
  onSubmit,
  onBack,
  onRetryRegistry,
  onRetryProjects,
}: ImportTaskFormProps) {
  const project = form.project;
  const setProject = (next: ImportProjectChoice) => onForm({ ...form, project: next });
  const createDraft = (): ImportProjectChoice => ({
    mode: 'create',
    name: task.title.slice(0, 120),
    description: '',
    language: 'python',
    framework: 'fastapi',
  });
  const radio = (mode: ImportProjectChoice['mode'], label: string, next: () => ImportProjectChoice) => (
    <label className="flex items-center gap-2 text-sm text-surface-200">
      <input
        type="radio"
        name="niyantran-import-project"
        className="h-4 w-4 accent-brand-500"
        checked={project.mode === mode}
        disabled={busy}
        onChange={() => setProject(next())}
      />
      {label}
    </label>
  );
  return (
    <form
      aria-label={`Import ${task.display_id}`}
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSubmit();
      }}
    >
      <section aria-label="Niyantran task" className="space-y-1 rounded-md border border-surface-800 bg-surface-950 p-3 text-sm">
        <p className="break-words text-base font-medium text-white">{task.title}</p>
        <p className="break-all font-mono text-surface-200">{task.display_id}</p>
        <TaskFacts task={task} />
        {task.assignee && (
          <p className="break-words text-surface-400">
            Niyantran assignee: {task.assignee.name ?? 'not recorded'}
            {task.assignee.email ? ` <${task.assignee.email}>` : ''}
          </p>
        )}
        <p className="text-surface-400">
          Builder creates a task with this title (shortened to 160 characters if longer), the
          reference <span className="break-all font-mono text-surface-200">{niyantranRef(task)}</span>,{' '}
          {niyantranDate(task.due_date) ? `the due date ${niyantranDate(task.due_date)}` : 'no due date'} and
          a description the server builds from the Niyantran description, scope, expected outcome
          and acceptance criteria. Importing does not change anything in Niyantran.
        </p>
      </section>
      {registry.status === 'ready' ? (
        <ModulePicker
          registry={registry.value}
          selected={form.module_ids}
          disabled={busy}
          onChange={(module_ids) => onForm({ ...form, module_ids })}
        />
      ) : registry.status === 'error' ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-rose-300">
            The module registry could not load: {registry.message}
          </p>
          <Button variant="outline" type="button" onClick={onRetryRegistry}>
            Retry module registry
          </Button>
        </div>
      ) : (
        <p role="status" className="text-sm text-surface-400">
          Loading module registry…
        </p>
      )}
      <AccountSelect
        id="niyantran-import-mentor"
        label="Mentor (optional)"
        value={form.mentor_email}
        onChange={(value) => onForm({ ...form, mentor_email: value })}
        load={searchBuilders}
        noneLabel="No mentor yet"
        disabledReason={(account) => importMentorProblem(account, viewerId)}
        hint="The mentor reviews the plan: a builder other than you, because you become the task's creator."
        disabled={busy}
      />
      <fieldset className="space-y-3" disabled={busy}>
        <legend className="mb-2 text-sm font-medium text-surface-300">Delivery project (optional)</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {radio('none', 'No project yet', () => ({ mode: 'none' }))}
          {radio('link', 'Link one of my projects', () => ({
            mode: 'link',
            id: projects.status === 'ready' ? (projects.value[0]?.id ?? '') : '',
          }))}
          {radio('create', 'Create a new project', createDraft)}
        </div>
        {project.mode === 'link' &&
          (projects.status === 'ready' ? (
            projects.value.length ? (
              <label className={labelClass}>
                Your project
                <select
                  className={inputClass}
                  value={project.id}
                  onChange={(event) => setProject({ mode: 'link', id: event.target.value })}
                >
                  {!project.id && <option value="">Choose a project…</option>}
                  {projects.value.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.language} / {item.framework})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm text-surface-400">You have no projects yet. Create one instead.</p>
            )
          ) : projects.status === 'error' ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-rose-300">
                Your projects could not load: {projects.message}
              </p>
              <Button variant="outline" type="button" onClick={onRetryProjects}>
                Retry projects
              </Button>
            </div>
          ) : (
            <p role="status" className="text-sm text-surface-400">
              Loading your projects…
            </p>
          ))}
        {project.mode === 'create' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}>
              Project name
              <input
                className={inputClass}
                required
                maxLength={120}
                value={project.name}
                onChange={(event) => setProject({ ...project, name: event.target.value })}
              />
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Project description (optional)
              <textarea
                className={inputClass}
                rows={2}
                maxLength={2000}
                value={project.description}
                onChange={(event) => setProject({ ...project, description: event.target.value })}
              />
            </label>
            <label className={labelClass}>
              Language
              <select
                className={inputClass}
                value={project.language}
                onChange={(event) => setProject({ ...project, language: event.target.value })}
              >
                {PROJECT_LANGUAGES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Framework
              <select
                className={inputClass}
                value={project.framework}
                onChange={(event) => setProject({ ...project, framework: event.target.value })}
              >
                {PROJECT_FRAMEWORKS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </fieldset>
      {problems.length > 0 && (
        <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-rose-300">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy} disabled={registry.status !== 'ready'}>
          Import task
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onBack}>
          Back to the list
        </Button>
      </div>
    </form>
  );
}

/** The modal: the linked account's tasks, then the import form for the chosen one. */
export function ImportDialog({
  status,
  viewerId,
  onClose,
  onImported,
  onRecheck,
}: {
  status: NiyantranStatus;
  viewerId: string;
  onClose: () => void;
  onImported: (taskId: string) => void;
  onRecheck: () => void;
}) {
  const [tasks, setTasks] = useState<MyTasksState>({ status: 'loading' });
  const [selected, setSelected] = useState<NiyantranMyTask | null>(null);
  const [registry, setRegistry] = useState<Loadable<Registry>>({ status: 'loading' });
  const [projects, setProjects] = useState<Loadable<Project[]>>({ status: 'loading' });
  const [form, setForm] = useState<ImportForm>(emptyImportForm);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const live = useRef(true);
  const loads = useRef({ tasks: 0, registry: 0, projects: 0 });
  const loadTasks = async () => {
    const seq = ++loads.current.tasks;
    setTasks({ status: 'loading' });
    try {
      const value = await niyantranApi.myTasks();
      if (live.current && seq === loads.current.tasks) setTasks({ status: 'ready', tasks: value });
    } catch (error) {
      if (live.current && seq === loads.current.tasks)
        setTasks({ status: 'error', message: niyantranErrorText(error) });
    }
  };
  const loadRegistry = async () => {
    const seq = ++loads.current.registry;
    setRegistry({ status: 'loading' });
    try {
      const value = await tasksApi.registry();
      if (live.current && seq === loads.current.registry) setRegistry({ status: 'ready', value });
    } catch (error) {
      if (live.current && seq === loads.current.registry)
        setRegistry({ status: 'error', message: (error as Error).message });
    }
  };
  const loadProjects = async () => {
    const seq = ++loads.current.projects;
    setProjects({ status: 'loading' });
    try {
      const value = await projectsApi.list();
      if (live.current && seq === loads.current.projects) setProjects({ status: 'ready', value });
    } catch (error) {
      if (live.current && seq === loads.current.projects)
        setProjects({ status: 'error', message: (error as Error).message });
    }
  };
  useEffect(() => {
    live.current = true;
    if (status.linked) void loadTasks();
    return () => {
      live.current = false;
    };
  }, [status.linked]);

  const choose = (task: NiyantranMyTask) => {
    setSelected(task);
    setForm(emptyImportForm());
    setProblems([]);
    if (registry.status !== 'ready') void loadRegistry();
    if (projects.status !== 'ready') void loadProjects();
  };
  const submit = async () => {
    if (!selected || busy) return;
    const found = importFormProblems(form);
    setProblems(found);
    if (found.length) return;
    setBusy(true);
    try {
      // The listed digest makes the server refuse a task that changed since it was shown.
      const result = await niyantranApi.importTask(viewerId, selected.external_id, importRequestBody(form, selected));
      if (!live.current) return;
      const id = importedTaskId(result);
      if (id) onImported(id);
      else setProblems(['The server did not name the imported task. Close this dialog and refresh the task list.']);
    } catch (error) {
      if (live.current) setProblems([`Not imported: ${niyantranErrorText(error)}`]);
    } finally {
      if (live.current) setBusy(false);
    }
  };

  return (
    <Modal
      id={IMPORT_DIALOG_ID}
      title={selected ? `Import ${selected.display_id}` : 'Import from Niyantran'}
      description={
        selected
          ? 'Choose the module context, and optionally a mentor and a delivery project.'
          : 'Your tasks in the local Niyantran (local test account). Importing creates a linked Builder task; Niyantran is not changed.'
      }
      busy={busy}
      wide
      onClose={onClose}
    >
      {!status.linked ? (
        <div className="space-y-3 text-sm">
          <p className="text-surface-300">
            Link your Niyantran local test account first, in{' '}
            <Link to="/settings" className="font-medium text-brand-300 hover:underline">
              Settings → Connected accounts
            </Link>
            .
          </p>
          <Button variant="outline" onClick={onRecheck}>
            Check again
          </Button>
        </div>
      ) : selected ? (
        <ImportTaskForm
          task={selected}
          form={form}
          registry={registry}
          projects={projects}
          viewerId={viewerId}
          busy={busy}
          problems={problems}
          onForm={(next) => {
            setForm(next);
            if (next.project.mode === 'link' && projects.status === 'error') void loadProjects();
          }}
          onSubmit={() => void submit()}
          onBack={() => {
            setSelected(null);
            setProblems([]);
          }}
          onRetryRegistry={() => void loadRegistry()}
          onRetryProjects={() => void loadProjects()}
        />
      ) : (
        <>
          <MyTasksList state={tasks} onChoose={choose} onRetry={() => void loadTasks()} />
          <div className="flex justify-end">
            <Button variant="outline" disabled={tasks.status === 'loading'} onClick={() => void loadTasks()}>
              Refresh list
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}

/**
 * Tasks → "Import from Niyantran". Shown to builder accounts only while the operator has the
 * integration on; opens the import dialog and goes to the new task when the import is done.
 */
export function ImportFromNiyantran() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const builder = !!user && user.role !== 'candidate';
  const [integration, setIntegration] = useState<IntegrationState>({ status: 'loading' });
  const [open, setOpen] = useState(false);
  const sequence = useRef(0);
  const check = async () => {
    const seq = ++sequence.current;
    try {
      const value = await niyantranApi.status();
      if (seq === sequence.current) setIntegration({ status: 'ready', value });
    } catch (error) {
      if (seq === sequence.current) setIntegration(integrationFailure(error));
    }
  };
  useEffect(() => {
    if (builder) void check();
    return () => {
      sequence.current += 1;
    };
  }, [builder]);
  if (!builder || integration.status !== 'ready' || !integrationOn(integration.value)) return null;
  return (
    <>
      <Button
        size="lg"
        variant="secondary"
        icon={<DownloadCloud className="w-4 h-4" />}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Import from Niyantran
      </Button>
      {open && user && (
        <ImportDialog
          status={integration.value}
          viewerId={user.id}
          onClose={() => setOpen(false)}
          onImported={(taskId) => {
            setOpen(false);
            navigate(`/tasks/${encodeURIComponent(taskId)}`);
          }}
          onRecheck={() => void check()}
        />
      )}
    </>
  );
}
