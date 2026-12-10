/**
 * Account directory and task people (Phase A contract, 9 December 2026).
 * The server returns only these fields: never a password hash or other account data.
 */
export type AccountRole = 'builder' | 'candidate';

/** One account from GET /users/directory (active accounts) or /users/lookup (any account). */
export interface DirectoryAccount {
  id: string;
  email: string;
  /** The account's full name, or the local part of its email when no name is recorded. */
  display_name: string;
  role: AccountRole | string;
  active: boolean;
}

/** `role` filter of GET /users/directory. `candidate` and `all` need a query of 3+ characters. */
export type DirectoryRole = 'builder' | 'candidate' | 'all';

/** A person on a task (GET /tasks/{id}/people). Task responses carry only account IDs. */
export interface TaskPerson {
  id: string;
  email: string;
  display_name: string;
  role: AccountRole | string;
}

export interface TaskPeople {
  creator: TaskPerson | null;
  assignee: TaskPerson | null;
  mentor: TaskPerson | null;
}
