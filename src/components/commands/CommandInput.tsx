import { useId, useReducer, useState, type KeyboardEvent } from 'react';
import { Button } from '../common/Button';
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../common/fieldStyles';
import { CLOSED_COMBO, comboKey, comboReducer } from '../common/AccountSelect';
import { expandPreview, filterCommands, reasonsText, typedCommandName } from './parse';
import type { CommandInfo } from '../../types/commands';

export const COMMAND_INPUT_LABEL = 'Type / for a command';

/** The suggestions while a command name is typed: matching names first; unavailable ones keep their reason. */
export function commandSuggestions(commands: CommandInfo[] | null, raw: string): CommandInfo[] {
  const typed = typedCommandName(raw);
  if (typed === null || !commands) return [];
  return filterCommands(commands, typed).filter((command) => command.name.startsWith(typed) || !typed).slice(0, 8);
}

/** The suggestion list (a listbox). No hooks, so tests render it directly. */
export function CommandSuggestionList({
  id,
  labelledBy,
  commands,
  active,
  onChoose,
  onHighlight,
}: {
  id: string;
  labelledBy: string;
  commands: CommandInfo[];
  active: number;
  onChoose: (index: number) => void;
  onHighlight: (index: number) => void;
}) {
  return (
    <ul id={id} role="listbox" aria-labelledby={labelledBy} className="max-h-64 overflow-y-auto py-1">
      {commands.map((command, index) => (
        <li
          key={command.name}
          id={`${id}-option-${index}`}
          role="option"
          aria-selected={index === active}
          aria-disabled={command.available ? undefined : true}
          onMouseMove={() => {
            if (index !== active) onHighlight(index);
          }}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChoose(index)}
          className={`cursor-pointer px-3 py-2 text-sm ${index === active ? 'bg-surface-800 text-white' : 'text-surface-200'}`}
        >
          <span className="block font-medium">{expandPreview(command)}</span>
          <span className="block text-surface-400">{command.description}</span>
          {!command.available && (
            <span className="block text-surface-400">Unavailable: {reasonsText(command) || 'not available here'}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * The suggestions under a multi-line message box (the Builder Workspace) while a command name is
 * typed: each one completes the name, with its prompt hint and, when unavailable, the reason.
 */
export function CommandHints({ commands, raw, onComplete }: { commands: CommandInfo[] | null; raw: string; onComplete: (text: string) => void }) {
  const typed = typedCommandName(raw);
  if (typed === null) return null;
  const matches = commandSuggestions(commands, raw);
  return (
    <div className="space-y-1" data-testid="command-hints">
      <p className="text-sm text-surface-400" aria-live="polite">
        {commands === null
          ? 'Commands are loading; the server checks the command when you submit.'
          : matches.length
            ? `Commands matching “/${typed}”. Start with a space to send a slash as text.`
            : 'No command matches. Start with a space to send this as text.'}
      </p>
      {matches.length > 0 && (
        <ul aria-label="Matching commands" className="flex flex-wrap gap-2">
          {matches.map((command) => (
            <li key={command.name}>
              <button
                type="button"
                onClick={() => onComplete(`/${command.name} `)}
                title={command.available ? command.description : `Unavailable: ${reasonsText(command)}`}
                className="rounded-md border border-surface-700 bg-surface-900 px-2 py-1 text-left text-sm text-surface-200 hover:bg-surface-800 hover:text-white"
              >
                {expandPreview(command)}
                {!command.available && <span className="text-surface-400"> (unavailable: {reasonsText(command) || 'not here'})</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * A one-line "Type / for a command" input with a suggestion list (an ARIA combobox: Down/Up move
 * through the matches, Enter completes the highlighted name, Escape closes the list). Pressing Enter
 * otherwise, or Run, hands the RAW text to `onSubmit`, which decides (planInput) and returns whether
 * to clear the field. Shared by the task command bar; the agent session panel reuses it later.
 */
export function CommandInput({
  commands,
  busy = false,
  onSubmit,
  label = COMMAND_INPUT_LABEL,
  describedBy,
}: {
  commands: CommandInfo[] | null;
  busy?: boolean;
  onSubmit: (raw: string) => boolean | Promise<boolean>;
  label?: string;
  describedBy?: string;
}) {
  const base = `command-input-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const [value, setValue] = useState('');
  const [combo, dispatch] = useReducer(comboReducer, CLOSED_COMBO);
  const suggestions = commandSuggestions(commands, value);
  const open = combo.open && suggestions.length > 0;
  const active = open && combo.active < suggestions.length ? combo.active : -1;
  const listId = `${base}-listbox`;
  const labelId = `${base}-label`;

  const complete = (index: number) => {
    const command = suggestions[index];
    if (!command) return;
    setValue(`/${command.name} `);
    dispatch({ type: 'close' });
  };
  const submit = async () => {
    if (busy || !value.trim()) return;
    dispatch({ type: 'close' });
    if (await onSubmit(value)) setValue('');
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && event.key === 'Enter') {
      event.preventDefault();
      void submit();
      return;
    }
    const result = comboKey({ ...combo, open, active }, event.key, suggestions.map(() => ({ reason: null })), event.altKey);
    if (event.key === 'Escape' && open) event.stopPropagation();
    if (result.prevent) event.preventDefault();
    if (result.choose !== null) return complete(result.choose);
    if (result.chooseExact) {
      // Enter with nothing highlighted runs the text as typed.
      if (event.key === 'Enter') void submit();
      else dispatch({ type: 'close' });
      return;
    }
    if (result.action) dispatch(result.action);
  };

  return (
    <form
      className="space-y-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label id={labelId} htmlFor={`${base}-input`} className={FIELD_LABEL_CLASS}>
        {label}
      </label>
      <div className="flex items-stretch gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id={`${base}-input`}
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-option-${active}` : undefined}
            aria-describedby={describedBy}
            maxLength={4000}
            disabled={busy}
            placeholder="/start focus on parsing"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              dispatch({ type: 'type', query: event.target.value });
            }}
            onKeyDown={onKeyDown}
            onBlur={() => dispatch({ type: 'close' })}
            className={`${FIELD_CLASS} py-2`}
          />
          <div
            hidden={!open}
            className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-surface-700 bg-surface-900 shadow-overlay"
          >
            <CommandSuggestionList
              id={listId}
              labelledBy={labelId}
              commands={open ? suggestions : []}
              active={active}
              onChoose={complete}
              onHighlight={(index) => dispatch({ type: 'activate', index })}
            />
          </div>
        </div>
        <Button type="submit" variant="secondary" disabled={busy || !value.trim()} loading={busy}>
          Run
        </Button>
      </div>
    </form>
  );
}
