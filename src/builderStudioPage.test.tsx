import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { STUDIO_LABEL, versionChanges, versionFormOf, type VersionForm } from './services/agents';
import {
  AgentWorkspace,
  BuilderStudioPage,
  CREATE_BUSY_KEY,
  NOTE_PANEL_ID,
  StudioBanner,
  VersionActionBar,
  actionFollowUp,
  rebaseVersionEdits,
  staleActionText,
  versionLifecycle,
  type StudioActionOutcome,
} from './pages/BuilderStudioPage';
import { Button } from './components/common/Button';
import type { AgentDetail, AgentTestEvidence, AgentVersion, AgentVersionAction } from './types/agents';

const mockUseAuth = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockUseAuth() }));

const AUTHOR = 'author-account-0001';
const REVIEWER = 'reviewer-account-0002';
const SAFE_INSTRUCTION = 'Return only JSON matching the schema.\nOnly change exact permitted write_paths.';

function makeVersion(overrides: Partial<AgentVersion> = {}): AgentVersion {
  return {
    id: 'ver-1',
    agent_id: 'agent-1',
    version_no: 1,
    status: 'draft',
    instruction_text: SAFE_INSTRUCTION,
    instruction_sha256: 'a'.repeat(64),
    model_profile_ids: [],
    operations: ['read', 'propose'],
    repository_ids: [],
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
    description: null,
    supervisor_id: null,
    created_by: AUTHOR,
    revision: 1,
    registry_status: 'not_registry_approved',
    created_at: '2026-12-09T08:00:00Z',
    updated_at: '2026-12-09T08:00:00Z',
    active_version: null,
    latest_version: versions[0] ? { id: versions[0].id, version_no: versions[0].version_no, status: versions[0].status } : null,
    versions,
    ...overrides,
  };
}

const passed: AgentTestEvidence = {
  schema_version: 'agent-test/0.1',
  checked_at: '2026-12-09T09:00:00Z',
  checks: [{ id: 'instruction.safety_clauses', outcome: 'passed', detail: 'Both clauses present.' }],
  live_model_check: 'not_run',
  result: 'passed',
};

type ButtonElement = ReactElement<{
  children?: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  variant?: string;
}>;

/** Button elements in a rendered tree (VersionActionBar has no hooks, so it can be called directly). */
function findButtons(node: ReactNode): ButtonElement[] {
  const found: ButtonElement[] = [];
  const visit = (value: ReactNode) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!isValidElement(value)) return;
    const element = value as ButtonElement;
    if (element.type === Button) found.push(element);
    visit(element.props.children);
  };
  visit(node);
  return found;
}
const button = (node: ReactNode, label: string) => {
  const found = findButtons(node).find((item) => item.props.children === label);
  if (!found) throw new Error(`Button not rendered: ${label}`);
  return found;
};
const labels = (node: ReactNode) => findButtons(node).map((item) => String(item.props.children));

function twoStepBar(
  agent: AgentDetail,
  version: AgentVersion,
  userId: string,
  { note = '', noteAction = null as AgentVersionAction | null, busy = '', editorDirty = false } = {},
) {
  const onAction = vi.fn();
  const onChooseNote = vi.fn();
  const bar = VersionActionBar({
    agent,
    version,
    userId,
    busy,
    editorDirty,
    note,
    onNote: vi.fn(),
    onAction,
    noteAction,
    onChooseNote,
  });
  return { bar, onAction, onChooseNote, html: renderToStaticMarkup(bar) };
}

beforeEach(() => {
  mockUseAuth.mockReturnValue({
    user: { id: AUTHOR, email: 'author@example.com', is_active: true, role: 'builder', created_at: '2026-12-09T00:00:00Z' },
    logout: vi.fn(),
  });
});

