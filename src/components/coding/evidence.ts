import type { CodingResult } from '../../types/coding';

/** The only evidence origin that records a command run in a real, isolated container. */
export const CONTAINER_ORIGIN = 'actual_container_execution';

/** True when the result was recorded by an actual container run (not a test double or fixture). */
export const isContainerRun = (result: Pick<CodingResult, 'evidence_origin'>) => result.evidence_origin === CONTAINER_ORIGIN;

/** The recorded origin in words, verbatim apart from underscores ("offline test double"). */
export const originText = (origin?: string | null) => (origin?.trim() ? origin.trim().replace(/_/g, ' ') : 'not reported');

/**
 * Colour a result earns. Passed and failed are green and red only for an actual container run;
 * a test double, fixture or unreported origin stays neutral whatever it says.
 */
export function resultTone(result: Pick<CodingResult, 'evidence_origin' | 'status'>): 'success' | 'error' | 'neutral' {
  if (!isContainerRun(result)) return 'neutral';
  return result.status === 'passed' ? 'success' : 'error';
}

/** Every recorded result came from an actual container run. */
export const allContainerRuns = (results: Pick<CodingResult, 'evidence_origin'>[]) => results.length > 0 && results.every(isContainerRun);

/** The distinct origins of a run's results, in words ("offline test double"). */
export const originsOf = (results: Pick<CodingResult, 'evidence_origin'>[]) => [...new Set(results.map(item => originText(item.evidence_origin)))];

/** "1.2 s", "45 s", or null when the runner did not record a duration. */
export function durationText(seconds?: number | null): string | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return null;
  return `${seconds < 10 ? Math.round(seconds * 10) / 10 : Math.round(seconds)} s`;
}
