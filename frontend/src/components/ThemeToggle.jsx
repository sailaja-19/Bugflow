import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ className = '', style = {} }) {
  const { theme, toggleTheme, isDark } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`theme-toggle-btn ${className}`}
      aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
      title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: '7px 11px',
        borderRadius: '9999px',
        border: '1px solid var(--border-glass, rgba(255, 255, 255, 0.15))',
        backgroundColor: 'var(--bg-glass-btn, rgba(255, 255, 255, 0.08))',
        backdropFilter: 'blur(8px)',
        color: 'var(--text-primary)',
        cursor: 'pointer',
        fontSize: '0.82rem',
        fontWeight: 600,
        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        boxShadow: 'var(--shadow-sm)',
        ...style,
      }}
    >
      {isDark ? (
        <>
          <Sun size={16} color="#39D9FF" strokeWidth={2.2} />
          <span className="theme-toggle-label" style={{ fontSize: '0.78rem', color: '#93c5fd' }}>Light</span>
        </>
      ) : (
        <>
          <Moon size={16} color="#8057FF" strokeWidth={2.2} />
          <span className="theme-toggle-label" style={{ fontSize: '0.78rem', color: '#475569' }}>Dark</span>
        </>
      )}
    </button>
  );
}
