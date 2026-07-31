import type { CSSProperties } from 'react';
import type { Theme } from '../hooks/useTheme.ts';

interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
  style?: CSSProperties;
}

export function ThemeToggle({ theme, onToggle, style }: ThemeToggleProps) {
  return (
    <button
      type="button"
      className="btn-icon"
      title="Toggle Theme"
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={onToggle}
      style={style}
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );
}
