import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  Bug,
  Layers,
  Users,
  BarChart3,
  Database,
  Settings,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BugPassShieldIcon } from './BugPassLogo';

export default function Sidebar({ collapsed }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Projects', path: '/projects', icon: FolderKanban },
    { name: 'Issues', path: '/issues', icon: Bug },
    { name: 'Sprints', path: '/sprints', icon: Layers },
    { name: 'Users', path: '/users', icon: Users },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
    { name: 'Database', path: '/database', icon: Database },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <NavLink to="/dashboard" className="brand-logo" title="BugFlow Dashboard">
          <BugPassShieldIcon size={34} />
          {!collapsed && (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="brand-title" style={{ lineHeight: 1.1 }}>
                Bug<span style={{ color: '#39D9FF' }}>Flow</span>
              </span>
              <span style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 500, letterSpacing: '0.04em' }}>
                Defect Tracking & Resolution
              </span>
            </div>
          )}
        </NavLink>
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
            >
              <Icon size={19} />
              {!collapsed && <span>{item.name}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button onClick={handleLogout} className="logout-btn" title="Logout">
          <LogOut size={19} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
