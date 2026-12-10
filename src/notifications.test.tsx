import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import {
  NotificationsBell,
  NotificationsPanel,
  bellLabel,
  countAfterRead,
  listAfterRead,
  markNotificationRead,
  type NotificationListState,
  type NotificationsPanelProps,
} from './components/layout/NotificationsBell';
import { TopNav } from './components/layout/TopNav';
import {
  UNREAD_POLL_MS,
  badgeText,
  markedRead,
  notificationKindLabel,
  notificationLink,
  notificationsApi,
  relativeTime,
  safeAppLink,
  startUnreadPolling,
  unreadCountOf,
} from './services/notifications';
import { setApiBaseUrl } from './services/api';
import {
  NotificationPreferencesView,
  applySavedPreferences,
  emailModeText,
  type PreferencesState,
} from './pages/SettingsPage';
import type { AppNotification } from './types/notifications';

const mockUseAuth = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockUseAuth() }));

const base = 'http://fixture.invalid/api/v1';
beforeEach(() => {
  setApiBaseUrl(base);
  mockUseAuth.mockReturnValue({ user: { id: 'u1', email: 'builder@example.com', role: 'builder' }, logout: vi.fn() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});
const response = (data: unknown, status = 200) => ({ ok: status < 400, status, statusText: '', json: async () => data });
const text = (html: string) => html.replace(/<!-- -->/g, '');

const NOW = Date.parse('2026-12-09T12:00:00Z');
const note = (id: string, overrides: Partial<AppNotification> = {}): AppNotification => ({
  id,
  kind: 'task_assigned',
  title: 'You were assigned: Add a health check',
  body: 'Open the task to read its brief and plan.',
  link: '/tasks/task-1',
  ref_type: 'task',
  ref_id: 'task-1',
  created_at: '2026-12-09T11:55:00Z',
  read_at: null,
  email_status: 'skipped',
  ...overrides,
});
type Element = ReactElement<Record<string, unknown> & { children?: ReactNode }>;
function elements(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}

describe('Notifications service contract', () => {
  it('reads own notifications newest first, the unread count, and marks read with POST', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response([note('n1')]))
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response({ count: 3 }))
      .mockResolvedValueOnce(response(note('n/1', { read_at: '2026-12-09T12:00:00Z' })))
      .mockResolvedValueOnce(response({ updated: 2 }));
    vi.stubGlobal('fetch', fetcher);
    await notificationsApi.list();
    await notificationsApi.list({ unread: true, limit: 500 });
    expect(unreadCountOf(await notificationsApi.unreadCount())).toBe(3);
    await notificationsApi.markRead('n/1');
    await notificationsApi.markAllRead();
    const calls = fetcher.mock.calls.map(([url, options]) => [String(url).replace(base, ''), options.method ?? 'GET']);
    expect(calls).toEqual([
      ['/notifications?limit=20', 'GET'],
      ['/notifications?unread=true&limit=100', 'GET'],
      ['/notifications/unread-count', 'GET'],
      ['/notifications/n%2F1/read', 'POST'],
      ['/notifications/read-all', 'POST'],
    ]);
  });

  it('reads and changes only the email choice; the mode stays the operator’s', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response({ email_notifications: true, email_mode: 'off' }))
      .mockResolvedValueOnce(response({ email_notifications: false, email_mode: 'off' }));
    vi.stubGlobal('fetch', fetcher);
    expect(await notificationsApi.preferences()).toEqual({ email_notifications: true, email_mode: 'off' });
    await notificationsApi.updatePreferences(false);
    expect(fetcher.mock.calls[1][0]).toBe(`${base}/notifications/preferences`);
    expect(fetcher.mock.calls[1][1].method).toBe('PATCH');
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ email_notifications: false });
  });
});

