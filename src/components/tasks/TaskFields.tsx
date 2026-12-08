import type { Registry, TaskInput } from '../../types/tasks';

export const inputClass =
  'w-full rounded-lg border border-line-strong bg-panel px-3 py-2.5 text-base text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 disabled:opacity-60 transition-colors';
export const labelClass = 'flex flex-col gap-2 text-sm font-medium text-ink-secondary';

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
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-ink-secondary mb-2">
          Module context · select at least one
        </legend>
        {registry.modules.map((module) => (
          <label
            key={module.id}
            className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
              value.module_ids.includes(module.id)
                ? 'bg-brand-50 border-brand-300 dark:bg-brand-600/10 dark:border-brand-500/60'
                : 'border-line bg-panel hover:bg-elevated/50'
            }`}
          >
            <input
              type="checkbox"
              className="mt-1 accent-indigo-600 dark:accent-indigo-500 w-4 h-4"
              checked={value.module_ids.includes(module.id)}
              onChange={(e) =>
                onChange({
                  ...value,
                  module_ids: e.target.checked
                    ? [...value.module_ids, module.id]
                    : value.module_ids.filter((id) => id !== module.id),
                })
              }
            />
            <span className="min-w-0">
              <span className="block text-base text-ink font-medium">{module.name}</span>
              <span className="block text-sm text-ink-muted mt-1">{module.purpose}</span>
              <span className="block text-sm text-amber-700 dark:text-amber-300 mt-1">
                {module.current_state.split('_').join(' ')} · {module.owner}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
    </fieldset>
  );
}
