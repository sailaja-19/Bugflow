import React, { useState, useEffect, useRef } from 'react';
import { Menu, Bell, Calendar, ChevronDown, LogOut, User as UserIcon, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { dashboardService } from '../services/dashboardService';

export default function Navbar({ onToggleSidebar, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleToggleNotifs = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setDropdownOpen(false);
    if (next) {
      setNotifLoading(true);
      try {
        const items = await dashboardService.getNotifications();
        setNotifications(items || []);
      } catch {
        setNotifications([]);
      } finally {
        setNotifLoading(false);
      }
    }
  };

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
        <ThemeToggle />

        <div className="date-pill">
          <Calendar size={14} />
          <span>{formattedDate}</span>
        </div>

        {/* Interactive Notifications Popover */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Notifications"
            title="Recent Activity Notifications"
            onClick={handleToggleNotifs}
          >
            <Bell size={18} />
            <span className="badge-dot" />
          </button>

          {notifOpen && (
            <div
              style={{
                position: 'absolute',
                top: '115%',
                right: 0,
                background: 'var(--bg-card-hover)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                boxShadow: 'var(--shadow-xl)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                width: 320,
                maxHeight: 380,
                overflowY: 'auto',
                padding: '12px',
                zIndex: 60,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, marginBottom: 8, borderBottom: '1px solid var(--border-subtle)' }}>
                <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Activity size={15} color="var(--primary)" /> Recent Activity
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Live Feed</span>
              </div>
              {notifLoading ? (
                <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Loading notifications...
                </div>
              ) : notifications.length === 0 ? (
                <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  No recent notifications.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {notifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(`/issues?id=${n.issueId}`);
                      }}
                      style={{
                        textAlign: 'left',
                        background: 'var(--bg-glass)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 8,
                        padding: '8px 10px',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginBottom: 2 }}>
                        <strong style={{ color: 'var(--primary)' }}>{n.issueKey}</strong>
                        <span style={{ color: 'var(--text-muted)' }}>{n.userName}</span>
                      </div>
                      <div style={{ fontSize: '0.79rem', color: 'var(--text-primary)', lineHeight: 1.35 }}>
                        {n.details}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div ref={profileRef} className="user-profile-menu-container" style={{ position: 'relative' }}>
          <div
            className="user-profile-menu"
            onClick={() => {
              setDropdownOpen(!dropdownOpen);
              setNotifOpen(false);
            }}
          >
            <div className="avatar-circle">{getInitial()}</div>
            <span className="user-meta-name">{getRoleDisplayName(user?.role)}</span>
            <ChevronDown size={14} color="var(--text-muted)" />
          </div>

          {dropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: '115%',
                right: 0,
                backgroundColor: 'var(--bg-card-hover)',
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
                boxShadow: 'var(--shadow-xl)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                width: 225,
                padding: '12px',
                zIndex: 60,
              }}
            >
              <div style={{ paddingBottom: 10, borderBottom: '1px solid var(--border-subtle)', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{user?.name || 'User'}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{user?.email}</div>
                <div style={{
                  display: 'inline-block',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)',
                  padding: '2px 8px',
                  borderRadius: 999,
                  marginTop: 6,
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
                  fontSize: '0.84rem',
                  color: 'var(--text-primary)',
                  borderRadius: 6,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <UserIcon size={15} /> Profile &amp; Settings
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
                  fontSize: '0.84rem',
                  color: '#ef4444',
                  borderRadius: 6,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <LogOut size={15} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