describe('Notification helpers', () => {
  it('follows only plain in-app paths, and opens the agent a Studio notification is about', () => {
    for (const link of ['/tasks/task-1', '/coding?run=run-1', '/studio'])
      expect(safeAppLink(link)).toBe(link);
    for (const link of ['//evil.example/x', 'https://evil.example', 'javascript:alert(1)', '/\\evil', 'tasks/1', '', null, '/a b'])
      expect(safeAppLink(link as string | null)).toBeNull();
    expect(notificationLink({ link: '/studio', ref_type: 'agent', ref_id: 'agent/1' })).toBe('/studio?agent=agent%2F1');
    expect(notificationLink({ link: '/studio', ref_type: 'agent_version', ref_id: 'v1' })).toBe('/studio');
    expect(notificationLink({ link: 'https://evil.example', ref_type: 'task', ref_id: 't' })).toBeNull();
  });

  it('formats counts, kinds and times', () => {
    expect(unreadCountOf({ count: 4 })).toBe(4);
    for (const value of [null, {}, { count: -2 }, { count: 'x' }]) expect(unreadCountOf(value)).toBe(0);
    expect(badgeText(7)).toBe('7');
    expect(badgeText(120)).toBe('99+');
    expect(notificationKindLabel('coding_review_requested')).toBe('Coding review requested');
    expect(notificationKindLabel('something_new')).toBe('Something new');
    expect(relativeTime('2026-12-09T11:59:40Z', NOW)).toBe('just now');
    expect(relativeTime('2026-12-09T11:55:00Z', NOW)).toBe('5 min ago');
    expect(relativeTime('2026-12-09T09:00:00', NOW)).toBe('3 h ago'); // offset-less server time is UTC
    expect(relativeTime('2026-12-07T12:00:00Z', NOW)).toBe('2 d ago');
    expect(relativeTime('2026-11-01T12:00:00Z', NOW)).toBe(new Date('2026-11-01T12:00:00Z').toLocaleDateString());
    expect(relativeTime('not a time', NOW)).toBe('not a time');
    expect(bellLabel(null)).toBe('Notifications');
    expect(bellLabel(0)).toBe('Notifications, 0 unread');
    expect(bellLabel(3)).toBe('Notifications, 3 unread');
  });

  it('marks one or all read locally without touching items already read', () => {
    const items = [note('a'), note('b', { read_at: '2026-12-09T10:00:00Z' }), note('c')];
    expect(markedRead(items, 'a', 'T').map((item) => item.read_at)).toEqual(['T', '2026-12-09T10:00:00Z', null]);
    expect(markedRead(items, null, 'T').map((item) => item.read_at)).toEqual(['T', '2026-12-09T10:00:00Z', 'T']);
    const ready: NotificationListState = { status: 'ready', items };
    expect(listAfterRead(ready, 'c', 'T')).toEqual({ status: 'ready', items: markedRead(items, 'c', 'T') });
    expect(listAfterRead({ status: 'loading' }, 'c', 'T')).toEqual({ status: 'loading' });
    expect(countAfterRead(3)).toBe(2);
    expect(countAfterRead(0)).toBe(0);
    expect(countAfterRead(null)).toBeNull();
  });

  it('sends a read request only for an unread notification', async () => {
    const api = { markRead: vi.fn().mockResolvedValue(undefined) };
    await markNotificationRead(note('n1'), api);
    await markNotificationRead(note('n2', { read_at: '2026-12-09T10:00:00Z' }), api);
    expect(api.markRead.mock.calls).toEqual([['n1']]);
  });
});

describe('Unread count polling', () => {
  it('refreshes now, every 30 s while visible, and on window focus; stopping removes both', () => {
    vi.useFakeTimers();
    const listeners = new Set<() => void>();
    const target = {
      addEventListener: (_type: 'focus', listener: () => void) => void listeners.add(listener),
      removeEventListener: (_type: 'focus', listener: () => void) => void listeners.delete(listener),
    };
    let hidden = false;
    const refresh = vi.fn();
    const stop = startUnreadPolling({ refresh, target, isHidden: () => hidden });
    expect(UNREAD_POLL_MS).toBe(30000);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(29999);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(2);
    hidden = true;
    vi.advanceTimersByTime(30000);
    expect(refresh).toHaveBeenCalledTimes(2); // a hidden tab does not poll
    listeners.forEach((listener) => listener()); // ...but returning to the window refreshes
    expect(refresh).toHaveBeenCalledTimes(3);
    stop();
    expect(listeners.size).toBe(0);
    hidden = false;
    vi.advanceTimersByTime(90000);
    expect(refresh).toHaveBeenCalledTimes(3);
  });
});

