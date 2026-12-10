import type { FillCode } from '../../types/daily';

/*
 * Option (e), the optional fill helper (Stage 1 contract 3.6; plan WS4 "End-of-day options").
 *
 * A bookmarklet the person runs in their OWN signed-in Niyantran tab, on Niyantran's own Progress
 * page. It opens a small paste box; on Fill it parses Builder's fill code and refuses unless the page
 * is the expected origin and /progress path, the `taskId` in the address is the code's task, the
 * page shows the code's task title, and each text matches its SHA-256. Then it sets only the three
 * text fields #notes, #achievements and #blockers (the native textarea value setter plus a bubbling
 * `input` event, so React sees the change) and nothing else: it never touches the percentage slider
 * or the Submit button, makes no network request, reads no storage or cookies, and needs no
 * credentials. The person checks the text, chooses the percentage and presses Submit in Niyantran.
 *
 * It was written against Niyantran ae0ed40 (client/src/pages/Progress.jsx: textareas #notes,
 * #blockers and #achievements) and is FRAGILE: when Niyantran's page changes, it refuses instead of
 * guessing, and the person copies the texts instead. It has not been run against a live Niyantran
 * page by its author; the opt-in check tests/fill_helper_local.mjs does that against the local stack.
 * The source has no "#" or "%" characters, so it survives being stored as a bookmark address.
 */

export const FILL_HELPER_NIYANTRAN_COMMIT = 'ae0ed40';

export const FILL_HELPER_SOURCE = [
  'javascript:(function(){',
  "var D=document,W=window,K=['notes','achievements','blockers'];",
  "var o=D.querySelector('[data-bhiv-fill]');if(o)o.remove();",
  "var b=D.createElement('div');b.setAttribute('data-bhiv-fill','1');b.setAttribute('role','dialog');b.setAttribute('aria-label','Builder fill helper');",
  "b.style.cssText='position:fixed;z-index:2147483647;right:16px;bottom:16px;width:380px;max-width:calc(100vw - 32px);display:flex;flex-direction:column;gap:8px;padding:12px;background:rgb(21,25,29);color:rgb(217,222,227);border:1px solid rgb(107,114,128);border-radius:8px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.5)';",
  "var t=D.createElement('p');t.style.margin='0';t.textContent='Builder fill helper for Niyantran Progress (written for Niyantran ae0ed40). Paste the fill code from Builder and press Fill. It fills only the three text fields; you choose the percentage and press Submit yourself.';",
  "var l=D.createElement('label');l.textContent='Fill code';l.style.cssText='display:flex;flex-direction:column;gap:4px';",
  "var a=D.createElement('textarea');a.rows=4;a.style.cssText='font:12px monospace;padding:6px;background:rgb(11,13,15);color:rgb(217,222,227);border:1px solid rgb(107,114,128);border-radius:6px';l.appendChild(a);",
  "var r=D.createElement('div');r.style.cssText='display:flex;gap:8px';",
  "var f=D.createElement('button');f.type='button';f.textContent='Fill';",
  "var c=D.createElement('button');c.type='button';c.textContent='Close';",
  'r.appendChild(f);r.appendChild(c);',
  "var m=D.createElement('p');m.setAttribute('role','status');m.style.margin='0';",
  'b.appendChild(t);b.appendChild(l);b.appendChild(r);b.appendChild(m);D.body.appendChild(b);a.focus();',
  'function s(x){m.textContent=x;}',
  "function h(u){return Array.prototype.map.call(new Uint8Array(u),function(x){return (x<16?'0':'')+x.toString(16);}).join('');}",
  "c.addEventListener('click',function(){b.remove();});",
  "f.addEventListener('click',function(){",
  "var p;try{p=JSON.parse(a.value);}catch(e){return s('Not filled: the fill code is not valid JSON. Copy it again from Builder.');}",
  "if(!p||typeof p!=='object'||Object.keys(p).sort().join()!=='fields,kind,origin,path,sha256,task_id,task_title,v'||p.v!==1||p.kind!=='bhiv-builder-fill'||typeof p.origin!=='string'||p.path!=='/progress'||typeof p.task_id!=='string'||typeof p.task_title!=='string'||!p.task_title||p.task_title.length>300||!p.fields||typeof p.fields!=='object'||!p.sha256||typeof p.sha256!=='object'||Object.keys(p.fields).sort().join()!=='achievements,blockers,notes'||Object.keys(p.sha256).sort().join()!=='achievements,blockers,notes'||K.some(function(k){return typeof p.fields[k]!=='string'||p.fields[k].length>2000||typeof p.sha256[k]!=='string';}))return s('Not filled: this is not a Builder fill code.');",
  "if(location.origin!==p.origin||location.pathname!==p.path)return s('Not filled: open Niyantran Progress from the link in Builder first.');",
  "if(new URLSearchParams(location.search).get('taskId')!==p.task_id)return s('Not filled: the task selected on this page is not the task of this fill code. Open the link from Builder.');",
  'b.remove();var v=D.body.innerText.indexOf(p.task_title)>=0;D.body.appendChild(b);',
  "if(!v)return s('Not filled: the task title from Builder is not shown on this page.');",
  'var e=K.map(function(k){return D.getElementById(k);});',
  "if(e.some(function(x){return !x||x.tagName!=='TEXTAREA';}))return s('Not filled: this page does not have the three text fields the helper expects (written for Niyantran ae0ed40). Copy the texts from Builder instead.');",
  "if(!W.crypto||!W.crypto.subtle)return s('Not filled: this page cannot check the fill code. Copy the texts from Builder instead.');",
  "Promise.all(K.map(function(k){return W.crypto.subtle.digest('SHA-256',new TextEncoder().encode(p.fields[k])).then(h);})).then(function(d){",
  "for(var i=0;i<3;i++)if(d[i]!==p.sha256[K[i]])return s('Not filled: a text does not match its checksum. Copy the fill code again.');",
  "var w=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;",
  "e.forEach(function(x,i){w.call(x,p.fields[K[i]]);x.dispatchEvent(new Event('input',{bubbles:true}));});",
  "s('Filled the three text fields. Check them, choose the percentage and press Submit in Niyantran yourself.');",
  "},function(){s('Not filled: the checksum could not be computed.');});",
  '});',
  '})();',
].join('');

