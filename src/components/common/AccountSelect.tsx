import {
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { personLabel } from '../../services/users';
import { FIELD_CLASS, FIELD_LABEL_CLASS } from './fieldStyles';
import type { DirectoryAccount } from '../../types/users';

/**
 * Searchable account picker: an ARIA 1.2 combobox (editable input + listbox popup, list
 * autocomplete with manual selection). Options read "Name <email>"; an option that cannot be
 * chosen stays listed, marked aria-disabled, with its reason. The search goes to the server
 * directory (debounced); the parent decides which accounts are offered and why some are not.
 *
 * Keyboard: Down/Up open the list and move through it, Alt+Down opens it without moving,
 * Enter chooses the highlighted option (or the one account whose email was typed exactly),
 * Escape closes it and restores the current choice, Tab leaves (keeping an exact email match).
 */

export type AccountValueKey = 'email' | 'id';

/** Enough of an account to show it: directory rows and task people both qualify. */
export type KnownAccount = Pick<DirectoryAccount, 'id' | 'email' | 'display_name'> &
  Partial<Pick<DirectoryAccount, 'role' | 'active'>>;

export interface AccountOption {
  /** The controlled value this option sets: an email or an ID; '' for the "none" option. */
  value: string;
  /** "Name <email>", or the none label. */
  label: string;
  /** Secondary text, e.g. "Candidate account". */
  detail: string | null;
  /** Why the option cannot be chosen (for example "you" or "already assignee"); null if it can. */
  reason: string | null;
  account: KnownAccount | null;
}

export const valueOf = (account: Pick<KnownAccount, 'id' | 'email'>, key: AccountValueKey) =>
  key === 'id' ? account.id : account.email;

/** Emails compare case-insensitively; IDs exactly. */
export const sameValue = (a: string, b: string, key: AccountValueKey) =>
  key === 'email' ? a.trim().toLowerCase() === b.trim().toLowerCase() : a === b;

const isSelected = (option: Pick<AccountOption, 'value'>, value: string, key: AccountValueKey) =>
  option.value ? !!value && sameValue(option.value, value, key) : !value;

/** The listed options: the optional "none" choice first, then each account in server order. */
export function accountOptions(
  accounts: KnownAccount[],
  {
    valueKey = 'email',
    noneLabel,
    includeNone = true,
    disabledReason,
  }: {
    valueKey?: AccountValueKey;
    noneLabel?: string;
    includeNone?: boolean;
    disabledReason?: (account: KnownAccount) => string | null | undefined;
  } = {},
): AccountOption[] {
  const options: AccountOption[] = [];
  if (noneLabel !== undefined && includeNone)
    options.push({ value: '', label: noneLabel, detail: null, reason: null, account: null });
  const seen = new Set<string>();
  for (const account of accounts) {
    const value = account ? valueOf(account, valueKey) : '';
    if (!value || seen.has(account.id)) continue;
    seen.add(account.id);
    options.push({
      value,
      label: personLabel(account),
      detail: account.role === 'candidate' ? 'Candidate account' : null,
      reason: (account.active === false ? 'inactive' : null) ?? disabledReason?.(account) ?? null,
      account,
    });
  }
  return options;
}

/** The one choosable option whose email is exactly the typed text, or -1. */
export function exactMatch(options: AccountOption[], query: string): number {
  const text = query.trim().toLowerCase();
  if (!text) return -1;
  const matches = options
    .map((option, index) => ({ option, index }))
    .filter(({ option }) => !option.reason && option.account?.email.toLowerCase() === text);
  return matches.length === 1 ? matches[0].index : -1;
}

// ------------------------------------------------------------------ combobox state

export interface ComboState {
  open: boolean;
  /** The user typed since the list opened: the input shows `query`, not the current choice. */
  editing: boolean;
  query: string;
  /** Highlighted option (aria-activedescendant), -1 for none. */
  active: number;
}
export const CLOSED_COMBO: ComboState = { open: false, editing: false, query: '', active: -1 };

export type ComboAction =
  | { type: 'open'; active?: number }
  | { type: 'close' }
  | { type: 'type'; query: string }
  | { type: 'activate'; index: number };

export function comboReducer(state: ComboState, action: ComboAction): ComboState {
  switch (action.type) {
    case 'open':
      return { ...state, open: true, active: action.active ?? (state.open ? state.active : -1) };
    case 'close':
      return CLOSED_COMBO;
    case 'type':
      return { open: true, editing: true, query: action.query, active: -1 };
    case 'activate':
      return { ...state, open: true, active: action.index };
  }
}

export interface ComboKeyResult {
  action: ComboAction | null;
  /** Index of the option to choose. */
  choose: number | null;
  /** Choose the option whose email was typed exactly, if there is exactly one. */
  chooseExact: boolean;
  /** Stop the browser default, e.g. submitting the form while the list is open. */
  prevent: boolean;
}

/** What a key press in the combobox input does. Disabled options can be highlighted, not chosen. */
export function comboKey(
  state: ComboState,
  key: string,
  options: Pick<AccountOption, 'reason'>[],
  altKey = false,
): ComboKeyResult {
  const nothing: ComboKeyResult = { action: null, choose: null, chooseExact: false, prevent: false };
  const count = options.length;
  switch (key) {
    case 'ArrowDown':
      if (!state.open)
        return { ...nothing, action: { type: 'open', active: altKey || !count ? -1 : 0 }, prevent: true };
      if (!count) return { ...nothing, prevent: true };
      return { ...nothing, action: { type: 'activate', index: (state.active + 1) % count }, prevent: true };
    case 'ArrowUp':
      if (state.open && altKey) return { ...nothing, action: { type: 'close' }, prevent: true };
      if (!state.open)
        return { ...nothing, action: { type: 'open', active: count ? count - 1 : -1 }, prevent: true };
      if (!count) return { ...nothing, prevent: true };
      return {
        ...nothing,
        action: { type: 'activate', index: state.active <= 0 ? count - 1 : state.active - 1 },
        prevent: true,
      };
    case 'Enter':
      // A closed list lets Enter submit the form, as a plain field would.
      if (!state.open) return nothing;
      if (state.active >= 0 && state.active < count)
        return { ...nothing, choose: options[state.active].reason ? null : state.active, prevent: true };
      return { ...nothing, chooseExact: true, prevent: true };
    case 'Escape':
      return state.open ? { ...nothing, action: { type: 'close' }, prevent: true } : nothing;
    case 'Tab':
      return state.open ? { ...nothing, action: { type: 'close' }, chooseExact: true } : nothing;
    default:
      return nothing;
  }
}

// ------------------------------------------------------------------ debounced search

export interface AccountSearchState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** The query being loaded, or the one last answered. */
  query: string;
  /** The accounts found and the query they answer; kept while a newer query loads. */
  accounts: KnownAccount[];
  accountsQuery: string | null;
  message?: string;
}
export const IDLE_SEARCH: AccountSearchState = { status: 'idle', query: '', accounts: [], accountsQuery: null };

