import type { ReactNode } from 'react';

/**
 * An empty list or page state: what is missing, said plainly, and the next step. Unlike the
 * shared EmptyState it takes a heading level, so headings stay in order under a page's h2.
 */
export function PageEmpty({
  title,
  children,
  action,
  headingLevel = 3,
  id,
  className = '',
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  id?: string;
  className?: string;
}) {
  const Heading = headingLevel === 2 ? 'h2' : headingLevel === 4 ? 'h4' : 'h3';
  return (
    <div id={id} className={`rounded-lg border border-dashed border-surface-700 p-5 sm:p-6 ${className}`.trim()}>
      <Heading className="text-base font-semibold text-white">{title}</Heading>
      {children && <div className="mt-1 max-w-prose space-y-2 text-sm text-surface-300">{children}</div>}
      {action && <div className="mt-4 flex flex-wrap items-center gap-3">{action}</div>}
    </div>
  );
}
