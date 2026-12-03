import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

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
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-950 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variantStyles = {
    primary: 'bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-white shadow-sm border border-brand-500/40',
    secondary: 'bg-surface-800 hover:bg-surface-700 active:bg-surface-800 text-surface-100 border border-surface-700',
    outline: 'border border-surface-700 bg-transparent hover:bg-surface-800/80 text-surface-200 hover:text-white',
    danger: 'bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white border border-rose-500/40',
    ghost: 'text-surface-300 hover:text-white hover:bg-surface-800/70',
  }[variant];

  const sizeStyles = {
    sm: 'min-h-[36px] text-xs px-3 py-1.5 gap-1.5',
    md: 'min-h-[40px] text-sm px-4 py-2 gap-2',
    lg: 'min-h-[44px] text-sm sm:text-base px-5 py-2.5 gap-2',
  }[size];

  return (
    <button
      className={`${baseStyles} ${variantStyles} ${sizeStyles} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
