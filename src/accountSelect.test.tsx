import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AccountListbox,
  AccountSelect,
  CLOSED_COMBO,
  accountOptions,
  comboKey,
  comboReducer,
  createAccountSearch,
  exactMatch,
  listMessage,
  type AccountSearchState,
  type ComboState,
} from './components/common/AccountSelect';
import {
  personLabel,
  personName,
  sameEmail,
  searchBuilders,
  searchBuildersAndCandidates,
  usersApi,
} from './services/users';
import { setApiBaseUrl } from './services/api';
import type { DirectoryAccount } from './types/users';

const base = 'http://fixture.invalid/api/v1';
beforeEach(() => setApiBaseUrl(base));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});
const response = (data: unknown, status = 200) => ({ ok: status < 400, status, statusText: '', json: async () => data });

const account = (id: string, email: string, overrides: Partial<DirectoryAccount> = {}): DirectoryAccount => ({
  id,
  email,
  display_name: email.split('@')[0],
  role: 'builder',
  active: true,
  ...overrides,
});
const alice = account('id-alice', 'alice@example.com', { display_name: 'Alice Example' });
const bob = account('id-bob', 'bob@example.com');
const cara = account('id-cara', 'cara@example.com', { display_name: 'Cara Candidate', role: 'candidate' });
const dan = account('id-dan', 'dan@example.com', { display_name: 'Dan Inactive', active: false });
// React separates adjacent text nodes with comments in server markup.
const text = (html: string) => html.replace(/<!-- -->/g, '');

describe('People labels', () => {
  it('reads "Name <email>", falling back to the email local part and then a short ID', () => {
    expect(personLabel(alice)).toBe('Alice Example <alice@example.com>');
    expect(personLabel({ id: 'x', email: 'bob@example.com', display_name: '' })).toBe('bob <bob@example.com>');
    expect(personLabel({ id: 'abcdef1234567890', email: null })).toBe('Account abcdef12');
    expect(personLabel(null)).toBe('Not assigned');
    expect(personLabel(undefined, 'None')).toBe('None');
    expect(personName({ email: 'x@y.z', display_name: '  ' })).toBe('x');
    expect(sameEmail('Alice@Example.com ', 'alice@example.com')).toBe(true);
    expect(sameEmail('', '')).toBe(false);
  });
});

describe('Account options', () => {
  it('lists "Name <email>" options in server order, with the none choice first', () => {
    const options = accountOptions([alice, bob, cara], { noneLabel: 'Not assigned' });
    expect(options.map((option) => option.label)).toEqual([
      'Not assigned',
      'Alice Example <alice@example.com>',
      'bob <bob@example.com>',
      'Cara Candidate <cara@example.com>',
    ]);
    expect(options.map((option) => option.value)).toEqual(['', 'alice@example.com', 'bob@example.com', 'cara@example.com']);
    expect(options[3].detail).toBe('Candidate account');
    // While a search is typed the none choice is left out; IDs can be the value instead of emails.
    const byId = accountOptions([alice, alice, bob], { valueKey: 'id', noneLabel: 'None', includeNone: false });
    expect(byId.map((option) => option.value)).toEqual(['id-alice', 'id-bob']);
  });

  it('keeps unavailable accounts listed with their reason, and inactive accounts are never choosable', () => {
    const reasons = accountOptions([alice, bob, cara, dan], {
      disabledReason: (item) =>
        item.id === 'id-alice' ? 'you' : item.id === 'id-bob' ? 'already assignee' : item.role !== 'builder' ? 'not a builder' : null,
    });
    expect(reasons.map((option) => option.reason)).toEqual(['you', 'already assignee', 'not a builder', 'inactive']);
    const html = text(
      renderToStaticMarkup(
        <AccountListbox
          id="picker-listbox"
          labelledBy="picker-label"
          options={reasons}
          active={1}
          value="cara@example.com"
          valueKey="email"
          onChoose={() => {}}
          onHighlight={() => {}}
        />,
      ),
    );
    expect(html).toMatch(/<ul id="picker-listbox" role="listbox" aria-labelledby="picker-label"/);
    expect(html.match(/role="option"/g)).toHaveLength(4);
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(4);
    for (const reason of ['you', 'already assignee', 'not a builder', 'inactive'])
      expect(html).toContain(`Unavailable: ${reason}`);
    expect(html).toContain('Alice Example &lt;alice@example.com&gt;');
    // One fact per line: the account's detail, then why it can't be chosen.
    expect(html).toMatch(/<span class="block[^"]*">Candidate account<\/span> <span class="block[^"]*">Unavailable: not a builder<\/span>/);
    expect(html).not.toContain(' · ');
    // The chosen value is aria-selected; option ids feed aria-activedescendant.
    expect(html).toMatch(/id="picker-listbox-option-2" role="option" aria-selected="true"/);
    expect(html).toMatch(/id="picker-listbox-option-0" role="option" aria-selected="false"/);
    expect(html).not.toMatch(/text-\[1[01]px\]/);
  });

  it('chooses an exactly typed email only when one choosable account matches', () => {
    const options = accountOptions([alice, bob, dan], { noneLabel: 'Not assigned' });
    expect(exactMatch(options, ' ALICE@example.com ')).toBe(1);
    expect(exactMatch(options, 'alice')).toBe(-1);
    expect(exactMatch(options, 'dan@example.com')).toBe(-1); // inactive
    expect(exactMatch(options, '')).toBe(-1);
  });
});

