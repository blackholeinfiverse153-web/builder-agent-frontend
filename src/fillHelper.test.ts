// Option (e), the fill helper (Stage 1 contract 3.6, AT-WS4-31): the fill-code validator, the static
// check of the bookmarklet source, its published SHA-256, and the bookmarklet itself run in a Node
// `vm` context against a FAKE page shaped like Niyantran's Progress page at ae0ed40 (three textareas
// #notes, #achievements, #blockers). The fake page is a test double: the real page is checked only by
// the opt-in tests/fill_helper_local.mjs against a local Niyantran stack.
import { createHash, webcrypto } from 'node:crypto';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  buildFillCode,
  checkFillTarget,
  FILL_CODE_KEYS,
  FILL_HELPER_NIYANTRAN_COMMIT,
  FILL_HELPER_SHA256,
  FILL_HELPER_SOURCE,
  fillCodeIntact,
  validateFillCode,
  webOrigin,
} from './components/daily/fillHelper';
import type { FillCode } from './types/daily';

const ORIGIN = 'http://127.0.0.1:5174';
const TASK_ID = '6756f0c2a1b2c3d4e5f60718';
const TITLE = 'Fix arithmetic addition';
const TEXTS = {
  notes: 'Worked on Fix arithmetic addition: focus on parsing.',
  achievements: 'Coding run accepted by a distinct reviewer; tests passed (offline test double).',
  blockers: 'None',
};
const code = () => buildFillCode({ webUrl: `${ORIGIN}/dashboard`, taskId: TASK_ID, taskTitle: TITLE, ...TEXTS });

