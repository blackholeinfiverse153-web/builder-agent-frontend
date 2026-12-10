import { useState } from 'react';
import { ChevronRight, Download } from 'lucide-react';
import { GenerationJobItem } from '../../types';
import { jobsApi } from '../../services/api';
import { Button } from '../common/Button';

/**
 * One-line source review strip. The line itself keeps the status, the revision the proposal
 * is based on and the fact that code was not executed visible, as facts side by side (no
 * middle-dot string); what the checks cover and the proposal fingerprint sit in a disclosure,
 * so the strip does not take space from the panes.
 */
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
      setError(err instanceof Error ? `${err.message} Try the download again.` : 'Evidence download failed. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const versioned = job.base_revision != null && !!job.proposal_sha256 && !!job.validation_json;
  const legacyId = `review-evidence-legacy-${job.id}`;
  return (
    <section
      aria-label="Review evidence"
      data-testid="review-evidence"
      className="rounded-lg border border-surface-800 bg-surface-900 px-3 py-1 text-sm text-surface-300 shrink-0"
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        {/* The 20rem basis lets the download button wrap below on a phone instead of
            squeezing the line into a narrow column. */}
        <details
          data-testid="review-evidence-details"
          className="group min-w-0 flex-1 basis-80 py-2"
        >
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-0.5 [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-surface-400 transition-transform group-open:rotate-90"
            />
            <span>
              <strong className="font-semibold text-white">Source review:</strong>{' '}
              {job.status.replace(/_/g, ' ')}
            </span>
            {versioned ? (
              <span>Based on revision {job.base_revision}</span>
            ) : (
              <span id={legacyId} className="text-amber-300">
                Legacy proposal: regenerate before approval
              </span>
            )}
            {/* An honesty fact, not a call to act: ink, not amber. */}
            <span className="font-medium text-surface-100">Code has not been executed</span>
            <span className="font-medium text-brand-300 underline decoration-dotted underline-offset-4">
              What was checked
            </span>
          </summary>
          <div className="mt-1.5 max-w-prose space-y-1 pl-7 leading-relaxed">
            <p>
              Checks cover paths, size, action preconditions, and Python/JSON syntax. Other languages
              need manual syntax review. Code has not been executed or functionally tested.
              Independent acceptance is not recorded.
            </p>
            {job.proposal_sha256 && (
              <p className="break-all">
                Proposal fingerprint: <code className="font-mono">SHA-256 {job.proposal_sha256}</code>
              </p>
            )}
          </div>
        </details>
        <Button
          variant="outline"
          loading={busy}
          disabled={!versioned}
          aria-describedby={versioned ? undefined : legacyId}
          onClick={download}
          icon={<Download aria-hidden="true" className="w-4 h-4" />}
        >
          Download review packet
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-rose-300 pb-1">
          {error}
        </p>
      )}
    </section>
  );
}
