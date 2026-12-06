import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function CustomDropdown({
  options = [],
  value,
  onChange,
  placeholder = 'Select...',
  icon: Icon,
  minWidth = 170,
  maxWidth,
  className = '',
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Normalize options to { value, label, icon, badge, color }
  const normalizedOptions = options.map((opt) => {
    if (typeof opt === 'string' || typeof opt === 'number') {
      return { value: String(opt), label: String(opt) };
    }
    return {
      value: String(opt.value),
      label: opt.label || String(opt.value),
      icon: opt.icon,
      badge: opt.badge,
      color: opt.color,
    };
  });

  const selectedOption = normalizedOptions.find(
    (opt) => String(opt.value).toLowerCase() === String(value).toLowerCase()
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelect = (optValue) => {
    if (disabled) return;
    onChange(optValue);
    setIsOpen(false);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsOpen((prev) => !prev);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`custom-dropdown-container ${className} ${disabled ? 'disabled' : ''}`}
      style={{
        position: 'relative',
        display: 'inline-block',
        minWidth: minWidth,
        maxWidth: maxWidth || '100%',
        userSelect: 'none',
      }}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`custom-dropdown-trigger ${isOpen ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, overflow: 'hidden' }}>
          {Icon && (
            <Icon
              size={15}
              className="dropdown-lead-icon"
              style={{ color: isOpen ? 'var(--primary)' : 'var(--text-muted)', flexShrink: 0 }}
            />
          )}
          <span className="dropdown-label-text">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDown
          size={14}
          className={`dropdown-chevron ${isOpen ? 'rotated' : ''}`}
          style={{
            marginLeft: 8,
            transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            color: 'var(--text-muted)',
            flexShrink: 0,
          }}
        />
      </button>

      {/* Floating Dropdown Panel */}
      {isOpen && (
        <div className="custom-dropdown-panel" role="listbox">
          <div className="custom-dropdown-list">
            {normalizedOptions.map((opt) => {
              const isSelected = String(opt.value).toLowerCase() === String(value).toLowerCase();

              return (
                <div
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  className={`custom-dropdown-option ${isSelected ? 'selected' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, overflow: 'hidden' }}>
                    {opt.color && (
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: opt.color,
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span className="option-text">{opt.label}</span>
                  </div>

                  {opt.badge && (
                    <span className="option-badge">{opt.badge}</span>
                  )}

                  {isSelected && (
                    <Check size={14} className="option-check" style={{ color: 'var(--primary)', flexShrink: 0, marginLeft: 6 }} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