describe('Fill code (AT-WS4-31)', () => {
  it('accepts only the expected fill-code keys and sizes', async () => {
    const valid = await code();
    expect(Object.keys(valid).sort()).toEqual([...FILL_CODE_KEYS].sort());
    expect(valid).toMatchObject({ v: 1, kind: 'bhiv-builder-fill', origin: ORIGIN, path: '/progress', task_id: TASK_ID, task_title: TITLE, fields: TEXTS });
    expect(valid.sha256.notes).toBe(createHash('sha256').update(TEXTS.notes, 'utf8').digest('hex'));
    expect(validateFillCode(JSON.parse(JSON.stringify(valid)))).toEqual({ ok: true, code: valid });
    expect(await fillCodeIntact(valid)).toBe(true);
    expect(await fillCodeIntact({ ...valid, fields: { ...valid.fields, notes: 'changed' } })).toBe(false);
    const bad = (change: Record<string, unknown>) => validateFillCode({ ...valid, ...change });
    expect(bad({ token: 'x' }).ok).toBe(false);
    expect(validateFillCode({ ...valid, fields: undefined }).ok).toBe(false);
    expect(bad({ v: 2 }).ok).toBe(false);
    expect(bad({ kind: 'other' }).ok).toBe(false);
    expect(bad({ path: '/progress/edit' }).ok).toBe(false);
    expect(bad({ origin: `${ORIGIN}/progress` }).ok).toBe(false);
    expect(bad({ origin: 'javascript:alert(1)' }).ok).toBe(false);
    expect(bad({ task_id: '../users' }).ok).toBe(false);
    expect(bad({ task_title: '' }).ok).toBe(false);
    expect(bad({ task_title: 'x'.repeat(301) }).ok).toBe(false);
    expect(bad({ fields: { ...TEXTS, images: 'x' } }).ok).toBe(false);
    expect(bad({ fields: { ...TEXTS, notes: 'x'.repeat(2001) } }).ok).toBe(false);
    expect(bad({ sha256: { ...valid.sha256, notes: 'not-a-digest' } }).ok).toBe(false);
    expect(validateFillCode('{}').ok).toBe(false);
    expect(validateFillCode(null)).toEqual({ ok: false, problems: ['The fill code is not a JSON object.'] });
    expect(webOrigin('http://127.0.0.1:5174/dashboard')).toBe(ORIGIN);
    expect(webOrigin('http://user:pw@127.0.0.1:5174')).toBeNull();
    await expect(buildFillCode({ webUrl: 'not a url', taskId: TASK_ID, taskTitle: TITLE, ...TEXTS })).rejects.toThrow('not a valid http(s) address');
  });

  it('refuses a mismatched origin, path or task', async () => {
    const valid = await code();
    const page = { origin: ORIGIN, pathname: '/progress', search: `?taskId=${TASK_ID}`, text: `Progress\n${TITLE}\nToday's Progress Notes` };
    expect(checkFillTarget(valid, page)).toEqual([]);
    expect(checkFillTarget(valid, { ...page, origin: 'http://127.0.0.1:9999' })).toEqual(['Open Niyantran Progress from the link in Builder first.']);
    expect(checkFillTarget(valid, { ...page, pathname: '/dashboard' })).toEqual(['Open Niyantran Progress from the link in Builder first.']);
    expect(checkFillTarget(valid, { ...page, search: '?taskId=ffffffffffffffffffffffff' })).toEqual(['The task selected on this page is not the task of this fill code.']);
    expect(checkFillTarget(valid, { ...page, search: '' })).toEqual(['The task selected on this page is not the task of this fill code.']);
    expect(checkFillTarget(valid, { ...page, text: 'Progress\nAnother task' })).toEqual(['The task title from Builder is not shown on this page.']);
  });

  it('helper source uses no network, storage, click or other field ids', () => {
    const source = FILL_HELPER_SOURCE;
    expect(source.startsWith('javascript:(function(){')).toBe(true);
    for (const forbidden of [
      'fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB',
      'cookie', '.click(', '.submit(', 'requestSubmit', 'eval(', 'Function(', 'import(', 'innerHTML', 'outerHTML',
      'insertAdjacentHTML', 'postMessage', 'window.open', 'querySelectorAll', 'clipboard', 'navigator',
    ])
      expect(source, forbidden).not.toContain(forbidden);
    // The only fields it touches: the three ids, looked up one by one from this list.
    expect(source).toContain("K=['notes','achievements','blockers']");
    expect([...source.matchAll(/getElementById\(([^)]*)\)/g)].map((match) => match[1])).toEqual(['k']);
    expect([...source.matchAll(/querySelector\(([^)]*)\)/g)].map((match) => match[1])).toEqual(["'[data-bhiv-fill]'"]);
    expect(source).not.toMatch(/\bid\s*=|\.id\b|setAttribute\('id'/);
    // No "#" (a selector, or a fragment that would cut the bookmark) and no "%" (bookmark decoding).
    expect(source).not.toMatch(/[#%]/);
    expect(source).not.toMatch(/[^\x20-\x7E]/);
    // It sets values through the native textarea setter and announces them with a bubbling input event.
    expect(source).toContain("Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set");
    expect(source).toContain("new Event('input',{bubbles:true})");
    expect(source).toContain(FILL_HELPER_NIYANTRAN_COMMIT);
    // It parses as one script.
    expect(() => new vm.Script(source.slice('javascript:'.length))).not.toThrow();
  });

  it('published helper sha256 matches the source', () => {
    expect(createHash('sha256').update(FILL_HELPER_SOURCE, 'utf8').digest('hex')).toBe(FILL_HELPER_SHA256);
    expect(FILL_HELPER_SHA256).toMatch(/^[0-9a-f]{64}$/);
  });
});

// ---------------------------------------------------------------- the bookmarklet on a fake page

class FakeElement {
  tagName: string;
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  attributes: Record<string, string> = {};
  style: Record<string, string> = {};
  textContent = '';
  value = '';
  rows = 0;
  type = '';
  listeners: Record<string, ((event: { type: string }) => void)[]> = {};
  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }
  setAttribute(name: string, value: string) {
    this.attributes[name] = String(value);
  }
  appendChild(child: FakeElement) {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((item) => item !== this);
    this.parent = null;
  }
  addEventListener(type: string, listener: (event: { type: string }) => void) {
    (this.listeners[type] ||= []).push(listener);
  }
  focus() {}
  /** All text inside (what innerText would read while attached). */
  allText(): string {
    return [this.textContent, ...this.children.map((child) => child.allText())].join('\n');
  }
  find(predicate: (element: FakeElement) => boolean): FakeElement | null {
    if (predicate(this)) return this;
    for (const child of this.children) {
      const found = child.find(predicate);
      if (found) return found;
    }
    return null;
  }
}

