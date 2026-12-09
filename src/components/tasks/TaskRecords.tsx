import { useState } from 'react';
import { Button } from '../common/Button';
import { inputClass, labelClass } from './TaskFields';
import type { RecordData, RecordKind, TaskRecord } from '../../types/tasks';

type Field = {
  key: string;
  label: string;
  options?: string[];
  type?: 'number' | 'date';
  optional?: boolean;
};
export const recordDefinitions: Record<RecordKind, { label: string; fields: Field[] }> = {
  test_case: {
    label: 'Manual test case',
    fields: [
      { key: 'steps', label: 'Steps to reproduce' },
      { key: 'expected', label: 'Expected behavior' },
      { key: 'result', label: 'Test result', options: ['not_run', 'passed', 'failed', 'blocked'] },
      { key: 'actual', label: 'Actual behavior', optional: true },
      { key: 'evidence', label: 'Evidence reference or notes', optional: true },
    ],
  },
  defect: {
    label: 'Defect',
    fields: [
      { key: 'steps', label: 'Steps to reproduce' },
      { key: 'expected', label: 'Expected behavior' },
      { key: 'actual', label: 'Actual behavior' },
      { key: 'severity', label: 'Severity', options: ['low', 'medium', 'high', 'critical'] },
      {
        key: 'status',
        label: 'Defect status',
        options: ['open', 'in_progress', 'resolved', 'closed'],
      },
      { key: 'evidence', label: 'Evidence reference or notes' },
    ],
  },
  submission: {
    label: 'Submission',
    fields: [
      { key: 'summary', label: 'Work completed' },
      { key: 'evidence', label: 'Evidence reference or notes' },
    ],
  },
  mentor_comment: {
    label: 'Mentor comment',
    fields: [{ key: 'comment', label: 'Mentor feedback' }],
  },
  learning: {
    label: 'Learning log',
    fields: [
      { key: 'date', label: 'Learning date', type: 'date' },
      { key: 'minutes', label: 'Minutes spent', type: 'number' },
      { key: 'reflection', label: 'Key learning' },
      { key: 'application', label: 'Practical application' },
    ],
  },
  ai_experiment: {
    label: 'AI experiment',
    fields: [
      { key: 'tool', label: 'Approved tool used' },
      { key: 'purpose', label: 'Prompt purpose' },
      { key: 'result', label: 'Observed result' },
      { key: 'verification', label: 'Verification method' },
      { key: 'errors', label: 'Errors or limitations' },
      {
        key: 'time_saved_minutes',
        label: 'Estimated minutes saved (negative for time lost)',
        type: 'number',
      },
    ],
  },
};
function blank(kind: RecordKind): RecordData {
  return {
    kind,
    title: '',
    ...Object.fromEntries(
      recordDefinitions[kind].fields.map((f) => [
        f.key,
        f.options?.[0] ??
          (f.type === 'number'
            ? f.key === 'minutes'
              ? 20
              : 0
            : f.type === 'date'
              ? new Date().toISOString().slice(0, 10)
              : ''),
      ]),
    ),
  };
}

/** Who wrote a record: "You", "Name <email>" when the account is known, else its short ID. */
export function recordAuthor(
  authorId: string,
  userId: string,
  nameOf?: (accountId: string) => string | null,
): string {
  if (authorId === userId) return 'You';
  return nameOf?.(authorId) ?? `Account ${authorId.slice(0, 8)}`;
}