describe('Notifications popover', () => {
  const props = (overrides: Partial<NotificationsPanelProps> = {}): NotificationsPanelProps => ({
    id: 'notifications-panel',
    list: { status: 'ready', items: [] },
    count: 0,
    busy: false,
    error: '',
    routed: false,
    now: NOW,
    onOpenItem: vi.fn(),
    onMarkAll: vi.fn(),
    onRetry: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  });
  const render = (overrides: Partial<NotificationsPanelProps> = {}) =>
    text(renderToStaticMarkup(<NotificationsPanel {...props(overrides)} />));
  const items = [
    note('n1'),
    note('n2', {
      kind: 'coding_review_requested',
      title: 'Coding run ready for your review: task:t1@r3',
      link: '/coding?run=run-9',
      ref_type: 'coding_run',
      created_at: '2026-12-09T09:00:00Z',
      read_at: '2026-12-09T10:00:00Z',
    }),
    note('n3', { kind: 'studio_supervisor_named', title: 'You supervise agent <b>X</b>', link: '/studio', ref_type: 'agent', ref_id: 'agent-7' }),
    note('n4', { kind: 'plan_reviewed', title: 'Plan approved: unsafe link', link: 'https://evil.example' }),
  ];

  it('lists each notification with its kind icon, title, kind and time, marking unread ones', () => {
    const html = render({ list: { status: 'ready', items }, count: 3 });
    expect(html).toMatch(/<div id="notifications-panel" role="dialog" aria-labelledby="notifications-panel-title"/);
    expect(html).toContain('<h2 id="notifications-panel-title" class="text-sm font-semibold text-white">Notifications</h2>');
    expect(html.match(/<li[ >]/g)).toHaveLength(4);
    expect(html).toContain('lucide-user-plus');
    expect(html).toContain('lucide-code-xml'); // Code2 in this lucide version
    expect(html).toContain('lucide-bot');
    expect(html).toContain('Task assigned · <time dateTime="2026-12-09T11:55:00Z"');
    expect(html).toContain('>5 min ago</time>');
    expect(html).toContain('>3 h ago</time>');
    expect(html.match(/data-unread="true"/g)).toHaveLength(3);
    expect(html.match(/<span class="sr-only">Unread: <\/span>/g)).toHaveLength(3);
    // Titles are text, never markup.
    expect(html).toContain('You supervise agent &lt;b&gt;X&lt;/b&gt;');
    // Links go to the item's page; a Studio item opens its agent; an unsafe link is not followed.
    expect(html).toContain('href="#/tasks/task-1"');
    expect(html).toContain('href="#/coding?run=run-9"');
    expect(html).toContain('href="#/studio?agent=agent-7"');
    expect(html).not.toContain('evil.example');
    expect(html).toMatch(/<button type="button" class="flex w-full[^"]*">.*Plan approved: unsafe link/);
    expect(html).not.toMatch(/text-\[1[01]px\]/);
  });

  it('uses router links inside the app', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <NotificationsPanel {...props({ routed: true, list: { status: 'ready', items: [items[0]] }, count: 1 })} />
      </StaticRouter>,
    );
    expect(html).toContain('href="/tasks/task-1"');
    expect(html).toContain('href="/settings"');
  });

  it('opens an item through its link (marking it read) and marks all read only when something is unread', () => {
    const onOpenItem = vi.fn();
    const onMarkAll = vi.fn();
    const tree = NotificationsPanel(props({ list: { status: 'ready', items }, count: 3, onOpenItem, onMarkAll }));
    const links = elements(tree).filter((element) => typeof element.props.to === 'string' && element.props.to !== '/settings');
    expect(links.map((link) => link.props.to)).toEqual(['/tasks/task-1', '/coding?run=run-9', '/studio?agent=agent-7']);
    (links[0].props.onClick as () => void)();
    expect(onOpenItem).toHaveBeenCalledWith(items[0]);
    const markAll = elements(tree).find(
      (element) =>
        element.type === 'button' && ([] as unknown[]).concat(element.props.children).includes('Mark all read'),
    );
    expect(markAll?.props.disabled).toBe(false);
    (markAll?.props.onClick as () => void)();
    expect(onMarkAll).toHaveBeenCalled();
    const allRead = render({ list: { status: 'ready', items: [items[1]] }, count: 0 });
    expect(allRead).toMatch(/<button type="button" disabled=""[^>]*>.*Mark all read<\/button>/);
    expect(render({ busy: true, list: { status: 'ready', items }, count: 3 })).toMatch(/disabled=""[^>]*>.*Mark all read/);
  });

  it('shows loading, empty, failed and mark-all failure states as text', () => {
    expect(render({ list: { status: 'loading' }, count: null })).toContain('Loading notifications…');
    expect(render()).toContain('No notifications yet. Assignments and reviews that need you appear here.');
    const failed = render({ list: { status: 'error', message: 'Network failure.' } });
    expect(failed).toMatch(/role="alert"[^>]*>Notifications could not load: Network failure\./);
    expect(failed).toMatch(/>Retry<\/button>/);
    expect(render({ error: 'Not marked read: Network failure.' })).toMatch(/role="alert"[^>]*>Not marked read: Network failure\./);
    expect(render()).toContain('Email settings</a> · newest 20 shown');
  });
});

