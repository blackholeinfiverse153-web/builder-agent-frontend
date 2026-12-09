import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { TaskRecords, recordAuthor } from './components/tasks/TaskRecords';
import { AgentOverview, EventList, VersionActionBar } from './pages/BuilderStudioPage';
import { enrolledReviewerLabel, reviewerName } from './pages/CodingPage';
import { accountLabel, studioAccountIds, versionActions } from './services/agents';
import { personLabel } from './services/users';
import { peopleNames } from './pages/TaskDetailPage';
import type { AgentDetail, AgentEvent, AgentVersion } from './types/agents';
import type { TaskRecord } from './types/tasks';

vi.mock('./context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'viewer', role: 'builder' }, logout: vi.fn() }) }));

const text = (html: string) => html.replace(/<!-- -->/g, '');
const ME = 'viewer-0000-0000-0000-000000000001';
const MENTOR = 'mentor-1111-2222-3333-444444444444';
const SUPERVISOR = 'supervis-1111-2222-3333-444444444444';
const UNKNOWN = 'unknown0-1111-2222-3333-444444444444';
const accounts = [
  { id: MENTOR, email: 'mentor@example.com', display_name: 'Mira Mentor' },
  { id: SUPERVISOR, email: 'lead@example.com', display_name: 'Lena Lead' },
];
const names = new Map(accounts.map((account) => [account.id, personLabel(account)]));
const nameOf = (id: string) => names.get(id) ?? null;

describe('Evidence and mentoring record authors', () => {
  const record = (author: string, title: string): TaskRecord =>
    ({
      id: `rec-${title}`,
      task_id: 'task-1',
      author_id: author,
      kind: 'mentor_comment',
      revision: 1,
      review_status: 'unreviewed',
      created_at: '2026-12-09T08:00:00Z',
      updated_at: '2026-12-09T08:00:00Z',
      data: { kind: 'mentor_comment', title, comment: 'Looks right.' },
    }) as TaskRecord;

  it('reads "You", then "Name <email>", then the short account ID', () => {
    expect(recordAuthor(ME, ME, nameOf)).toBe('You');
    expect(recordAuthor(MENTOR, ME, nameOf)).toBe('Mira Mentor <mentor@example.com>');
    expect(recordAuthor(UNKNOWN, ME, nameOf)).toBe('Account unknown0');
    expect(recordAuthor(MENTOR, ME)).toBe('Account mentor-1');
  });

  it('shows record authors by name on the Evidence & mentoring tab', () => {
    const html = text(
      renderToStaticMarkup(
        <TaskRecords
          records={[record(MENTOR, 'From the mentor'), record(UNKNOWN, 'From someone else'), record(ME, 'Mine')]}
          userId={ME}
          nameOf={nameOf}
          canReview={false}
          disabled={false}
          onSave={async () => true}
          onReview={async () => true}
        />,
      ),
    );
    // A label/value fact, not a middle-dot meta string.
    const author = (name: string) => new RegExp(`<dt[^>]*>Recorded by</dt><dd[^>]*>${name}</dd>`);
    expect(html).toMatch(author('Mira Mentor &lt;mentor@example.com&gt;'));
    expect(html).toMatch(author('Account unknown0'));
    expect(html).toMatch(author('You'));
    expect(html).not.toContain(' · ');
    expect(html).not.toContain('Account mentor-1');
  });

  it('names task people and looked-up accounts through the TaskDetail resolver', () => {
    const resolve = peopleNames(
      { creator: { id: ME, email: 'me@example.com', display_name: 'Me', role: 'builder' }, assignee: null, mentor: null },
      [{ id: MENTOR, email: 'mentor@example.com', display_name: 'Mira Mentor' }],
    );
    expect(recordAuthor(MENTOR, 'someone-else', resolve)).toBe('Mira Mentor <mentor@example.com>');
    expect(recordAuthor(ME, 'someone-else', resolve)).toBe('Me <me@example.com>');
  });
});

describe('Builder Studio account names', () => {
  const version = (overrides: Partial<AgentVersion> = {}): AgentVersion => ({
    id: 'ver-1',
    agent_id: 'agent-1',
    version_no: 1,
    status: 'approved',
    instruction_text: 'Instruction',
    instruction_sha256: 'a'.repeat(64),
    model_profile_ids: ['gemini-dev'],
    operations: ['read'],
    repository_ids: ['demo-repo'],
    test_evidence: null,
    created_by: MENTOR,
    approved_by: SUPERVISOR,
    approved_at: '2026-12-09T09:00:00Z',
    activated_by: null,
    activated_at: null,
    revision: 2,
    created_at: '2026-12-09T08:00:00Z',
    updated_at: '2026-12-09T09:00:00Z',
    ...overrides,
  });
  const agent = (versions: AgentVersion[]): AgentDetail => ({
    id: 'agent-1',
    slug: 'python-maintenance',
    name: 'Python maintenance',
    role: 'software_engineering',
    description: null,
    supervisor_id: SUPERVISOR,
    created_by: ME,
    revision: 1,
    registry_status: 'not_registry_approved',
    created_at: '2026-12-09T08:00:00Z',
    updated_at: '2026-12-09T08:00:00Z',
    active_version: null,
    latest_version: null,
    versions,
  });
  const events: AgentEvent[] = [
    { id: 'e2', agent_id: 'agent-1', version_id: 'ver-1', actor_id: SUPERVISOR, action: 'version_approved', data: null, created_at: '2026-12-09T09:00:00Z' },
    { id: 'e1', agent_id: 'agent-1', version_id: null, actor_id: UNKNOWN, action: 'agent_created', data: null, created_at: '2026-12-09T08:00:00Z' },
  ];

  it('labels accounts by name when known and keeps the short ID otherwise', () => {
    expect(accountLabel(SUPERVISOR, ME, nameOf)).toBe('Lena Lead <lead@example.com>');
    expect(accountLabel(UNKNOWN, ME, nameOf)).toBe('Account unknown0…');
    expect(accountLabel(ME, ME, nameOf)).toBe('You');
    expect(accountLabel(null, ME, nameOf)).toBe('Not assigned');
    expect(accountLabel(SUPERVISOR, ME)).toBe('Account supervis…');
  });

  it('collects every account a Studio view names, once, without the viewer', () => {
    const detail = agent([version(), version({ id: 'ver-2', version_no: 2, created_by: ME, approved_by: null, activated_by: MENTOR })]);
    expect(studioAccountIds(detail, events, ME)).toEqual([MENTOR, SUPERVISOR, UNKNOWN].sort());
    expect(studioAccountIds(null, null, ME)).toEqual([]);
  });

  it('shows names in the overview, the versions table, the action bar and the events', () => {
    const detail = agent([version()]);
    const overview = text(
      renderToStaticMarkup(
        <AgentOverview agent={detail} userId={ME} busy={false} onSaveDetails={async () => true} onSelectVersion={() => {}} nameOf={nameOf} />,
      ),
    );
    expect(overview).toContain('Lena Lead &lt;lead@example.com&gt;'); // supervisor and approver
    expect(overview).toContain('Mira Mentor &lt;mentor@example.com&gt;'); // version author
    expect(overview).toContain('>You<'); // created by the viewer
    const bar = text(
      renderToStaticMarkup(
        <VersionActionBar
          agent={detail}
          version={detail.versions[0]}
          userId={ME}
          busy=""
          editorDirty={false}
          note=""
          onNote={() => {}}
          onAction={() => {}}
          nameOf={nameOf}
        />,
      ),
    );
    expect(bar).toContain('authored by Mira Mentor &lt;mentor@example.com&gt;');
    expect(bar).toContain('Only the supervisor (Lena Lead &lt;lead@example.com&gt;) can activate v1.');
    expect(versionActions(detail, detail.versions[0], ME, events).notes[0]).toBe('Only the supervisor (Account supervis…) can activate v1.');
    const list = text(renderToStaticMarkup(<EventList events={events} error="" versions={detail.versions} userId={ME} nameOf={nameOf} />));
    expect(list).toContain('</span> (v1) by Lena Lead &lt;lead@example.com&gt;, ');
    expect(list).not.toContain(' · ');
    expect(list).toContain('Account unknown0…');
  });
});

describe('Coding page: who recorded a run review', () => {
  const repository = {
    reviewers: [
      { id: MENTOR, email: 'mentor@example.com', display_name: 'Mira Mentor', available: true },
      { id: SUPERVISOR, email: '', display_name: null, available: false, unavailable_reason: 'unknown_account' },
    ],
  };

  it('names the reviewer from the enrolled reviewers, then the account lookup, else the account ID', () => {
    const enrolled = enrolledReviewerLabel(repository, MENTOR);
    expect(enrolled).toBe('Mira Mentor <mentor@example.com>');
    // No email from the server, or no capabilities yet: the lookup decides.
    expect(enrolledReviewerLabel(repository, SUPERVISOR)).toBeNull();
    expect(enrolledReviewerLabel(undefined, MENTOR)).toBeNull();
    expect(reviewerName(MENTOR, enrolled, undefined, ME)).toBe('Mira Mentor <mentor@example.com>');
    expect(reviewerName(MENTOR, enrolled, undefined, MENTOR)).toBe('Mira Mentor <mentor@example.com> (you)');
    expect(reviewerName(SUPERVISOR, null, 'Lena Lead <lead@example.com>', ME)).toBe('Lena Lead <lead@example.com>');
    expect(reviewerName(UNKNOWN, null, undefined, ME)).toBe(`account ${UNKNOWN}`);
  });
});

describe('Docs match the record-author behaviour', () => {
  it('FOUNDATION_WORKFLOW.md says evidence records name their author', () => {
    const doc = readFileSync(new URL('../docs/FOUNDATION_WORKFLOW.md', import.meta.url), 'utf8');
    expect(doc).not.toContain('Evidence records still show short account IDs.');
    expect(doc).toContain('Evidence and mentoring records name their author');
    // The behaviour the sentence describes.
    expect(recordAuthor(MENTOR, ME, nameOf)).toBe('Mira Mentor <mentor@example.com>');
    expect(recordAuthor(UNKNOWN, ME, nameOf)).toBe('Account unknown0');
  });
});
