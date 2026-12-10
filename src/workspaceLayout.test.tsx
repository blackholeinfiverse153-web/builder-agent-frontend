import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import {
  PendingProposalCard,
  WIDE_LAYOUT_QUERY,
  WorkspacePage,
  isNearBottom,
  isSubmitShortcut,
  revealEnd,
  useMediaQuery,
} from './pages/WorkspacePage';
import { ReviewEvidence } from './components/editor/ReviewEvidence';
import type { GenerationJobItem, HealthData, Project, ProposedChange } from './types';

const mockUseHealth = vi.fn();
const mockUseProjects = vi.fn();
vi.mock('./hooks/useHealth', () => ({ useHealth: () => mockUseHealth() }));
vi.mock('./hooks/useProjects', () => ({ useProjects: () => mockUseProjects() }));

const health: HealthData = {
  status: 'healthy',
  version: '0.1.0',
  environment: 'test',
  python_version: '3.11',
  database_url_configured: true,
  ai_provider: 'gemini',
  require_human_approval: true,
};
const project = (id: string, name: string): Project => ({
  id,
  user_id: 'u1',
  name,
  language: 'python',
  framework: 'fastapi',
  status: 'active',
  created_at: '2026-12-09T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
});
const demo = project('p1', 'demo-app');

beforeEach(() => {
  vi.clearAllMocks();
  mockUseHealth.mockReturnValue({ health, loading: false, error: null, refetch: vi.fn() });
  mockUseProjects.mockReturnValue({
    projects: [demo],
    activeProject: demo,
    activeProjectId: demo.id,
    currentFiles: [],
    loading: false,
    error: null,
    filesLoading: false,
    filesError: null,
    setActiveProjectId: vi.fn(),
    addFile: vi.fn(),
    deleteFile: vi.fn(),
    fetchProjectFiles: vi.fn(),
  });
});

/** The opening tag of the first element carrying `data-testid="<id>"`. */
const tagOf = (html: string, id: string) => {
  const match = html.match(new RegExp(`<[a-z]+[^>]*data-testid="${id}"[^>]*>`));
  expect(match, `element ${id}`).not.toBeNull();
  return match![0];
};
const classesOf = (tag: string) => (tag.match(/class="([^"]*)"/)?.[1] || '').split(/\s+/);

