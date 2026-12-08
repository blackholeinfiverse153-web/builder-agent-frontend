import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false, className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const nextMode = isDark ? 'Light' : 'Dark';

  return (
    <button
      type="button"
      data-testid="theme-toggle"
      onClick={toggleTheme}
      aria-label={`Theme: ${isDark ? 'Dark' : 'Light'} mode. Switch to ${nextMode} mode`}
      title={`Switch to ${nextMode} mode`}
      aria-pressed={isDark}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-line bg-elevated hover:bg-subtle px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${className}`}
    >
      {isDark ? (
        <Moon className="w-3.5 h-3.5 text-brand-400 shrink-0" aria-hidden="true" />
      ) : (
        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
      )}
      {!compact && <span className="font-mono">{isDark ? 'Dark' : 'Light'}</span>}
    </button>
  );
};
