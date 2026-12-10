import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  BadgeCheck,
  Bell,
  Bot,
  CheckCheck,
  ClipboardCheck,
  ClipboardList,
  Code2,
  GraduationCap,
  ShieldCheck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import {
  NOTIFICATION_LIST_LIMIT,
  absoluteTime,
  badgeText,
  markedRead,
  notificationKindLabel,
  notificationLink,
  notificationsApi,
  relativeTime,
  startUnreadPolling,
  unreadCountOf,
} from '../../services/notifications';
import type { AppNotification } from '../../types/notifications';

const KIND_ICONS: Record<string, LucideIcon> = {
  task_assigned: UserPlus,
  mentor_assigned: GraduationCap,
  plan_review_requested: ClipboardList,
  plan_reviewed: ClipboardCheck,
  coding_review_requested: Code2,
  coding_reviewed: BadgeCheck,
  studio_supervisor_named: Bot,
  studio_approval_needed: ShieldCheck,
};

export type NotificationListState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; items: AppNotification[] }
  | { status: 'error'; message: string };

/** The bell's accessible name, e.g. "Notifications, 3 unread" (just "Notifications" until known). */
export const bellLabel = (count: number | null) =>
  count === null ? 'Notifications' : `Notifications, ${count} unread`;

/**
 * The list after marking one notification (`id`) or all of them (`id` null) read, applied
 * before the server confirms. Other list states are unchanged.
 */
export const listAfterRead = (list: NotificationListState, id: string | null, at: string): NotificationListState =>
  list.status === 'ready' ? { status: 'ready', items: markedRead(list.items, id, at) } : list;

/** The unread count after one more notification was read (unknown stays unknown). */
export const countAfterRead = (count: number | null) => (count === null ? null : Math.max(0, count - 1));

/** Marks an unread notification read on the server; a read one needs no request. */
export const markNotificationRead = (
  item: Pick<AppNotification, 'id' | 'read_at'>,
  api: Pick<typeof notificationsApi, 'markRead'> = notificationsApi,
): Promise<unknown> => (item.read_at ? Promise.resolve(undefined) : api.markRead(item.id));

function AppLink({
  routed,
  to,
  className,
  onClick,
  children,
}: {
  routed: boolean;
  to: string;
  className: string;
  onClick: () => void;
  children: ReactNode;
}) {
  // The app uses a hash router; outside a router (static rendering) a plain hash link is used.
  return routed ? (
    <Link to={to} className={className} onClick={onClick}>
      {children}
    </Link>
  ) : (
    <a href={`#${to}`} className={className} onClick={onClick}>
      {children}
    </a>
  );
}

export interface NotificationsPanelProps {
  id: string;
  list: NotificationListState;
  count: number | null;
  /** "Mark all read" is in flight. */
  busy: boolean;
  /** A failed mark-all-read, shown above the list. */
  error: string;
  routed: boolean;
  now?: number;
  onOpenItem: (item: AppNotification) => void;
  onMarkAll: () => void;
  onRetry: () => void;
  onClose: () => void;
}

