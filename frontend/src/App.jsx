import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DatabasePage from './pages/DatabasePage';
import ProjectsPage from './pages/ProjectsPage';
import IssuesPage from './pages/IssuesPage';
import SprintsPage from './pages/SprintsPage';
import UsersPage from './pages/UsersPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-app)' }}>
        <div style={{ fontWeight: 700, color: 'var(--primary)', letterSpacing: '-0.02em', fontSize: '1.1rem' }}>Loading BugFlow...</div>
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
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
              <Route path="/sprints" element={<SprintsPage onShowToast={showToast} />} />
              <Route path="/users" element={<UsersPage onShowToast={showToast} />} />
              <Route path="/reports" element={<ReportsPage onShowToast={showToast} />} />
              <Route path="/database" element={<DatabasePage onShowToast={showToast} />} />
              <Route path="/settings" element={<SettingsPage onShowToast={showToast} />} />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
