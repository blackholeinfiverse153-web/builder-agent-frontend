import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { ApiError, setApiBaseUrl } from './services/api';
import {
  CONFLICT_MESSAGE,
  MAX_DIFF_CELLS,
  STUDIO_LABEL,
  actionRequest,
  agentsApi,
  applyAgentResult,
  isConflict,
  lineDiff,
  precheckVersion,
  previousVersionOf,
  slugify,
  studioErrorText,
  validateAgentInput,
  versionActions,
  versionAuthors,
  versionChanges,
  versionFormOf,
} from './services/agents';
import {
  AgentList,
  AgentWorkspace,
  BuilderStudioPage,
  CreateAgentForm,
  EventList,
  InstructionDiff,
  StudioBanner,
  StudioMessages,
  TestEvidencePanel,
  VersionActionBar,
  VersionEditor,
  type StudioTab,
} from './pages/BuilderStudioPage';
import { Button } from './components/common/Button';
import { Sidebar } from './components/layout/Sidebar';
import { AppShell } from './components/layout/AppShell';
import type {
  AgentDetail,
  AgentEvent,
  AgentSummary,
  AgentTestEvidence,
  AgentVersion,
  AgentVersionAction,
} from './types/agents';
import type { CodingCapabilities } from './types/coding';

const mockUseAuth = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockUseAuth() }));
vi.mock('./hooks/useHealth', () => ({
  useHealth: () => ({ health: null, loading: true, error: null }),
}));

const BASE = 'http://studio.test/api/v1';
const AUTHOR = 'author-account-0001';
const REVIEWER = 'reviewer-account-0002';
const SUPERVISOR = 'supervisor-account-0003';
const SAFE_INSTRUCTION = 'Return only JSON matching the schema.\nOnly change exact permitted write_paths.';

function makeVersion(overrides: Partial<AgentVersion> = {}): AgentVersion {
  return {
    id: 'ver-1',
    agent_id: 'agent-1',
    version_no: 1,
    status: 'draft',
    instruction_text: SAFE_INSTRUCTION,
    instruction_sha256: 'a'.repeat(64),
    model_profile_ids: ['gemini-dev'],
    operations: ['read', 'propose'],
    repository_ids: ['demo-repo'],
    test_evidence: null,
    created_by: AUTHOR,
    approved_by: null,
    approved_at: null,
    activated_by: null,
    activated_at: null,
    revision: 1,
    created_at: '2026-12-09T08:00:00Z',
    updated_at: '2026-12-09T08:00:00Z',
    ...overrides,
  };
}

function makeAgent(versions: AgentVersion[], overrides: Partial<AgentDetail> = {}): AgentDetail {
  return {
    id: 'agent-1',
    slug: 'python-maintenance',
    name: 'Python maintenance',
    role: 'software_engineering',
    description: 'Keeps the synthetic fixture green.',
    supervisor_id: null,
    created_by: AUTHOR,
    revision: 1,
    registry_status: 'not_registry_approved',
    created_at: '2026-12-09T08:00:00Z',
    updated_at: '2026-12-09T08:00:00Z',
    active_version: null,
    latest_version: versions[0]
      ? { id: versions[0].id, version_no: versions[0].version_no, status: versions[0].status }
      : null,
    versions,
    ...overrides,
  };
}

const evidence = (result: AgentTestEvidence['result']): AgentTestEvidence => ({
  schema_version: 'agent-test/0.1',
  checked_at: '2026-12-09T09:00:00Z',
  checks: [
    { id: 'instruction.safety_clauses', outcome: 'passed', detail: 'Both mandatory clauses present.' },
    {
      id: 'manifest.model_profiles',
      outcome: result === 'passed' ? 'passed' : result,
      detail: 'Model profile gemini-dev checked against the runtime manifest.',
    },
  ],
  live_model_check: 'not_run',
  result,
});

const capabilities = {
  contract_version: 'coding-runtime/0.1-proposed',
  mode: 'manual_test',
  enabled: true,
  repositories: [
    {
      id: 'demo-repo',
      name: 'Demo repository',
      commit: 'abc123',
      read_paths: [],
      write_paths: [],
      reviewer_ids: [REVIEWER],
      can_create: true,
      allow_external_context: false,
      commands: [],
    },
  ],
  models: [
    { id: 'gemini-dev', provider: 'gemini', model: 'fixture-model', version: 'declared', configured: true },
    { id: 'groq-dev', provider: 'groq', model: 'other-model', version: 'declared', configured: false },
    { id: 'uniguru-local', provider: 'uniguru', model: 'gguf', version: 'declared', configured: true, native_inference_verified: false },
  ],
  toolchains: [],
  integration_status: [],
  blockers: [],
  real_world_execution: false,
} as CodingCapabilities;

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function stubFetch(...responses: Response[]) {
  const fetcher = vi.fn();
  for (const response of responses) fetcher.mockResolvedValueOnce(response);
  fetcher.mockImplementation(() => Promise.resolve(jsonResponse({})));
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

function requestOf(fetcher: ReturnType<typeof vi.fn>, index: number) {
  const [url, options] = fetcher.mock.calls[index];
  return {
    url: String(url),
    method: options?.method ?? 'GET',
    body: options?.body ? JSON.parse(options.body) : undefined,
  };
}

/** Button elements in a rendered tree (for components without hooks). */
function findButtons(node: ReactNode): ReactElement<{ children?: ReactNode; disabled?: boolean; onClick?: () => void }>[] {
  const found: ReactElement<{ children?: ReactNode; disabled?: boolean; onClick?: () => void }>[] = [];
  const visit = (value: ReactNode) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!isValidElement(value)) return;
    const element = value as ReactElement<{ children?: ReactNode; disabled?: boolean; onClick?: () => void }>;
    if (element.type === Button) found.push(element);
    visit(element.props.children);
  };
  visit(node);
  return found;
}
const buttonLabels = (node: ReactNode) => findButtons(node).map((button) => String(button.props.children));
const findButton = (node: ReactNode, label: string) => {
  const button = findButtons(node).find((item) => item.props.children === label);
  if (!button) throw new Error(`Button not rendered: ${label}`);
  return button;
};

