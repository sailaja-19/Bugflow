import React from 'react';

export function BugPassShieldIcon({ size = 28, className = '' }) {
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
        <linearGradient id="bpShieldGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#315EFB" />
          <stop offset="60%" stopColor="#8057FF" />
          <stop offset="100%" stopColor="#39D9FF" />
        </linearGradient>
        <linearGradient id="bpInnerGlow" x1="16" y1="6" x2="16" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.8" />
        </linearGradient>
        <filter id="bpGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#315EFB" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* Royal Shield Outer Base */}
      <path
        d="M16 2.5L5 6.8V14.8C5 21.6 9.7 27.9 16 29.5C22.3 27.9 27 21.6 27 14.8V6.8L16 2.5Z"
        fill="url(#bpShieldGrad)"
        filter="url(#bpGlow)"
      />

      {/* Subtle Inner Glass Shield Line */}
      <path
        d="M16 4.5L7 8V14.8C7 20.3 10.8 25.5 16 27.1C21.2 25.5 25 20.3 25 14.8V8L16 4.5Z"
        stroke="rgba(255, 255, 255, 0.4)"
        strokeWidth="1.2"
        fill="none"
      />

      {/* Center Shield Bug / Crosshair Core */}
      {/* Antennas */}
      <path
        d="M12.5 10.5L10 8.5M19.5 10.5L22 8.5"
        stroke="url(#bpInnerGlow)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Bug Head */}
      <ellipse cx="16" cy="11.5" rx="2.5" ry="2" fill="url(#bpInnerGlow)" />
      {/* Bug Body */}
      <rect x="13.2" y="14" width="5.6" height="7.2" rx="2.8" fill="url(#bpInnerGlow)" />
      {/* Center Core Line */}
      <line x1="16" y1="14.5" x2="16" y2="20.5" stroke="#315EFB" strokeWidth="1" strokeLinecap="round" />
      {/* Wings / Legs */}
      <path
        d="M10.5 15.5H13M19 15.5H21.5M10.8 18.5H13.2M18.8 18.5H21.2"
        stroke="url(#bpInnerGlow)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function BugPassLogo({ size = 32, showTagline = false, className = '' }) {
  return (
    <div className={`bugpass-logo-container ${className}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <BugPassShieldIcon size={size} />
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
          <span
            style={{
              fontFamily: "var(--font-family, 'Inter', sans-serif)",
              fontSize: size * 0.72,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              background: 'linear-gradient(135deg, #ffffff 30%, #93c5fd 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Bug<span style={{
              background: 'linear-gradient(135deg, #39D9FF 0%, #8057FF 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>Pass</span>
          </span>
          <span
            style={{
              fontSize: '0.62rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#39D9FF',
              padding: '1px 5px',
              borderRadius: 4,
              backgroundColor: 'rgba(57, 217, 255, 0.12)',
              border: '1px solid rgba(57, 217, 255, 0.25)',
              marginLeft: 2,
            }}
          >
            v1.0
          </span>
        </div>
        {showTagline && (
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500, marginTop: 4, letterSpacing: '0.04em' }}>
            Track &bull; Collaborate &bull; Resolve
          </span>
        )}
      </div>
    </div>
  );
}
