import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import Toast from '../components/Toast';

export default function MainLayout({ toasts = [], onDismissToast }) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/dashboard':
        return 'Dashboard';
      case '/projects':
        return 'Projects';
      case '/issues':
        return 'Issues';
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
    <div className="app-container">
      <Sidebar collapsed={collapsed} />
      <div className="main-content">
        <Navbar
          onToggleSidebar={() => setCollapsed(!collapsed)}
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
