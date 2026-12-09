import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  /** What is empty, said plainly ("No projects yet"). */
  title: string;
  /** What to do next, and why it matters. */
  description: string;
  /** A Button for the next step... */
  actionLabel?: string;
  onAction?: () => void;
  /** ...or any control, such as a ButtonLink to another page. */
  action?: React.ReactNode;
  /** The heading level that follows the surrounding headings (h3 under a page's h2 by default). */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** An empty list is an invitation to act: say what is missing and offer the next step. */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  action,
  headingLevel = 3,
  className = '',
}) => {
  const Heading = headingLevel === 2 ? 'h2' : headingLevel === 4 ? 'h4' : 'h3';
  return (
    <div className={`flex items-start gap-4 rounded-lg border border-dashed border-surface-700 p-5 sm:p-6 ${className}`.trim()}>
      {icon && (
        <span aria-hidden="true" className="mt-0.5 shrink-0 text-surface-400">
          {icon}
        </span>
      )}
      <div className="min-w-0 space-y-1">
        <Heading className="text-base font-semibold text-white">{title}</Heading>
        <p className="max-w-prose text-sm text-surface-300">{description}</p>
        {(action || (actionLabel && onAction)) && (
          <div className="pt-3">
            {action ?? (
              <Button variant="primary" onClick={onAction}>
                {actionLabel}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
