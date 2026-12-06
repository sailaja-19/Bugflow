import React from 'react';

export function BugFlowShieldIcon({ size = 28, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      <defs>
        {/* Emerald Teal to Deep Cyan Gradient with subtle Champagne Gold touch */}
        <linearGradient id="bfShieldGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0d9488" />
          <stop offset="65%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#042f2e" />
        </linearGradient>
        <linearGradient id="bfGoldGlow" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#996515" />
        </linearGradient>
        <linearGradient id="bfInnerGlow" x1="16" y1="6" x2="16" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ccfbf1" stopOpacity="0.85" />
        </linearGradient>
        <filter id="bfGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#0d9488" floodOpacity="0.3" />
        </filter>
      </defs>

      {/* Emerald Shield Outer Base */}
      <path
        d="M16 2.5L5 6.8V14.8C5 21.6 9.7 27.9 16 29.5C22.3 27.9 27 21.6 27 14.8V6.8L16 2.5Z"
        fill="url(#bfShieldGrad)"
        filter="url(#bfGlow)"
      />

      {/* Champagne Gold Inner Shield Rim */}
      <path
        d="M16 4.5L7 8V14.8C7 20.3 10.8 25.5 16 27.1C21.2 25.5 25 20.3 25 14.8V8L16 4.5Z"
        stroke="url(#bfGoldGlow)"
        strokeWidth="1.2"
        strokeOpacity="0.8"
        fill="none"
      />

      {/* Center Shield Bug / Crosshair Core */}
      {/* Antennas */}
      <path
        d="M12.5 10.5L10 8.5M19.5 10.5L22 8.5"
        stroke="url(#bfInnerGlow)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Bug Head */}
      <ellipse cx="16" cy="11.5" rx="2.5" ry="2" fill="url(#bfInnerGlow)" />
      {/* Bug Body */}
      <rect x="13.2" y="14" width="5.6" height="7.2" rx="2.8" fill="url(#bfInnerGlow)" />
      {/* Center Core Line */}
      <line x1="16" y1="14.5" x2="16" y2="20.5" stroke="#0d9488" strokeWidth="1" strokeLinecap="round" />
      {/* Wings / Legs */}
      <path
        d="M10.5 15.5H13M19 15.5H21.5M10.8 18.5H13.2M18.8 18.5H21.2"
        stroke="url(#bfInnerGlow)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Backwards compatibility alias
export const BugPassShieldIcon = BugFlowShieldIcon;

export function BugFlowLogo({ size = 32, showTagline = false, className = '' }) {
  return (
    <div className={`bugflow-logo-container ${className}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <BugFlowShieldIcon size={size} />
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <span
            style={{
              fontFamily: "var(--font-family, 'Plus Jakarta Sans', sans-serif)",
              fontSize: size * 0.72,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: '#ffffff',
            }}
          >
            Bug<span style={{
              background: 'linear-gradient(135deg, #14b8a6 0%, #2dd4bf 50%, #d4af37 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>Flow</span>
          </span>
          <span
            style={{
              fontSize: '0.62rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#d4af37',
              padding: '1px 5px',
              borderRadius: 4,
              backgroundColor: 'rgba(212, 175, 55, 0.12)',
              border: '1px solid rgba(212, 175, 55, 0.3)',
              marginLeft: 2,
            }}
          >
            PRO
          </span>
        </div>
        {showTagline && (
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500, marginTop: 4, letterSpacing: '0.02em' }}>
            Software Issue Tracking & Resolution Platform
          </span>
        )}
      </div>
    </div>
  );
}

// Export default and alias for existing code
export const BugPassLogo = BugFlowLogo;
export default BugFlowLogo;
