import { useId } from 'react';
import { FIELD_CLASS, FIELD_HINT_CLASS } from '../common/fieldStyles';
import { sentenceCase } from './format';
import {
  EXTERNAL_REF_HTML_PATTERN,
  EXTERNAL_REF_MAX,
  externalRefProblem,
  type ModuleContext,
  type Registry,
  type TaskInput,
} from '../../types/tasks';

/**
 * Task fields use the shared field style (a 3:1 edge and the global focus ring) at reading
 * size: briefs and plans are prose people read closely.
 */
export const inputClass = `${FIELD_CLASS} py-2.5 text-base`;
export const labelClass = 'flex flex-col gap-2 text-sm font-medium text-surface-200';

/**
 * A registry module's state and owner as one plain line: "Local implementation. Owners: …",
 * "Unverified. Owner unknown." Unknown or unverified facts are flagged, never upgraded.
 */
export function moduleFacts(module: Pick<ModuleContext, 'current_state' | 'owner'>): {
  text: string;
  unverified: boolean;
} {
  const state = sentenceCase(module.current_state) || 'State not recorded';
  const owner = (module.owner ?? '').trim();
  const ownerUnknown = !owner || owner.toUpperCase() === 'UNKNOWN';
  const ownerText = ownerUnknown ? 'Owner unknown.' : `${owner.includes(',') ? 'Owners' : 'Owner'}: ${owner}`;
  return {
    text: `${state}. ${ownerText}`,
    unverified: ownerUnknown || /unverified|unknown/i.test(module.current_state ?? ''),
  };
}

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
  const ownerHintId = `${referenceId}-owner-hint`;
  const referenceProblem = externalRefProblem(value.external_ref);
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-5">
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
          className={`${inputClass} resize-y leading-relaxed`}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder="Objective, expected outcome, constraints and relevant context. Use non-sensitive information."
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <label className={labelClass}>
            Owner
            <input
              required
              maxLength={120}
              className={inputClass}
              aria-describedby={ownerHintId}
              value={value.owner}
              onChange={(e) => onChange({ ...value, owner: e.target.value })}
            />
          </label>
          <p id={ownerHintId} className={FIELD_HINT_CLASS}>
            A name shown on task cards. It gives nobody access; assigning an assignee or a
            mentor does.
          </p>
        </div>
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
            className={`${inputClass} font-mono`}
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
        <p id={`${referenceId}-hint`} className={`${FIELD_HINT_CLASS} max-w-prose`}>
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
 * Niyantran import form. Each module shows its purpose, its state and its owner, in plain
 * sentence case; unknown or unverified facts are marked as such.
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
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 text-sm font-medium text-surface-200">
        Module context · select at least one
      </legend>
      {registry.modules.map((module) => {
        const checked = selected.includes(module.id);
        const facts = moduleFacts(module);
        return (
          <label
            key={module.id}
            className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 ${
              checked ? 'border-surface-500 bg-surface-800/60' : 'border-surface-700'
            }`}
          >
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-brand-500"
              checked={checked}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...selected, module.id]
                    : selected.filter((id) => id !== module.id),
                )
              }
            />
            <span className="min-w-0">
              <span className="block text-base font-medium text-white">{module.name}</span>
              <span className="mt-1 block text-sm text-surface-300">{module.purpose}</span>
              <span
                className={`mt-1 block text-sm ${facts.unverified ? 'text-amber-300' : 'text-surface-400'}`}
              >
                {facts.text}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