describe('Combobox keyboard', () => {
  const options = accountOptions([alice, bob, dan], { noneLabel: 'Not assigned' }); // 4 options, last disabled
  const open = (active = -1): ComboState => ({ open: true, editing: false, query: '', active });

  it('opens with Down on the first option, with Up on the last, and Alt+Down without moving', () => {
    expect(comboKey(CLOSED_COMBO, 'ArrowDown', options)).toMatchObject({ action: { type: 'open', active: 0 }, prevent: true });
    expect(comboKey(CLOSED_COMBO, 'ArrowUp', options)).toMatchObject({ action: { type: 'open', active: 3 }, prevent: true });
    expect(comboKey(CLOSED_COMBO, 'ArrowDown', options, true)).toMatchObject({ action: { type: 'open', active: -1 } });
    expect(comboKey(CLOSED_COMBO, 'ArrowDown', [])).toMatchObject({ action: { type: 'open', active: -1 } });
  });

  it('moves through the options and wraps; disabled options are highlighted so their reason is read', () => {
    expect(comboKey(open(0), 'ArrowDown', options).action).toEqual({ type: 'activate', index: 1 });
    expect(comboKey(open(2), 'ArrowDown', options).action).toEqual({ type: 'activate', index: 3 });
    expect(comboKey(open(3), 'ArrowDown', options).action).toEqual({ type: 'activate', index: 0 });
    expect(comboKey(open(0), 'ArrowUp', options).action).toEqual({ type: 'activate', index: 3 });
    expect(comboKey(open(-1), 'ArrowUp', options).action).toEqual({ type: 'activate', index: 3 });
    expect(comboKey(open(2), 'ArrowUp', options, true).action).toEqual({ type: 'close' });
  });

  it('chooses with Enter, never a disabled option, and keeps Enter from submitting while open', () => {
    expect(comboKey(open(1), 'Enter', options)).toEqual({ action: null, choose: 1, chooseExact: false, prevent: true });
    expect(comboKey(open(3), 'Enter', options)).toEqual({ action: null, choose: null, chooseExact: false, prevent: true });
    expect(comboKey(open(-1), 'Enter', options)).toEqual({ action: null, choose: null, chooseExact: true, prevent: true });
    // A closed list lets Enter submit the form like any field.
    expect(comboKey(CLOSED_COMBO, 'Enter', options).prevent).toBe(false);
  });

  it('closes with Escape (restoring the choice) and Tab (keeping an exact email)', () => {
    expect(comboKey(open(1), 'Escape', options)).toMatchObject({ action: { type: 'close' }, prevent: true });
    expect(comboKey(CLOSED_COMBO, 'Escape', options).action).toBeNull();
    expect(comboKey(open(1), 'Tab', options)).toEqual({ action: { type: 'close' }, choose: null, chooseExact: true, prevent: false });
    expect(comboKey(open(1), 'a', options).action).toBeNull();
  });

  it('tracks typing as a search that replaces the shown choice until the list closes', () => {
    let state = comboReducer(CLOSED_COMBO, { type: 'open', active: 0 });
    expect(state).toEqual({ open: true, editing: false, query: '', active: 0 });
    state = comboReducer(state, { type: 'type', query: 'ali' });
    expect(state).toEqual({ open: true, editing: true, query: 'ali', active: -1 });
    state = comboReducer(state, { type: 'activate', index: 2 });
    expect(state.active).toBe(2);
    expect(comboReducer(state, { type: 'open' }).active).toBe(2);
    expect(comboReducer(state, { type: 'close' })).toEqual(CLOSED_COMBO);
  });
});