/** SHA-256 (hex) of FILL_HELPER_SOURCE as UTF-8; Settings shows it, a unit test recomputes it. */
export const FILL_HELPER_SHA256 = 'fc8f3e4bdc64c8b959da84628198c6f0cd33531941ad85b24f9ae3ce7e6e5590';

// ------------------------------------------------------------------ fill codes

export const FILL_CODE_KEYS = ['fields', 'kind', 'origin', 'path', 'sha256', 'task_id', 'task_title', 'v'];
export const FILL_FIELDS = ['notes', 'achievements', 'blockers'] as const;
/** The same caps as the progress note (2,000 characters per text). */
export const FILL_TEXT_MAX = 2000;
export const FILL_TITLE_MAX = 300;
const SHA = /^[0-9a-f]{64}$/;
const TASK_ID = /^[A-Za-z0-9_-]{1,64}$/;

type Json = Record<string, unknown>;
const record = (value: unknown): Json | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null;
const sameKeys = (value: Json, keys: readonly string[]) => [...Object.keys(value)].sort().join() === [...keys].sort().join();

/** A web origin such as "http://127.0.0.1:5174" (http or https, nothing after the port). */
export function webOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.origin : null;
  } catch {
    return null;
  }
}

/** SHA-256 of a text as lowercase hex (Web Crypto; available in browsers on http://127.0.0.1 and https). */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The fill code for one task: the Niyantran web origin, the Progress path, the Niyantran task id and
 * title, the three texts and their SHA-256. Nothing else (no token, password or Builder id).
 */
