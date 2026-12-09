import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { tasksApi } from './services/tasks';
import { setApiBaseUrl } from './services/api';
import { TaskFields } from './components/tasks/TaskFields';
import { TaskCard, TasksPage, taskSearchText } from './pages/TasksPage';
import { inputOf, savedForm } from './pages/TaskDetailPage';
import {
  EXTERNAL_REF_HTML_PATTERN,
  EXTERNAL_REF_PATTERN,
  externalRefProblem,
  normalizeExternalRef,
  type BuilderTask,
  type Registry,
  type TaskInput,
} from './types/tasks';

const mockAuth = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockAuth() }));

const base = 'http://fixture.invalid/api/v1';
beforeEach(() => {
  setApiBaseUrl(base);
  mockAuth.mockReturnValue({ user: { id: 'builder', role: 'builder', full_name: 'Builder' } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});
const response = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  statusText: '',
  json: async () => data,
});
const text = (html: string) => html.replace(/<!-- -->/g, '');

const input = (overrides: Partial<TaskInput> = {}): TaskInput => ({
  title: 'Add a health check endpoint',
  description: 'Expose service status.',
  owner: 'Fixture owner',
  module_ids: ['m1'],
  due_date: null,
  ...overrides,
});
const task = (overrides: Partial<BuilderTask> = {}): BuilderTask => ({
  ...input(),
  id: 'task-1',
  creator_id: 'owner',
  assignee_id: null,
  mentor_id: 'mentor',
  status: 'draft',
  archived: false,
  revision: 3,
  plan: null,
  review_status: 'approved',
  active_generation_id: null,
  project_id: null,
  created_at: '2026-12-09T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
  ...overrides,
});
const registry = { registry_version: 'fixture', modules: [] } as unknown as Registry;
const fields = (value: TaskInput) =>
  renderToStaticMarkup(<TaskFields value={value} onChange={() => {}} registry={registry} />);

describe('SETU PMC / Niyantran task ID (F13)', () => {
  it('mirrors the server rule, including its HTML pattern form', () => {
    const accepted = ['PMC-2026/T-42#3', 'A', 'a.b_c:d/e#f-g', 'N'.repeat(80)];
    const refused = ['-lead', 'has space', 'semi;colon', '<x>', '`f`', 'line\nbreak'];
    // Browsers compile `pattern` as ^(?:pattern)$ with the v flag (older ones: u).
    const html = new RegExp(`^(?:${EXTERNAL_REF_HTML_PATTERN})$`, 'v');
    for (const value of accepted) {
      expect(externalRefProblem(value)).toBeNull();
      expect(EXTERNAL_REF_PATTERN.test(value) && html.test(value)).toBe(true);
    }
    for (const value of refused) {
      expect(externalRefProblem(value)).toMatch(/^Start with a letter or digit/);
      expect(html.test(value)).toBe(false);
    }
    expect(externalRefProblem('N'.repeat(81))).toBe('Use at most 80 characters.');
    expect(externalRefProblem('   ')).toBeNull();
    // Surrounding spaces are trimmed by the server, so the browser must not block them
    // (found in a real browser run), and spaces alone mean "no reference".
    for (const value of ['  PMC-1 ', '   ', 'x\t']) {
      expect(externalRefProblem(value)).toBeNull();
      expect(html.test(value)).toBe(true);
      expect(new RegExp(`^(?:${EXTERNAL_REF_HTML_PATTERN})$`, 'u').test(value)).toBe(true);
    }
    expect(normalizeExternalRef('  PMC-1 ')).toBe('PMC-1');
    expect(normalizeExternalRef('   ')).toBeNull();
    expect(normalizeExternalRef(undefined)).toBeNull();
  });

  it('is an optional labelled field with the server limits and a visible problem', () => {
    const html = text(fields(input({ external_ref: 'PMC-2026-042' })));
    expect(html).toContain('SETU PMC / Niyantran task ID (optional)');
    expect(html).toContain('value="PMC-2026-042"');
    expect(html).toContain('maxLength="80"');
    expect(html).toContain(`pattern="${EXTERNAL_REF_HTML_PATTERN}"`);
    expect(html).toContain('Builder records this ID and never creates or closes PMC tasks.');
    expect(html).toContain('each after you preview and confirm it');
    expect(html).not.toContain('aria-invalid');
    const invalid = text(fields(input({ external_ref: 'not valid' })));
    expect(invalid).toContain('aria-invalid="true"');
    expect(invalid).toContain('Start with a letter or digit, then use only letters, digits and . _ : / # -');
    // A brief from an older server has no reference: an empty field, not "undefined".
    expect(text(fields(input()))).toMatch(/SETU PMC \/ Niyantran task ID \(optional\)<input[^>]*value=""/);
  });

  it('sends a trimmed reference, null for blank, and nothing when the field is absent', async () => {
    const fetcher = vi.fn().mockResolvedValue(response(task()));
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.create(input({ external_ref: '  PMC-7  ' }));
    await tasksApi.update(task(), { ...input({ external_ref: '   ' }), status: 'draft', archived: false });
    await tasksApi.update(task(), { ...input(), status: 'draft', archived: false });
    const bodies = fetcher.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(bodies[0].external_ref).toBe('PMC-7');
    expect(bodies[1]).toMatchObject({ external_ref: null, expected_revision: 3 });
    // Omitted keeps the saved value on the server.
    expect('external_ref' in bodies[2]).toBe(false);
  });

  it('edits send the reference back only when the server returned one', () => {
    // An older server returns no field and rejects unknown ones: nothing is added.
    const legacy = task();
    expect('external_ref' in inputOf(legacy)).toBe(false);
    expect(inputOf(task({ external_ref: null })).external_ref).toBeNull();
    expect(inputOf(task({ external_ref: 'PMC-9' })).external_ref).toBe('PMC-9');
    // Unsaved-edit detection compares what the server would store.
    const saved = inputOf(task({ external_ref: 'PMC-9' }));
    expect(savedForm({ ...saved, external_ref: '  PMC-9 ' })).toBe(savedForm(saved));
    expect(savedForm({ ...inputOf(legacy), external_ref: '' })).toBe(savedForm(inputOf(legacy)));
    expect(savedForm({ ...saved, external_ref: 'PMC-10' })).not.toBe(savedForm(saved));
  });

  it('is shown on task cards and found by the list search', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <TaskCard task={task({ external_ref: 'NIY-12/3' })} />
        </StaticRouter>,
      ),
    );
    expect(html).toContain('SETU PMC / Niyantran task ID: <span class="font-mono');
    expect(html).toContain('NIY-12/3');
    expect(taskSearchText(task({ external_ref: 'NIY-12/3' }))).toContain('niy-12/3');
    const plain = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <TaskCard task={task()} />
      </StaticRouter>,
    );
    expect(plain).not.toContain('Niyantran');
  });
});

