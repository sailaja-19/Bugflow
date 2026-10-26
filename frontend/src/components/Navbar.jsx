import React, { useState } from 'react';
import { Menu, Bell, Calendar, ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

export default function Navbar({ onToggleSidebar, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Format current date matching Screenshot 2 format (e.g. "Apr 28, 2025")
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const getInitial = () => {
    if (!user || !user.name) return 'U';
    return user.name.charAt(0).toUpperCase();
  };

  const getRoleDisplayName = (role) => {
    switch (role) {
      case 'ADMIN': return 'Admin';
      case 'PROJECT_MANAGER': return 'Project Manager';
      case 'DEVELOPER': return 'Developer';
      case 'TESTER': return 'Tester';
      default: return role || 'User';
    }
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          onClick={onToggleSidebar}
          className="toggle-sidebar-btn"
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>
        <h1 className="page-heading">{title || 'Dashboard'}</h1>
      </div>

      <div className="navbar-right">
        {/* Light / Dark Mode Toggle */}
        <ThemeToggle />

        <div className="date-pill">
          <Calendar size={15} />
          <span>{formattedDate}</span>
        </div>

        <button className="icon-btn" aria-label="Notifications" title="Notifications">
          <Bell size={19} />
          <span className="badge-dot" />
        </button>


        <div className="user-profile-menu-container" style={{ position: 'relative' }}>
          <div
            className="user-profile-menu"
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <div className="avatar-circle">
              {getInitial()}
            </div>
            <span className="user-meta-name">
              {getRoleDisplayName(user?.role)}
            </span>
            <ChevronDown size={14} color="#64748b" />
          </div>

          {dropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: '115%',
                right: 0,
                backgroundColor: 'var(--bg-card)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                boxShadow: 'var(--shadow-xl)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                width: 220,
                padding: '12px',
                zIndex: 50,
              }}
            >
              <div style={{ paddingBottom: 10, borderBottom: '1px solid var(--border-subtle)', marginBottom: 8 }}>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{user?.name || 'User'}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{user?.email}</div>
                <div style={{
                  display: 'inline-block',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)',
                  padding: '2px 8px',
                  borderRadius: 999,
                  marginTop: 6
                }}>
                  {getRoleDisplayName(user?.role)}
                </div>
              </div>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/settings');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 10px',
                  background: 'none',
                  border: 'none',
                  fontSize: '0.85rem',
                  color: 'var(--text-primary)',
                  borderRadius: 6,
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <UserIcon size={16} /> Profile & Settings
              </button>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                  navigate('/login');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 10px',
                  background: 'none',
                  border: 'none',
                  fontSize: '0.85rem',
                  color: '#ef4444',
                  borderRadius: 6,
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <LogOut size={16} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
