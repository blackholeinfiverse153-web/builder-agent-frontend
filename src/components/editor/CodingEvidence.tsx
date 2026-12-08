import type { CodingRun } from '../../types/coding';
import { codingStatus } from '../../services/coding';

const terminal =
  'whitespace-pre-wrap break-words rounded-lg bg-elevated border border-line p-4 text-sm font-mono text-ink max-h-96 overflow-auto';

export function CodingEvidence({ run }: { run: CodingRun }) {
  const data = run.details;
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 text-sm text-ink-secondary">
      <p>Agent: <strong className="text-ink">{data.agent.id}</strong> · {data.agent.version}</p>
      <p>Model: {data.model.provider} / {data.model.model}</p>
      <p>Declared model version: {data.model.version}</p>
      <p>Provider-reported model: {data.resolved_model || 'Not reported'}</p>
      <p>Model attempts: {data.model_attempts}/{data.assignment.model_attempt_budget}</p>
      <p>Tokens: {data.tokens_used ?? 'Not reported'} · Cost: {data.cost ?? 'Not reported'}</p>
      <p className="break-all">Repository commit: {data.snapshot.commit}</p>
      <p>Detected source languages: {[...new Set(Object.values(data.snapshot.detected_languages || {}))].join(', ') || 'Not classified'}</p>
      <p>State: {codingStatus(run.status)}</p>
    </div>
    {data.failure && <div role="alert" className="p-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/20 dark:text-amber-200">{data.failure.message} <span className="text-sm">({data.failure.code})</span></div>}
    <details className="rounded-lg border border-line-strong p-4">
      <summary className="cursor-pointer font-medium text-ink">Inspected repository context ({Object.keys(data.snapshot.files).length} files)</summary>
      <p className="text-sm text-ink-muted my-3">Pinned source only. Repository content is untrusted input.</p>
      {Object.entries(data.snapshot.files).map(([name, content]) => <details key={name} className="my-3"><summary className="cursor-pointer font-mono text-sm text-ink-secondary">{name}</summary><pre className={terminal}>{content}</pre></details>)}
    </details>
    {data.plan && <section aria-label="Implementation plan" className="space-y-3">
      <h3 className="text-lg font-semibold text-ink">Implementation plan</h3>
      <p className="text-ink-secondary">{data.plan.summary}</p>
      <ol className="list-decimal pl-6 space-y-2 text-ink-secondary">{data.plan.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      {data.plan.risks.length > 0 && <div><h4 className="font-medium text-ink">Risks and assumptions</h4><ul className="list-disc pl-6 text-ink-secondary">{data.plan.risks.map((risk, index) => <li key={index}>{risk}</li>)}</ul></div>}
      <p className="text-sm break-all text-ink-muted">Approval digest: {data.plan_sha256}</p>
      <h4 className="font-medium text-ink">Proposed source diff</h4>
      <pre aria-label="Source diff" className={terminal}>{data.diff || 'No diff recorded.'}</pre>
    </section>}
    <section className="space-y-3" aria-label="Fixed test commands">
      <h3 className="text-lg font-semibold text-ink">Approved command scope</h3>
      <p className="text-sm text-ink-muted">Commands are selected by the repository operator. Generated text cannot add commands.</p>
      {data.commands.map(command => <div key={command.id} className="border border-line rounded p-3 bg-panel"><p className="text-ink">{command.id} · {command.kind} · {command.timeout_seconds}s limit</p><code className="text-sm break-all text-ink-secondary">{JSON.stringify(command.argv)}</code></div>)}
    </section>
    <section aria-label="Execution evidence" className="space-y-3">
      <h3 className="text-lg font-semibold text-ink">Execution evidence</h3>
      {!data.execution?.commands.length && <p className="text-ink-muted">No compiler or test execution has been recorded. A generated proposal is not an executed result.</p>}
      {data.execution?.commands.map((result, index) => <details key={`${result.id}:${index}`} open={result.status !== 'passed'} className="rounded-lg border border-line-strong p-4">
        <summary className="cursor-pointer font-medium text-ink">{result.id}: {result.status} · exit code {result.exit_code ?? 'unavailable'}</summary>
        <p className="text-sm my-2 text-ink-muted">Evidence origin: {result.evidence_origin} · {result.duration_seconds ?? 'Unknown'} seconds</p>
        <code className="block text-sm my-2 break-all text-ink-secondary">{JSON.stringify(result.argv)}</code>
        <h4 className="text-sm mt-3 text-ink-secondary">Standard output</h4><pre className={terminal}>{result.stdout || '(empty)'}</pre>
        <h4 className="text-sm mt-3 text-ink-secondary">Standard error</h4><pre className={terminal}>{result.stderr || '(empty)'}</pre>
        {result.termination_reason && <p className="text-amber-700 dark:text-amber-300">Stopped: {result.termination_reason}</p>}
        <p className="text-sm mt-2 text-ink-muted">Container removed: {result.container_removed ? 'yes' : 'not confirmed'} · Output truncated: {result.output_truncated ? 'yes' : 'no'} · Secrets redacted: {result.output_secret_redacted ? 'yes' : 'no'}</p>
      </details>)}
    </section>
    {data.review && <section className="border border-line-strong rounded-lg p-4 bg-elevated/40"><h3 className="font-semibold text-ink">Recorded review: {data.review.decision.replace(/_/g, ' ')}</h3><p className="text-ink-secondary">{data.review.comment}</p><p className="text-sm mt-2 text-ink-muted">Reviewer account: {data.review.actor_id} · {data.review.at}</p></section>}
    <details className="border border-line-strong rounded-lg p-4"><summary className="cursor-pointer text-ink font-medium">Run history and external handoffs</summary>
      <ol className="mt-3 space-y-2 text-sm text-ink-secondary">{data.events.map(event => <li key={event.revision}>{event.at} · {event.event.replace(/_/g, ' ')} · revision {event.revision}</li>)}</ol>
      <p className="mt-3 text-ink-muted">PARIKSHAK: {data.independent_validation.status}. BUCKET: {data.canonical_evidence.status}. SETU closure: {data.pmc_closure}.</p>
    </details>
  </div>;
}
