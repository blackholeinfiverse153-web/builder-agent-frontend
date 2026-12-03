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
    <div className={`rounded-xl border border-surface-800 bg-surface-900/60 shadow-sm flex flex-col min-w-0 ${className}`}>
      {(title || headerAction) && (
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-surface-800/90 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && <span className="text-surface-400 shrink-0">{icon}</span>}
            <div className="min-w-0">
              {title && <h3 className="text-sm font-semibold text-white tracking-tight truncate">{title}</h3>}
              {subtitle && <p className="text-xs text-surface-400 mt-0.5 truncate">{subtitle}</p>}
            </div>
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      <div className="p-4 sm:p-5 flex-1 min-w-0">{children}</div>
      {footer && (
        <div className="px-4 sm:px-5 py-3 border-t border-surface-800/90 bg-surface-950/50 rounded-b-xl text-xs text-surface-400">
          {footer}
        </div>
      )}
    </div>
  );
};
