import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { defaultReviewer, reviewerOptions } from './components/coding/intake';
import {
  AgentOverview,
  CreateAgentForm,
  NO_SUPERVISOR,
  supervisorAccountNote,
  supervisorUnavailable,
} from './pages/BuilderStudioPage';
import type { CodingRepository } from './types/coding';
import type { AgentDetail } from './types/agents';

const mockUseAuth = vi.fn();
vi.mock('./context/AuthContext', () => ({ useAuth: () => mockUseAuth() }));
beforeEach(() => {
  mockUseAuth.mockReturnValue({ user: { id: 'owner-1', email: 'o@example.com', role: 'builder' }, logout: vi.fn() });
});
const text = (html: string) => html.replace(/<!-- -->/g, '');

describe('Coding intake reviewer labels', () => {
  const repository: Pick<CodingRepository, 'reviewer_ids' | 'reviewers'> = {
    reviewer_ids: ['rev-1', 'rev-2', 'rev-3', 'ghost-4'],
    reviewers: [
      { id: 'owner-1', email: 'o@example.com', display_name: 'Olivia Owner', available: false, unavailable_reason: 'you' },
      { id: 'rev-1', email: 'mona@example.com', display_name: 'Mona Mentor', available: true, unavailable_reason: null },
      { id: 'rev-2', email: 'rex@example.com', display_name: 'rex', available: true, unavailable_reason: null },
      { id: 'rev-3', email: 'ivy@example.com', display_name: 'Ivy Inactive', available: false, unavailable_reason: 'inactive' },
      { id: 'ghost-4', email: null, display_name: null, available: false, unavailable_reason: 'unknown_account' },
    ],
  };

  it('labels each enrolled reviewer "Name <email>", keeps the mentor suffix, and the value stays the ID', () => {
    expect(reviewerOptions(repository, 'rev-1', 'owner-1')).toEqual([
      { id: 'rev-1', label: 'Mona Mentor <mona@example.com> (task mentor)', disabled: false },
      { id: 'rev-2', label: 'rex <rex@example.com>', disabled: false },
      { id: 'rev-3', label: 'Ivy Inactive <ivy@example.com> (inactive)', disabled: true },
      { id: 'ghost-4', label: 'ghost-4 (unknown account)', disabled: true },
    ]);
  });

  it('falls back to the ID on older servers that send no reviewer names', () => {
    expect(reviewerOptions({ reviewer_ids: ['rev-1', 'rev-2'] }, 'rev-2', 'owner-1')).toEqual([
      { id: 'rev-1', label: 'rev-1', disabled: false },
      { id: 'rev-2', label: 'rev-2 (task mentor)', disabled: false },
    ]);
    expect(reviewerOptions(null, null, null)).toEqual([]);
  });

  it('never preselects a reviewer the server marks unavailable', () => {
    expect(defaultReviewer(repository, 'rev-3', 'owner-1')).toBe('rev-1'); // inactive mentor skipped
    expect(defaultReviewer({ ...repository, reviewer_ids: ['rev-3', 'rev-2'] }, null, 'owner-1')).toBe('rev-2');
    expect(defaultReviewer({ ...repository, reviewer_ids: ['rev-3', 'ghost-4'] }, null, 'owner-1')).toBe('');
    expect(defaultReviewer(repository, 'rev-2', 'owner-1')).toBe('rev-2');
  });
});

describe('Builder Studio supervisor picker', () => {
  const agent = (overrides: Partial<AgentDetail> = {}): AgentDetail => ({
    id: 'agent-1',
    slug: 'python-maintenance',
    name: 'Python maintenance',
    role: 'software_engineering',
    description: null,
    supervisor_id: 'supervisor-account-0003',
    created_by: 'owner-1',
    revision: 2,
    registry_status: 'not_registry_approved',
    created_at: '2026-12-09T08:00:00Z',
    updated_at: '2026-12-09T08:00:00Z',
    active_version: null,
    latest_version: null,
    versions: [],
    ...overrides,
  });

  it('offers builders with a "None (the creator activates)" choice; you and non-builders are unavailable', () => {
    expect(NO_SUPERVISOR).toBe('None (the creator activates)');
    expect(supervisorUnavailable({ id: 'owner-1', email: 'o@example.com', display_name: 'O', role: 'builder' }, 'owner-1')).toBe('you');
    expect(supervisorUnavailable({ id: 'c', email: 'c@example.com', display_name: 'C', role: 'candidate' }, 'owner-1')).toBe('not a builder');
    expect(supervisorUnavailable({ id: 's', email: 's@example.com', display_name: 'S', role: 'builder' }, 'owner-1')).toBeNull();
    const html = text(
      renderToStaticMarkup(<CreateAgentForm busy={false} userId="owner-1" onCreate={async () => true} onCancel={() => {}} />),
    );
    expect(html).toContain('<label id="agent-supervisor-new-label" for="agent-supervisor-new-input"');
    expect(html).toContain('>Supervisor (optional)</label>');
    expect(html).toContain('placeholder="None (the creator activates)"');
    expect(html).toContain('>None (the creator activates)</span>');
    expect(html).toContain('The supervisor activates approved versions; without one, you (the creator) activate them.');
  });

  it('shows the current supervisor in the edit form and explains an unavailable one', () => {
    const html = text(
      renderToStaticMarkup(
        <AgentOverview agent={agent()} userId="owner-1" busy={false} onSaveDetails={async () => true} onSelectVersion={() => {}} />,
      ),
    );
    expect(html).toContain('for="agent-supervisor-agent-1-input"');
    expect(html).toContain('>Supervisor</label>');
    // Before its name is looked up, the current supervisor shows by short ID (the value stays the ID).
    expect(html).toMatch(/id="agent-supervisor-agent-1-input"[^>]*value="Account supervis"/);
    expect(html).toContain('aria-label="Clear Supervisor"');
    expect(supervisorAccountNote({ active: false, role: 'builder' })).toBe(
      "The current supervisor's account is inactive. The creator may replace them with another active builder.",
    );
    expect(supervisorAccountNote({ active: true, role: 'candidate' })).toContain('no longer a builder account');
    expect(supervisorAccountNote({ active: true, role: 'builder' })).toBeNull();
    expect(supervisorAccountNote(null)).toBeNull();
  });
});
