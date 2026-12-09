import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'danger-outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

// Focus is the global 2px register-ink outline (index.css); buttons never remove it.
const BASE =
  'inline-flex items-center justify-center rounded-md border font-medium transition-colors disabled:cursor-not-allowed select-none';

// Disabled buttons switch to neutral colours instead of fading to 50% opacity, so the label
// stays legible in both themes while clearly reading as unavailable. `disabled:` utilities
// come after `hover:` in the generated CSS, so hovering a disabled button changes nothing.
const SOLID_DISABLED = 'disabled:bg-surface-800 disabled:text-surface-400 disabled:border-surface-700';
const VARIANTS: Record<ButtonVariant, string> = {
  // Register ink: the one colour that means "yours to do".
  primary: `bg-brand-600 hover:bg-brand-500 text-on-accent border-transparent ${SOLID_DISABLED}`,
  secondary:
    'bg-surface-800 hover:bg-surface-700 text-surface-100 border-surface-700 disabled:bg-surface-900 disabled:text-surface-400 disabled:border-surface-800',
  outline:
    'bg-transparent border-surface-600 text-surface-200 hover:bg-surface-800 hover:text-white disabled:bg-transparent disabled:text-surface-500 disabled:border-surface-800',
  danger: `bg-rose-600 hover:bg-rose-700 text-on-accent border-transparent ${SOLID_DISABLED}`,
  // A destructive action that is not the next step (for example "Cancel and revoke run").
  'danger-outline':
    'bg-transparent border-rose-500/60 text-rose-300 hover:bg-rose-500/10 disabled:bg-transparent disabled:text-surface-500 disabled:border-surface-800',
  ghost:
    'bg-transparent border-transparent text-surface-300 hover:text-white hover:bg-surface-800 disabled:bg-transparent disabled:text-surface-500',
};
// 14px labels at every size; sm keeps the old 30px height with less padding.
const SIZES: Record<ButtonSize, string> = {
  sm: 'text-sm px-2.5 py-1 gap-1.5',
  md: 'text-sm px-3.5 py-2 gap-2',
  lg: 'text-base px-4 py-2.5 gap-2.5',
};

/** The classes of a Button, for controls that must look like one (ButtonLink). */
export const buttonClasses = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className = '') =>
  `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`.trim();

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  return (
    <button className={buttonClasses(variant, size, className)} disabled={disabled || loading} {...props}>
      {loading ? (
        // Spins only while the request runs, and only for people who allow motion.
        <Loader2 aria-hidden="true" className="w-4 h-4 shrink-0 motion-safe:animate-spin text-current" />
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
