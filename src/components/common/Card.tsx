import React from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  headerAction?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * A flat sheet: 8px radius, one 1px rule, no shadow, blur or gradient. The white sheet on the
 * desk grey (light) or the graphite sheet on the darker page (dark) carries the separation.
 */
export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  icon,
  headerAction,
  footer,
  className = '',
  children,
}) => {
  return (
    <div className={`rounded-lg border border-surface-800 bg-surface-900 flex flex-col ${className}`.trim()}>
      {(title || headerAction) && (
        <div className="px-4 py-3 sm:px-5 border-b border-surface-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && (
              <span aria-hidden="true" className="text-surface-400 shrink-0">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {title && <h3 className="text-base font-semibold text-white">{title}</h3>}
              {subtitle && <p className="text-sm text-surface-400 mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      <div className="p-4 sm:p-5 flex-1">{children}</div>
      {footer && <div className="px-4 py-3 sm:px-5 border-t border-surface-800 text-sm text-surface-400">{footer}</div>}
    </div>
  );
};
