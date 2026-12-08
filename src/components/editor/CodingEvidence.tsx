import type { CodingRun } from '../../types/coding';
import { codingStatus, describeFailure } from '../../services/coding';

const terminal = 'whitespace-pre-wrap break-words rounded-lg bg-surface-950 border border-surface-800 p-4 text-sm font-mono max-h-96 overflow-auto';
const short = (value?: string) => value ? `${value.slice(0, 12)}…` : 'Not recorded';

export function CodingEvidence({ run }: { run: CodingRun }) {
  const data = run.details;
  const attempts = data.planning_attempts || [];
  const versions = Object.entries(data.execution?.toolchain_versions || {});
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 text-sm">
      <p>Agent: <strong>{data.agent.id}</strong> · {data.agent.version}</p>
      <p>Model: {data.model.provider} / {data.model.model}</p>
      <p>Declared model version: {data.model.version}</p>
      <p>Provider-reported model: {data.resolved_model || 'Not reported'}</p>
      <p>Model attempts: {data.model_attempts}/{data.assignment.model_attempt_budget}</p>
      <p>Tokens: {data.tokens_used ?? 'Not reported'} · Cost: {data.cost ?? 'Not reported'}</p>
      <p className="break-all">Repository commit: {data.snapshot.commit}</p>
      <p>Detected source languages: {[...new Set(Object.values(data.snapshot.detected_languages || {}))].join(', ') || 'Not classified'}</p>
      <p>State: {codingStatus(run.status)}</p>
      <p>Isolation runtime: {data.runtime_class || 'Not recorded'}</p>
      <p className="break-all">Operator policy digest: {short(data.policy_sha256)}</p>
    </div>
    {data.failure && <div role="alert" className="p-4 rounded-lg border border-amber-700 bg-amber-950/20 text-amber-200 space-y-1">
      <p>{data.failure.message} <span className="text-sm">({data.failure.code})</span></p>
      {describeFailure(data.failure.details).map(line => <p key={line} className="text-sm">{line}</p>)}
    </div>}
    {attempts.length > 0 && <details className="rounded-lg border border-surface-700 p-4" open={!!data.failure}>
      <summary className="cursor-pointer font-medium">Model planning attempts ({attempts.length})</summary>
      <ol className="mt-3 space-y-2 text-sm">{attempts.map((item, index) => <li key={`${item.at}:${index}`}>
        Attempt {item.attempt ?? '?'} · {item.at} · {item.outcome.replace(/_/g, ' ')}{item.tokens_used !== undefined ? ` · ${item.tokens_used} tokens` : ''}{item.resolved_model ? ` · ${item.resolved_model}` : ''}
        {describeFailure(item.details).map(line => <span key={line} className="block pl-4 text-surface-400">{line}</span>)}
      </li>)}</ol>
    </details>}
    <details className="rounded-lg border border-surface-700 p-4">
      <summary className="cursor-pointer font-medium">Inspected repository context ({Object.keys(data.snapshot.files).length} files)</summary>
      <p className="text-sm text-surface-400 my-3">Pinned source only. Repository content is untrusted input.</p>
      {Object.entries(data.snapshot.files).map(([name, content]) => <details key={name} className="my-3"><summary className="cursor-pointer font-mono text-sm">{name}</summary><pre className={terminal}>{content}</pre></details>)}
    </details>
    {data.plan && <section aria-label="Implementation plan" className="space-y-3">
      <h3 className="text-lg font-semibold text-white">Implementation plan</h3>
      <p>{data.plan.summary}</p>
      <ol className="list-decimal pl-6 space-y-2">{data.plan.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      {data.plan.risks.length > 0 && <div><h4 className="font-medium">Risks and assumptions</h4><ul className="list-disc pl-6">{data.plan.risks.map((risk, index) => <li key={index}>{risk}</li>)}</ul></div>}
      <p className="text-sm break-all">Approval digest: {data.plan_sha256}</p>
      <p className="text-sm break-all">Prompt provenance: instruction {short(data.plan.instruction_sha256)} · response schema {short(data.plan.response_schema_sha256)}</p>
      {data.plan_approval && <p className="text-sm break-all">Plan approved by account {data.plan_approval.actor_id} at {data.plan_approval.at} (authenticated owner action, not independent review).</p>}
      <h4 className="font-medium">Proposed source diff</h4>
      <pre aria-label="Source diff" className={terminal}>{data.diff || 'No diff recorded.'}</pre>
    </section>}
    <section className="space-y-3" aria-label="Fixed test commands">
      <h3 className="text-lg font-semibold text-white">Approved command scope</h3>
      <p className="text-sm text-surface-400">Commands are selected by the repository operator. Generated text cannot add commands.</p>
      {data.commands.map(command => <div key={command.id} className="border border-surface-800 rounded p-3"><p>{command.id} · {command.kind} · {command.timeout_seconds}s limit</p><code className="text-sm break-all">{JSON.stringify(command.argv)}</code></div>)}
    </section>
    <section aria-label="Execution evidence" className="space-y-3">
      <h3 className="text-lg font-semibold text-white">Execution evidence</h3>
      {!data.execution?.commands.length && <p className="text-surface-400">No compiler or test execution has been recorded. A generated proposal is not an executed result.</p>}
      {versions.length > 0 && <p className="text-sm">Recorded toolchain versions: {versions.map(([language, version]) => `${language} ${version}`).join(' · ')}</p>}
      {data.execution?.commands.map((result, index) => <details key={`${result.id}:${index}`} open={result.status !== 'passed'} className="rounded-lg border border-surface-700 p-4">
        <summary className="cursor-pointer font-medium">{result.id}: {result.status} · exit code {result.exit_code ?? 'unavailable'}</summary>
        <p className="text-sm my-2">Evidence origin: {result.evidence_origin} · {result.duration_seconds ?? 'Unknown'} seconds</p>
        <code className="block text-sm my-2 break-all">{JSON.stringify(result.argv)}</code>
        <h4 className="text-sm mt-3">Standard output</h4><pre className={terminal}>{result.stdout || '(empty)'}</pre>
        <h4 className="text-sm mt-3">Standard error</h4><pre className={terminal}>{result.stderr || '(empty)'}</pre>
        {result.termination_reason && <p className="text-amber-300">Stopped: {result.termination_reason}</p>}
        <p className="text-sm mt-2">Container removed: {result.container_removed ? 'yes' : 'not confirmed'} · Output truncated: {result.output_truncated ? 'yes' : 'no'} · Secrets redacted: {result.output_secret_redacted ? 'yes' : 'no'}</p>
      </details>)}
    </section>
    {data.review && <section className="border border-surface-700 rounded-lg p-4"><h3 className="font-semibold">Recorded review: {data.review.decision.replace(/_/g, ' ')}</h3><p>{data.review.comment}</p><p className="text-sm mt-2">Reviewer account: {data.review.actor_id} · {data.review.at}</p></section>}
    <details className="border border-surface-700 rounded-lg p-4"><summary className="cursor-pointer">Run history and external handoffs</summary>
      <ol className="mt-3 space-y-2 text-sm">{data.events.map(event => <li key={event.revision}>{event.at} · {event.event.replace(/_/g, ' ')} · revision {event.revision}</li>)}</ol>
      <p className="mt-3">PARIKSHAK: {data.independent_validation.status}. BUCKET: {data.canonical_evidence.status}. SETU closure: {data.pmc_closure}.</p>
    </details>
  </div>;
}
