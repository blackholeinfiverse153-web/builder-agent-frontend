/**
 * The command framework (WS3 P1; Stage 1 contract 2.16 and 2.19 E6–E10). The backend registry
 * (`app/agent/commands/*.md`, mounted at /api/v1/agent) is the source of truth: the browser lists
 * what the server returns, runs only `ui` handlers itself (/help) and sends every other command to
 * POST /agent/commands/invoke, whose answer is authoritative. A command whose workstream has not
 * shipped is listed as unavailable with its reason ("needs WS<n>"); it is never hidden or faked.
 */

export type CommandContextKind = 'global' | 'task' | 'run' | 'project' | 'session';
export interface CommandContextRef {
  kind: CommandContextKind;
  id: string | null;
}
export interface UnavailableReason {
  code: string;
  workstream?: string;
  text: string;
}
export interface CommandButton {
  label: string;
  placements: string[];
}
export interface CommandInfo {
  name: string;
  description: string;
  argument_hint: string;
  owner_ws: string;
  scope: CommandContextKind;
  handler: 'ui' | 'server' | 'session';
  busy: 'immediate' | 'queue' | 'interrupt';
  side_effects: 'none' | 'builder_records' | 'external_write' | 'report';
  button: CommandButton | null;
  prompt_max: number;
  permission_summary: string;
  available: boolean;
  unavailable_reasons: UnavailableReason[];
  command_sha256: string;
}
/** GET /agent/commands?context= (E6). */
export interface CommandList {
  registry_sha256: string;
  context: CommandContextRef;
  commands: CommandInfo[];
}
/** Body of POST /agent/commands/invoke (E7); sent with an Idempotency-Key. */
export interface InvokeRequest {
  command: string;
  prompt?: string;
  context: CommandContextRef;
}
export type CommandOpen = { kind: 'aim_preview'; task_ids: string[] } | { kind: 'route'; to: string };
/** The 202 answer of POST /agent/commands/invoke (E7). */
export interface InvokeResponse {
  invocation_id: string;
  command: string;
  status: 'queued' | 'running' | 'waiting_input' | 'completed' | 'failed' | 'refused' | 'cancelled';
  replayed: boolean;
  queue_position: number | null;
  session_id: string | null;
  interrupt_id: string | null;
  result: { kind: string; id: string } | null;
  open: CommandOpen | null;
  /** The E12 body for /start, the E13 body for /stop. */
  data: unknown;
}
/** GET /agent/commands/invocations/{id} (E8); only the invoking user can read it. */
export interface CommandInvocation {
  id: string;
  command: string;
  status: InvokeResponse['status'];
  context: CommandContextRef;
  prompt: string | null;
  prompt_sha256: string;
  result: { kind: string; id: string } | null;
  error_code: string | null;
  created_at: string;
  finished_at: string | null;
}
/** The parser's result (contract 2.16.4): a command only at the very start of the raw input. */
export type ParsedInput =
  | { kind: 'text'; text: string }
  | { kind: 'command'; name: string; prompt: string; args: string[] }
  | { kind: 'unknown'; name: string };