describe('Debounced directory search', () => {
  it('waits for typing to pause, cancels the earlier request and ignores late answers', async () => {
    vi.useFakeTimers();
    const resolvers = new Map<string, (accounts: DirectoryAccount[]) => void>();
    const signals = new Map<string, AbortSignal>();
    const load = vi.fn(
      (query: string, signal: AbortSignal) =>
        new Promise<DirectoryAccount[]>((resolve) => {
          resolvers.set(query, resolve);
          signals.set(query, signal);
        }),
    );
    const states: AccountSearchState[] = [];
    const search = createAccountSearch(load, (state) => states.push(state), 250);
    search.search('a');
    search.search('al');
    expect(load).not.toHaveBeenCalled();
    expect(states.at(-1)).toMatchObject({ status: 'loading', query: 'al' });
    vi.advanceTimersByTime(250);
    expect(load.mock.calls.map(([query]) => query)).toEqual(['al']);
    search.search('ali');
    expect(signals.get('al')?.aborted).toBe(true);
    vi.advanceTimersByTime(250);
    resolvers.get('al')?.([bob]); // late answer for the older query
    resolvers.get('ali')?.([alice]);
    await vi.runAllTimersAsync();
    expect(states.at(-1)).toEqual({ status: 'ready', query: 'ali', accounts: [alice], accountsQuery: 'ali' });
    expect(states.some((state) => state.accounts.includes(bob))).toBe(false);
  });

  it('keeps earlier matches while loading, reports errors, and can run immediately', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce([alice])
      .mockRejectedValueOnce(new Error('Network failure.'));
    const states: AccountSearchState[] = [];
    const search = createAccountSearch(load, (state) => states.push(state), 250);
    search.search('', { immediate: true });
    await vi.waitFor(() => expect(search.state.status).toBe('ready'));
    search.search('zz', { immediate: true });
    expect(states.at(-1)).toMatchObject({ status: 'loading', query: 'zz', accounts: [alice], accountsQuery: '' });
    await vi.waitFor(() => expect(search.state.status).toBe('error'));
    expect(search.state).toMatchObject({ query: 'zz', accounts: [], message: 'Network failure.' });
    search.cancel();
  });

  it('explains empty results, errors and how to reach candidate accounts', () => {
    const ready = (accounts: DirectoryAccount[], query = 'zz'): AccountSearchState => ({
      status: 'ready',
      query,
      accounts,
      accountsQuery: query,
    });
    expect(listMessage(ready([]), 'zz', 0)).toBe('No active account matches “zz”.');
    expect(listMessage(ready([], ''), '', 0, 'Type 3 or more characters.')).toBe(
      'No accounts are available. Type 3 or more characters.',
    );
    expect(listMessage(ready([alice]), 'al', 1, 'Type 3 or more characters.')).toBe('Type 3 or more characters.');
    expect(listMessage(ready([alice]), 'ali', 1)).toBeNull();
    expect(listMessage({ ...ready([]), status: 'loading' }, 'a', 0)).toBe('Searching accounts…');
    expect(listMessage({ ...ready([]), status: 'error', message: 'Access forbidden' }, 'a', 0)).toBe(
      'Accounts could not load: Access forbidden. Type again to retry.',
    );
  });
});

