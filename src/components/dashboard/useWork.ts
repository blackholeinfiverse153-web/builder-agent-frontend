import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '../../types';
import type { BuilderTask } from '../../types/tasks';
import type { DirectoryAccount } from '../../types/users';
import type { TaskRoute } from '../route';
import {
  accountIdsOf,
  accountName,
  fetchVisibleRuns,
  lookupAccounts,
  routeOfTask,
  visibleRunsFailure,
  visibleRunsFrom,
  workViewer,
  type VisibleRuns,
  type WorkViewer,
} from './work';

export interface RouteContext {
  viewer: WorkViewer;
  /** The viewer's visible coding runs; null when the viewer cannot list runs (candidates). */
  runs: VisibleRuns | null;
  accounts: ReadonlyMap<string, DirectoryAccount>;
  /** Tasks, runs and the name lookup for the current tasks have settled, so lanes will not move. */
  ready: boolean;
  routeOf: (task: BuilderTask) => TaskRoute;
  nameOf: (accountId: string) => string | null;
}

/**
 * What a task list needs to place each task on its route: the viewer's coding runs (one request)
 * and names for the people involved (one lookup per 50 accounts). Candidates can do neither, so
 * their routes use role words and leave coding steps "not known". A failed lookup is not an
 * error: names fall back to role words. `refreshKey` reloads runs and retries missing names.
 */
export function useRouteContext({
  user,
  tasks,
  tasksSettled,
  refreshKey,
}: {
  user: User | null | undefined;
  tasks: BuilderTask[];
  tasksSettled: boolean;
  refreshKey: number;
}): RouteContext {
  const viewer = useMemo(() => workViewer(user), [user?.id, user?.role, user?.email, user?.full_name]);
  const builder = !!viewer.id && !viewer.candidate;

  const [runs, setRuns] = useState<VisibleRuns | null>(() => (builder ? { status: 'loading' } : null));
  useEffect(() => {
    if (!builder) {
      setRuns(null);
      return;
    }
    let live = true;
    setRuns({ status: 'loading' });
    fetchVisibleRuns().then(
      (list) => {
        if (live) setRuns(visibleRunsFrom(list));
      },
      (error: unknown) => {
        if (live) setRuns(visibleRunsFailure(error));
      },
    );
    return () => {
      live = false;
    };
  }, [builder, viewer.id, refreshKey]);
  const runsSettled = runs === null || runs.status !== 'loading';

  const [accounts, setAccounts] = useState<Map<string, DirectoryAccount>>(() => new Map());
  const [tried, setTried] = useState<ReadonlySet<string>>(() => new Set());
  // A refresh retries names that did not load (accounts already known stay cached).
  useEffect(() => {
    setTried(new Set());
  }, [refreshKey]);
  const listedRuns = runs?.status === 'ready' ? runs.runs : null;
  const pending = useMemo(
    () => (builder ? accountIdsOf(tasks, listedRuns ?? []).filter((id) => !tried.has(id) && !accounts.has(id)) : []),
    [builder, tasks, listedRuns, tried, accounts],
  );
  const pendingKey = pending.join(',');
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => {
    const ids = pendingRef.current;
    if (!builder || !tasksSettled || !runsSettled || !ids.length) return;
    let live = true;
    lookupAccounts(ids)
      .then((found) => {
        if (!live || !found.length) return;
        setAccounts((current) => {
          const next = new Map(current);
          for (const account of found) next.set(account.id, account);
          return next;
        });
      })
      .catch(() => undefined)
      .finally(() => {
        if (live) setTried((current) => new Set([...current, ...ids]));
      });
    return () => {
      live = false;
    };
  }, [builder, tasksSettled, runsSettled, pendingKey]);

  const ready = tasksSettled && runsSettled && (!builder || pending.length === 0);
  const routeOf = useCallback((task: BuilderTask) => routeOfTask(task, viewer, accounts, runs), [viewer, accounts, runs]);
  const nameOf = useCallback((accountId: string) => accountName(accounts, accountId), [accounts]);
  return { viewer, runs, accounts, ready, routeOf, nameOf };
}

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; message: string; error: unknown };

/**
 * Loads one record set for a page section and reloads it when `key` changes. A null loader means
 * the section does not apply to this viewer (null state).
 */
export function useLoaded<T>(load: (() => Promise<T>) | null, key: string): Loaded<T> | null {
  const [state, setState] = useState<Loaded<T> | null>(() => (load ? { status: 'loading' } : null));
  const loader = useRef(load);
  loader.current = load;
  const enabled = !!load;
  useEffect(() => {
    const run = loader.current;
    if (!run) {
      setState(null);
      return;
    }
    let live = true;
    setState({ status: 'loading' });
    run().then(
      (value) => {
        if (live) setState({ status: 'ready', value });
      },
      (error: unknown) => {
        if (live) setState({ status: 'error', message: error instanceof Error ? error.message : 'Request failed', error });
      },
    );
    return () => {
      live = false;
    };
  }, [enabled, key]);
  return state;
}