/** The popover list. No hooks, so each state can be rendered directly in tests. */
export function NotificationsPanel({
  id,
  list,
  count,
  busy,
  error,
  routed,
  now = Date.now(),
  onOpenItem,
  onMarkAll,
  onRetry,
  onClose,
}: NotificationsPanelProps) {
  const headingId = `${id}-title`;
  const items = list.status === 'ready' ? list.items : [];
  const unread = (count ?? 0) > 0 || items.some((item) => !item.read_at);
  // The focus ring sits inside the row, so the scrolling list never clips it.
  const itemClass =
    'flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-800 focus-visible:bg-surface-800 focus-visible:-outline-offset-2';
  return (
    <div
      id={id}
      role="dialog"
      aria-labelledby={headingId}
      tabIndex={-1}
      data-testid="notifications-panel"
      className="fixed inset-x-4 top-16 z-50 rounded-xl border border-surface-700 bg-surface-900 shadow-overlay focus:outline-none sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
    >
      <div className="flex items-center justify-between gap-3 border-b border-surface-800 px-4 py-3">
        <h2 id={headingId} className="text-sm font-semibold text-white">
          Notifications
        </h2>
        <button
          type="button"
          disabled={busy || !unread}
          onClick={onMarkAll}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-brand-300 hover:bg-surface-800 disabled:cursor-not-allowed disabled:bg-transparent disabled:text-surface-500"
        >
          <CheckCheck aria-hidden="true" className="h-4 w-4" />
          Mark all read
        </button>
      </div>
      {error && (
        <p role="alert" className="border-b border-surface-800 px-4 py-2 text-sm text-rose-300">
          {error}
        </p>
      )}
      <div className="max-h-[min(28rem,70vh)] overflow-y-auto">
        {(list.status === 'loading' || list.status === 'idle') && (
          <p className="px-4 py-6 text-sm text-surface-400">Loading notifications…</p>
        )}
        {list.status === 'error' && (
          <div className="space-y-2 px-4 py-4 text-sm">
            <p role="alert" className="text-rose-300">
              Notifications could not load: {list.message}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="rounded-md border border-surface-600 px-3 py-1.5 font-medium text-surface-200 hover:bg-surface-800"
            >
              Retry
            </button>
          </div>
        )}
        {list.status === 'ready' && items.length === 0 && (
          <p className="px-4 py-6 text-sm text-surface-400">
            No notifications yet. Assignments and reviews that need you appear here.
          </p>
        )}
        {items.length > 0 && (
          <ul aria-label="Recent notifications" className="divide-y divide-surface-800">
            {items.map((item) => {
              const Icon = KIND_ICONS[item.kind] ?? Bell;
              const link = notificationLink(item);
              const body = (
                <>
                  <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-surface-400" />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block break-words text-sm ${item.read_at ? 'text-surface-300' : 'font-semibold text-white'}`}
                    >
                      {!item.read_at && <span className="sr-only">Unread: </span>}
                      {item.title}
                    </span>
                    <span className="block text-sm text-surface-400">
                      {notificationKindLabel(String(item.kind))} ·{' '}
                      <time dateTime={item.created_at} title={absoluteTime(item.created_at)}>
                        {relativeTime(item.created_at, now)}
                      </time>
                    </span>
                  </span>
                  {!item.read_at && (
                    <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                  )}
                </>
              );
              return (
                <li key={item.id} data-unread={item.read_at ? undefined : 'true'}>
                  {link ? (
                    <AppLink routed={routed} to={link} className={itemClass} onClick={() => onOpenItem(item)}>
                      {body}
                    </AppLink>
                  ) : (
                    <button type="button" className={itemClass} onClick={() => onOpenItem(item)}>
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="border-t border-surface-800 px-4 py-2.5 text-sm text-surface-400">
        <AppLink
          routed={routed}
          to="/settings"
          className="font-medium text-brand-300 hover:underline"
          onClick={onClose}
        >
          Email settings
        </AppLink>{' '}
        · newest {NOTIFICATION_LIST_LIMIT} shown
      </div>
    </div>
  );
}

/**
 * Top-bar bell: the unread count (polled every 30 s and on window focus) and a popover of
 * recent notifications. Opening one marks it read and goes to its page.
 */
export function NotificationsBell() {
  const routed = useInRouterContext();
  const panelId = `notifications-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const [count, setCount] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<NotificationListState>({ status: 'idle' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const live = useRef(true);
  const countSequence = useRef(0);
  const listSequence = useRef(0);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const refreshCount = useCallback(async () => {
    const seq = ++countSequence.current;
    try {
      const value = await notificationsApi.unreadCount();
      if (live.current && seq === countSequence.current) setCount(unreadCountOf(value));
    } catch {
      // Keep the last known count: the bell stays usable while the server is unreachable.
    }
  }, []);

  useEffect(() => {
    live.current = true;
    const stop = startUnreadPolling({ refresh: refreshCount });
    return () => {
      live.current = false;
      countSequence.current += 1;
      listSequence.current += 1;
      stop();
    };
  }, [refreshCount]);

  const loadList = useCallback(async () => {
    const seq = ++listSequence.current;
    setList((current) => (current.status === 'ready' ? current : { status: 'loading' }));
    try {
      const items = await notificationsApi.list({ limit: NOTIFICATION_LIST_LIMIT });
      if (live.current && seq === listSequence.current)
        setList({ status: 'ready', items: Array.isArray(items) ? items : [] });
    } catch (failure) {
      if (live.current && seq === listSequence.current)
        setList({ status: 'error', message: (failure as Error).message });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (open) return setOpen(false);
    setOpen(true);
    setError('');
    void loadList();
    void refreshCount();
  };

  const openItem = (item: AppNotification) => {
    setOpen(false);
    if (item.read_at) return;
    const at = new Date().toISOString();
    setList((current) => listAfterRead(current, item.id, at));
    setCount(countAfterRead);
    // The server confirms the read state; the count is refreshed either way.
    markNotificationRead(item)
      .catch(() => undefined)
      .finally(() => void refreshCount());
  };

  const markAll = async () => {
    setBusy(true);
    setError('');
    try {
      await notificationsApi.markAllRead();
      if (!live.current) return;
      const at = new Date().toISOString();
      setList((current) => listAfterRead(current, null, at));
      setCount(0);
    } catch (failure) {
      if (live.current) setError(`Not marked read: ${(failure as Error).message}`);
    } finally {
      if (live.current) {
        setBusy(false);
        void refreshCount();
      }
    }
  };

  return (
    <div
      ref={container}
      className="relative"
      onBlur={(event) => {
        // Leaving the bell and its list (for example with Tab) closes the list.
        if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={bellLabel(count)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title="Notifications"
        onClick={toggle}
        className="relative p-1.5 rounded-md border border-surface-700 bg-surface-900 text-surface-300 hover:text-white hover:bg-surface-800 transition-colors"
      >
        <Bell aria-hidden="true" className="w-4 h-4" />
        {!!count && (
          // Register ink, not red: unread items are mostly "your turn", not errors.
          <span
            aria-hidden="true"
            data-testid="notifications-badge"
            className="absolute -top-1.5 -right-1.5 min-w-[1.125rem] rounded-full bg-brand-500 px-1 text-center text-xs font-semibold leading-[1.125rem] text-on-accent"
          >
            {badgeText(count)}
          </span>
        )}
      </button>
      {open && (
        <NotificationsPanel
          id={panelId}
          list={list}
          count={count}
          busy={busy}
          error={error}
          routed={routed}
          onOpenItem={openItem}
          onMarkAll={() => void markAll()}
          onRetry={() => void loadList()}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
