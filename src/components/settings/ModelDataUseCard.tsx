import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { errorText } from '../../services/coding';
import { agentRuntimeApi } from '../../services/agentRuntime';
import type { DataUseView } from '../../types/agentRuntime';

/** Google's terms for Gemini requests, in Builder's words (the server sends the same notice). */
export const DATA_USE_NOTICE =
  'Builder sends model requests (coding plans, task guidance and drafts) to Google Gemini. On a paid key Google logs them for a limited time to detect misuse; on an unpaid key Google may use them to improve its products, and people may read them.';
/*
 * What the gate does, in words, from the server's own view (GET /agent/data-use). A newer server
 * reports `synthetic_data_classes`: its repository mark covers only the repository's files and the
 * runs written for it, and a run's task text and Niyantran text are left out (and recorded as left
 * out) unless the operator states they are synthetic. An older server, without that field, sent a
 * synthetic repository's run whole, the linked task's text included; its texts say so. Each run's
 * Plan tab lists exactly what its request carried and what was left out.
 */
export const NOT_ATTESTED_TEXT =
  'Not confirmed — Gemini receives only what the operator marked synthetic (below) and test-harness data; other real code, task text, documents and Niyantran text are not sent. A coding run on a synthetic repository leaves its linked task’s text and Niyantran text out unless they are marked synthetic too.';
export const NOT_ATTESTED_WHOLE_RUN_TEXT =
  'Not confirmed — Gemini receives only test-harness data and coding runs on repositories the operator marked synthetic. Such a run’s request goes whole and may include its linked task’s text and Niyantran text (each run’s Plan tab lists what it carried); other real code, task text, documents and Niyantran text are not sent.';
export const attestedText = (attestation: string) => `Paid tier confirmed: ${attestation}`;
export const NO_CONSENT_TEXT =
  'None. Builder sends Gemini no documents, Figma files or Niyantran text, except Niyantran text the operator stated is synthetic (below).';
export const NO_CONSENT_WHOLE_RUN_TEXT =
  'None. Builder refuses Gemini requests that carry documents, Figma files or Niyantran text, except a coding run on a repository marked synthetic (below).';
export const SYNTHETIC_MARK_TEXT =
  'The operator marks a repository synthetic when its content is test material: its files and the runs written for it may reach Gemini without the paid tier. The mark does not cover a linked task’s text or Niyantran text.';
export const SYNTHETIC_MARK_WHOLE_RUN_TEXT =
  'The operator marks a repository synthetic when its content is test material. Its coding runs reach Gemini without the paid tier, and the mark covers the whole run request: the files, the assignment and, for a task-linked run, the task’s approved plan (with Niyantran text when the task came from Niyantran). The mark describes the repository, not the task or what someone types into a run.';
export const SYNTHETIC_DATA_TEXT =
  'Only on a development or test server, and only as the operator states it (MODEL_SYNTHETIC_DATA_CLASSES); Builder never infers it. Text stated synthetic may reach Gemini without the paid tier.';

const CLASS_NAMES: Record<string, string> = {
  documents: 'documents',
  figma: 'Figma files',
  niyantran_text: 'Niyantran text',
  task_text: 'task text',
};
const SCOPE_TEXT: Record<string, string> = {
  all_gemini_calls: 'Every Gemini call that carries real content: coding plans, task guidance and Builder Workspace source proposals.',
};

export type DataUseState =
  | { status: 'loading' }
  | { status: 'ready'; view: DataUseView }
  | { status: 'error'; message: string };

/** One label/value pair, laid out like the other "Set on the server" cards. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="text-sm font-medium text-surface-400">{label}</dt>
      <dd className="min-w-0 space-y-1 text-sm text-surface-100">{children}</dd>
    </div>
  );
}

/**
 * The provider data-use gate as the operator set it. A confirmed paid tier is a setting, shown in
 * ink (never green); without it the gate sends Gemini only synthetic material. No hooks, so each
 * state can be rendered in tests.
 */