export function TaskRecords({
  records,
  userId,
  nameOf,
  canReview,
  disabled,
  onSave,
  onReview,
}: {
  records: TaskRecord[];
  userId: string;
  /** "Name <email>" of an account, when known (task people and looked-up accounts). */
  nameOf?: (accountId: string) => string | null;
  canReview: boolean;
  disabled: boolean;
  onSave: (data: RecordData, record: TaskRecord | null) => Promise<boolean>;
  onReview: (
    record: TaskRecord,
    decision: 'approved' | 'changes_requested',
    comment: string,
  ) => Promise<boolean>;
}) {
  const [data, setData] = useState<RecordData>(blank('test_case'));
  const [editing, setEditing] = useState<TaskRecord | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [comments, setComments] = useState<Record<string, string>>({});
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Evidence & mentoring</h2>
        <p className="text-surface-400 mt-2">
          Keep observed results, defects and submissions with the task. Log only work that actually
          happened.
        </p>
      </div>
      <form
        className="rounded-xl border border-surface-800 p-5 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          if (
            data.kind === 'test_case' &&
            data.result !== 'not_run' &&
            (!String(data.actual).trim() || !String(data.evidence).trim())
          ) {
            setError('A test outcome requires actual behavior and evidence.');
            return;
          }
          if (await onSave(data, editing)) {
            setData(blank(data.kind));
            setEditing(null);
          }
        }}
      >
        <h3 className="font-medium text-lg">{editing ? 'Edit your record' : 'Add a record'}</h3>
        {error && (
          <p role="alert" className="text-rose-200">
            {error}
          </p>
        )}
        <fieldset disabled={disabled} className="space-y-4 min-w-0">
          <label className={labelClass}>
            Record type
            <select
              disabled={!!editing}
              className={inputClass}
              value={data.kind}
              onChange={(e) => {
                setData(blank(e.target.value as RecordKind));
                setError('');
              }}
            >
              {Object.entries(recordDefinitions)
                .filter(([kind]) => kind !== 'mentor_comment' || canReview)
                .map(([kind, def]) => (
                  <option key={kind} value={kind}>
                    {def.label}
                  </option>
                ))}
            </select>
          </label>
          <label className={labelClass}>
            Record title
            <input
              className={inputClass}
              required
              maxLength={160}
              value={data.title}
              onChange={(e) => setData({ ...data, title: e.target.value })}
            />
          </label>
          {recordDefinitions[data.kind].fields.map((field) => (
            <label key={field.key} className={labelClass}>
              {field.label}
              {field.optional ? ' (required for recorded test outcomes)' : ''}
              {field.options ? (
                <select
                  className={inputClass}
                  value={data[field.key]}
                  onChange={(e) => setData({ ...data, [field.key]: e.target.value })}
                >
                  {field.options.map((o) => (
                    <option key={o} value={o}>
                      {o.split('_').join(' ')}
                    </option>
                  ))}
                </select>
              ) : field.type ? (
                <input
                  className={inputClass}
                  type={field.type}
                  required
                  value={data[field.key]}
                  min={field.type === 'number' ? (field.key === 'minutes' ? 1 : -1440) : undefined}
                  max={field.type === 'number' ? 1440 : undefined}
                  onChange={(e) =>
                    setData({
                      ...data,
                      [field.key]:
                        field.type === 'number'
                          ? e.target.value === ''
                            ? ''
                            : Number(e.target.value)
                          : e.target.value,
                    })
                  }
                />
              ) : (
                <textarea
                  className={inputClass}
                  required={!field.optional}
                  maxLength={field.key === 'tool' ? 160 : 6000}
                  rows={3}
                  value={data[field.key]}
                  onChange={(e) => setData({ ...data, [field.key]: e.target.value })}
                />
              )}
            </label>
          ))}
          <div className="flex gap-3">
            <Button type="submit">{editing ? 'Save record changes' : 'Save record'}</Button>
            {editing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditing(null);
                  setData(blank(data.kind));
                }}
              >
                Cancel record edit
              </Button>
            )}
          </div>
        </fieldset>
      </form>
      <label className={labelClass}>
        Filter records
        <select className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All records ({records.length})</option>
          {Object.entries(recordDefinitions).map(([kind, def]) => (
            <option key={kind} value={kind}>
              {def.label}
            </option>
          ))}
        </select>
      </label>
      {records.filter((r) => filter === 'all' || r.kind === filter).length === 0 && (
        <p className="text-surface-400 border border-dashed border-surface-700 rounded-xl p-6">
          No records here yet. Add a test case or submission to start the evidence trail.
        </p>
      )}
      {records
        .filter((r) => filter === 'all' || r.kind === filter)
        .map((record) => (
          <article key={record.id} className="rounded-xl border border-surface-800 p-5 space-y-3">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <p className="text-sm text-brand-300">
                  {recordDefinitions[record.kind].label} · Revision {record.revision}
                </p>
                <h3 className="text-lg font-medium mt-1 break-words">{record.data.title}</h3>
              </div>
              {record.author_id === userId && (
                <Button
                  variant="outline"
                  disabled={disabled}
                  onClick={() => {
                    setEditing(record);
                    setData({ ...record.data });
                  }}
                >
                  Edit record
                </Button>
              )}
            </div>
            <p className="text-sm text-surface-400">
              {recordAuthor(record.author_id, userId, nameOf)} ·{' '}
              {new Date(record.updated_at).toLocaleString()}
            </p>
            <dl className="space-y-3">
              {recordDefinitions[record.kind].fields.map((field) => (
                <div key={field.key}>
                  <dt className="text-sm text-surface-400">{field.label}</dt>
                  <dd className="whitespace-pre-wrap break-words text-base mt-1">
                    {String(record.data[field.key] ?? '') || 'Not recorded'}
                  </dd>
                </div>
              ))}
            </dl>
            {record.kind === 'submission' && (
              <div className="border-t border-surface-800 pt-4 space-y-3">
                <p>
                  Submission review:{' '}
                  <strong className="text-brand-200">
                    {record.review_status.split('_').join(' ')}
                  </strong>
                </p>
                {canReview && (
                  <>
                    <label className={labelClass}>
                      Feedback for {record.data.title}
                      <textarea
                        className={inputClass}
                        maxLength={6000}
                        value={comments[record.id] || ''}
                        onChange={(e) => setComments({ ...comments, [record.id]: e.target.value })}
                      />
                    </label>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        disabled={disabled || !comments[record.id]?.trim()}
                        onClick={() => onReview(record, 'approved', comments[record.id])}
                      >
                        Accept submission
                      </Button>
                      <Button
                        variant="outline"
                        disabled={disabled || !comments[record.id]?.trim()}
                        onClick={() => onReview(record, 'changes_requested', comments[record.id])}
                      >
                        Request submission changes
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </article>
        ))}
    </div>
  );
}