describe('Task list (F22, L5, L8)', () => {
  it('labels the two card badges as task status and plan review', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <TaskCard task={task({ status: 'in_progress', review_status: 'pending_review' })} />
        </StaticRouter>,
      ),
    );
    expect(html).toContain('>Status: in progress</span>');
    expect(html).toContain('>Plan: pending review</span>');
  });

  it('asks the server for the mentor review queue only when that filter is chosen', async () => {
    const fetcher = vi.fn().mockResolvedValue(response([]));
    vi.stubGlobal('fetch', fetcher);
    await tasksApi.list();
    await tasksApi.list(false, 50, true);
    expect(fetcher.mock.calls[0][0]).toBe(`${base}/tasks?archived=false&offset=0&limit=50`);
    expect(fetcher.mock.calls[1][0]).toBe(
      `${base}/tasks?archived=false&offset=50&limit=50&awaiting_review=true`,
    );
  });

  it('offers builders an "Awaiting my review" filter in a phone-friendly filter row', () => {
    const html = text(
      renderToStaticMarkup(
        <StaticRouter location="/tasks">
          <TasksPage />
        </StaticRouter>,
      ),
    );
    const group = html.slice(html.indexOf('aria-label="Task filters"'));
    // Two even columns on phones, one row from the small breakpoint.
    expect(html).toMatch(/role="group" aria-label="Task filters" data-testid="task-filters" class="grid grid-cols-2[^"]*sm:flex/);
    for (const label of ['Active', 'Archived', 'Awaiting my review', 'Refresh']) {
      expect(group).toContain(`>${label}</button>`);
    }
    expect(html).toMatch(/aria-pressed="true"[^>]*>Active<\/button>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Awaiting my review<\/button>/);
    // The three guide cards are hidden on phones.
    expect(html).toMatch(/data-testid="task-guide" class="hidden sm:grid/);
  });

  it('gives candidates no mentor review queue', () => {
    mockAuth.mockReturnValue({ user: { id: 'candidate', role: 'candidate' } });
    const html = renderToStaticMarkup(
      <StaticRouter location="/tasks">
        <TasksPage />
      </StaticRouter>,
    );
    expect(html).not.toContain('Awaiting my review');
    expect(html).toContain('>Archived</button>');
  });
});
