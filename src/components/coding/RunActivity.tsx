import { Bot, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { CodingRun } from '../../types/coding';
import { formatWhen, gateLabel, integrityView, registryTag, shortDigest, timelineItems } from './activity';
import { codeClass, paneTitleClass, toneText } from './ui';

/** Compact execution state; the Tests & terminal tab holds the logs. */
export function ExecutionSummary({ run }: { run: CodingRun }) {
  const results = run.details.execution?.commands || [];
  const failed = results.filter(item => item.status !== 'passed').length;
  let text = 'Not executed';
  let tone: keyof typeof toneText = 'neutral';
  if (run.status === 'running') { text = 'Isolated execution in progress'; tone = 'warning'; }
  else if (results.length) {
    text = `${results.length} command${results.length === 1 ? '' : 's'} · ${results.length - failed} passed · ${failed} not passed`;
    tone = failed ? 'error' : 'success';
  } else if (run.details.execution) { text = 'Execution stopped before any command result'; tone = 'error'; }
  return <section aria-label="Execution summary" className="space-y-1">
    <h3 className={paneTitleClass}>Execution</h3>
    <p className={`text-sm ${toneText[tone]}`}>{text}</p>
  </section>;
}

/** Run events and model calls in time order (bounded metadata only). */
export function RunTimeline({ run }: { run: CodingRun }) {
  const items = timelineItems(run);
  return <section aria-label="Run timeline" className="space-y-2">
    <h3 className={paneTitleClass}>Timeline</h3>
    {!items.length && <p className="text-sm text-surface-400">No events recorded.</p>}
    <ol className="relative space-y-3 border-l border-surface-800 pl-4">
      {items.map(item => <li key={item.key} className="relative text-sm">
        <span aria-hidden="true" className={`absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface-950 ${item.tone === 'error' ? 'bg-rose-500' : item.tone === 'success' ? 'bg-emerald-500' : item.tone === 'warning' ? 'bg-amber-500' : 'bg-surface-500'}`} />
        <p className={`font-medium ${toneText[item.tone]}`}>{item.title}</p>
        <p className="text-surface-500"><time dateTime={item.at}>{formatWhen(item.at)}</time></p>
        {item.detail.map((line, index) => <p key={index} className="break-words text-surface-400">{line}</p>)}
      </li>)}
    </ol>
  </section>;
}

/** details.integrity from the backend's test-integrity assessment; absent on older servers. */
export function IntegrityFlags({ run }: { run: CodingRun }) {
  const view = integrityView(run.details.integrity);
  return <section aria-label="Integrity assessment" className="space-y-2">
    <h3 className={`${paneTitleClass} flex items-center gap-2`}>
      {view.flags.length ? <ShieldAlert aria-hidden="true" className="h-4 w-4 text-amber-300" /> : <ShieldCheck aria-hidden="true" className="h-4 w-4 text-surface-400" />}
      Integrity flags
    </h3>
    {view.state === 'absent' && <p className="text-sm text-surface-400">Not reported by this server version. No integrity result is assumed.</p>}
    {view.state === 'pending' && <p className="text-sm text-surface-400">Assessed once a plan is proposed. No integrity result is assumed before that.</p>}
    {view.state === 'reported' && !view.flags.length && <p className="text-sm text-emerald-300">No integrity flags raised for the proposed changes.</p>}
    {view.flags.length > 0 && <ul className="space-y-1.5">
      {view.flags.map((flag, index) => <li key={`${flag.code}:${index}`} className="rounded-md border border-amber-800 bg-amber-950/30 px-2.5 py-1.5 text-sm text-amber-200">
        <span className="font-medium">{flag.label}</span> <span className={`${codeClass} opacity-80`}>({flag.code})</span>
        {flag.detail && <span className={`${codeClass} block break-all`}>{flag.detail}</span>}
      </li>)}
    </ul>}
    {view.protectedChecked === false && <p className="text-sm text-amber-300">Protected paths were not checked (no protected list available), so the integrity gate cannot pass.</p>}
    {view.state === 'reported' && <p className="text-sm text-surface-400">
      Integrity gate: <span className={`font-medium ${view.gate === 'pass' ? 'text-emerald-300' : view.gate === 'fail' ? 'text-amber-300' : 'text-surface-300'}`}>{gateLabel(view.gate)}</span>.
      {' '}This is the integrity check only. Reward eligibility also requires actual container execution and an execution verdict; it is decided in the evaluation dataset, not here. No training is performed.
    </p>}
    {view.method && <p className="text-sm text-surface-500">Method: {view.method}; evidence for a reviewer, not proof of intent.</p>}
  </section>;
}

/** What steered the run: agent identity, model and pinned source. */
export function AgentIdentity({ run }: { run: CodingRun }) {
  const { agent, model, snapshot } = run.details;
  return <section aria-label="Agent identity" className="space-y-1.5 text-sm">
    <h3 className={`${paneTitleClass} flex items-center gap-2`}><Bot aria-hidden="true" className="h-4 w-4 text-surface-400" />Agent identity</h3>
    <p className="break-words"><span className={codeClass}>{agent.id}@{agent.version}</span> <span className="inline-block whitespace-nowrap rounded border border-amber-700 px-1.5 text-amber-300">{registryTag(agent.registry_status)}</span></p>
    {agent.builder_studio && <p className="text-surface-400">Builder Studio version{agent.version_id ? <> <span className={`${codeClass} break-all`}>{agent.version_id}</span></> : null} · instruction {shortDigest(agent.instruction_sha256)}</p>}
    {agent.instruction_version && <p className="text-surface-400">Instructions: <span className={codeClass}>{agent.instruction_version}</span></p>}
    <p className="text-surface-400">Supervisor: {agent.supervisor || 'Not recorded'}</p>
    <p className="break-words text-surface-400">Model: {model.provider} / {model.model} · declared {model.version}</p>
    <p className="break-words text-surface-400">Provider-reported model: {run.details.resolved_model || 'Not reported'}</p>
    <p className="break-all text-surface-400">Source: <span className={codeClass}>{run.details.assignment.repository_id}@{snapshot.commit.slice(0, 12)}</span></p>
  </section>;
}
