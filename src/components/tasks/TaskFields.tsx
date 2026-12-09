import { useId } from 'react';
import {
  EXTERNAL_REF_HTML_PATTERN,
  EXTERNAL_REF_MAX,
  externalRefProblem,
  type Registry,
  type TaskInput,
} from '../../types/tasks';

export const inputClass =
  'w-full rounded-lg border border-surface-700 bg-surface-950 px-3 py-2.5 text-base text-white focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-60';
export const labelClass = 'flex flex-col gap-2 text-sm font-medium text-surface-300';

export function TaskFields({
  value,
  onChange,
  registry,
  disabled = false,
}: {
  value: TaskInput;
  onChange: (value: TaskInput) => void;
  registry: Registry;
  disabled?: boolean;
}) {
  const referenceId = useId();
  const referenceProblem = externalRefProblem(value.external_ref);
  return (
    <fieldset disabled={disabled} className="space-y-5 min-w-0">
      <label className={labelClass}>
        Task title
        <input
          required
          maxLength={160}
          className={inputClass}
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </label>
      <label className={labelClass}>
        Scope and context
        <textarea
          required
          maxLength={6000}
          rows={4}
          className={inputClass}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder="Objective, expected outcome, constraints and relevant context. Use non-sensitive information."
        />
      </label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className={labelClass}>
          Owner
          <input
            required
            maxLength={120}
            className={inputClass}
            value={value.owner}
            onChange={(e) => onChange({ ...value, owner: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Due date
          <input
            type="date"
            className={inputClass}
            value={value.due_date || ''}
            onChange={(e) => onChange({ ...value, due_date: e.target.value || null })}
          />
        </label>
      </div>
      <div className="space-y-2">
        <label className={labelClass}>
          SETU PMC / Niyantran task ID (optional)
          <input
            className={inputClass + ' font-mono'}
            maxLength={EXTERNAL_REF_MAX}
            pattern={EXTERNAL_REF_HTML_PATTERN}
            title="Start with a letter or digit, then use only letters, digits and . _ : / # -"
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. PMC-2026-042"
            aria-describedby={`${referenceId}-hint${referenceProblem ? ` ${referenceId}-problem` : ''}`}
            aria-invalid={referenceProblem ? true : undefined}
            value={value.external_ref ?? ''}
            onChange={(e) => onChange({ ...value, external_ref: e.target.value })}
          />
        </label>
        <p id={`${referenceId}-hint`} className="text-sm text-surface-400">
          The task this brief implements in SETU PMC / Niyantran. Builder records this ID and
          never creates or closes PMC tasks. Only for a task imported from a linked local
          Niyantran test account does it post progress notes and review submissions, each
          after you preview and confirm it. Editing the ID later, like any brief change, needs
          a fresh plan review.
        </p>
        {referenceProblem && (
          <p id={`${referenceId}-problem`} className="text-sm text-rose-300">
            {referenceProblem}
          </p>
        )}
      </div>
      <ModulePicker
        registry={registry}
        selected={value.module_ids}
        onChange={(module_ids) => onChange({ ...value, module_ids })}
      />
    </fieldset>
  );
}

/**
 * Registry module checkboxes ("select at least one"), shared by the task brief and the
 * Niyantran import form. Each module shows its purpose, verified state and owner.
 */
export function ModulePicker({
  registry,
  selected,
  onChange,
  disabled,
}: {
  registry: Registry;
  selected: string[];
  onChange: (moduleIds: string[]) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="space-y-3">
      <legend className="text-sm font-medium text-surface-300 mb-2">
        Module context · select at least one
      </legend>
      {registry.modules.map((module) => (
        <label
          key={module.id}
          className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${selected.includes(module.id) ? 'bg-brand-600/10 border-brand-500/60' : 'border-surface-800'}`}
        >
          <input
            type="checkbox"
            className="mt-1 accent-indigo-500 w-4 h-4"
            checked={selected.includes(module.id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...selected, module.id]
                  : selected.filter((id) => id !== module.id),
              )
            }
          />
          <span className="min-w-0">
            <span className="block text-base text-white">{module.name}</span>
            <span className="block text-sm text-surface-400 mt-1">{module.purpose}</span>
            <span className="block text-sm text-amber-300 mt-1">
              {module.current_state.split('_').join(' ')} · {module.owner}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