export type AccountLoader = (query: string, signal: AbortSignal) => Promise<KnownAccount[]>;

/**
 * Debounced directory search. Each new query cancels the pending one (timer and request);
 * a response for an older query is ignored, so typing fast never shows stale matches last.
 */
export function createAccountSearch(
  load: AccountLoader,
  onChange: (state: AccountSearchState) => void,
  debounceMs = 250,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  let sequence = 0;
  let state = IDLE_SEARCH;
  const emit = (next: AccountSearchState) => {
    state = next;
    onChange(next);
  };
  const stop = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    controller?.abort();
    controller = undefined;
  };
  return {
    search(query: string, { immediate = false }: { immediate?: boolean } = {}) {
      stop();
      const seq = ++sequence;
      emit({ ...state, status: 'loading', query, message: undefined });
      const run = async () => {
        timer = undefined;
        const current = new AbortController();
        controller = current;
        try {
          const accounts = await load(query, current.signal);
          if (seq === sequence)
            emit({ status: 'ready', query, accounts: Array.isArray(accounts) ? accounts : [], accountsQuery: query });
        } catch (error) {
          if (seq === sequence)
            emit({
              status: 'error',
              query,
              accounts: [],
              accountsQuery: null,
              message: error instanceof Error ? error.message : 'Request failed.',
            });
        } finally {
          if (controller === current) controller = undefined;
        }
      };
      if (immediate || debounceMs <= 0) void run();
      else timer = setTimeout(run, debounceMs);
    },
    /** Stops any pending search; later responses are ignored. */
    cancel() {
      sequence += 1;
      stop();
    },
    get state() {
      return state;
    },
  };
}

/** The message under the list: errors, hints and empty results (announced politely). */
export function listMessage(
  search: AccountSearchState,
  query: string,
  accountCount: number,
  queryHint?: string | null,
): string | null {
  if (search.status === 'error') return `Accounts could not load: ${search.message ?? 'request failed'}. Type again to retry.`;
  if (search.status === 'loading') return 'Searching accounts…';
  if (search.status === 'ready' && accountCount === 0) {
    const text = query.trim();
    const empty = text ? `No active account matches “${text}”.` : 'No accounts are available.';
    return queryHint ? `${empty} ${queryHint}` : empty;
  }
  return queryHint ?? null;
}

// ------------------------------------------------------------------ rendering

const prevent = (event: { preventDefault: () => void }) => event.preventDefault();

export interface AccountListboxProps {
  id: string;
  labelledBy: string;
  options: AccountOption[];
  active: number;
  value: string;
  valueKey: AccountValueKey;
  onChoose: (index: number) => void;
  onHighlight: (index: number) => void;
}