describe('AccountSelect markup', () => {
  const render = (props: Partial<Parameters<typeof AccountSelect>[0]> = {}) =>
    text(
      renderToStaticMarkup(
        <AccountSelect
          id="task-mentor"
          label="Mentor"
          value=""
          onChange={() => {}}
          load={async () => []}
          noneLabel="Not assigned"
          {...props}
        />,
      ),
    );

  it('is a labelled ARIA combobox that controls a listbox and shows the current account by name', () => {
    const html = render({ value: 'alice@example.com', known: [alice], hint: 'Builders only.', error: 'Pick someone else.' });
    expect(html).toContain('<label id="task-mentor-label" for="task-mentor-input"');
    expect(html).toMatch(/<input id="task-mentor-input" type="text" role="combobox"/);
    expect(html).toContain('aria-autocomplete="list"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="task-mentor-listbox"');
    expect(html).toContain('<ul id="task-mentor-listbox" role="listbox" aria-labelledby="task-mentor-label"');
    expect(html).toContain('value="Alice Example &lt;alice@example.com&gt;"');
    // The full choice on hover, where a narrow column cuts the text short.
    expect(html).toContain('title="Alice Example &lt;alice@example.com&gt;"');
    expect(html).toContain('aria-describedby="task-mentor-hint task-mentor-error"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-label="Clear Mentor"');
    expect(html).toMatch(/<button type="button" tabindex="-1" aria-label="Mentor" aria-expanded="false"/);
    // The popup is in the document (aria-controls resolves) but hidden until opened.
    expect(html).toMatch(/<div hidden=""[^>]*data-testid="account-select-popup"/);
  });

  it('shows the none label as the placeholder, an unknown ID briefly, and no controls when disabled', () => {
    expect(render()).toContain('placeholder="Not assigned"');
    expect(render()).not.toContain('Clear Mentor');
    expect(render({ value: 'abcdef1234567890', valueKey: 'id' })).toContain('value="Account abcdef12"');
    expect(render({ value: 'someone@example.com' })).toContain('value="someone@example.com"');
    const disabled = render({ disabled: true, value: 'alice@example.com', known: [alice] });
    expect(disabled).toMatch(/<input[^>]*disabled=""/);
    expect(disabled).not.toContain('aria-label="Clear Mentor"');
  });
});

describe('Users service contract', () => {
  it('searches the directory by role, trimmed query and bounded limit', async () => {
    const fetcher = vi.fn().mockResolvedValue(response([alice]));
    vi.stubGlobal('fetch', fetcher);
    await usersApi.directory({ role: 'builder', q: '  ali ', limit: 500 });
    await usersApi.directory();
    await usersApi.directory({ role: 'candidate', q: 'x'.repeat(150), limit: 0 });
    const urls = fetcher.mock.calls.map(([url]) => new URL(url));
    expect(urls[0].pathname).toBe('/api/v1/users/directory');
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ role: 'builder', q: 'ali', limit: '50' });
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ role: 'builder', limit: '25' });
    expect(urls[2].searchParams.get('q')).toHaveLength(100);
    expect(urls[2].searchParams.get('limit')).toBe('1');
    expect(fetcher.mock.calls[0][1].method).toBeUndefined();
  });

  it('adds candidate accounts only once the query has 3 characters', async () => {
    const fetcher = vi.fn().mockResolvedValue(response([]));
    vi.stubGlobal('fetch', fetcher);
    await searchBuildersAndCandidates('ca');
    await searchBuildersAndCandidates(' car ');
    await searchBuilders('cara');
    const roles = fetcher.mock.calls.map(([url]) => new URL(url).searchParams.get('role'));
    expect(roles).toEqual(['builder', 'all', 'builder']);
  });

  it('looks up at most 50 distinct IDs and reads the people of a task by encoded ID', async () => {
    const fetcher = vi.fn().mockResolvedValue(response([]));
    vi.stubGlobal('fetch', fetcher);
    expect(await usersApi.lookup([null, '', undefined])).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
    await usersApi.lookup(['b', 'a', 'b', ...Array.from({ length: 60 }, (_, i) => `id-${i}`)]);
    const ids = new URL(fetcher.mock.calls[0][0]).searchParams.get('ids')?.split(',');
    expect(ids?.slice(0, 3)).toEqual(['b', 'a', 'id-0']);
    expect(ids).toHaveLength(50);
    await usersApi.taskPeople('task/1');
    expect(fetcher.mock.calls[1][0]).toBe(`${base}/tasks/task%2F1/people`);
  });
});