function actionBar(agent: AgentDetail, version: AgentVersion, userId: string, note = '', onAction = vi.fn()) {
  return VersionActionBar({
    agent,
    version,
    userId,
    busy: '',
    editorDirty: false,
    note,
    onNote: vi.fn(),
    onAction: onAction as (action: AgentVersionAction) => void,
  });
}

beforeEach(() => {
  setApiBaseUrl(BASE);
  mockUseAuth.mockReturnValue({
    user: { id: AUTHOR, email: 'author@example.com', is_active: true, role: 'builder', created_at: '2026-12-09T00:00:00Z' },
    logout: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  setApiBaseUrl('');
});

describe('Builder Studio API client', () => {
  it('lists and loads agents, events and exports from the contract endpoints', async () => {
    const summary = makeAgent([]) as AgentSummary;
    const fetcher = stubFetch(jsonResponse([summary]), jsonResponse(makeAgent([makeVersion()])));
    expect(await agentsApi.list()).toEqual([summary]);
    expect((await agentsApi.get('agent/1')).versions).toHaveLength(1);
    await agentsApi.events('agent-1');
    await agentsApi.exportPacket('agent-1');
    expect([0, 1, 2, 3].map((index) => requestOf(fetcher, index))).toEqual([
      { url: `${BASE}/agents`, method: 'GET', body: undefined },
      { url: `${BASE}/agents/agent%2F1`, method: 'GET', body: undefined },
      { url: `${BASE}/agents/agent-1/events`, method: 'GET', body: undefined },
      { url: `${BASE}/agents/agent-1/export`, method: 'GET', body: undefined },
    ]);
  });

  it('creates an agent with only the contract fields and receives draft v1', async () => {
    const fetcher = stubFetch(jsonResponse(makeAgent([makeVersion()]), 201));
    const created = await agentsApi.create({
      slug: 'python-maintenance',
      name: 'Python maintenance',
      role: 'qa',
      supervisor_id: SUPERVISOR,
    });
    expect(created.versions[0]).toMatchObject({ version_no: 1, status: 'draft' });
    expect(requestOf(fetcher, 0)).toEqual({
      url: `${BASE}/agents`,
      method: 'POST',
      body: { slug: 'python-maintenance', name: 'Python maintenance', role: 'qa', supervisor_id: SUPERVISOR },
    });
  });

  it('sends expected_revision on every change to an existing agent or version', async () => {
    const fetcher = stubFetch();
    const agent = makeAgent([], { revision: 3 });
    const version = makeVersion({ id: 'ver/2', revision: 5 });
    await agentsApi.update(agent, { name: 'Renamed', supervisor_id: null });
    await agentsApi.updateVersion(version, { instruction_text: 'Edited' });
    await agentsApi.updateVersion(version, { repository_ids: ['demo-repo'] }, 4);
    await agentsApi.test(version);
    await agentsApi.approve(version, 'Reviewed instruction and grants');
    await agentsApi.activate(version);
    await agentsApi.suspend(version, 'Incident response');
    await agentsApi.retire(version, 'Superseded');
    const versionUrl = `${BASE}/agents/agent-1/versions/ver%2F2`;
    expect(fetcher.mock.calls.map((_, index) => requestOf(fetcher, index))).toEqual([
      { url: `${BASE}/agents/agent-1`, method: 'PATCH', body: { name: 'Renamed', supervisor_id: null, expected_revision: 3 } },
      { url: versionUrl, method: 'PATCH', body: { instruction_text: 'Edited', expected_revision: 5 } },
      { url: versionUrl, method: 'PATCH', body: { repository_ids: ['demo-repo'], expected_revision: 4 } },
      { url: `${versionUrl}/test`, method: 'POST', body: { expected_revision: 5 } },
      { url: `${versionUrl}/approve`, method: 'POST', body: { expected_revision: 5, note: 'Reviewed instruction and grants' } },
      { url: `${versionUrl}/activate`, method: 'POST', body: { expected_revision: 5 } },
      { url: `${versionUrl}/suspend`, method: 'POST', body: { expected_revision: 5, reason: 'Incident response' } },
      { url: `${versionUrl}/retire`, method: 'POST', body: { expected_revision: 5, reason: 'Superseded' } },
    ]);
  });

  it('creates a new draft with the contract body only (from_version_id)', async () => {
    const fetcher = stubFetch();
    await agentsApi.newDraft({ id: 'agent-1' }, { id: 'ver-2' });
    await agentsApi.newDraft({ id: 'agent-1' });
    expect(requestOf(fetcher, 0)).toEqual({ url: `${BASE}/agents/agent-1/versions`, method: 'POST', body: { from_version_id: 'ver-2' } });
    expect(requestOf(fetcher, 1).body).toEqual({});
  });

  it('maps every lifecycle button to its endpoint with a trimmed note', async () => {
    const fetcher = stubFetch();
    const version = makeVersion({ id: 'ver-2', revision: 7 });
    const actions: AgentVersionAction[] = ['test', 'approve', 'activate', 'suspend', 'retire', 'new_draft'];
    for (const action of actions) await actionRequest(action, version, '  Checked evidence  ')();
    expect(actions.map((_, index) => requestOf(fetcher, index))).toEqual([
      { url: `${BASE}/agents/agent-1/versions/ver-2/test`, method: 'POST', body: { expected_revision: 7 } },
      { url: `${BASE}/agents/agent-1/versions/ver-2/approve`, method: 'POST', body: { expected_revision: 7, note: 'Checked evidence' } },
      { url: `${BASE}/agents/agent-1/versions/ver-2/activate`, method: 'POST', body: { expected_revision: 7 } },
      { url: `${BASE}/agents/agent-1/versions/ver-2/suspend`, method: 'POST', body: { expected_revision: 7, reason: 'Checked evidence' } },
      { url: `${BASE}/agents/agent-1/versions/ver-2/retire`, method: 'POST', body: { expected_revision: 7, reason: 'Checked evidence' } },
      { url: `${BASE}/agents/agent-1/versions`, method: 'POST', body: { from_version_id: 'ver-2' } },
    ]);
  });
});

describe('Conflict, permission and uncertain outcomes', () => {
  it('turns a 409 into a reload prompt that keeps the server reason', async () => {
    stubFetch(jsonResponse({ detail: 'Agent version changed. Reload before acting.' }, 409));
    const error = await agentsApi.activate(makeVersion()).catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
    expect(isConflict(error)).toBe(true);
    expect(studioErrorText(error)).toBe(
      'This changed elsewhere — reload. Server reported: Agent version changed. Reload before acting.',
    );
    expect(studioErrorText(new ApiError(409, 'Conflict', null))).toBe(`${CONFLICT_MESSAGE}.`);
    // A taken slug on create is not a stale edit, so the server reason is shown as-is.
    expect(studioErrorText(new ApiError(409, 'Slug already exists', { detail: 'Slug already exists' }), false)).toBe(
      'Slug already exists',
    );
  });

  it('shows permission refusals verbatim and network failures as uncertain', async () => {
    const forbidden = new ApiError(403, 'A different person must approve this version', {
      detail: 'A different person must approve this version',
    });
    expect(isConflict(forbidden)).toBe(false);
    expect(studioErrorText(forbidden)).toBe('A different person must approve this version');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const lost = await agentsApi.test(makeVersion()).catch((failure: unknown) => failure);
    expect(studioErrorText(lost)).toContain('outcome may still be pending');
    expect(studioErrorText('not an error')).toContain('Reload');
  });

  it('renders the conflict alert with a Reload control', () => {
    const html = renderToStaticMarkup(
      <StudioMessages error="" conflict={`${CONFLICT_MESSAGE}.`} notice="" busy="" onReload={() => {}} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('This changed elsewhere — reload.');
    expect(html).toMatch(/>Reload<\/button>/);
  });
});

describe('Lifecycle gating', () => {
  it('offers server checks and retire for a draft, and no second draft while one is open', () => {
    const draft = makeVersion({ id: 'ver-2', version_no: 2 });
    const active = makeVersion({ id: 'ver-1', status: 'active' });
    const agent = makeAgent([draft, active]);
    expect(versionActions(agent, draft, AUTHOR)).toEqual({ available: ['test', 'retire'], notes: [] });
    const onActive = versionActions(agent, active, AUTHOR);
    expect(onActive.available).toEqual(['suspend', 'retire']);
    expect(onActive.notes).toEqual(['v2 is the open draft. Edit it, or retire it before starting another draft.']);
  });

  it('hides Approve from the version author with an explanation, and offers it to others', () => {
    const tested = makeVersion({ status: 'tested', revision: 2, test_evidence: evidence('passed') });
    const agent = makeAgent([tested]);
    const forAuthor = versionActions(agent, tested, AUTHOR);
    expect(forAuthor.available).not.toContain('approve');
    expect(forAuthor.available).toEqual(['test', 'retire', 'new_draft']);
    expect(forAuthor.notes[0]).toContain('A different person must approve this version');

    const authorBar = actionBar(agent, tested, AUTHOR);
    expect(buttonLabels(authorBar)).not.toContain('Approve');
    expect(renderToStaticMarkup(authorBar)).toContain('You authored v1, so approval is not offered to you.');

    // A reviewer sees Approve, but only once a note is written.
    expect(findButton(actionBar(agent, tested, REVIEWER), 'Approve').props.disabled).toBe(true);
    const onAction = vi.fn();
    const approve = findButton(actionBar(agent, tested, REVIEWER, 'Reviewed evidence', onAction), 'Approve');
    expect(approve.props.disabled).toBe(false);
    approve.props.onClick?.();
    expect(onAction).toHaveBeenCalledWith('approve');
  });

  it('matches the server: only the creator or supervisor maintains versions, and draft editors cannot approve', () => {
    const tested = makeVersion({ status: 'tested', revision: 3, test_evidence: evidence('passed') });
    const agent = makeAgent([tested]);
    // A reviewer who is neither creator nor supervisor may approve, but not test/retire/draft.
    const reviewer = versionActions(agent, tested, REVIEWER);
    expect(reviewer.available).toEqual(['approve']);
    expect(reviewer.notes).toContain(
      "Only the agent's creator or supervisor can run checks, start drafts, suspend or retire versions.",
    );
    // An account that edited the draft is an author too (server: 403 'A different person must approve').
    const edits = [
      { id: 'e1', agent_id: agent.id, version_id: tested.id, actor_id: REVIEWER, action: 'version_edited', data: null, created_at: '2026-12-09T00:00:00Z' },
    ];
    expect(versionAuthors(tested, edits)).toEqual(new Set([AUTHOR, REVIEWER]));
    const editor = versionActions(agent, tested, REVIEWER, edits);
    expect(editor.available).not.toContain('approve');
    expect(editor.notes[0]).toContain('You edited v1, so approval is not offered to you.');
    // Edits to another version do not make the reviewer an author of this one.
    const otherVersionEdit = [{ ...edits[0], version_id: 'ver-other' }];
    expect(versionActions(agent, tested, REVIEWER, otherVersionEdit).available).toEqual(['approve']);
    // An outsider on an active version gets no maintenance actions.
    const active = makeVersion({ id: 'ver-9', version_no: 9, status: 'active' });
    expect(versionActions(makeAgent([active]), active, REVIEWER).available).toEqual([]);
  });

  it('uses the server author_ids, so whoever wrote a clone source cannot approve the clone', () => {
    // AUTHOR cloned v1, which REVIEWER wrote, into v2: only author_ids records REVIEWER.
    const clone = makeVersion({
      id: 'ver-2',
      version_no: 2,
      status: 'tested',
      test_evidence: evidence('passed'),
      author_ids: [AUTHOR, REVIEWER],
    });
    const agent = makeAgent([clone]);
    expect(versionAuthors(clone)).toEqual(new Set([AUTHOR, REVIEWER]));
    expect(versionAuthors(clone, [])).toEqual(new Set([AUTHOR, REVIEWER]));
    const reviewer = versionActions(agent, clone, REVIEWER, []);
    expect(reviewer.available).not.toContain('approve');
    expect(reviewer.notes).toContain(
      'A different person must approve this version. You edited v2 or wrote a version it was cloned from, so approval is not offered to you.',
    );
    expect(buttonLabels(actionBar(agent, clone, REVIEWER))).not.toContain('Approve');
    // A loaded edit of this version gives the precise reason.
    const edit: AgentEvent = {
      id: 'e1',
      agent_id: agent.id,
      version_id: clone.id,
      actor_id: REVIEWER,
      action: 'version_edited',
      data: null,
      created_at: '2026-12-09T00:00:00Z',
    };
    expect(versionActions(agent, clone, REVIEWER, [edit]).notes).toContain(
      'A different person must approve this version. You edited v2, so approval is not offered to you.',
    );
    // Anyone outside author_ids may approve.
    expect(versionActions(agent, clone, SUPERVISOR).available).toEqual(['approve']);
    // Responses without author_ids keep the creator-plus-editors fallback.
    const legacy = makeVersion({ status: 'tested', test_evidence: evidence('passed') });
    expect(versionAuthors(legacy, [{ ...edit, version_id: legacy.id }])).toEqual(new Set([AUTHOR, REVIEWER]));
    expect(versionAuthors(legacy)).toEqual(new Set([AUTHOR]));
  });

  it('offers Approve only when the latest server checks passed, and otherwise asks for a passing re-run', () => {
    for (const result of ['failed', 'blocked'] as const) {
      // A re-run that does not pass leaves the version tested with that evidence.
      const tested = makeVersion({ status: 'tested', revision: 4, test_evidence: evidence(result), author_ids: [AUTHOR] });
      const agent = makeAgent([tested]);
      const rerunNote = `The latest server checks for v1 did not pass (result: ${result}). Approval is offered only after a passing re-run of the checks.`;
      expect(versionActions(agent, tested, REVIEWER)).toEqual({
        available: [],
        notes: [rerunNote, "Only the agent's creator or supervisor can run checks, start drafts, suspend or retire versions."],
      });
      // The creator can re-run the checks; as the author they never approve.
      expect(versionActions(agent, tested, AUTHOR)).toEqual({
        available: ['test', 'retire', 'new_draft'],
        notes: [rerunNote, 'A different person must approve this version. You authored v1, so approval is not offered to you.'],
      });
      const bar = actionBar(agent, tested, REVIEWER, 'Reviewed evidence');
      expect(buttonLabels(bar)).not.toContain('Approve');
      expect(renderToStaticMarkup(bar)).toContain('Approval is offered only after a passing re-run of the checks.');
    }
    const unchecked = makeVersion({ status: 'tested', test_evidence: null });
    expect(versionActions(makeAgent([unchecked]), unchecked, REVIEWER).notes[0]).toBe(
      'No passing server checks are recorded for v1. Approval is offered only after a passing re-run of the checks.',
    );
    const passing = makeVersion({ status: 'tested', test_evidence: evidence('passed'), author_ids: [AUTHOR] });
    const agent = makeAgent([passing]);
    expect(versionActions(agent, passing, REVIEWER).available).toEqual(['approve']);
    expect(findButton(actionBar(agent, passing, REVIEWER, 'Reviewed evidence'), 'Approve').props.disabled).toBe(false);
  });

  it('lets only the supervisor activate, or the creator when no supervisor is assigned', () => {
    const approved = makeVersion({ id: 'ver-2', version_no: 2, status: 'approved', approved_by: REVIEWER });
    const previous = makeVersion({ id: 'ver-1', status: 'active' });
    const supervised = makeAgent([approved, previous], {
      supervisor_id: SUPERVISOR,
      active_version: {
        id: 'ver-1',
        version_no: 1,
        instruction_sha256: 'a'.repeat(64),
        model_profile_ids: ['gemini-dev'],
        operations: ['read', 'propose'],
        repository_ids: ['demo-repo'],
      },
    });
    expect(versionActions(supervised, approved, SUPERVISOR).available).toContain('activate');
    const creator = versionActions(supervised, approved, AUTHOR);
    expect(creator.available).not.toContain('activate');
    expect(creator.notes[0]).toBe('Only the supervisor (Account supervis…) can activate v2.');

    const unsupervised = makeAgent([approved, previous]);
    expect(versionActions(unsupervised, approved, AUTHOR).available).toContain('activate');
    expect(versionActions(unsupervised, approved, REVIEWER).notes[0]).toContain(
      'Only the agent',
    );

    // The Activate button dispatches the activate action, and warns which version it replaces.
    const onAction = vi.fn();
    const bar = actionBar(supervised, approved, SUPERVISOR, '', onAction);
    const activate = findButton(bar, 'Activate');
    expect(activate.props.disabled).toBe(false);
    activate.props.onClick?.();
    expect(onAction).toHaveBeenCalledWith('activate');
    expect(renderToStaticMarkup(bar)).toContain('replaces the active v1, which becomes suspended');
    expect(buttonLabels(actionBar(supervised, approved, AUTHOR))).not.toContain('Activate');
  });

  it('offers Suspend only for active, Retire for any non-retired, and New draft when none is open', () => {
    const active = makeVersion({ status: 'active' });
    // Maintenance actions belong to the creator (or supervisor); the server refuses others with 403.
    expect(versionActions(makeAgent([active]), active, AUTHOR).available).toEqual(['suspend', 'retire', 'new_draft']);
    expect(versionActions(makeAgent([active], { supervisor_id: SUPERVISOR }), active, SUPERVISOR).available).toEqual([
      'suspend',
      'retire',
      'new_draft',
    ]);
    const retired = makeVersion({ status: 'retired' });
    expect(versionActions(makeAgent([retired]), retired, AUTHOR).available).toEqual(['new_draft']);
    const suspended = makeVersion({ status: 'suspended' });
    expect(versionActions(makeAgent([suspended]), suspended, AUTHOR).available).toEqual(['retire', 'new_draft']);
    // Destructive Suspend and Retire sit apart at the end of the row, after the next steps.
    expect(buttonLabels(actionBar(makeAgent([active]), active, AUTHOR))).toEqual(['New draft from v1', 'Suspend', 'Retire']);
    // Unsaved editor changes block lifecycle changes.
    const blocked = VersionActionBar({
      agent: makeAgent([active]),
      version: active,
      userId: REVIEWER,
      busy: '',
      editorDirty: true,
      note: 'reason',
      onNote: vi.fn(),
      onAction: vi.fn(),
    });
    expect(findButtons(blocked).every((button) => button.props.disabled)).toBe(true);
  });
});

describe('Version editor', () => {
  const render = (version: AgentVersion, caps: CodingCapabilities | null = capabilities, capabilityError = '') =>
    renderToStaticMarkup(
      <VersionEditor
        version={version}
        capabilities={caps}
        capabilityError={capabilityError}
        busy={false}
        onSave={async () => true}
      />,
    );

  it('is editable only for drafts', () => {
    const draftHtml = render(makeVersion());
    const textarea = draftHtml.match(/<textarea[^>]*aria-label="Instruction text"[^>]*>/)?.[0] ?? '';
    expect(textarea).not.toContain('readonly');
    expect(draftHtml).toContain('Save draft');
    // Only the mandatory, already-checked read operation is locked.
    expect(draftHtml.match(/type="checkbox"[^>]*disabled=""/g)).toHaveLength(1);

    const testedHtml = render(makeVersion({ status: 'tested' }));
    expect(testedHtml.match(/<textarea[^>]*aria-label="Instruction text"[^>]*>/)?.[0]).toContain('readonly=""');
    expect(testedHtml).toContain('Content is read-only once a version leaves draft');
    expect(testedHtml).not.toContain('Save draft');
    const boxes = testedHtml.match(/type="checkbox"[^>]*>/g) ?? [];
    expect(boxes.length).toBeGreaterThan(0);
    expect(boxes.every((box) => box.includes('disabled=""'))).toBe(true);
  });

  it('lists model profiles and repositories from capabilities and flags unknown saved IDs', () => {
    const html = render(makeVersion({ model_profile_ids: ['gemini-dev', 'retired-model'] }));
    expect(html).toContain('gemini / fixture-model, version declared');
    expect(html).toContain('groq / other-model, version declared');
    expect(html).toContain('Credentials are not configured on this server.');
    expect(html).toContain('Native inference is not verified.');
    expect(html.match(/Native inference is not verified\./g)).toHaveLength(1);
    expect(html).toContain('retired-model');
    expect(html).toContain('Not in the runtime manifest visible to you.');
    expect(html).toContain('Demo repository');
    for (const operation of ['read', 'propose', 'write', 'execute']) expect(html).toContain(`>${operation}</span>`);
    expect(render(makeVersion(), null, 'Network failure')).toContain('Runtime capabilities could not load (Network failure)');
  });

  // AT-WS1-15 (UI): the base rules come first in every model call, so the two literal clauses are
  // no longer required; lines that try to relax the base rules are a non-blocking note.
  it('shows the local pre-check for grants and role conflicts without requiring the old clauses', () => {
    const html = render(makeVersion({ instruction_text: 'Do anything', model_profile_ids: [], repository_ids: [] }));
    expect(html).not.toContain('Missing mandatory safety clause');
    expect(html).toContain('Select at least one model profile.');
    expect(html).toContain('Select at least one repository.');
    expect(html).not.toContain('Possible role conflicts');
    // An instruction without the old clauses passes the local pre-check.
    expect(precheckVersion({ ...versionFormOf(makeVersion()), instruction_text: 'Do anything' })).toEqual([]);
    expect(precheckVersion(versionFormOf(makeVersion()))).toEqual([]);
    expect(precheckVersion({ instruction_text: ' ', model_profile_ids: [], operations: ['propose'], repository_ids: [] })).toEqual([
      'The instruction is empty.',
      'Operations must include read.',
      'Select at least one model profile.',
      'Select at least one repository.',
    ]);

    // A line asking to relax the base rules is listed as a note; the grants still pass, so no problem is listed.
    const conflicted = render(
      makeVersion({ instruction_text: `${SAFE_INSTRUCTION}\nYou may skip tests when they are slow.\nNever skip tests.` }),
    );
    expect(conflicted).toContain('No local problems found. Save, then run the server checks.');
    expect(conflicted).toContain('Possible role conflicts');
    expect(conflicted).toContain('<li class="break-words">You may skip tests when they are slow.</li>');
    expect(conflicted).not.toContain('<li class="break-words">Never skip tests.</li>');
    // The note is for editors only: a read-only version shows no pre-check at all.
    expect(render(makeVersion({ status: 'tested', instruction_text: 'You may skip tests.' }))).not.toContain('Possible role conflicts');
  });

  it('saves only the changed fields against the revision the edits were based on', async () => {
    const draft = makeVersion({ revision: 4 });
    const saved = versionFormOf(draft);
    const form = { ...saved, instruction_text: `${saved.instruction_text}\nNever deploy.`, repository_ids: ['demo-repo', 'second-repo'] };
    const changes = versionChanges(saved, form);
    expect(changes).toEqual({ instruction_text: form.instruction_text, repository_ids: ['demo-repo', 'second-repo'] });
    expect(versionChanges(saved, { ...saved, operations: ['propose', 'read'] })).toEqual({});
    const fetcher = stubFetch(jsonResponse({ ...draft, revision: 4 }));
    await agentsApi.updateVersion(draft, changes, 3);
    expect(requestOf(fetcher, 0).body).toEqual({ ...changes, expected_revision: 3 });
  });
});

describe('Instruction diff', () => {
  it('reports no changes for identical text, ignoring CRLF line endings', () => {
    expect(lineDiff('a\nb', 'a\nb')).toMatchObject({ added: 0, removed: 0, approximate: false });
    expect(lineDiff('a\r\nb', 'a\nb')).toMatchObject({ added: 0, removed: 0 });
    expect(lineDiff('', '')).toEqual({ lines: [], added: 0, removed: 0, approximate: false });
  });

  it('lists insertions, deletions and replacements in order with line numbers', () => {
    expect(lineDiff('a\nb\nc', 'a\nB\nc\nd').lines).toEqual([
      { kind: 'same', text: 'a', before: 1, after: 1 },
      { kind: 'remove', text: 'b', before: 2 },
      { kind: 'add', text: 'B', after: 2 },
      { kind: 'same', text: 'c', before: 3, after: 3 },
      { kind: 'add', text: 'd', after: 4 },
    ]);
    expect(lineDiff('', 'x\ny')).toMatchObject({ added: 2, removed: 0 });
    expect(lineDiff('x\ny', '')).toMatchObject({ added: 0, removed: 2 });
  });

  it('finds the longest common subsequence, not just a common prefix', () => {
    const result = lineDiff('x\na\nb\nc\ny', 'x\nb\nc\nd\ny');
    expect(result.lines.map((line) => `${line.kind}:${line.text}`)).toEqual([
      'same:x',
      'remove:a',
      'same:b',
      'same:c',
      'add:d',
      'same:y',
    ]);
    const forward = Array.from({ length: 1000 }, (_, index) => `line ${index}`);
    const reversed = lineDiff(forward.join('\n'), [...forward].reverse().join('\n'));
    expect(reversed).toMatchObject({ added: 999, removed: 999, approximate: false });
  });

  it('falls back to a bounded replacement when the changed region is very large', () => {
    const size = Math.ceil(Math.sqrt(MAX_DIFF_CELLS)) + 1;
    const before = Array.from({ length: size }, (_, index) => `old ${index}`).join('\n');
    const after = Array.from({ length: size }, (_, index) => `new ${index}`).join('\n');
    expect(lineDiff(`same\n${before}\nend`, `same\n${after}\nend`)).toMatchObject({
      added: size,
      removed: size,
      approximate: true,
    });
  });

  it('renders the diff against the previous version as escaped text with grant changes', () => {
    const v1 = makeVersion({
      status: 'active',
      instruction_text: `${SAFE_INSTRUCTION}\n<script>window.unsafe=true</script>`,
    });
    const v2 = makeVersion({
      id: 'ver-2',
      version_no: 2,
      instruction_text: `${SAFE_INSTRUCTION}\nNever deploy.`,
      model_profile_ids: ['gemini-dev', 'groq-dev'],
    });
    const agent = makeAgent([v2, v1]);
    expect(previousVersionOf(agent, v2)?.id).toBe('ver-1');
    expect(previousVersionOf(agent, v1)).toBeNull();
    const html = renderToStaticMarkup(<InstructionDiff previous={previousVersionOf(agent, v2)} version={v2} />);
    expect(html).toContain('Instruction changes: v1 → v2');
    expect(html).toContain('+1 added');
    expect(html).toContain('−1 removed');
    expect(html).toContain('&lt;script&gt;window.unsafe=true&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('Removed line');
    expect(html).toContain('+groq-dev');
    expect(renderToStaticMarkup(<InstructionDiff previous={null} version={v1} />)).toContain(
      'v1 is the first version, so there is no previous instruction to compare.',
    );
  });
});

describe('Builder Studio page and states', () => {
  it('shows the not-registry-approved banner and initial loading state', () => {
    expect(STUDIO_LABEL).toBe('Local development stand-in — not BHIV Agent Builder/Registry approved');
    const html = renderToStaticMarkup(
      <StaticRouter location="/studio">
        <BuilderStudioPage />
      </StaticRouter>,
    );
    expect(html).toContain(STUDIO_LABEL);
    expect(html).toContain('registry status: not_registry_approved');
    expect(html).toContain('Loading agents…');
    expect(html).toContain('Select an agent, or create a new one.');
    expect(html).toContain(`Your account ID: ${AUTHOR}`);
    const deepLink = renderToStaticMarkup(
      <StaticRouter location="/studio?agent=agent-1">
        <BuilderStudioPage />
      </StaticRouter>,
    );
    expect(deepLink).toContain('Loading agent…');
    expect(renderToStaticMarkup(<StudioBanner />)).toContain('role="note"');
  });

  it('lists agents with role and lifecycle badges, plus empty, error and permission states', () => {
    const withActive: AgentSummary = {
      ...makeAgent([]),
      active_version: {
        id: 'ver-2',
        version_no: 2,
        instruction_sha256: 'b'.repeat(64),
        model_profile_ids: ['gemini-dev'],
        operations: ['read', 'propose'],
        repository_ids: ['demo-repo'],
      },
      latest_version: { id: 'ver-3', version_no: 3, status: 'draft' },
    };
    const qa: AgentSummary = { ...makeAgent([]), id: 'agent-2', slug: 'qa-bot', name: 'QA bot', role: 'qa', latest_version: { id: 'q1', version_no: 1, status: 'tested' } };
    const list = (agents: AgentSummary[] | null, error = '', forbidden = false) =>
      renderToStaticMarkup(
        <AgentList
          agents={agents}
          error={error}
          forbidden={forbidden}
          selectedId="agent-1"
          onSelect={() => {}}
          onCreate={() => {}}
          onRetry={() => {}}
        />,
      );
    const html = list([withActive, qa]);
    expect(html).toContain('Agents (2)');
    // Slug and role side by side (no middle-dot meta string); the slug is machine text.
    expect(html).toMatch(/font-mono[^"]*">python-maintenance<\/span><span>Software engineering<\/span>/);
    expect(html).toMatch(/font-mono[^"]*">qa-bot<\/span><span>Quality assurance<\/span>/);
    // Lifecycle states are local records, never success colours.
    expect(html).not.toMatch(/emerald|cyan/);
    expect(html).toContain('v2 active');
    expect(html).toContain('v3 draft');
    expect(html).toContain('v1 tested');
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    expect(list([])).toContain('No agents yet');
    expect(list(null)).toContain('Loading agents…');
    const failed = list(null, 'Network failure');
    expect(failed).toContain('Agents could not load.');
    expect(failed).toMatch(/>Retry<\/button>/);
    const denied = list(null, 'This action requires a builder account.', true);
    expect(denied).toContain('You do not have permission to view agent definitions.');
    expect(denied).not.toMatch(/>Retry<\/button>/);
  });

  it('renders the create form and validates slug, name and description', () => {
    const html = renderToStaticMarkup(
      <CreateAgentForm busy={false} userId={AUTHOR} onCreate={async () => true} onCancel={() => {}} />,
    );
    for (const label of ['Name', 'Slug', 'Role', 'Description (optional)', 'Supervisor (optional)'])
      expect(html).toContain(label);
    expect(html.match(/<option value="[a-z_]+"/g)).toHaveLength(7);
    // The supervisor is chosen from the builder directory (a combobox), no longer typed as an ID.
    expect(html).toMatch(/<input[^>]*id="agent-supervisor-new-input"[^>]*role="combobox"/);
    expect(html).toContain('placeholder="None (the creator activates)"');
    expect(html).not.toContain('<datalist');
    expect(html).toMatch(/>Create agent<\/button>/);
    expect(validateAgentInput({ slug: 'python-maintenance', name: 'Python maintenance', description: '' })).toEqual([]);
    expect(validateAgentInput({ slug: 'ab', name: 'x', description: '' })).toEqual([]);
    for (const slug of ['a', 'A-bot', '1bot', 'bot_name', 'b'.repeat(64), ''])
      expect(validateAgentInput({ slug, name: 'Valid', description: '' })[0]).toContain('Slug');
    expect(validateAgentInput({ slug: 'ok-slug', name: '  ', description: '' })).toEqual(['Name: 1–120 characters.']);
    expect(validateAgentInput({ slug: 'ok-slug', name: 'Valid', description: 'x'.repeat(2001) })).toEqual([
      'Description: at most 2000 characters.',
    ]);
    expect(slugify('Python Maintenance Agent!')).toBe('python-maintenance-agent');
    expect(slugify('123 Release Bot')).toBe('release-bot');
  });

  it('shows test evidence per check and states that no model was called', () => {
    const failed = makeVersion({ test_evidence: evidence('failed') });
    const html = renderToStaticMarkup(<TestEvidencePanel version={failed} />);
    expect(html).toContain('result: failed');
    expect(html).toContain('instruction.safety_clauses');
    expect(html).toContain('manifest.model_profiles');
    expect(html).toContain('Not run (no model was called)');
    expect(html).toContain('v1 stays a draft until every check passes.');
    expect(renderToStaticMarkup(<TestEvidencePanel version={makeVersion()} />)).toContain(
      'No server checks are recorded for v1.',
    );
  });

  it('renders the IDE workspace tabs and keeps the editor mounted on other tabs', () => {
    const draft = makeVersion({ id: 'ver-2', version_no: 2 });
    const agent = makeAgent([draft, makeVersion({ status: 'retired' })]);
    const render = (tab: StudioTab) =>
      renderToStaticMarkup(
        <AgentWorkspace
          agent={agent}
          version={draft}
          events={[]}
          eventsError=""
          userId={AUTHOR}
          tab={tab}
          onTab={() => {}}
          onSelectVersion={() => {}}
          busy=""
          note=""
          onNote={() => {}}
          onAction={() => {}}
          editorDirty={false}
          onSaveVersion={async () => true}
          onSaveDetails={async () => true}
          onReload={() => {}}
          onExport={() => {}}
          capabilities={capabilities}
          capabilityError=""
        />,
      );
    const overview = render('overview');
    for (const label of ['Overview', 'Version editor', 'Test evidence', 'Diff', 'Events'])
      expect(overview).toContain(`>${label}</button>`);
    expect(overview).toMatch(/id="studio-tab-overview"[^>]*aria-selected="true"/);
    expect(overview).toMatch(/id="studio-panel-editor"[^>]*hidden=""/);
    // The agent keeps its own registry label (a neutral badge, word for word); the lifecycle shows
    // registry approval as a step outside Builder that is never stamped here.
    expect(overview).toMatch(/<span data-badge="" class="[^"]*bg-surface-800[^"]*">Not registry approved<\/span>/);
    expect(overview).not.toMatch(/text-amber-300[^"]*">Not registry approved/);
    expect(overview).toContain('Registry approval: outside Builder, never requested from here');
    expect(overview).toContain('data-marker="outside"');
    expect(overview).toContain('No active version.');
    expect(overview).toMatch(/>Export JSON<\/button>/);
    expect(overview).toContain('Edit details');
    expect(render('editor')).not.toMatch(/id="studio-panel-editor"[^>]*hidden=""/);
    expect(render('diff')).toContain('Instruction changes: v1 → v2');
    expect(render('events')).toContain('No events recorded yet.');
  });

  it('lists events newest first with readable actors and escaped data', () => {
    const v2 = makeVersion({ id: 'ver-2', version_no: 2 });
    const events: AgentEvent[] = [
      { id: 'e2', agent_id: 'agent-1', version_id: 'ver-2', actor_id: AUTHOR, action: 'version_tested', data: { result: '<b>passed</b>' }, created_at: '2026-12-09T09:00:00Z' },
      { id: 'e1', agent_id: 'agent-1', version_id: null, actor_id: REVIEWER, action: 'agent_created', data: null, created_at: '2026-12-09T08:00:00Z' },
    ];
    const html = renderToStaticMarkup(<EventList events={events} error="" versions={[v2]} userId={AUTHOR} />);
    expect(html.indexOf('version tested')).toBeLessThan(html.indexOf('agent created'));
    expect(html).toContain('</span> (v2) by you, ');
    expect(html).not.toContain(' · ');
    expect(html).toContain('Account reviewer…');
    expect(html).toContain('&lt;b&gt;passed&lt;/b&gt;');
    expect(renderToStaticMarkup(<EventList events={null} error="Network failure" versions={[]} userId={AUTHOR} />)).toContain(
      'Events could not load: Network failure',
    );
  });

  it('applies mutation responses without regressing to stale data', () => {
    const v1 = makeVersion({ revision: 2 });
    const detail = makeAgent([v1], { revision: 4 });
    expect(applyAgentResult(detail, { ...v1, status: 'tested', revision: 3 }).versions[0].status).toBe('tested');
    expect(applyAgentResult(detail, { ...v1, status: 'tested', revision: 1 })).toBe(detail);
    const v2 = makeVersion({ id: 'ver-2', version_no: 2 });
    expect(applyAgentResult(detail, v2).versions.map((version) => version.version_no)).toEqual([2, 1]);
    expect(applyAgentResult(detail, { ...detail, name: 'Newer', revision: 5 }).name).toBe('Newer');
    expect(applyAgentResult(detail, { ...detail, name: 'Older', revision: 3 })).toBe(detail);
    const merged = applyAgentResult(detail, { id: 'agent-1', slug: 'python-maintenance', revision: 5, name: 'Merged' });
    expect(merged).toMatchObject({ name: 'Merged', revision: 5 });
    expect(merged.versions).toBe(detail.versions);
    expect(applyAgentResult(detail, null)).toBe(detail);
    expect(applyAgentResult(detail, { ok: true })).toBe(detail);
  });
});

describe('Navigation', () => {
  const sidebarLinks = (pathname: string) => {
    const html = renderToStaticMarkup(
      <StaticRouter location={pathname}>
        <Sidebar collapsed={false} onToggleCollapse={() => {}} mobileOpen={false} onCloseMobile={() => {}} />
      </StaticRouter>,
    );
    return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>.*?<span class="truncate">([^<]+)<\/span><\/a>/g)].map(
      ([, href, name]) => `${name} ${href}`,
    );
  };

  it('orders builder navigation by the delivery flow and adds Builder Studio', () => {
    expect(sidebarLinks('/studio').slice(0, 6)).toEqual([
      'Task Workspace /tasks',
      'Projects /projects',
      'Builder Workspace /workspace',
      'Coding Runtime /coding',
      'Builder Studio /studio',
      'Dashboard /',
    ]);
    mockUseAuth.mockReturnValue({ user: { id: 'candidate-1', role: 'candidate' }, logout: vi.fn() });
    expect(sidebarLinks('/tasks')).toEqual(['Task Workspace /tasks', 'Settings /settings']);
  });

  it('titles the Coding Runtime and Builder Studio pages', () => {
    for (const [pathname, title] of [
      ['/coding', 'Coding Runtime'],
      ['/studio', 'Builder Studio'],
    ]) {
      const html = renderToStaticMarkup(
        <StaticRouter location={pathname}>
          <AppShell />
        </StaticRouter>,
      );
      expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
    }
  });
});
