import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  Bug,
  GitBranch,
  Layers,
  Users,
  BarChart3,
  Database,
  Settings,
  LogOut,
  X,
  GitPullRequest,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BugFlowShieldIcon } from './BugPassLogo';

export default function Sidebar({ collapsed, mobileOpen = false, onCloseMobile }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    if (onCloseMobile) onCloseMobile();
    navigate('/login');
  };

  const role = user?.role || 'TESTER';

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
    { name: 'Projects', path: '/projects', icon: FolderKanban, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
    { name: 'Issues', path: '/issues', icon: Bug, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
    { name: 'Workflow', path: '/workflow', icon: GitBranch, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
    { name: 'Sprints', path: '/sprints', icon: Layers, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
    { name: 'Reports', path: '/reports', icon: BarChart3, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
    { name: 'GitHub & CI/CD', path: '/github', icon: GitPullRequest, roles: ['ADMIN', 'PROJECT_MANAGER'] },
    { name: 'Users', path: '/users', icon: Users, roles: ['ADMIN', 'PROJECT_MANAGER'] },
    { name: 'Database', path: '/database', icon: Database, roles: ['ADMIN'] },
    { name: 'Settings', path: '/settings', icon: Settings, roles: ['ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'] },
  ].filter((item) => item.roles.includes(role));

  const handleNavClick = () => {
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-header" style={{ position: 'relative' }}>
        <NavLink
          to="/dashboard"
          className="brand-logo"
          title="BugFlow – Software Issue Tracking & Resolution Platform"
          onClick={handleNavClick}
        >
          <BugFlowShieldIcon size={32} />
          {!collapsed && (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                <span className="brand-title" style={{ lineHeight: 1.1, color: '#ffffff', fontWeight: 800 }}>
                  Bug<span style={{ color: '#2DD4BF' }}>Flow</span>
                </span>
                <span style={{ fontSize: '0.55rem', fontWeight: 700, color: '#67E8F9', letterSpacing: '0.06em', backgroundColor: 'rgba(6, 182, 212, 0.16)', padding: '1px 5px', borderRadius: 4, border: '1px solid rgba(103, 232, 249, 0.32)' }}>
                  PRO
                </span>
              </div>
              <span style={{ fontSize: '0.62rem', color: '#94a3b8', fontWeight: 500, letterSpacing: '0.02em', marginTop: 2 }}>
                Issue Tracking &amp; Resolution
              </span>
            </div>
          )}
        </NavLink>

        {mobileOpen && (
          <button
            onClick={onCloseMobile}
            className="mobile-close-btn"
            aria-label="Close navigation menu"
            style={{
              position: 'absolute',
              right: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} />
          </button>
        )}
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              title={collapsed ? item.name : undefined}
              onClick={handleNavClick}
            >
              <Icon size={18} />
              {!collapsed && <span>{item.name}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button onClick={handleLogout} className="logout-btn" title="Logout">
          <LogOut size={18} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
