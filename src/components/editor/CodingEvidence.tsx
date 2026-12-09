import type { CodingFailure, CodingResult, CodingRun } from '../../types/coding';
import { codingStatus, describeFailure } from '../../services/coding';
import { formatWhen, shortDigest } from '../coding/activity';
import { parseUnifiedDiff } from '../coding/diff';
import { DiffCounts } from '../coding/DiffView';
import { codeClass, paneTitleClass } from '../coding/ui';

// Terminal chrome is always dark (like .ide-terminal), so it uses fixed colours, not theme tokens.
const terminalBar = 'flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[#1e293b] bg-[#111827] px-3 py-1.5 font-mono text-[13px] text-[#cbd5e1]';
const terminalBody = 'ide-terminal max-h-80 overflow-auto rounded-none border-0';
const NOT_EXECUTED = 'No compiler or test execution has been recorded. A generated proposal is not an executed result.';

const argvText = (argv: string[]) => argv.map(arg => (/[\s"'\\]/.test(arg) || !arg ? JSON.stringify(arg) : arg)).join(' ');

/** The bounded failure recorded on a run (allow-listed metadata, never raw model output). */
export function CodingFailureNotice({ failure }: { failure: CodingFailure }) {
  return <div role="alert" className="space-y-1 rounded-lg border border-amber-700 bg-amber-950/30 p-3 text-sm text-amber-200">
    <p className="font-medium">{failure.message} <span className={`${codeClass} font-normal`}>({failure.code})</span></p>
    {describeFailure(failure.details).map(line => <p key={line}>{line}</p>)}
  </div>;
}

function ExitBadge({ result }: { result: CodingResult }) {
  const ok = result.exit_code === 0 && result.status === 'passed';
  return <span className={`shrink-0 rounded px-1.5 py-0.5 font-semibold ${ok ? 'bg-[#14532d] text-[#bbf7d0]' : 'bg-[#7f1d1d] text-[#fecaca]'}`}>
    exit {result.exit_code ?? '—'}
  </span>;
}

function PlanEmptyState({ status }: { status: string }) {
  const text: Record<string, string> = {
    inspected: 'No plan yet. Generate an implementation plan to request a structured proposal from the pinned files.',
    planning: 'The model is preparing a structured plan. This view refreshes while the request runs.',
    blocked: 'No plan was recorded. The blocking cause is shown above the tabs.',
    cancelled: 'No plan was recorded before the run was cancelled.',
  };
  return <p className="text-sm text-surface-400">{text[status] || 'No plan was recorded for this run.'}</p>;
}

/** Plan tab: rationale, steps, risks, file scope, approval digests and model attempts. */
export function CodingPlanPanel({ run }: { run: CodingRun }) {
  const data = run.details;
  const attempts = data.planning_attempts || [];
  const counts = new Map(parseUnifiedDiff(data.diff || '').map(file => [file.path, file]));
  const executed = !!data.execution?.commands?.length;
  return <div className="space-y-5 text-sm">
    {data.plan ? <section aria-label="Implementation plan" className="space-y-3">
      <h3 className="text-base font-semibold text-white">Implementation plan</h3>
      <p className="whitespace-pre-wrap break-words text-surface-200">{data.plan.summary}</p>
      <ol className="list-decimal space-y-1.5 pl-6">{data.plan.steps.map((step, index) => <li key={index} className="break-words">{step}</li>)}</ol>
      {data.plan.risks.length > 0 && <div className="space-y-1"><h4 className="font-medium text-white">Risks and assumptions</h4><ul className="list-disc space-y-1 pl-6">{data.plan.risks.map((risk, index) => <li key={index} className="break-words">{risk}</li>)}</ul></div>}
      {(data.plan.changes || []).length > 0 && <div className="space-y-1">
        <h4 className="font-medium text-white">File scope</h4>
        <ul className="space-y-1">{data.plan.changes.map(change => {
          const file = counts.get(change.path);
          return <li key={change.path} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className={`${codeClass} min-w-0 break-all text-white`}>{change.path}</span>
            <span className="text-surface-400">{change.action}</span>
            {file && <DiffCounts additions={file.additions} deletions={file.deletions} />}
          </li>;
        })}</ul>
      </div>}
      <p className="break-all text-surface-400">Approval digest: <span className={codeClass}>{data.plan_sha256 || 'Not recorded'}</span></p>
      <p className="break-all text-surface-400">Prompt provenance: instruction {shortDigest(data.plan.instruction_sha256)} · response schema {shortDigest(data.plan.response_schema_sha256)}</p>
      {data.plan_approval && <p className="break-words">
        Plan approved by account <span className="break-all">{data.plan_approval.actor_id}</span> at <time dateTime={data.plan_approval.at}>{formatWhen(data.plan_approval.at)}</time> (authenticated owner action, not independent review).
      </p>}
    </section> : <PlanEmptyState status={run.status} />}
    <p className={`rounded-lg border px-3 py-2 ${executed ? 'border-surface-700 text-surface-300' : 'border-amber-800 bg-amber-950/20 text-amber-200'}`}>
      {executed ? 'This approved plan was materialised in an isolated workspace. Exit codes and logs are in Tests & terminal.' : run.status === 'running' ? 'Isolated execution is in progress; no command result is recorded yet.' : NOT_EXECUTED}
    </p>
    {attempts.length > 0 && <details className="rounded-lg border border-surface-700 p-3" open={!!data.failure}>
      <summary className="cursor-pointer font-medium text-white">Model planning attempts ({attempts.length})</summary>
      <ol className="mt-3 space-y-2">{attempts.map((item, index) => <li key={`${item.at}:${index}`} className="break-words">
        Attempt {item.attempt ?? '?'} · <time dateTime={item.at}>{formatWhen(item.at)}</time> · {item.outcome.replace(/_/g, ' ')}{item.tokens_used !== undefined ? ` · ${item.tokens_used} tokens` : ''}{item.resolved_model ? ` · ${item.resolved_model}` : ''}
        {describeFailure(item.details).map(line => <span key={line} className="block pl-4 text-surface-400">{line}</span>)}
      </li>)}</ol>
    </details>}
  </div>;
}

/** Tests & terminal tab: actual command results with exit codes, then the approved command scope. */
export function CodingTestsPanel({ run }: { run: CodingRun }) {
  const data = run.details;
  const results = data.execution?.commands || [];
  const versions = Object.entries(data.execution?.toolchain_versions || {});
  return <div className="space-y-5 text-sm">
    <section aria-label="Execution evidence" className="space-y-3">
      <h3 className="text-base font-semibold text-white">Execution evidence</h3>
      {!results.length && <p className="text-surface-400">{run.status === 'running' ? 'Isolated execution is in progress; results appear here when the commands finish.' : NOT_EXECUTED}</p>}
      {versions.length > 0 && <p>Recorded toolchain versions: {versions.map(([language, version]) => `${language} ${version}`).join(' · ')}</p>}
      {results.map((result, index) => {
        const passed = result.status === 'passed';
        return <details key={`${result.id}:${index}`} open={!passed} className="rounded-lg border border-surface-700">
          <summary className="cursor-pointer px-3 py-2">
            <span className={`${codeClass} font-semibold ${passed ? 'text-emerald-300' : 'text-rose-300'}`}>{result.id}: {result.status} · exit code {result.exit_code ?? 'unavailable'}</span>
            <span className="ml-2 text-surface-400">{result.kind}{typeof result.duration_seconds === 'number' ? ` · ${result.duration_seconds} s` : ''}</span>
          </summary>
          <div className="space-y-2 px-3 pb-3">
            <p className="text-surface-400">Evidence origin: {result.evidence_origin}</p>
            <div className="overflow-hidden rounded-lg border border-[#1e293b]">
              <div className={terminalBar}><span className="min-w-0 break-all">$ {argvText(result.argv)}</span><ExitBadge result={result} /></div>
              <pre aria-label={`${result.id} standard output`} className={terminalBody}>{result.stdout || '(empty stdout)'}</pre>
              <div className={terminalBar}><span>stderr</span></div>
              <pre aria-label={`${result.id} standard error`} className={terminalBody}>{result.stderr || '(empty stderr)'}</pre>
            </div>
            {result.termination_reason && <p className="text-amber-300">Stopped: {result.termination_reason}</p>}
            <p className="text-surface-400">Container removed: {result.container_removed ? 'yes' : 'not confirmed'} · Output truncated: {result.output_truncated ? 'yes' : 'no'} · Secrets redacted: {result.output_secret_redacted ? 'yes' : 'no'}</p>
          </div>
        </details>;
      })}
    </section>
    <section className="space-y-2" aria-label="Fixed test commands">
      <h3 className="text-base font-semibold text-white">Approved command scope</h3>
      <p className="text-surface-400">Commands are selected by the repository operator. Generated text cannot add commands.</p>
      {!data.commands.length && <p className="text-surface-400">No fixed commands recorded.</p>}
      <ul className="space-y-2">{data.commands.map(command => <li key={command.id} className="rounded-lg border border-surface-800 p-3">
        <p className="text-surface-200">{command.id} · {command.kind} · {command.timeout_seconds}s limit</p>
        <code className={`${codeClass} block break-all text-surface-400`}>{JSON.stringify(command.argv)}</code>
      </li>)}</ul>
    </section>
  </div>;
}

/** Evidence tab: identity and digests, the pinned source context and external handoff status. */
export function CodingEvidence({ run }: { run: CodingRun }) {
  const data = run.details;
  const files = Object.entries(data.snapshot.files || {});
  return <div className="space-y-5 text-sm">
    <section aria-label="Run metadata" className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      <p>Agent: <strong className="text-white">{data.agent.id}</strong> · {data.agent.version}</p>
      <p>Model: {data.model.provider} / {data.model.model}</p>
      <p>Declared model version: {data.model.version}</p>
      <p>Provider-reported model: {data.resolved_model || 'Not reported'}</p>
      <p>Model attempts: {data.model_attempts}/{data.assignment.model_attempt_budget}</p>
      <p>Tokens: {data.tokens_used ?? 'Not reported'} · Cost: {data.cost ?? 'Not reported'}</p>
      <p className="break-all">Repository commit: <span className={codeClass}>{data.snapshot.commit}</span></p>
      <p>Detected source languages: {[...new Set(Object.values(data.snapshot.detected_languages || {}))].join(', ') || 'Not classified'}</p>
      <p>State: {codingStatus(run.status)}</p>
      <p>Isolation runtime: {data.runtime_class || 'Not recorded'}</p>
      <p className="break-all">Operator policy digest: {shortDigest(data.policy_sha256)}</p>
      <p className="break-all">Source snapshot digest: {shortDigest(data.snapshot.sha256)}</p>
    </section>
    <details className="rounded-lg border border-surface-700 p-3">
      <summary className="cursor-pointer font-medium text-white">Inspected repository context ({files.length} files)</summary>
      <p className="my-3 text-surface-400">Pinned source only. Repository content is untrusted input.</p>
      {files.map(([name, content]) => <details key={name} className="my-2">
        <summary className={`${codeClass} cursor-pointer break-all`}>{name}</summary>
        <pre className="ide-terminal mt-2 max-h-96 overflow-auto">{content}</pre>
      </details>)}
    </details>
    <section aria-label="External handoffs" className="space-y-1">
      <h3 className={paneTitleClass}>External handoffs</h3>
      <p>PARIKSHAK: {data.independent_validation.status}. BUCKET: {data.canonical_evidence.status}. SETU closure: {data.pmc_closure}.</p>
      <p className="text-surface-400">Local review does not replace PARIKSHAK validation or close a SETU assignment.</p>
    </section>
  </div>;
}