describe('Builder Workspace layout invariants', () => {
  it('makes the message list the scroll container between a fixed header and form', () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    const list = tagOf(html, 'workspace-messages');
    expect(classesOf(list)).toEqual(
      expect.arrayContaining(['min-h-0', 'flex-1', 'overflow-y-auto']),
    );
    expect(list).toContain('role="log"');
    // The list keeps its end sentinel as the last child, and the form follows it.
    expect(html).toMatch(/data-testid="workspace-messages-end"[^>]*><\/div><\/div><form/);
    expect(classesOf(tagOf(html, 'workspace-prompt-form'))).toContain('shrink-0');
    const column = tagOf(html, 'workspace-chat-column');
    expect(classesOf(column)).toEqual(
      expect.arrayContaining(['flex', 'flex-col', 'lg:min-h-0', 'overflow-y-auto']),
    );
    // The header above the list does not shrink away either.
    const afterColumn = html.slice(html.indexOf(column) + column.length);
    expect(classesOf(afterColumn.match(/^<div[^>]*>/)![0])).toContain('shrink-0');
  });

  it('fits the shell: one grid row and a height that subtracts the top bar and padding', () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    expect(html).toContain('lg:h-[calc(100vh-6.5rem)]');
    expect(html).not.toContain('calc(100vh-5rem)');
    expect(html).toContain('lg:grid-rows-1');
  });

  it('keeps its minimum height below what a 1280x720 screen leaves, so that page does not scroll', () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    const root = classesOf(html.match(/^<div[^>]*>/)![0]);
    const minimum = root.find((name) => name.startsWith('lg:min-h-['));
    expect(minimum, 'large-screen minimum height').toBeDefined();
    const rem = Number(minimum!.match(/^lg:min-h-\[([\d.]+)rem\]$/)?.[1]);
    // 720px minus the 3.5rem top bar and 2 x 1.5rem main padding (6.5rem = 104px) = 616px.
    expect(rem * 16).toBeLessThanOrEqual(720 - 104);
    expect(html).not.toContain('lg:min-h-[40rem]');
  });

  it('uses a multi-line instruction box that submits with Ctrl/Cmd+Enter', () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    expect(html).toMatch(/<textarea[^>]*aria-label="Build instruction"[^>]*rows="2"/);
    expect(html).not.toMatch(/<input[^>]*aria-label="Build instruction"/);
    expect(html).toMatch(/<textarea[^>]*aria-describedby="build-instruction-hint"/);
    expect(html).toContain('id="build-instruction-hint"');
    expect(html).toContain('Ctrl+Enter');
    // Browser checks click this button by its exact text.
    expect(html).toMatch(/<\/span>Submit<\/button>/);

    const key = { key: 'Enter', ctrlKey: false, metaKey: false };
    expect(isSubmitShortcut({ ...key, ctrlKey: true })).toBe(true);
    expect(isSubmitShortcut({ ...key, metaKey: true })).toBe(true);
    expect(isSubmitShortcut(key)).toBe(false);
    expect(isSubmitShortcut({ ...key, ctrlKey: true, shiftKey: true })).toBe(false);
    expect(isSubmitShortcut({ ...key, ctrlKey: true, altKey: true })).toBe(false);
    expect(
      isSubmitShortcut({ ...key, ctrlKey: true, nativeEvent: { isComposing: true } }),
    ).toBe(false);
    expect(isSubmitShortcut({ ...key, key: 'a', ctrlKey: true })).toBe(false);
  });

  it('starts the output panel collapsed, keeps it collapsible and every text at least text-sm', () => {
    const html = renderToStaticMarkup(<WorkspacePage />);
    // Collapsed at first (no logs yet), whatever the screen height: the conversation gets the room.
    expect(html).toMatch(/aria-expanded="false"[^>]*aria-controls="workspace-output-body"/);
    expect(html).toMatch(/id="workspace-output-body"[^>]*hidden=""/);
    expect(html).toContain('Show output');
    expect(html).not.toContain('Hide output');
    expect(classesOf(tagOf(html, 'workspace-output'))).not.toContain('h-48');
    const labels = ['Workspace Logs (', 'Test Results (', 'Audit History (', 'Agent Conversation'];
    for (const label of labels) expect(html).toContain(label);
    // Sentence-case UI labels in the UI face: mono is kept for machine text (paths, logs) only.
    expect(html).toContain('>Project</span>');
    expect(html).not.toMatch(/font-mono[^"]*">(Project:|Files|\d+ items)/);
    expect(html).not.toMatch(/\buppercase\b|tracking-wider/);
    // Configured settings are not verified outcomes: the pills are never green.
    expect(html).not.toContain('text-emerald-300');
    expect(html).toContain('aria-label="Active project"');
    // A waiting Submit says why, to screen readers, next to the button.
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-describedby="build-instruction-wait"/);
    expect(html).toContain('<span id="build-instruction-wait" class="sr-only">Write an instruction to submit.</span>');
    expect(html).not.toMatch(/text-\[1[01]px\]/);
    // Body text is text-sm; only the shared Badge labels keep their own (text-xs) size.
    expect(classesOf(tagOf(html, 'workspace-messages'))).toContain('text-sm');
    // Whole opening tags, so the shared Badge is recognised by its data-badge attribute.
    const smallText = html.match(/<[a-z][^>]*\bclass="[^"]*\btext-xs\b[^"]*"[^>]*>/g) || [];
    const isBadge = (tag: string) => /\bdata-badge=""/.test(tag);
    expect(smallText.every(isBadge)).toBe(true);
  });

  it('accepts a project from the address only when it is one of the viewer projects', () => {
    const render = (location: string) =>
      renderToStaticMarkup(
        <StaticRouter location={location}>
          <WorkspacePage />
        </StaticRouter>,
      );
    expect(render('/workspace?project=someone-elses')).toContain(
      'The linked project is not among your projects',
    );
    expect(render('/workspace?project=p1')).not.toContain('not among your projects');
    expect(render('/workspace')).not.toContain('not among your projects');
  });
});

