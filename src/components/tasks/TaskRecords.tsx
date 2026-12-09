import { useState } from 'react';
import { Button } from '../common/Button';
import { inputClass, labelClass } from './TaskFields';
import { sentenceCase, whenText } from './format';
import type { RecordData, RecordKind, TaskRecord } from '../../types/tasks';

const sheet = 'rounded-lg border border-surface-800 bg-surface-900 p-4 sm:p-5';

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
  const shown = records.filter((r) => filter === 'all' || r.kind === filter);
  const feedbackMissing = (record: TaskRecord) => !comments[record.id]?.trim();
  const feedbackHintId = (record: TaskRecord) => `record-feedback-hint-${record.id}`;
  return (
    <div className="space-y-6">
      <p className="max-w-prose text-base text-surface-300">
        Keep observed results, defects and submissions with the task. Log only work that actually
        happened.
      </p>
      <form
        className={`${sheet} space-y-4`}
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          if (
            data.kind === 'test_case' &&
            data.result !== 'not_run' &&
            (!String(data.actual).trim() || !String(data.evidence).trim())
          ) {
            setError(
              'To record a test outcome, fill in the actual behavior and an evidence reference, or set the result to not run.',
            );
            return;
          }
          if (await onSave(data, editing)) {
            setData(blank(data.kind));
            setEditing(null);
          }
        }}
      >
        <h3 className="text-lg font-semibold text-white">
          {editing ? 'Edit your record' : 'Add a record'}
        </h3>
        {error && (
          <p role="alert" className="text-sm text-rose-300">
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
                      {sentenceCase(o)}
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
      {shown.length === 0 && (
        <p className="rounded-lg border border-dashed border-surface-700 p-5 text-base text-surface-300">
          No records here yet. Add a test case or a submission above to start the evidence trail.
        </p>
      )}
      {shown.map((record) => (
        <article key={record.id} className={`${sheet} space-y-3`}>
          <div className="flex flex-wrap justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-surface-400">
                {recordDefinitions[record.kind].label}, revision {record.revision}
              </p>
              <h3 className="mt-1 break-words text-lg font-semibold text-white">{record.data.title}</h3>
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
          <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm">
            <div className="flex min-w-0 flex-wrap gap-x-1.5">
              <dt className="text-surface-400">Recorded by</dt>
              <dd className="min-w-0 break-words text-surface-200">{recordAuthor(record.author_id, userId, nameOf)}</dd>
            </div>
            <div className="flex flex-wrap gap-x-1.5">
              <dt className="text-surface-400">Updated</dt>
              <dd className="text-surface-200">{whenText(record.updated_at)}</dd>
            </div>
          </dl>
          <dl className="space-y-3">
            {recordDefinitions[record.kind].fields.map((field) => {
              const value = String(record.data[field.key] ?? '');
              return (
                <div key={field.key}>
                  <dt className="text-sm text-surface-400">{field.label}</dt>
                  <dd className="mt-1 max-w-prose whitespace-pre-wrap break-words text-base text-surface-100">
                    {(field.options ? sentenceCase(value) : value) || 'Not recorded'}
                  </dd>
                </div>
              );
            })}
          </dl>
          {record.kind === 'submission' && (
            <div className="space-y-3 border-t border-surface-800 pt-4">
              <p className="text-base text-surface-200">
                Submission review:{' '}
                <strong className="font-semibold text-white">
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
                      aria-describedby={feedbackMissing(record) ? feedbackHintId(record) : undefined}
                      onClick={() => onReview(record, 'approved', comments[record.id])}
                    >
                      Accept submission
                    </Button>
                    <Button
                      variant="outline"
                      disabled={disabled || !comments[record.id]?.trim()}
                      aria-describedby={feedbackMissing(record) ? feedbackHintId(record) : undefined}
                      onClick={() => onReview(record, 'changes_requested', comments[record.id])}
                    >
                      Request submission changes
                    </Button>
                  </div>
                  {feedbackMissing(record) && (
                    <p id={feedbackHintId(record)} className="text-sm text-surface-300">
                      Write feedback to accept the submission or to request changes.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