/** The popup listbox. No hooks, so tests can render any state of it directly. */
export function AccountListbox({
  id,
  labelledBy,
  options,
  active,
  value,
  valueKey,
  onChoose,
  onHighlight,
}: AccountListboxProps) {
  return (
    <ul id={id} role="listbox" aria-labelledby={labelledBy} className="max-h-64 overflow-y-auto py-1">
      {options.map((option, index) => {
        const selected = isSelected(option, value, valueKey);
        return (
          <li
            key={option.account?.id ?? 'none'}
            id={`${id}-option-${index}`}
            role="option"
            aria-selected={selected}
            aria-disabled={option.reason ? true : undefined}
            data-value={option.value}
            onMouseMove={() => {
              if (index !== active) onHighlight(index);
            }}
            onClick={() => onChoose(index)}
            className={`flex items-start gap-2 px-3 py-2 text-sm ${
              option.reason
                ? 'cursor-not-allowed text-surface-400'
                : 'cursor-pointer text-surface-200'
            } ${index === active ? 'bg-surface-800 text-white' : ''}`}
          >
            <Check
              aria-hidden="true"
              className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? 'text-brand-300' : 'invisible'}`}
            />
            {/* One fact per line: the account's detail, then why it can't be chosen. */}
            <span className="min-w-0">
              <span className="block break-words">{option.label}</span>{' '}
              {option.detail && <span className="block break-words text-sm text-surface-400">{option.detail}</span>}{' '}
              {option.reason && (
                <span className="block break-words text-sm text-surface-400">Unavailable: {option.reason}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export interface AccountSelectProps {
  label: string;
  /** The chosen account's email or ID (see valueKey); '' means none. */
  value: string;
  onChange: (value: string, account: KnownAccount | null) => void;
  /** Directory search for the typed text ('' lists the first accounts). */
  load: AccountLoader;
  valueKey?: AccountValueKey;
  /** Accounts that may be the current value, so it shows as "Name <email>" before any search. */
  known?: (KnownAccount | null | undefined)[];
  /** Why an account cannot be chosen here, or null. Inactive accounts are always unavailable. */
  disabledReason?: (account: KnownAccount) => string | null | undefined;
  /** Adds a first option that clears the choice (value ''). */
  noneLabel?: string;
  /** Extra guidance under the list for the typed text, e.g. how to find candidate accounts. */
  queryHint?: (query: string) => string | null;
  hint?: ReactNode;
  error?: string | null;
  disabled?: boolean;
  /** Stable id prefix (input `${id}-input`, listbox `${id}-listbox`). */
  id?: string;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  debounceMs?: number;
}

const DEFAULT_LABEL = FIELD_LABEL_CLASS;
/** The shared field style: a 3:1 field edge (surface-600) and the global focus ring. */
const DEFAULT_INPUT = `${FIELD_CLASS} py-2.5`;

export function AccountSelect({
  label,
  value,
  onChange,
  load,
  valueKey = 'email',
  known,
  disabledReason,
  noneLabel,
  queryHint,
  hint,
  error,
  disabled = false,
  id,
  className = 'space-y-2',
  labelClassName = DEFAULT_LABEL,
  inputClassName = DEFAULT_INPUT,
  debounceMs = 250,
}: AccountSelectProps) {
  const generated = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const base = id ?? `account-select-${generated}`;
  const inputId = `${base}-input`;
  const labelId = `${base}-label`;
  const listId = `${base}-listbox`;
  const hintId = `${base}-hint`;
  const errorId = `${base}-error`;
  const [combo, dispatch] = useReducer(comboReducer, CLOSED_COMBO);
  const [search, setSearch] = useState<AccountSearchState>(IDLE_SEARCH);
  const [chosen, setChosen] = useState<KnownAccount | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const pointerFocus = useRef(false);
  const searcher = useMemo(
    () => createAccountSearch((query, signal) => loadRef.current(query, signal), setSearch, debounceMs),
    [debounceMs],
  );
  useEffect(() => () => searcher.cancel(), [searcher]);

  const query = combo.editing ? combo.query : '';
  const options = accountOptions(search.accounts, {
    valueKey,
    noneLabel,
    includeNone: !query.trim(),
    disabledReason,
  });
  const active = combo.active < options.length ? combo.active : -1;
  const selected = useMemo(() => {
    if (!value) return null;
    return (
      [chosen, ...(known ?? []), ...search.accounts].find(
        (account) => account && sameValue(valueOf(account, valueKey), value, valueKey),
      ) ?? null
    );
  }, [value, chosen, known, search.accounts, valueKey]);
  const selectedText = !value
    ? ''
    : selected
      ? personLabel(selected)
      : valueKey === 'id'
        ? `Account ${value.slice(0, 8)}`
        : value;
  const accountCount = options.filter((option) => option.account).length;
  const message = combo.open ? listMessage(search, query, accountCount, queryHint?.(query)) : null;

  useEffect(() => {
    if (!combo.open || active < 0) return;
    document.getElementById(`${listId}-option-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [combo.open, active, listId]);
  // A field that becomes unavailable (busy, archived) closes its list and drops typed text.
  useEffect(() => {
    if (disabled) dispatch({ type: 'close' });
  }, [disabled]);

  /** Loads the list for `text` unless it is already listed (or loading). */
  const ensureResults = (text: string) => {
    const current = searcher.state;
    if (current.status === 'loading' && current.query === text) return;
    if (current.status === 'ready' && current.accountsQuery === text) return;
    searcher.search(text, { immediate: true });
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.reason) return;
    setChosen(option.account);
    dispatch({ type: 'close' });
    if (!isSelected(option, value, valueKey)) onChange(option.value, option.account);
  };
  /** The clear button: the same as choosing the "none" option, whatever is listed now. */
  const clear = () => {
    setChosen(null);
    dispatch({ type: 'close' });
    if (value) onChange('', null);
  };
  /** An exact email typed against fresh results is a choice; anything else is discarded. */
  const exactChoice = () => {
    if (!combo.editing || search.status !== 'ready' || search.accountsQuery !== combo.query) return -1;
    return exactMatch(options, combo.query);
  };
  const openList = (activeIndex?: number) => {
    dispatch({ type: 'open', active: activeIndex });
    ensureResults(query);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const result = comboKey({ ...combo, active }, event.key, options, event.altKey);
    if (result.prevent) event.preventDefault();
    if (event.key === 'Escape' && combo.open) event.stopPropagation();
    if (result.choose !== null) return choose(result.choose);
    if (result.chooseExact) {
      const index = exactChoice();
      if (index >= 0) return choose(index);
    }
    if (!result.action) return;
    if (result.action.type === 'open') openList(result.action.active);
    else dispatch(result.action);
  };

  const showClear = !disabled && !!value && noneLabel !== undefined;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label id={labelId} htmlFor={inputId} className={labelClassName}>
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={combo.open}
          aria-controls={listId}
          aria-activedescendant={combo.open && active >= 0 ? `${listId}-option-${active}` : undefined}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          disabled={disabled}
          value={combo.editing ? combo.query : selectedText}
          // The full choice on hover, where a narrow column cuts "Name <email>" short.
          title={!combo.editing && selectedText ? selectedText : undefined}
          placeholder={combo.editing || value ? 'Search by name or email' : (noneLabel ?? 'Search by name or email')}
          className={`${inputClassName} ${showClear ? 'pr-16' : 'pr-10'}`}
          onFocus={(event) => {
            event.currentTarget.select();
            ensureResults('');
          }}
          onMouseDown={() => {
            pointerFocus.current = document.activeElement !== document.getElementById(inputId);
          }}
          onMouseUp={(event) => {
            // Keep the select-all from focusing, so typing replaces the shown choice.
            if (pointerFocus.current) event.preventDefault();
            pointerFocus.current = false;
          }}
          onClick={() => {
            if (!combo.open) openList();
          }}
          onChange={(event) => {
            dispatch({ type: 'type', query: event.target.value });
            searcher.search(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            const index = exactChoice();
            if (index >= 0) choose(index);
            else dispatch({ type: 'close' });
          }}
        />
        {!disabled && (
          <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
            {showClear && (
              <button
                type="button"
                aria-label={`Clear ${label}`}
                title={noneLabel}
                onMouseDown={prevent}
                onClick={clear}
                className="rounded-md p-1.5 text-surface-400 hover:bg-surface-800 hover:text-white"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label={label}
              aria-expanded={combo.open}
              aria-controls={listId}
              onMouseDown={prevent}
              onClick={() => {
                document.getElementById(inputId)?.focus();
                if (combo.open) dispatch({ type: 'close' });
                else openList();
              }}
              className="rounded-md p-1.5 text-surface-400 hover:bg-surface-800 hover:text-white"
            >
              <ChevronDown aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}
        <div
          hidden={!combo.open}
          onMouseDown={prevent}
          data-testid="account-select-popup"
          className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-surface-700 bg-surface-900 shadow-overlay"
        >
          <AccountListbox
            id={listId}
            labelledBy={labelId}
            options={options}
            active={active}
            value={value}
            valueKey={valueKey}
            onChoose={choose}
            onHighlight={(index) => dispatch({ type: 'activate', index })}
          />
          <p
            aria-live="polite"
            className={message ? 'border-t border-surface-800 px-3 py-2 text-sm text-surface-400' : 'sr-only'}
          >
            {message}
          </p>
        </div>
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-surface-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