describe('Pending proposal card', () => {
  const job: GenerationJobItem = {
    id: 'job-1',
    project_id: 'p1',
    status: 'pending_review',
    ai_provider: 'offline-double',
    explanation: '<script>window.generatedCodeExecuted=true</script>',
    base_revision: 2,
    proposal_sha256: 'abc',
    validation_json: '{}',
    created_at: '2026-12-09T00:00:00Z',
  };
  const changes: ProposedChange[] = Array.from({ length: 30 }, (_, i) => ({
    path: `/src/file_${i}.py`,
    content: 'x = 1\n',
    language: 'python',
    action: i === 0 ? 'delete' : 'create',
  }));
  const card = (
    override: Partial<GenerationJobItem> = {},
    placement?: 'chat' | 'review',
  ) =>
    renderToStaticMarkup(
      <PendingProposalCard
        job={{ ...job, ...override }}
        changes={changes}
        selectedPath="/src/file_1.py"
        approving={false}
        rejecting={false}
        onSelect={() => {}}
        onApprove={() => {}}
        onReject={() => {}}
        placement={placement}
      />,
    );

  it('caps its height and scrolls only its body, keeping the decision buttons visible', () => {
    const html = card();
    expect(classesOf(tagOf(html, 'pending-proposal'))).toEqual(
      expect.arrayContaining(['max-h-[45%]', 'flex', 'flex-col', 'overflow-hidden']),
    );
    expect(classesOf(tagOf(html, 'pending-proposal-body'))).toEqual(
      expect.arrayContaining(['min-h-0', 'flex-1', 'overflow-y-auto']),
    );
    const actions = tagOf(html, 'pending-proposal-actions');
    expect(classesOf(actions)).toContain('shrink-0');
    const actionsAt = html.indexOf(actions);
    expect(actionsAt).toBeGreaterThan(html.lastIndexOf('/src/file_29.py'));
    expect(html.indexOf('Reject Proposal')).toBeGreaterThan(actionsAt);
    expect(html.indexOf('Approve &amp; Apply Changes')).toBeGreaterThan(actionsAt);
    expect(html).toContain('AI Proposed Code Changes');
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toMatch(/text-\[1[01]px\]/);
  });

  it('lists the proposed files first, as chips in the header with their own scroll', () => {
    const html = card();
    const files = tagOf(html, 'pending-proposal-files');
    expect(classesOf(files)).toEqual(
      expect.arrayContaining(['flex', 'flex-wrap', 'max-h-[4.75rem]', 'overflow-y-auto']),
    );
    // Every file chip comes before the scrolling explanation body and the model line.
    const bodyAt = html.indexOf(tagOf(html, 'pending-proposal-body'));
    expect(html.indexOf(files)).toBeLessThan(bodyAt);
    expect(html.lastIndexOf('/src/file_29.py')).toBeLessThan(bodyAt);
    expect(html.indexOf('Proposed Files (30):')).toBeLessThan(bodyAt);
    expect(html.indexOf('Model: offline-double')).toBeGreaterThan(bodyAt);
    expect(html.indexOf('&lt;script&gt;')).toBeGreaterThan(bodyAt);
    // Chips keep the selection state, the full path as a tooltip and the action badge.
    expect(html).toMatch(/<button type="button" title="\/src\/file_1\.py" aria-pressed="true"/);
    expect(html.match(/aria-pressed="(true|false)"/g)).toHaveLength(30);
    // Actions in sentence case (no shouted caps); only a deletion is marked.
    expect(html).toContain('>Delete</span>');
    expect(html).not.toContain('>DELETE</span>');
    expect(html).not.toMatch(/emerald|cyan|shadow-lg|rounded-xl/);
  });

  it('sits in the chat column on narrow screens and above the preview on wide ones', () => {
    const chat = classesOf(tagOf(card(), 'pending-proposal'));
    expect(chat).toEqual(expect.arrayContaining(['mx-3', 'mt-3', 'max-h-[45%]', 'min-h-[9.5rem]']));
    expect(tagOf(card(), 'pending-proposal')).toContain('data-placement="chat"');
    const review = tagOf(card({}, 'review'), 'pending-proposal');
    expect(review).toContain('data-placement="review"');
    expect(classesOf(review)).toEqual(expect.arrayContaining(['max-h-[70%]', 'min-h-[9.5rem]', 'shrink']));
    expect(classesOf(review)).not.toContain('mx-3');
    expect(WIDE_LAYOUT_QUERY).toBe('(min-width: 1024px)');
  });

  it('renders the explanation as inert text and names the recorded provider only', () => {
    const html = card();
    expect(html).toContain('&lt;script&gt;window.generatedCodeExecuted');
    expect(html).not.toContain('<script>');
    expect(html).toContain('offline-double');
    expect(card({ ai_provider: '' })).toContain('not recorded');
    expect(card({ ai_provider: '' })).not.toContain('gemini');
  });

  it('blocks approval of a legacy proposal without a fingerprint', () => {
    const approveTag = (html: string) => {
      const end = html.indexOf('Approve &amp; Apply Changes</button>');
      const start = html.lastIndexOf('<button', end);
      return html.slice(start, html.indexOf('>', start) + 1);
    };
    expect(approveTag(card())).not.toContain('disabled=""');
    expect(approveTag(card({ proposal_sha256: null }))).toContain('disabled=""');
  });
});

