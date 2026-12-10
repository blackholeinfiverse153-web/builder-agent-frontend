import { useEffect, useState } from 'react';
import { ApiError } from '../../services/api';
import { commandFailure, commandsApi, contextKey } from '../../services/commands';
import type { CommandContextRef, CommandList } from '../../types/commands';

export type CommandListState =
  | { status: 'loading' }
  | { status: 'ready'; list: CommandList }
  /** `missing`: this Builder server has no command routes (an older backend answers 404). */
  | { status: 'error'; message: string; missing: boolean };

export const LOADING_REASON = 'Checking whether this command is available…';
export const MISSING_REASON = 'This Builder server does not list commands yet (it needs the Stage 1 backend).';

/** The failure of GET /agent/commands as a list state. */
export function listFailure(error: unknown): CommandListState {
  const missing = error instanceof ApiError && error.status === 404 && !commandFailure(error).code;
  return {
    status: 'error',
    missing,
    message: missing ? MISSING_REASON : `Commands could not load: ${commandFailure(error).text}`,
  };
}

const LOADING: CommandListState = { status: 'loading' };

/**
 * The registry as the server lists it for a context, shared (cached 30 s) by the controls of a page.
 * A new `refreshKey` reloads it past the cache and keeps the last answer for the same context on
 * screen meanwhile. `enabled` false (for example a candidate's export buttons) makes no request.
 */
export function useCommandList(context: CommandContextRef | null, enabled = true, refreshKey = 0): CommandListState {
  const key = contextKey(context);
  const [state, setState] = useState<{ key: string; value: CommandListState }>({ key, value: LOADING });
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setState((current) => (current.key === key && current.value.status === 'ready' ? current : { key, value: LOADING }));
    commandsApi.cachedList(context, { refresh: refreshKey > 0 }).then(
      (list) => {
        if (live) setState({ key, value: { status: 'ready', list } });
      },
      (error: unknown) => {
        if (live) setState({ key, value: listFailure(error) });
      },
    );
    return () => {
      live = false;
    };
    // The context is identified by its key; a new object for the same context is not a change.
  }, [key, enabled, refreshKey]);
  return state.key === key ? state.value : LOADING;
}
