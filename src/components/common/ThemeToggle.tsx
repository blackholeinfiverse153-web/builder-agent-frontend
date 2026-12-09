import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

/**
 * The sun/moon theme button, shared by the top bar and the sign-in page. Settings -> Appearance
 * changes the same ThemeContext value. The label names the action, so it changes with the theme
 * (no aria-pressed: a toggle whose label changes must not also report a pressed state).
 */
export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const label = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`p-1.5 rounded-lg border border-surface-800 bg-surface-900 text-surface-300 hover:text-white hover:bg-surface-800 transition-colors ${className}`.trim()}
      title={label}
      aria-label={label}
    >
      {theme === 'light' ? <Moon className="w-4 h-4" aria-hidden="true" /> : <Sun className="w-4 h-4" aria-hidden="true" />}
    </button>
  );
};
