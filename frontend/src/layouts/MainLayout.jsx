import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import Toast from '../components/Toast';

export default function MainLayout({ toasts = [], onDismissToast }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 900) {
      setMobileOpen((prev) => !prev);
    } else {
      setCollapsed((prev) => !prev);
    }
  };

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/dashboard':
        return 'Dashboard';
      case '/projects':
        return 'Projects';
      case '/issues':
        return 'Issues';
      case '/workflow':
        return 'Issue Lifecycle Workflow';
      case '/github':
        return 'GitHub Integration & CI/CD';
      case '/sprints':
        return 'Sprint Planning & Backlog';
      case '/users':
        return 'Users';
      case '/reports':
        return 'Reports';
      case '/database':
        return 'Database Tables';
      case '/settings':
        return 'Settings';
      default:
        return 'BugFlow';
    }
  };

  return (
    <div className="app-layout">
      {/* Mobile Drawer Overlay Backdrop */}
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Left Sidebar */}
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Right Main Content Area */}
      <div className="main-content">
        <Navbar
          onToggleSidebar={handleToggleSidebar}
          title={getPageTitle()}
        />
        <main className="page-body">
          <Outlet />
        </main>
      </div>

      <Toast toasts={toasts} onDismiss={onDismissToast} />
    </div>
  );
}
