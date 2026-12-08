import { useState } from 'react';
import { Download } from 'lucide-react';
import { GenerationJobItem } from '../../types';
import { jobsApi } from '../../services/api';
import { Button } from '../common/Button';

export function ReviewEvidence({ job }: { job: GenerationJobItem }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const packet = await jobsApi.getEvidence(job.id);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' }),
      );
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `review-${job.id}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evidence download failed.');
    } finally {
      setBusy(false);
    }
  };
  const versioned = job.base_revision != null && !!job.proposal_sha256 && !!job.validation_json;
  return (
    <section
      aria-label="Review evidence"
      className="rounded-lg border border-line bg-elevated/70 px-3 py-2 text-xs text-ink-secondary shrink-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          <strong className="text-ink">Source review</strong> · {job.status.replace(/_/g, ' ')} ·{' '}
          {versioned
            ? `Based on revision ${job.base_revision}`
            : 'Legacy proposal: regenerate before approval'}
        </p>
        <Button
          size="sm"
          variant="outline"
          loading={busy}
          disabled={!versioned}
          onClick={download}
          icon={<Download className="w-3 h-3" />}
        >
          Download review packet
        </Button>
      </div>
      <p className="mt-1 text-ink-muted">
        Checks cover paths, size, action preconditions, and Python/JSON syntax. Other languages need
        manual syntax review. Code has not been executed or functionally tested. Independent
        acceptance is not recorded.
      </p>
      {job.proposal_sha256 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-ink-secondary">Proposal fingerprint</summary>
          <code className="break-all">SHA-256 {job.proposal_sha256}</code>
        </details>
      )}
      {error && (
        <p role="alert" className="text-rose-700 dark:text-rose-300 mt-1">
          {error}
        </p>
      )}
    </section>
  );
}