describe('Keep my edits over the latest (FE-1)', () => {
  const base = versionFormOf(makeVersion());

  it('rebases only the fields the user edited onto the latest saved version', () => {
    // The user edited the instruction; meanwhile another maintainer saved the grants.
    const edited: VersionForm = { ...base, instruction_text: `${SAFE_INSTRUCTION}\nPrefer small, reviewed diffs.` };
    const latest: VersionForm = { ...base, model_profile_ids: ['gemini'], repository_ids: ['arithmetic'] };
    const rebased = rebaseVersionEdits(base, edited, latest);
    expect(rebased).toEqual({
      instruction_text: edited.instruction_text,
      model_profile_ids: ['gemini'],
      operations: ['read', 'propose'],
      repository_ids: ['arithmetic'],
    });
    // Saving sends only the user's field, against the latest revision's values.
    expect(versionChanges(latest, rebased)).toEqual({ instruction_text: edited.instruction_text });
    // The previous behaviour (keep the whole old form) would also have sent the stale empty grants.
    expect(versionChanges(latest, edited)).toEqual({
      instruction_text: edited.instruction_text,
      model_profile_ids: [],
      repository_ids: [],
    });
  });

  it("keeps the user's value for a field both people changed, and nothing else", () => {
    const edited: VersionForm = { ...base, operations: ['read', 'propose', 'write', 'execute'], repository_ids: ['mine'] };
    const latest: VersionForm = { ...base, repository_ids: ['theirs'], instruction_text: `${SAFE_INSTRUCTION}\nTheirs.` };
    const rebased = rebaseVersionEdits(base, edited, latest);
    expect(rebased.repository_ids).toEqual(['mine']);
    expect(rebased.operations).toEqual(['read', 'propose', 'write', 'execute']);
    expect(rebased.instruction_text).toBe(latest.instruction_text);
    expect(rebaseVersionEdits(base, base, latest)).toEqual(latest);
  });
});

