import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DatabasePage from './pages/DatabasePage';
import ProjectsPage from './pages/ProjectsPage';
import IssuesPage from './pages/IssuesPage';
import WorkflowPage from './pages/WorkflowPage';
import SprintsPage from './pages/SprintsPage';
import UsersPage from './pages/UsersPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import GitHubPage from './pages/GitHubPage';
import CustomCursor from './components/CustomCursor';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '1.1rem' }}>Loading BugFlow...</div>
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RoleRoute({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '48px auto', textAlign: 'center', padding: '36px 28px' }}>
        <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.12)', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
          <ShieldAlert size={26} />
        </div>
        <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
          Access Restricted
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: 20 }}>
          Your current role (<strong>{user?.role || 'Guest'}</strong>) does not have permission to view this page.
          Required role: {allowedRoles.join(' or ')}.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          <ArrowLeft size={16} /> Return to Dashboard
        </Link>
      </div>
    );
  }
  return children;
}

export default function App() {
  const [toasts, setToasts] = useState([]);

  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <CustomCursor />
          <Routes>
            <Route path="/login" element={<LoginPage onShowToast={showToast} />} />

            <Route
              element={
                <ProtectedRoute>
                  <MainLayout toasts={toasts} onDismissToast={dismissToast} />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage onShowToast={showToast} />} />
              <Route path="/projects" element={<ProjectsPage onShowToast={showToast} />} />
              <Route path="/issues" element={<IssuesPage onShowToast={showToast} />} />
              <Route path="/workflow" element={<WorkflowPage onShowToast={showToast} />} />
              <Route
                path="/github"
                element={
                  <RoleRoute allowedRoles={['ADMIN', 'PROJECT_MANAGER']}>
                    <GitHubPage onShowToast={showToast} />
                  </RoleRoute>
                }
              />
              <Route path="/sprints" element={<SprintsPage onShowToast={showToast} />} />
              <Route
                path="/users"
                element={
                  <RoleRoute allowedRoles={['ADMIN', 'PROJECT_MANAGER']}>
                    <UsersPage onShowToast={showToast} />
                  </RoleRoute>
                }
              />
              <Route path="/reports" element={<ReportsPage onShowToast={showToast} />} />
              <Route
                path="/database"
                element={
                  <RoleRoute allowedRoles={['ADMIN']}>
                    <DatabasePage onShowToast={showToast} />
                  </RoleRoute>
                }
              />
              <Route path="/settings" element={<SettingsPage onShowToast={showToast} />} />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