describe('Follow-latest scrolling helpers', () => {
  it('detects when the reader is near the end of a scroll container', () => {
    const box = (scrollTop: number) => ({ scrollTop, scrollHeight: 1000, clientHeight: 400 });
    expect(isNearBottom(box(600))).toBe(true);
    expect(isNearBottom(box(520))).toBe(true);
    expect(isNearBottom(box(300))).toBe(false);
    expect(isNearBottom(box(300), 400)).toBe(true);
  });

  it('scrolls only the container by the hidden part of the end sentinel', () => {
    const container = { scrollTop: 100, getBoundingClientRect: () => ({ bottom: 500 }) as DOMRect };
    revealEnd(container, { getBoundingClientRect: () => ({ bottom: 740 }) as DOMRect });
    expect(container.scrollTop).toBe(340);
    revealEnd(container, { getBoundingClientRect: () => ({ bottom: 480 }) as DOMRect });
    expect(container.scrollTop).toBe(340);
  });
});

describe('Wide layout media query', () => {
  afterEach(() => vi.unstubAllGlobals());
  const Probe = () => <span>{useMediaQuery(WIDE_LAYOUT_QUERY) ? 'wide' : 'narrow'}</span>;

  it('reports the fallback without matchMedia and the media query result with it', () => {
    expect(renderToStaticMarkup(<Probe />)).toBe('<span>narrow</span>');
    const queries: string[] = [];
    vi.stubGlobal('window', {
      matchMedia: (query: string) => {
        queries.push(query);
        return { matches: true, addEventListener: () => {}, removeEventListener: () => {} };
      },
    });
    expect(renderToStaticMarkup(<Probe />)).toBe('<span>wide</span>');
    expect(queries).toEqual(['(min-width: 1024px)']);
  });
});

describe('Review evidence strip', () => {
  const job: GenerationJobItem = {
    id: 'job-1',
    project_id: 'p1',
    status: 'pending_review',
    ai_provider: 'offline-double',
    base_revision: 3,
    proposal_sha256: 'abc',
    validation_json: '{}',
    created_at: '2026-12-09T00:00:00Z',
  };

  it('keeps the validation limits available at a readable size', () => {
    const html = renderToStaticMarkup(<ReviewEvidence job={job} />);
    expect(html).toContain('Code has not been executed or functionally tested');
    expect(html).toContain('Independent');
    expect(html).toContain('Based on revision 3');
    expect(html).toContain('text-sm');
    expect(html).not.toContain('text-xs');
  });

  it('is one line: status, revision and "not executed" stay visible; the explanation is a disclosure', () => {
    const html = renderToStaticMarkup(<ReviewEvidence job={job} />);
    const summary = html.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1] ?? '';
    const visible = summary.replace(/<[^>]+>/g, '');
    expect(visible).toContain('Source review');
    expect(visible).toContain('pending review');
    expect(visible).toContain('Based on revision 3');
    expect(visible).toContain('Code has not been executed');
    expect(visible).toContain('What was checked');
    // The explanation and the fingerprint are inside the (closed) disclosure.
    const details = html.match(/<details[^>]*>[\s\S]*?<\/details>/)?.[0] ?? '';
    expect(details).not.toMatch(/<details[^>]*\bopen\b/);
    const hidden = details.slice(details.indexOf('</summary>'));
    expect(hidden).toContain('Checks cover paths, size, action preconditions');
    expect(hidden).toContain('Independent acceptance is not recorded.');
    expect(hidden).toContain('SHA-256 abc');
    // The download button stays on the line, outside the toggle; on a phone the disclosure's
    // basis makes the button wrap below rather than squeezing the line into a narrow column.
    expect(details).not.toContain('Download review packet');
    expect(html).toMatch(/<\/details><button[^>]*>.*Download review packet<\/button>/);
    expect(classesOf(tagOf(html, 'review-evidence-details'))).toEqual(
      expect.arrayContaining(['min-w-0', 'flex-1', 'basis-80']),
    );
  });

  it('explains a legacy proposal on the visible line and keeps the checks available', () => {
    const html = renderToStaticMarkup(
      <ReviewEvidence job={{ ...job, proposal_sha256: null, base_revision: null }} />,
    );
    const summary = html.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1] ?? '';
    expect(summary).toContain('Legacy proposal: regenerate before approval');
    expect(html).toContain('Checks cover paths');
    expect(html).not.toContain('Proposal fingerprint');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Download review packet<\/button>/);
  });
});