describe('Actions that finish after the user switched agents (FE-5)', () => {
  const actions: AgentVersionAction[] = ['test', 'approve', 'activate', 'suspend', 'retire', 'new_draft'];

  it('changes nothing in the view when the action is stale or failed', () => {
    for (const action of actions)
      for (const outcome of ['stale', 'failed'] as StudioActionOutcome[])
        for (const same of [true, false])
          expect(actionFollowUp(action, outcome, same), `${action} ${outcome}`).toEqual({ clearNote: false, tab: null });
  });

  it('applies the follow-up only to the version the action ran on', () => {
    expect(actionFollowUp('test', 'done', true)).toEqual({ clearNote: false, tab: 'evidence' });
    expect(actionFollowUp('test', 'done', false)).toEqual({ clearNote: false, tab: null });
    for (const action of ['approve', 'suspend', 'retire'] as const) {
      expect(actionFollowUp(action, 'done', true)).toEqual({ clearNote: true, tab: null });
      expect(actionFollowUp(action, 'done', false)).toEqual({ clearNote: false, tab: null });
    }
    expect(actionFollowUp('activate', 'done', true)).toEqual({ clearNote: false, tab: null });
    // A new draft is selected by the action itself, so it always opens in the editor.
    expect(actionFollowUp('new_draft', 'done', false)).toEqual({ clearNote: false, tab: 'editor' });
  });

  it('names the agent in the short notice and keeps busy keys apart from agent ids', () => {
    expect(staleActionText('Review agent A', 'Version approved.')).toBe('For “Review agent A”: Version approved.');
    expect(CREATE_BUSY_KEY).not.toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('Lifecycle note field (F6)', () => {
  const tested = makeVersion({ status: 'tested', revision: 2, test_evidence: passed, model_profile_ids: ['gemini'], repository_ids: ['arithmetic'] });
  const agent = makeAgent([tested]);

  it('shows no note field until an action that needs one is chosen', () => {
    const { bar, html, onAction, onChooseNote } = twoStepBar(agent, tested, REVIEWER);
    expect(html).not.toContain('<textarea');
    expect(html).not.toContain(NOTE_PANEL_ID);
    expect(labels(bar)).toEqual(['Approve']);
    const approve = button(bar, 'Approve');
    // Choosing needs no note yet; it opens the field instead of approving.
    expect(approve.props.disabled).toBe(false);
    expect(approve.props['aria-expanded']).toBe(false);
    approve.props.onClick?.();
    expect(onChooseNote).toHaveBeenCalledWith('approve');
    expect(onAction).not.toHaveBeenCalled();
  });

  it('opens the chosen note field with a confirm button that needs a note', () => {
    const empty = twoStepBar(agent, tested, REVIEWER, { noteAction: 'approve' });
    expect(empty.html).toMatch(/<textarea[^>]*autofocus=""/);
    expect(empty.html).toContain('Approval note (required)');
    expect(empty.html).toContain(`id="${NOTE_PANEL_ID}"`);
    expect(labels(empty.bar)).toEqual(['Approve', 'Approve v1', 'Cancel']);
    expect(button(empty.bar, 'Approve v1').props.disabled).toBe(true);
    const chooser = button(empty.bar, 'Approve');
    expect(chooser.props['aria-expanded']).toBe(true);
    expect(chooser.props['aria-controls']).toBe(NOTE_PANEL_ID);
    expect(String((chooser.props as { className?: string }).className)).toContain('ring-2');
    // The chooser toggles the field closed; so does Cancel.
    chooser.props.onClick?.();
    button(empty.bar, 'Cancel').props.onClick?.();
    expect(empty.onChooseNote.mock.calls).toEqual([[null], [null]]);

    const ready = twoStepBar(agent, tested, REVIEWER, { noteAction: 'approve', note: 'Reviewed the grants and checks' });
    const confirm = button(ready.bar, 'Approve v1');
    expect(confirm.props.disabled).toBe(false);
    confirm.props.onClick?.();
    expect(ready.onAction).toHaveBeenCalledWith('approve');
    expect(ready.onChooseNote).not.toHaveBeenCalled();
    // Busy or unsaved edits block the confirm and the choosers.
    const busy = twoStepBar(agent, tested, REVIEWER, { noteAction: 'approve', note: 'x', busy: 'Approving version' });
    expect(['Approve', 'Approve v1', 'Cancel'].map((label) => button(busy.bar, label).props.disabled)).toEqual([true, true, true]);
    const dirty = twoStepBar(agent, tested, REVIEWER, { noteAction: 'approve', note: 'x', editorDirty: true });
    expect(button(dirty.bar, 'Approve v1').props.disabled).toBe(true);
  });

  it('labels suspend and retire notes as reasons, and ignores a choice the version does not offer', () => {
    const active = makeVersion({ status: 'active' });
    const activeAgent = makeAgent([active]);
    const suspend = twoStepBar(activeAgent, active, AUTHOR, { noteAction: 'suspend', note: 'Incident' });
    expect(suspend.html).toContain('Reason for suspending (required)');
    expect(button(suspend.bar, 'Suspend v1').props.variant).toBe('danger');
    // Destructive Suspend and Retire sit apart at the end of the row; the chooser is an outline.
    expect(labels(suspend.bar)).toEqual(['New draft from v1', 'Suspend', 'Retire', 'Suspend v1', 'Cancel']);
    expect(button(suspend.bar, 'Suspend').props.variant).toBe('danger-outline');
    // Non-note actions still run directly.
    button(suspend.bar, 'New draft from v1').props.onClick?.();
    expect(suspend.onAction).toHaveBeenCalledWith('new_draft');
    const retire = twoStepBar(activeAgent, active, AUTHOR, { noteAction: 'retire' });
    expect(retire.html).toContain('Reason for retiring (required)');
    // The author is never offered approval, so a stale 'approve' choice shows no field.
    const stale = twoStepBar(agent, tested, AUTHOR, { noteAction: 'approve', note: 'x' });
    expect(stale.html).not.toContain('<textarea');
    expect(labels(stale.bar)).not.toContain('Approve v1');
  });

  it('wires the choice through the agent workspace', () => {
    const draft = makeVersion({ id: 'ver-2', version_no: 2 });
    const workspaceAgent = makeAgent([draft, makeVersion({ status: 'retired' })]);
    const render = (noteAction: AgentVersionAction | null, twoStep = true) =>
      renderToStaticMarkup(
        <AgentWorkspace
          agent={workspaceAgent}
          version={draft}
          events={[]}
          eventsError=""
          userId={AUTHOR}
          tab="overview"
          onTab={() => {}}
          onSelectVersion={() => {}}
          busy=""
          note=""
          onNote={() => {}}
          onAction={() => {}}
          noteAction={noteAction}
          onChooseNote={twoStep ? () => {} : undefined}
          editorDirty={false}
          onSaveVersion={async () => true}
          onSaveDetails={async () => true}
          onReload={() => {}}
          onExport={() => {}}
          capabilities={null}
          capabilityError=""
        />,
      );
    const closed = render(null);
    const actionBar = closed.slice(closed.indexOf('aria-label="Actions for version 2"'), closed.indexOf('role="tablist"'));
    expect(actionBar).not.toContain('<textarea');
    expect(render('retire')).toContain('Reason for retiring (required)');
    expect(render('retire')).toMatch(/>Retire v2<\/button>/);
    // Without a chooser (static rendering) the combined note field is shown as before.
    expect(render(null, false)).toContain('Note or reason (required to approve, suspend or retire)');
  });
});

describe('Builder Studio first screen (F6)', () => {
  it('compacts the banner to one line and keeps the registry wording visible', () => {
    const html = renderToStaticMarkup(<StudioBanner />);
    expect(html).toContain('role="note"');
    expect(html).toContain('aria-label="Registry status"');
    const summary = html.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1] ?? '';
    expect(summary).toContain(STUDIO_LABEL);
    expect(summary).toContain('not BHIV Agent Builder/Registry approved');
    expect(summary).toContain('What this means');
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
    const explanation = html.slice(html.indexOf('</summary>'));
    expect(explanation).toContain('registry status: not_registry_approved');
    expect(explanation).toContain('Nothing here is submitted to BHIV Agent Builder');
  });

  it('moves the account ID out of the page header into the overview facts and the empty state', () => {
    const page = renderToStaticMarkup(
      <StaticRouter location="/studio">
        <BuilderStudioPage />
      </StaticRouter>,
    );
    const header = page.match(/<header[^>]*>[\s\S]*?<\/header>/)?.[0] ?? '';
    expect(header).toContain('Define coding agents and move each version through a reviewed lifecycle.');
    expect(header).not.toContain('account ID');
    // One h1 per page: the top bar names the page, so the page itself has none.
    expect(page).not.toMatch(/<h1[\s>]/);
    expect(page.indexOf(`Your account ID: ${AUTHOR}`)).toBeGreaterThan(page.indexOf('Select an agent, or create a new one.'));

    const version = makeVersion();
    const overview = renderToStaticMarkup(
      <AgentWorkspace
        agent={makeAgent([version])}
        version={version}
        events={[]}
        eventsError=""
        userId={AUTHOR}
        tab="overview"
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
        capabilities={null}
        capabilityError=""
      />,
    );
    expect(overview).toMatch(new RegExp(`<dt[^>]*>Your account ID</dt><dd[^>]*>${AUTHOR}</dd>`));
    // Slug, role and the agent's own registry label sit under the agent name as separate facts:
    // the honesty label stays word for word, as a neutral badge (a stand-in label, not a call to
    // act, so never amber). The Overview tab no longer repeats it as a fact, and a single version
    // needs no version chips.
    expect(overview).toMatch(
      /<h2[^>]*>Python maintenance<\/h2><p[^>]*><span[^>]*>python-maintenance<\/span><span>Software engineering<\/span><span data-badge="" class="[^"]*bg-surface-800[^"]*">Not registry approved<\/span><\/p>/,
    );
    expect(overview.match(/Not registry approved/g)).toHaveLength(1);
    expect(overview).not.toMatch(/<dt[^>]*>Registry status<\/dt>/);
    expect(overview).not.toContain('aria-label="Versions"');
    // An unchanged details form says why Save details waits, next to the button.
    expect(overview).toMatch(/<button[^>]*disabled=""[^>]*aria-describedby="agent-details-reason-[^"]+"[^>]*>Save details<\/button>/);
    expect(overview).toContain('Change a detail above to save it.');
  });
});

describe('Version lifecycle route (Hand to hand)', () => {
  const NAMES: Record<string, string> = {
    [REVIEWER]: 'Riya Reviewer <riya@example.com>',
    'supervisor-3': 'Lena Lead <lead@example.com>',
  };
  const nameOf = (id: string) => NAMES[id] ?? null;
  const states = (route: ReturnType<typeof versionLifecycle>) => route.stations.map((item) => [item.key, item.state, item.current]);

  it('stamps only recorded steps and waits on someone other than the author for approval', () => {
    const draft = makeVersion();
    expect(states(versionLifecycle(makeAgent([draft]), draft, AUTHOR, ['test', 'retire'], nameOf))).toEqual([
      ['draft', 'stamped', false],
      ['checks', 'your-turn', true],
      ['approval', 'open', false],
      ['activation', 'open', false],
    ]);
    const tested = makeVersion({ status: 'tested', revision: 2, test_evidence: passed });
    const testedAgent = makeAgent([tested]);
    const asReviewer = versionLifecycle(testedAgent, tested, REVIEWER, ['approve'], nameOf);
    expect(asReviewer.stations[2]).toMatchObject({ state: 'your-turn', current: true, line: 'by someone other than the author' });
    // The author never approves: the step waits on someone else, and no name is invented for them.
    const asAuthor = versionLifecycle(testedAgent, tested, AUTHOR, ['test', 'retire', 'new_draft'], nameOf);
    expect(asAuthor.stations[2]).toMatchObject({ state: 'their-turn', current: true, initials: null });
    expect(asAuthor.stations[1]).toMatchObject({ state: 'stamped', line: expect.stringMatching(/^passed on /) });
    expect(asAuthor.stations[0].line).toBe('authored by You');
    // Failed checks send the draft back; it is never shown as recorded.
    const failed = makeVersion({ test_evidence: { ...passed, result: 'failed' } });
    expect(versionLifecycle(makeAgent([failed]), failed, AUTHOR, ['test', 'retire'], nameOf).stations[1]).toMatchObject({ state: 'correction', current: true });
  });

  it('names the supervisor who activates and every recorded signer', () => {
    const approved = makeVersion({ status: 'approved', test_evidence: passed, approved_by: REVIEWER, approved_at: '2026-12-09T10:00:00Z' });
    const supervised = makeAgent([approved], { supervisor_id: 'supervisor-3' });
    const forCreator = versionLifecycle(supervised, approved, AUTHOR, ['retire'], nameOf);
    expect(forCreator.stations[2]).toMatchObject({ state: 'stamped', line: expect.stringContaining('approved by Riya Reviewer <riya@example.com> on ') });
    expect(forCreator.stations[3]).toMatchObject({ state: 'their-turn', current: true, initials: 'LL', line: 'by the supervisor, Lena Lead <lead@example.com>' });
    expect(versionLifecycle(supervised, approved, 'supervisor-3', ['activate', 'retire'], nameOf).stations[3].state).toBe('your-turn');
    expect(versionLifecycle(makeAgent([approved]), approved, AUTHOR, ['activate', 'retire'], nameOf).stations[3]).toMatchObject({
      state: 'your-turn',
      line: 'by the creator, You (no supervisor)',
    });
    const active = makeVersion({
      status: 'active', test_evidence: passed, approved_by: REVIEWER, approved_at: '2026-12-09T10:00:00Z',
      activated_by: AUTHOR, activated_at: '2026-12-09T11:00:00Z',
    });
    const done = versionLifecycle(makeAgent([active]), active, AUTHOR, ['suspend', 'retire', 'new_draft'], nameOf);
    expect(done.stations.every((item) => item.state === 'stamped' && !item.current)).toBe(true);
    expect(done.stations[3].line).toMatch(/^activated by You on /);
    expect(done.off).toBeNull();
    const stopped = { ...active, status: 'suspended' as const };
    const suspended = versionLifecycle(makeAgent([stopped]), stopped, AUTHOR, ['retire', 'new_draft'], nameOf);
    expect(suspended.stations[3].state).toBe('correction');
    expect(suspended.off).toEqual({ tone: 'error', text: 'Suspended. Runs pinned to v1 stop at their next owner step.' });
  });

  it('draws the route with one current step and registry approval outside Builder, never stamped', () => {
    const tested = makeVersion({ status: 'tested', revision: 2, test_evidence: passed });
    const { html } = twoStepBar(makeAgent([tested]), tested, REVIEWER);
    expect(html).toContain('aria-label="Lifecycle of version 1"');
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toMatch(/<li aria-current="step"[^>]*>[\s\S]*?Approval<span[^>]*>Your turn<\/span>/);
    expect(html).toContain('by someone other than the author');
    expect(html).toContain('Registry approval: outside Builder, never requested from here');
    // Draft and server checks are recorded; nothing else is stamped.
    expect(html.match(/data-marker="stamped"/g)).toHaveLength(2);
    expect(html).toContain('data-marker="outside"');
  });
});