describe('Top-bar bell', () => {
  it('is a labelled button in the top bar for a signed-in account', () => {
    const html = renderToStaticMarkup(
      <TopNav pageTitle="Task Workspace" health={null} healthLoading={false} healthError={null} onOpenMobileSidebar={vi.fn()} />,
    );
    expect(html).toMatch(/<button type="button" aria-label="Notifications" aria-haspopup="dialog" aria-expanded="false" title="Notifications"/);
    // Count unknown until the first poll: no badge, no list.
    expect(html).not.toContain('notifications-badge');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toMatch(/text-\[1[01]px\]/);
    // The theme toggle is still the first "Switch to" control the browser checks use.
    expect(html.indexOf('aria-label="Switch to')).toBeLessThan(html.indexOf('aria-label="Notifications'));
    mockUseAuth.mockReturnValue({ user: null, logout: vi.fn() });
    expect(
      renderToStaticMarkup(
        <TopNav pageTitle="Sign in" health={null} healthLoading={false} healthError={null} onOpenMobileSidebar={vi.fn()} />,
      ),
    ).not.toContain('aria-label="Notifications');
  });

  it('renders inside the router too', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <NotificationsBell />
      </StaticRouter>,
    );
    expect(html).toContain('aria-label="Notifications"');
  });
});

describe('Settings: Notifications card (preferences toggle)', () => {
  const view = (state: PreferencesState, overrides: Partial<Parameters<typeof NotificationPreferencesView>[0]> = {}) => {
    const onToggle = vi.fn();
    const onRetry = vi.fn();
    const props = { state, saving: false, message: null, onToggle, onRetry, ...overrides };
    const tree = NotificationPreferencesView(props);
    return { tree, onToggle, onRetry, html: text(renderToStaticMarkup(tree)) };
  };

  it('shows the email choice as a labelled checkbox and the operator’s mode', () => {
    const { html, tree, onToggle } = view({ status: 'ready', prefs: { email_notifications: true, email_mode: 'file' } });
    expect(html).toMatch(/<input id="email-notifications" type="checkbox"[^>]*checked=""/);
    expect(html).toContain('<label for="email-notifications" class="text-sm font-medium text-white">Email me about assignments and reviews</label>');
    expect(html).toContain('aria-describedby="email-notifications-help"');
    expect(html).toContain('data-testid="email-mode" class="font-medium text-white">File (local outbox)</span>');
    expect(html).toContain('written as files to a local outbox folder');
    expect(html).toContain('The operator sets the delivery mode on the server (off, file or SMTP); it cannot be changed here.');
    const input = elements(tree).find((element) => element.props.id === 'email-notifications');
    (input?.props.onChange as (event: { target: { checked: boolean } }) => void)({ target: { checked: false } });
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('explains each mode, disables the toggle while saving and reports the outcome', () => {
    expect(emailModeText('off')).toContain('sends no email right now');
    expect(emailModeText('smtp')).toContain('mail server the operator configured');
    expect(emailModeText('pigeon')).toBe('The server reported the email mode “pigeon”.');
    const saving = view(
      { status: 'ready', prefs: { email_notifications: false, email_mode: 'off' } },
      { saving: true, message: { kind: 'error', text: 'Your email choice could not be saved: Network failure.' } },
    ).html;
    expect(saving).toMatch(/<input id="email-notifications" type="checkbox"[^>]*disabled=""/);
    expect(saving).not.toMatch(/<input id="email-notifications"[^>]*checked=""/);
    expect(saving).toContain('data-testid="email-mode" class="font-medium text-white">Off</span>');
    expect(saving).toMatch(/role="alert" class="text-sm text-rose-300">Your email choice could not be saved/);
    const saved = view(
      { status: 'ready', prefs: { email_notifications: true, email_mode: 'smtp' } },
      { message: { kind: 'notice', text: 'Email about assignments and reviews is on.' } },
    ).html;
    // A saved preference is a setting, not a verified outcome, so it reads in ink, not success green.
    expect(saved).toMatch(/role="status" class="text-sm text-surface-100">Email about assignments and reviews is on\./);
    expect(saved).not.toContain('text-emerald-');
  });

  it('shows loading and a retryable load failure', () => {
    expect(view({ status: 'loading' }).html).toContain('Loading your notification settings…');
    const failed = view({ status: 'error', message: 'Network failure.' });
    expect(failed.html).toMatch(/role="alert"[^>]*>Notification settings could not load: Network failure\./);
    const retry = elements(failed.tree).find((element) => element.props.children === 'Retry');
    (retry?.props.onClick as () => void)();
    expect(failed.onRetry).toHaveBeenCalled();
  });

  it('keeps the server’s answer after saving, falling back to the requested value', () => {
    const before = { email_notifications: true, email_mode: 'off' };
    expect(applySavedPreferences(before, { email_notifications: false, email_mode: 'smtp' }, false)).toEqual({
      email_notifications: false,
      email_mode: 'smtp',
    });
    expect(applySavedPreferences(before, undefined, false)).toEqual({ email_notifications: false, email_mode: 'off' });
    expect(applySavedPreferences(before, { email_notifications: true }, false).email_notifications).toBe(true);
  });
});
