import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'brand' | 'success' | 'warning' | 'error' | 'neutral' | 'cyan';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * A short status label in sentence case and the UI face (never mono, never caps). `data-badge`
 * marks it for tests. Colour is earned: success and error only for recorded outcomes (a real
 * container run, a distinct person's decision); stand-ins and configured settings stay neutral.
 */
export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
}) => {
  // Text uses the 300 step: lighter on the dark tint and the 800 shade on the light tint,
  // so badge text stays above 4.5:1 in both themes.
  const variantStyles = {
    brand: 'bg-brand-500/15 text-brand-300 border-brand-500/30',
    success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    error: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    neutral: 'bg-surface-800 text-surface-300 border-surface-700',
    cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  }[variant];

  // Badges stay compact (12px); nothing smaller is used for content.
  const sizeStyles = {
    sm: 'text-xs px-1.5 py-0.5',
    md: 'text-xs px-2 py-0.5',
  }[size];

  return (
    <span
      data-badge=""
      className={`inline-flex items-center rounded border font-semibold ${variantStyles} ${sizeStyles} ${className}`.trim()}
    >
      {children}
    </span>
  );
};