/** Niyantran's three React-controlled textareas: the native setter and events are recorded. */
class FakeTextArea {
  tagName = 'TEXTAREA';
  stored = '';
  sets: string[] = [];
  events: { type: string; bubbles: boolean }[] = [];
  get value() {
    return this.stored;
  }
  set value(next: string) {
    this.sets.push(next);
    this.stored = next;
  }
  dispatchEvent(event: { type: string; bubbles: boolean }) {
    this.events.push(event);
    return true;
  }
}

interface FakePage {
  origin?: string;
  pathname?: string;
  search?: string;
  pageText?: string;
  /** Replace a field (for example a changed page where #notes is no longer a textarea). */
  fields?: Partial<Record<'notes' | 'achievements' | 'blockers', unknown>>;
}

function fakePage({ origin = ORIGIN, pathname = '/progress', search = `?taskId=${TASK_ID}`, pageText = `Progress\n${TITLE}\nToday's Progress Notes`, fields = {} }: FakePage = {}) {
  const textareas = { notes: new FakeTextArea(), achievements: new FakeTextArea(), blockers: new FakeTextArea() };
  const lookups: string[] = [];
  const queries: string[] = [];
  const body = new FakeElement('body');
  Object.defineProperty(body, 'innerText', { get: () => [pageText, ...body.children.map((child) => child.allText())].join('\n') });
  const document = {
    body,
    createElement: (tag: string) => new FakeElement(tag),
    getElementById: (id: string) => {
      lookups.push(id);
      return id in fields ? fields[id as keyof typeof fields] : (textareas as Record<string, unknown>)[id] ?? null;
    },
    querySelector: (selector: string) => {
      queries.push(selector);
      return selector === '[data-bhiv-fill]' ? body.find((element) => element.attributes['data-bhiv-fill'] === '1') : null;
    },
  };
  class FakeEvent {
    type: string;
    bubbles: boolean;
    constructor(type: string, init?: { bubbles?: boolean }) {
      this.type = type;
      this.bubbles = !!init?.bubbles;
    }
  }
  const sandbox: Record<string, unknown> = {
    document,
    location: { origin, pathname, search },
    URLSearchParams,
    HTMLTextAreaElement: FakeTextArea,
    Event: FakeEvent,
    TextEncoder,
    crypto: webcrypto,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const run = () => vm.runInContext(FILL_HELPER_SOURCE.slice('javascript:'.length), sandbox);
  const box = () => body.find((element) => element.attributes['data-bhiv-fill'] === '1');
  const fill = async (pasted: string) => {
    const helper = box()!;
    helper.find((element) => element.tagName === 'TEXTAREA')!.value = pasted;
    const button = helper.find((element) => element.tagName === 'BUTTON' && element.textContent === 'Fill')!;
    for (const listener of button.listeners.click ?? []) listener({ type: 'click' });
    // The checksums are computed asynchronously (Web Crypto).
    await new Promise((resolve) => setTimeout(resolve, 60));
    return helper.find((element) => element.attributes.role === 'status')!.textContent;
  };
  return { run, fill, box, body, textareas, lookups, queries };
}

describe('Fill helper on a fake Progress page (test double of Niyantran ae0ed40)', () => {
  it('fills only the three fields, through the native setter and a bubbling input event', async () => {
    const page = fakePage();
    page.run();
    expect(page.box()).not.toBeNull();
    const message = await page.fill(JSON.stringify(await code()));
    expect(message).toBe('Filled the three text fields. Check them, choose the percentage and press Submit in Niyantran yourself.');
    for (const key of ['notes', 'achievements', 'blockers'] as const) {
      expect(page.textareas[key].sets).toEqual([TEXTS[key]]);
      expect(page.textareas[key].events).toEqual([{ type: 'input', bubbles: true }]);
    }
    // Nothing else was looked up: no slider, no Submit button, no other id.
    expect([...new Set(page.lookups)].sort()).toEqual(['achievements', 'blockers', 'notes']);
    expect(page.queries).toEqual(['[data-bhiv-fill]']);
    // Running it again replaces its box instead of stacking a second one.
    page.run();
    expect(page.body.children.filter((child) => child.attributes['data-bhiv-fill'] === '1')).toHaveLength(1);
  });

  it('refuses another task, another page, a changed page, a tampered code and a foreign code', async () => {
    const valid = await code();
    const cases: [FakePage, string, string][] = [
      [{ search: '?taskId=ffffffffffffffffffffffff' }, JSON.stringify(valid), 'Not filled: the task selected on this page is not the task of this fill code. Open the link from Builder.'],
      [{ origin: 'http://127.0.0.1:9999' }, JSON.stringify(valid), 'Not filled: open Niyantran Progress from the link in Builder first.'],
      [{ pathname: '/dashboard' }, JSON.stringify(valid), 'Not filled: open Niyantran Progress from the link in Builder first.'],
      [{ pageText: 'Progress\nAnother task' }, JSON.stringify(valid), 'Not filled: the task title from Builder is not shown on this page.'],
      [{ fields: { notes: { tagName: 'INPUT' } } }, JSON.stringify(valid), 'Not filled: this page does not have the three text fields the helper expects (written for Niyantran ae0ed40). Copy the texts from Builder instead.'],
      [{ fields: { blockers: null } }, JSON.stringify(valid), 'Not filled: this page does not have the three text fields the helper expects (written for Niyantran ae0ed40). Copy the texts from Builder instead.'],
      [{}, JSON.stringify({ ...valid, fields: { ...valid.fields, notes: 'Tampered after copying.' } }), 'Not filled: a text does not match its checksum. Copy the fill code again.'],
      [{}, JSON.stringify({ ...valid, token: 'secret' }), 'Not filled: this is not a Builder fill code.'],
      [{}, JSON.stringify({ ...valid, fields: { ...valid.fields, notes: 'x'.repeat(2001) } }), 'Not filled: this is not a Builder fill code.'],
      [{}, 'not json', 'Not filled: the fill code is not valid JSON. Copy it again from Builder.'],
    ];
    for (const [setup, pasted, expected] of cases) {
      const page = fakePage(setup);
      page.run();
      expect(await page.fill(pasted)).toBe(expected);
      for (const key of ['notes', 'achievements', 'blockers'] as const) expect(page.textareas[key].sets).toEqual([]);
    }
  });

  it('does not count its own box as the task title on the page', async () => {
    // The pasted code holds the title, but the helper reads the page with its box removed.
    const page = fakePage({ pageText: 'Progress\nAnother task' });
    page.run();
    const helper = page.box()!;
    helper.find((element) => element.tagName === 'P')!.textContent += ` ${TITLE}`;
    expect(await page.fill(JSON.stringify(await code()))).toBe('Not filled: the task title from Builder is not shown on this page.');
    expect(page.textareas.notes.sets).toEqual([]);
  });

  it('keeps its own type in step with the fill code the page builds', async () => {
    const built: FillCode = await code();
    expect(Object.keys(built.fields)).toEqual(['notes', 'achievements', 'blockers']);
  });
});