export async function buildFillCode({
  webUrl,
  taskId,
  taskTitle,
  notes,
  achievements,
  blockers,
}: {
  webUrl: string;
  taskId: string;
  taskTitle: string;
  notes: string;
  achievements: string;
  blockers: string;
}): Promise<FillCode> {
  const origin = webOrigin(webUrl);
  if (!origin) throw new Error('The Niyantran web address is not a valid http(s) address.');
  const fields = { notes, achievements, blockers };
  const [a, b, c] = await Promise.all([sha256Hex(notes), sha256Hex(achievements), sha256Hex(blockers)]);
  return {
    v: 1,
    kind: 'bhiv-builder-fill',
    origin,
    path: '/progress',
    task_id: taskId,
    task_title: taskTitle,
    fields,
    sha256: { notes: a, achievements: b, blockers: c },
  };
}

/**
 * Checks a parsed fill code: exactly the expected keys, sizes and formats. The helper in the page
 * repeats these checks; it also recomputes the checksums before filling.
 */
export function validateFillCode(raw: unknown): { ok: true; code: FillCode } | { ok: false; problems: string[] } {
  const value = record(raw);
  if (!value) return { ok: false, problems: ['The fill code is not a JSON object.'] };
  const problems: string[] = [];
  if (!sameKeys(value, FILL_CODE_KEYS)) problems.push(`The fill code must have exactly these keys: ${FILL_CODE_KEYS.join(', ')}.`);
  if (value.v !== 1) problems.push('Unknown fill-code version.');
  if (value.kind !== 'bhiv-builder-fill') problems.push('This is not a Builder fill code.');
  if (value.path !== '/progress') problems.push('The fill code must target /progress.');
  if (typeof value.origin !== 'string' || webOrigin(value.origin) !== value.origin)
    problems.push('The fill code needs the Niyantran web origin (http or https, no path).');
  if (typeof value.task_id !== 'string' || !TASK_ID.test(value.task_id)) problems.push('The Niyantran task id is missing or invalid.');
  if (typeof value.task_title !== 'string' || !value.task_title.trim() || value.task_title.length > FILL_TITLE_MAX)
    problems.push(`The task title must have 1 to ${FILL_TITLE_MAX} characters.`);
  const fields = record(value.fields);
  const sha256 = record(value.sha256);
  if (!fields || !sameKeys(fields, FILL_FIELDS)) problems.push('The texts must be exactly notes, achievements and blockers.');
  else
    for (const key of FILL_FIELDS)
      if (typeof fields[key] !== 'string' || (fields[key] as string).length > FILL_TEXT_MAX)
        problems.push(`The ${key} text must be a string of at most ${FILL_TEXT_MAX} characters.`);
  if (!sha256 || !sameKeys(sha256, FILL_FIELDS)) problems.push('The checksums must be exactly notes, achievements and blockers.');
  else
    for (const key of FILL_FIELDS)
      if (typeof sha256[key] !== 'string' || !SHA.test(sha256[key] as string)) problems.push(`The ${key} checksum is not a SHA-256.`);
  return problems.length ? { ok: false, problems } : { ok: true, code: value as unknown as FillCode };
}

export interface FillPage {
  origin: string;
  pathname: string;
  search: string;
  /** The page's visible text (document.body.innerText), without the helper's own box. */
  text: string;
}

/** Why the helper would refuse to fill this page (empty when it would fill). */
export function checkFillTarget(code: Pick<FillCode, 'origin' | 'path' | 'task_id' | 'task_title'>, page: FillPage): string[] {
  const problems: string[] = [];
  if (page.origin !== code.origin || page.pathname !== code.path)
    problems.push('Open Niyantran Progress from the link in Builder first.');
  if (new URLSearchParams(page.search).get('taskId') !== code.task_id)
    problems.push('The task selected on this page is not the task of this fill code.');
  if (!page.text.includes(code.task_title)) problems.push('The task title from Builder is not shown on this page.');
  return problems;
}

/** Checks the three texts against their checksums (the helper does the same before filling). */
export async function fillCodeIntact(code: FillCode): Promise<boolean> {
  const hashes = await Promise.all(FILL_FIELDS.map((key) => sha256Hex(code.fields[key])));
  return FILL_FIELDS.every((key, index) => hashes[index] === code.sha256[key]);
}
