/** In-app notifications (Phase A contract, 9 December 2026). Each account reads only its own. */
export const NOTIFICATION_KINDS = [
  'task_assigned',
  'mentor_assigned',
  'plan_review_requested',
  'plan_reviewed',
  'coding_review_requested',
  'coding_reviewed',
  'studio_supervisor_named',
  'studio_approval_needed',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Email delivery state of a notification, recorded by the server. */
export type NotificationEmailStatus = 'none' | 'queued' | 'sent' | 'failed' | 'skipped';

export interface AppNotification {
  id: string;
  /** One of NOTIFICATION_KINDS; a newer server may send others, shown generically. */
  kind: NotificationKind | string;
  title: string;
  body?: string | null;
  /** Relative app path such as /tasks/<id>, /coding?run=<id> or /studio. */
  link?: string | null;
  ref_type?: string | null;
  ref_id?: string | null;
  created_at: string;
  read_at: string | null;
  email_status?: NotificationEmailStatus | string;
}

export interface UnreadCount {
  count: number;
}

/** Server-side email delivery chosen by the operator: off, file (local outbox) or smtp. */
export type EmailMode = 'off' | 'file' | 'smtp';

export interface NotificationPreferences {
  email_notifications: boolean;
  email_mode: EmailMode | string;
}