export function ModelDataUseView({ state, onRetry }: { state: DataUseState; onRetry: () => void }) {
  if (state.status === 'loading') return <p className="text-sm text-surface-400">Loading the model data-use settings…</p>;
  if (state.status === 'error')
    return (
      <div className="space-y-2">
        <p role="alert" className="break-words text-sm text-rose-300">
          The model data-use settings could not load: {state.message}
        </p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  const view = state.view;
  const attestation = view.paid_tier_attested && view.attestation?.trim() ? view.attestation.trim() : null;
  const named = (list: string[] | undefined) => (list ?? []).map((name) => CLASS_NAMES[name] ?? name.replace(/_/g, ' '));
  const consented = named(view.external_data_classes);
  const synthetic = view.synthetic_repositories;
  // A newer server reports the classes stated synthetic; an older one sent a synthetic run whole.
  const statedSynthetic = Array.isArray(view.synthetic_data_classes) ? named(view.synthetic_data_classes) : null;
  const newer = statedSynthetic !== null;
  return (
    <div className="space-y-3" data-testid="model-data-use">
      <p className="max-w-prose text-sm text-surface-200">{view.notice?.trim() || DATA_USE_NOTICE}</p>
      <dl className="divide-y divide-surface-800 border-t border-surface-800">
        <Row label="Gemini tier">
          <p data-testid="data-use-attestation" className="break-words text-white">
            {attestation ? attestedText(attestation) : newer ? NOT_ATTESTED_TEXT : NOT_ATTESTED_WHOLE_RUN_TEXT}
          </p>
          {view.paid_tier_attested && !attestation && (
            <p className="text-amber-300">The server reports a paid tier but no attestation text; ask the operator to record it.</p>
          )}
        </Row>
        <Row label="Checked before">
          <p>{SCOPE_TEXT[view.gate_scope] ?? view.gate_scope.replace(/_/g, ' ')}</p>
        </Row>
        <Row label="Also allowed to Gemini">
          <p>{consented.length ? consented.join(', ') : newer ? NO_CONSENT_TEXT : NO_CONSENT_WHOLE_RUN_TEXT}</p>
          {consented.length > 0 && !view.paid_tier_attested && (
            <p className="text-surface-400">These apply only once the paid tier is confirmed.</p>
          )}
        </Row>
        <Row label="Synthetic repositories">
          <p className="break-words">
            {synthetic === null
              ? 'Not known: the coding manifest could not be loaded.'
              : synthetic.length
                ? <span className="font-mono text-[13px]">{synthetic.join(', ')}</span>
                : 'None marked synthetic that you can see.'}
          </p>
          <p className="text-surface-400">{newer ? SYNTHETIC_MARK_TEXT : SYNTHETIC_MARK_WHOLE_RUN_TEXT}</p>
        </Row>
        {statedSynthetic && (
          <Row label="Data stated synthetic">
            <p data-testid="data-use-synthetic-data">{statedSynthetic.length ? statedSynthetic.join(', ') : 'None.'}</p>
            <p className="text-surface-400">{SYNTHETIC_DATA_TEXT}</p>
          </Row>
        )}
      </dl>
      <p className="text-sm text-surface-400">
        The operator sets these on the server (GEMINI_PAID_TIER_ATTESTED, GEMINI_PAID_TIER_ATTESTATION,
        MODEL_EXTERNAL_DATA_CLASSES{newer ? ', MODEL_SYNTHETIC_DATA_CLASSES' : ''}); they cannot be changed here. Other providers keep
        their own per-repository rule.
      </p>
    </div>
  );
}

/** Settings card body: loads GET /agent/data-use for builder accounts. */
export function ModelDataUseCard() {
  const { user } = useAuth();
  const candidate = user?.role === 'candidate';
  const [state, setState] = useState<DataUseState>({ status: 'loading' });
  const live = useRef(true);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const seq = ++sequence.current;
    setState({ status: 'loading' });
    try {
      const view = await agentRuntimeApi.dataUse();
      if (live.current && seq === sequence.current) setState({ status: 'ready', view });
    } catch (error) {
      if (live.current && seq === sequence.current) setState({ status: 'error', message: errorText(error) });
    }
  }, []);
  useEffect(() => {
    live.current = true;
    if (!candidate) void load();
    return () => {
      live.current = false;
      sequence.current += 1;
    };
  }, [load, candidate]);
  if (candidate) return <p className="text-sm text-surface-300">Model data use is shown to builder accounts.</p>;
  return <ModelDataUseView state={state} onRetry={() => void load()} />;
}
