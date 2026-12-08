import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, Download, FileCheck2, Save, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { TaskFields, inputClass, labelClass } from '../components/tasks/TaskFields';
import { TaskRecords } from '../components/tasks/TaskRecords';
import { tasksApi } from '../services/tasks';
import {
  BuilderTask,
  emptyPlan,
  GuidanceAttempt,
  PLAN_SECTIONS,
  Plan,
  Registry,
  SectionKey,
  TaskEvent,
  TaskInput,
  TaskRecord,
} from '../types/tasks';

const inputOf = (t: BuilderTask): TaskInput => ({
  title: t.title,
  description: t.description,
  owner: t.owner,
  module_ids: t.module_ids,
  due_date: t.due_date,
});
const card = 'rounded-xl border border-line bg-panel p-5 sm:p-6 shadow-sm';

export function TaskDetailPage() {
  const { id } = useParams();
  return <TaskWorkspace key={id} id={id || ''} />;
}

function TaskWorkspace({ id }: { id: string }) {
  const { user } = useAuth();
  const [task, setTask] = useState<BuilderTask | null>(null);
  const [draft, setDraft] = useState<TaskInput | null>(null);
  const [status, setStatus] = useState<BuilderTask['status']>('draft');
  const [plan, setPlan] = useState<Plan>(emptyPlan());
  const [registry, setRegistry] = useState<Registry | null>(null);
  const [attempts, setAttempts] = useState<GuidanceAttempt[]>([]);
  const [records, setRecords] = useState<TaskRecord[]>([]);
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [tab, setTab] = useState('plan');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [assignee, setAssignee] = useState('');
  const [mentor, setMentor] = useState('');
  const live = useRef(true);
  const requestSequence = useRef(0);
  const canEdit =
    !!task &&
    user?.role !== 'candidate' &&
    [task.creator_id, task.assignee_id].includes(user?.id || '');
  const canReview =
    !!task &&
    user?.role !== 'candidate' &&
    [task.creator_id, task.mentor_id].includes(user?.id || '');
  const dirtyTask =
    !!task &&
    !!draft &&
    (JSON.stringify(draft) !== JSON.stringify(inputOf(task)) || status !== task.status);
  const dirtyPlan = !!task && JSON.stringify(plan) !== JSON.stringify(task.plan || emptyPlan());
  const dirty = dirtyTask || dirtyPlan;
  const acceptTask = (value: BuilderTask, preserve?: 'task' | 'plan') => {
    setTask(value);
    if (preserve !== 'task') {
      setDraft(inputOf(value));
      setStatus(value.status);
    } else if (status === task?.status) {
      // Keep deliberate status edits, but accept server transitions after a plan save.
      setStatus(value.status);
    }
    if (preserve !== 'plan') setPlan(value.plan || emptyPlan());
  };
  const extras = async () => {
    const values = await Promise.all([
      tasksApi.attempts(id),
      tasksApi.records(id),
      tasksApi.events(id),
    ]);
    if (!live.current) return;
    setAttempts(values[0]);
    setRecords(values[1]);
    setEvents(values[2]);
  };
  const reload = async () => {
    const seq = ++requestSequence.current;
    setBusy(true);
    setError('');
    try {
      // GET task performs expired-request recovery before the other reads.
      const current = await tasksApi.get(id);
      const modules = await tasksApi.registry();
      if (!live.current || seq !== requestSequence.current) return;
      acceptTask(current);
      setRegistry(modules);
      await extras();
    } catch (e) {
      if (live.current && seq === requestSequence.current) setError((e as Error).message);
    } finally {
      if (live.current && seq === requestSequence.current) setBusy(false);
    }
  };
  useEffect(() => {
    live.current = true;
    void reload();
    return () => {
      live.current = false;
      requestSequence.current++;
    };
  }, [id]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [dirty]);

  async function mutate(
    action: () => Promise<BuilderTask>,
    message: string,
    preserve?: 'task' | 'plan',
  ) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await action();
      if (!live.current) return;
      acceptTask(saved, preserve);
      setNotice(message);
      try {
        await extras();
      } catch {
        if (live.current) setNotice(message + ' History could not refresh; reload to view it.');
      }
    } catch (e) {
      if (live.current) setError((e as Error).message);
    } finally {
      if (live.current) setBusy(false);
    }
  }
  async function recordMutation(action: () => Promise<TaskRecord>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await action();
      if (!live.current) return false;
      setRecords((current) => [saved, ...current.filter((r) => r.id !== saved.id)]);
      setNotice('Record saved.');
      try {
        acceptTask(await tasksApi.get(id));
        await extras();
      } catch {
        if (live.current)
          setNotice(
            'Record saved. Reload before your next change to refresh the task revision and history.',
          );
      }
      return true;
    } catch (e) {
      if (live.current) setError((e as Error).message);
      return false;
    } finally {
      if (live.current) setBusy(false);
    }
  }
  const download = async (format: 'json' | 'markdown') => {
    setError('');
    try {
      await tasksApi.download(id, format);
    } catch (e) {
      if (live.current) setError((e as Error).message);
    }
  };
  const messages = (
    <>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-4 text-rose-800 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 p-4 text-emerald-800 dark:text-emerald-200"
        >
          {notice}
        </p>
      )}
    </>
  );
  if (!task || !draft || !registry)
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Link to="/tasks" className="text-brand-700 dark:text-brand-300">
          All tasks
        </Link>
        {messages}
        {busy ? (
          <p role="status" className="text-ink-muted">Loading task workspace…</p>
        ) : (
          <Button onClick={() => void reload()}>Retry task</Button>
        )}
      </div>
    );
  const locked = busy || task.archived;
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap justify-between gap-3">
        <Link
          to="/tasks"
          onClick={(e) => {
            if (dirty && !window.confirm('Discard unsaved task or plan edits?')) e.preventDefault();
          }}
          className="text-brand-700 dark:text-brand-300 text-sm hover:underline"
        >
          All tasks
        </Link>
        <span className="text-sm text-ink-muted">
          Revision {task.revision} · Updated {new Date(task.updated_at).toLocaleString()}
        </span>
      </div>
      <header className="flex flex-col xl:flex-row justify-between gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2 text-sm mb-3">
            <span className="bg-elevated border border-line text-ink-secondary rounded-md px-2 py-1">
              {task.archived ? 'Archived' : task.status.split('_').join(' ')}
            </span>
            <span
              data-testid="plan-review-status"
              className={`rounded-md px-2 py-1 ${
                task.review_status === 'approved'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:border-transparent dark:bg-emerald-900/50 dark:text-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200 dark:border-transparent dark:bg-amber-900/40 dark:text-amber-200'
              }`}
            >
              {task.review_status.split('_').join(' ')}
            </span>
          </div>
          <h1 className="text-3xl font-semibold text-ink break-words">{task.title}</h1>
          <p className="text-ink-muted mt-2">
            {task.owner} · {task.due_date ? `Due ${task.due_date}` : 'No due date'}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2 shrink-0">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              setNotice('');
              void reload();
            }}
          >
            Reload saved task
          </Button>
          <Button
            variant="secondary"
            icon={<Download className="w-4 h-4" />}
            onClick={() => download('markdown')}
          >
            Export brief
          </Button>
          <Button variant="secondary" onClick={() => download('json')}>
            Export packet
          </Button>
        </div>
      </header>
      {messages}
      {dirty && (
        <p role="status" className="text-amber-700 dark:text-amber-200 text-sm">
          You have unsaved edits. Save them before generating guidance, reviewing or adding
          evidence. Reload replaces them with the saved version.
        </p>
      )}
      {task.archived && (
        <p className="text-amber-700 dark:text-amber-200">
          This task is archived. Its saved plan, records and exports remain available.
        </p>
      )}
      <details className={card} open={!task.plan}>
        <summary className="cursor-pointer font-medium text-lg">Task brief & assignment</summary>
        <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)] gap-6 mt-5">
          <form
            className="space-y-4 min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              void mutate(
                () => tasksApi.update(task, { ...draft, status, archived: task.archived }),
                'Task saved. Changes to scope require a fresh review.',
                dirtyPlan ? 'plan' : undefined,
              );
            }}
          >
            <TaskFields
              value={draft}
              onChange={setDraft}
              registry={registry}
              disabled={!canEdit || locked}
            />
            <label className={labelClass}>
              Task status
              <select
                className={inputClass}
                value={status}
                disabled={!canEdit || locked}
                onChange={(e) => setStatus(e.target.value as BuilderTask['status'])}
              >
                {['draft', 'in_progress', 'submitted', 'done'].map((s) => (
                  <option key={s} value={s}>
                    {s.split('_').join(' ')}
                  </option>
                ))}
              </select>
            </label>
            {canEdit && (
              <div className="flex flex-wrap gap-3">
                <Button
                  type="submit"
                  disabled={locked || !draft.module_ids.length}
                  icon={<Save className="w-4 h-4" />}
                >
                  Save task
                </Button>
                <Button
                  variant="outline"
                  type="button"
                  disabled={busy || dirty}
                  onClick={() =>
                    mutate(
                      () =>
                        tasksApi.update(task, {
                          ...inputOf(task),
                          status: task.status,
                          archived: !task.archived,
                        }),
                      task.archived ? 'Task restored.' : 'Task archived.',
                    )
                  }
                >
                  {task.archived ? 'Restore task' : 'Archive task'}
                </Button>
              </div>
            )}
          </form>
          <div className="space-y-4 min-w-0">
            <h2 className="font-medium text-lg text-ink">Access & mentoring</h2>
            <p className="text-sm text-ink-muted">
              Assign existing approved accounts. Assignment shares this task and its full evidence
              history.
            </p>
            <p className="text-sm text-ink-secondary break-all">
              Assignee:{' '}
              {task.assignee_id ? `Account ${task.assignee_id.slice(0, 8)}` : 'Not assigned'}
              <br />
              Mentor: {task.mentor_id ? `Account ${task.mentor_id.slice(0, 8)}` : 'Not assigned'}
            </p>
            {user?.id === task.creator_id && (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate(
                    () => tasksApi.assign(task, assignee, mentor),
                    'Assignment saved. Any previous plan approval needs review.',
                  );
                }}
              >
                <label className={labelClass}>
                  Assignee account email
                  <input
                    type="email"
                    className={inputClass}
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Mentor account email
                  <input
                    type="email"
                    className={inputClass}
                    value={mentor}
                    onChange={(e) => setMentor(e.target.value)}
                  />
                </label>
                <p className="text-sm text-ink-muted">
                  Enter both desired accounts. A blank field removes that assignment.
                </p>
                <Button type="submit" variant="secondary" disabled={locked || dirty}>
                  Update assignment
                </Button>
              </form>
            )}
            <p className="text-sm text-ink-muted border-t border-line pt-4">
              Candidate access is supervised. Identity and baseline approval are handled by the
              maintainer before account provisioning.
            </p>
          </div>
        </div>
      </details>
      <div
        role="tablist"
        aria-label="Task workspace sections"
        className="flex flex-wrap gap-2 border-b border-line pb-3"
      >
        {[
          ['plan', 'Plan & review'],
          ['context', 'Module context'],
          ['records', 'Evidence & mentoring'],
          ['history', 'History & provenance'],
        ].map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            id={`tab-${key}`}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              tab === key
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-elevated text-ink-secondary hover:bg-subtle hover:text-ink border border-line'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <section
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="min-w-0"
      >
        {tab === 'plan' && (
          <div className="grid xl:grid-cols-[minmax(0,1fr)_300px] gap-6">
            <div className="space-y-5 min-w-0">
              <div className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-ink">A plan you can inspect and edit</h2>
                  <p className="text-ink-muted mt-2">
                    Seven required sections. AI output is a draft; check its facts before approval.
                  </p>
                </div>
                {canEdit && (
                  <Button
                    icon={<Sparkles className="w-4 h-4" />}
                    disabled={locked || dirty || !!task.active_generation_id}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      setNotice('');
                      try {
                        const attempt = await tasksApi.generate(task.id, task.revision);
                        if (!live.current) return;
                        setAttempts((old) => [attempt, ...old.filter((a) => a.id !== attempt.id)]);
                        setNotice(
                          attempt.status === 'succeeded'
                            ? 'Guidance saved as a draft. Review and edit it below.'
                            : attempt.error_message ||
                                'Guidance is still running. Reload to check its outcome.',
                        );
                        try {
                          acceptTask(await tasksApi.get(id));
                          await extras();
                        } catch {
                          if (live.current)
                            setError(
                              'Request outcome received, but the task could not refresh. Reload to see the saved plan.',
                            );
                        }
                      } catch (e) {
                        if (live.current) setError((e as Error).message);
                      } finally {
                        if (live.current) setBusy(false);
                      }
                    }}
                  >
                    {busy ? 'Working…' : 'Generate guidance'}
                  </Button>
                )}
              </div>
              {task.active_generation_id && (
                <p role="status" className="text-amber-700 dark:text-amber-200">
                  A guidance request is running. Reload to check completion or recover an expired
                  request. Your saved plan remains available.
                </p>
              )}
              {attempts[0]?.error_message && (
                <p className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20 p-4 text-amber-800 dark:text-amber-200">
                  {attempts[0].error_message}
                </p>
              )}
              {!task.plan && (
                <p className="text-ink-muted rounded-lg bg-elevated border border-line p-4">
                  No plan saved yet. Generate guidance with a configured provider, or write all
                  seven sections manually.
                </p>
              )}
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void mutate(
                    () => tasksApi.savePlan(task, plan),
                    'Plan saved for human review.',
                    dirtyTask ? 'task' : undefined,
                  );
                }}
              >
                {(Object.entries(PLAN_SECTIONS) as [SectionKey, string][]).map(([key, title]) => (
                  <label key={key} className={card + ' block'}>
                    <span className="flex items-center gap-2 text-base font-medium text-ink mb-3">
                      <BookOpen className="w-4 h-4 text-brand-600 dark:text-brand-300" />
                      {title}
                    </span>
                    <textarea
                      aria-label={title}
                      className={inputClass + ' leading-relaxed resize-y'}
                      rows={key === 'execution_plan' ? 6 : 4}
                      required
                      maxLength={5000}
                      readOnly={!canEdit || locked}
                      value={plan[key]}
                      onChange={(e) => setPlan({ ...plan, [key]: e.target.value })}
                      placeholder={`Write ${title.toLowerCase()}…`}
                    />
                  </label>
                ))}
                {canEdit && (
                  <Button
                    type="submit"
                    size="lg"
                    disabled={locked}
                    icon={<Save className="w-4 h-4" />}
                  >
                    Save plan
                  </Button>
                )}
              </form>
            </div>
            <aside className="space-y-4">
              <div className={card}>
                <FileCheck2 className="w-6 h-6 text-brand-600 dark:text-brand-300 mb-3" />
                <h2 className="text-lg font-semibold text-ink">Human review</h2>
                <p className="text-sm text-ink-muted mt-2">
                  Approval records a review of the saved plan. It grants no execution, deployment or
                  access authority.
                </p>
                <p className="text-sm text-ink-muted mt-3">
                  Edits to scope, assignment or plan invalidate approval.
                </p>
                {canReview ? (
                  <div className="space-y-3 mt-5">
                    <label className={labelClass}>
                      Review comment
                      <textarea
                        rows={4}
                        maxLength={6000}
                        className={inputClass}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                      />
                    </label>
                    <Button
                      className="w-full"
                      disabled={
                        locked ||
                        dirty ||
                        !task.plan ||
                        !!task.active_generation_id ||
                        !reviewComment.trim()
                      }
                      onClick={() =>
                        mutate(
                          () => tasksApi.review(task, 'approved', reviewComment),
                          'Plan review saved: approved.',
                        )
                      }
                    >
                      Approve plan
                    </Button>
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled={
                        locked ||
                        dirty ||
                        !task.plan ||
                        !!task.active_generation_id ||
                        !reviewComment.trim()
                      }
                      onClick={() =>
                        mutate(
                          () => tasksApi.review(task, 'changes_requested', reviewComment),
                          'Plan review saved: changes requested.',
                        )
                      }
                    >
                      Request plan changes
                    </Button>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-amber-700 dark:text-amber-200">
                    The task owner or assigned mentor reviews this plan.
                  </p>
                )}
              </div>
              <div className={card}>
                <h3 className="font-medium text-ink">Guidance provenance</h3>
                {attempts[0] ? (
                  <dl className="text-sm space-y-3 mt-3 break-words">
                    <div>
                      <dt className="text-ink-muted">Provider / model</dt>
                      <dd className="text-ink">
                        {attempts[0].provider} / {attempts[0].model || 'Not configured'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Schema / template</dt>
                      <dd className="text-ink">
                        {attempts[0].schema_version}
                        <br />
                        {attempts[0].template_version}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Latest request</dt>
                      <dd className="text-ink">
                        {attempts[0].status} · {attempts[0].duration_ms ?? 'Unknown'} ms
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-ink-muted mt-2">
                    No AI request recorded. Manual edits are recorded in history.
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
        {tab === 'context' && (
          <div className="space-y-4">
            <p className="text-ink-muted">
              Registry {registry.registry_version}. {registry.scope}
            </p>
            {registry.modules
              .filter((m) => task.module_ids.includes(m.id))
              .map((m) => (
                <article key={m.id} className={card}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <h2 className="text-xl font-medium text-ink">{m.name}</h2>
                    <span className="text-amber-700 dark:text-amber-200 text-sm">
                      {m.current_state.split('_').join(' ')}
                    </span>
                  </div>
                  <p className="mt-3 text-ink-secondary">{m.purpose}</p>
                  <dl className="grid sm:grid-cols-2 gap-5 mt-5">
                    {[
                      ['Verified state', m.verification],
                      ['Owner', m.owner + '. ' + m.owner_source],
                      ['Inputs', m.inputs.join('\n')],
                      ['Outputs', m.outputs.join('\n')],
                      ['Dependencies', m.dependencies.join('\n')],
                      ['Boundaries', m.boundaries.join('\n')],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-sm text-ink-muted">{label}</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
          </div>
        )}
        {tab === 'records' && (
          <TaskRecords
            records={records}
            userId={user?.id || ''}
            canReview={canReview}
            disabled={locked || dirty}
            onSave={(data, record) =>
              recordMutation(() =>
                record ? tasksApi.editRecord(task, record, data) : tasksApi.addRecord(task, data),
              )
            }
            onReview={(record, decision, comment) =>
              recordMutation(() => tasksApi.reviewRecord(task, record, decision, comment))
            }
          />
        )}
        {tab === 'history' && (
          <div className="space-y-6">
            <div className={card}>
              <h2 className="text-xl font-medium text-ink">Guidance attempts</h2>
              {attempts.length === 0 && (
                <p className="text-ink-muted mt-3">No AI requests recorded.</p>
              )}
              {attempts.map((a) => (
                <details key={a.id} className="border-t border-line mt-4 pt-4">
                  <summary className="cursor-pointer break-words text-ink">
                    {a.status} · {a.provider} / {a.model || 'No model'} ·{' '}
                    {new Date(a.created_at).toLocaleString()}
                  </summary>
                  {a.error_message && (
                    <p className="text-amber-700 dark:text-amber-200 mt-3">{a.error_message}</p>
                  )}
                  <pre className="text-sm overflow-auto max-h-96 mt-3 whitespace-pre-wrap break-words text-ink-secondary">
                    {JSON.stringify(a, null, 2)}
                  </pre>
                </details>
              ))}
            </div>
            <div className={card}>
              <h2 className="text-xl font-medium text-ink">Saved history</h2>
              <p className="text-sm text-ink-muted mt-2">
                Actual account IDs, revisions and saved changes. Recorded review is not independent
                acceptance.
              </p>
              {[...events].reverse().map((e) => (
                <details key={e.id} className="border-t border-line mt-4 pt-4">
                  <summary className="cursor-pointer text-ink">
                    {e.action.split('_').join(' ')} · revision {e.task_revision}
                    <span className="block text-sm text-ink-muted mt-1">
                      {new Date(e.created_at).toLocaleString()} ·{' '}
                      {e.actor_id === user?.id ? 'You' : `Account ${e.actor_id.slice(0, 8)}`}
                    </span>
                  </summary>
                  <pre className="text-sm whitespace-pre-wrap break-words overflow-auto max-h-96 mt-3 text-ink-secondary">
                    {JSON.stringify(e.data, null, 2)}
                  </pre>
                </details>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
