import { apiRequest } from './api';
import type { DirectoryAccount, DirectoryRole, TaskPeople } from '../types/users';

/** Server limits of GET /users/directory and /users/lookup. */
export const DIRECTORY_LIMIT_DEFAULT = 25;
export const DIRECTORY_LIMIT_MAX = 50;
export const LOOKUP_IDS_MAX = 50;
/** Candidate accounts are searched only with a query of at least this many characters. */
export const CANDIDATE_QUERY_MIN = 3;
/** Longest query the directory accepts. */
export const DIRECTORY_QUERY_MAX = 100;

export interface DirectoryQuery {
  role?: DirectoryRole;
  q?: string;
  limit?: number;
  signal?: AbortSignal;
}

export const usersApi = {
  /** Active accounts ordered by email. Builder accounts only; candidates get 403. */
  directory: ({ role = 'builder', q = '', limit = DIRECTORY_LIMIT_DEFAULT, signal }: DirectoryQuery = {}) => {
    const params = new URLSearchParams({ role });
    const query = q.trim().slice(0, DIRECTORY_QUERY_MAX);
    if (query) params.set('q', query);
    params.set('limit', String(Math.min(Math.max(Math.trunc(limit) || 1, 1), DIRECTORY_LIMIT_MAX)));
    return apiRequest<DirectoryAccount[]>(`/users/directory?${params}`, { signal });
  },
  /** Accounts by ID, including inactive ones (at most 50 IDs; duplicates and blanks are dropped). */
  lookup: (ids: (string | null | undefined)[], signal?: AbortSignal): Promise<DirectoryAccount[]> => {
    const unique = [...new Set(ids.filter((id): id is string => !!id))].slice(0, LOOKUP_IDS_MAX);
    if (!unique.length) return Promise.resolve([]);
    return apiRequest<DirectoryAccount[]>(
      `/users/lookup?${new URLSearchParams({ ids: unique.join(',') })}`,
      { signal },
    );
  },
  /** Creator, assignee and mentor of a task, with the same visibility as the task itself. */
  taskPeople: (taskId: string) =>
    apiRequest<TaskPeople>(`/tasks/${encodeURIComponent(taskId)}/people`),
};

/**
 * Builders for any query; once the query has 3+ characters also candidate accounts
 * (role=all, at most 10 candidates). Used where a candidate may be chosen (task assignee).
 */
export const searchBuildersAndCandidates = (query: string, signal?: AbortSignal) =>
  usersApi.directory({
    role: query.trim().length >= CANDIDATE_QUERY_MIN ? 'all' : 'builder',
    q: query,
    signal,
  });

/** Builder accounts only (mentors, supervisors). */
export const searchBuilders = (query: string, signal?: AbortSignal) =>
  usersApi.directory({ role: 'builder', q: query, signal });

interface PersonLike {
  id?: string | null;
  email?: string | null;
  display_name?: string | null;
}

/** The recorded name, or the local part of the email when the account has no name. */
export function personName(person: PersonLike): string {
  const name = person.display_name?.trim();
  if (name) return name;
  const email = person.email?.trim() ?? '';
  const at = email.indexOf('@');
  return at > 0 ? email.slice(0, at) : email;
}

/**
 * How people are shown: "Name <email>". Without an email (an account the server could not
 * describe) the short account ID is shown; with no person at all, `fallback`.
 */
export function personLabel(person: PersonLike | null | undefined, fallback = 'Not assigned'): string {
  if (!person) return fallback;
  const email = person.email?.trim();
  if (email) {
    const name = personName(person);
    return name && name.toLowerCase() !== email.toLowerCase() ? `${name} <${email}>` : email;
  }
  return person.id ? `Account ${person.id.slice(0, 8)}` : fallback;
}

/** Emails compare case-insensitively (the server stores them lower-cased). */
export const sameEmail = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
