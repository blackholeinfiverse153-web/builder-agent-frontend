/**
 * Busy, error and retry messages of the Coding page, scoped so that one run's
 * state is never shown on another run. Page-level messages (loading, selecting,
 * the intake form and the feedback dataset) use PAGE_KEY; run actions and the
 * evidence export are keyed by the id of the run they were started on.
 */
export type Scope = 'load' | 'select' | 'intake' | 'step' | 'review' | 'revise' | 'cancel' | 'export' | 'dataset';
export interface Busy { scope: Scope; label: string; polls?: boolean }
type Messages = Record<string, Partial<Record<Scope, string>>>;
export interface ActionState {
  /** In-flight run action (or intake) per key; a newer action on the same key replaces it. */
  busy: Record<string, Busy>;
  /** In-flight local download per key, tracked apart so neither clears the other. */
  exporting: Record<string, Busy>;
  errors: Messages;
  notices: Messages;
}

export const PAGE_KEY = '';
const RUN_SCOPES: readonly Scope[] = ['step', 'review', 'revise', 'cancel', 'export'];
/** Messages a new action on the same key replaces. */
const ACTION_SCOPES: readonly Scope[] = ['intake', 'step', 'review', 'revise', 'cancel'];

export const initialActions = (): ActionState => ({ busy: {}, exporting: {}, errors: {}, notices: {} });

/** The key a scope's messages live under: the run id for run scopes, otherwise the page. */
export const scopeKey = (scope: Scope, runId?: string | null) => (RUN_SCOPES.includes(scope) && runId ? runId : PAGE_KEY);

const put = (messages: Messages, key: string, scope: Scope, text: string): Messages => ({ ...messages, [key]: { ...messages[key], [scope]: text } });
const omit = <T>(record: Record<string, T>, key: string) => {
  const next = { ...record };
  delete next[key];
  return next;
};

export function setMessage(state: ActionState, key: string, scope: Scope, error = '', notice = ''): ActionState {
  return { ...state, errors: put(state.errors, key, scope, error), notices: put(state.notices, key, scope, notice) };
}

/** Marks an action busy on its key and clears that key's earlier action messages (other runs keep theirs). */
export function startAction(state: ActionState, key: string, busy: Busy): ActionState {
  let next: ActionState = { ...state, busy: { ...state.busy, [key]: busy } };
  for (const scope of ACTION_SCOPES) next = setMessage(next, key, scope);
  return next;
}
export const relabelAction = (state: ActionState, key: string, busy: Busy): ActionState => ({ ...state, busy: { ...state.busy, [key]: busy } });
export const finishAction = (state: ActionState, key: string): ActionState => ({ ...state, busy: omit(state.busy, key) });

export const startExport = (state: ActionState, key: string, busy: Busy): ActionState =>
  setMessage({ ...state, exporting: { ...state.exporting, [key]: busy } }, key, busy.scope);
export const finishExport = (state: ActionState, key: string, scope: Scope): ActionState =>
  state.exporting[key]?.scope === scope ? { ...state, exporting: omit(state.exporting, key) } : state;

/** What to show beside one control: only the given key's busy label, error and notice. */
export function feedbackFor(state: ActionState, key: string, scope: Scope): { busy?: string; error?: string; notice?: string } {
  const running = state.busy[key]?.scope === scope ? state.busy[key] : state.exporting[key]?.scope === scope ? state.exporting[key] : undefined;
  return { busy: running?.label, error: state.errors[key]?.[scope] || undefined, notice: state.notices[key]?.[scope] || undefined };
}
