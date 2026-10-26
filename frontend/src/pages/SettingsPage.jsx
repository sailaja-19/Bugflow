import React from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Server, Database, Shield, CheckCircle } from 'lucide-react';
import DatabaseConnectionCard from '../components/DatabaseConnectionCard';

export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
          System &amp; Account Settings
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
          Platform configuration, environment parameters, and active session details.
        </p>
      </div>

      {/* Database Connection Status Card */}
      <DatabaseConnectionCard />

      {/* Account Info Card */}
      <div className="card" style={{ maxWidth: 840, margin: '0 auto 24px' }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <User size={20} color="#2563eb" />
            <h3 className="card-title">User Profile</h3>
          </div>
        </div>
        <div className="card-body">
          <div className="config-grid">
            <div className="config-item">
              <span className="config-key">Full Name</span>
              <span className="config-val">{user?.name || 'Admin User'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Email</span>
              <span className="config-val">{user?.email || 'user@bugpass.com'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Assigned Role</span>
              <span className="config-val" style={{ color: 'var(--primary)' }}>{user?.role || 'ADMIN'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Authentication</span>
              <span className="config-val">JWT Bearer (HS256)</span>
            </div>
          </div>
        </div>
      </div>

      {/* System Architecture Reference Card */}
      <div className="card" style={{ maxWidth: 840, margin: '0 auto' }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Server size={20} color="var(--primary)" />
            <h3 className="card-title">BugPass System Specifications</h3>
          </div>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle size={18} color="#10b981" />
              <span><strong>Backend:</strong> Python Flask 3.1 + Flask-SQLAlchemy with PostgreSQL psycopg driver &amp; REST API</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle size={18} color="#10b981" />
              <span><strong>Frontend:</strong> React 19 + Vite 8 + Lucide Icons + Recharts with Royal Glassmorphism</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle size={18} color="#10b981" />
              <span><strong>Database:</strong> PostgreSQL 16 on port 5432, database: <code>bugflow_db</code></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle size={18} color="#10b981" />
              <span><strong>Security:</strong> Werkzeug/BCrypt password hashing + JWT token verification on REST endpoints</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle size={18} color="#10b981" />
              <span><strong>Theming:</strong> Royal Glassmorphism with persistent Light / Dark Mode switch</span>
            </div>
          </div>
        </div>
      </div>
    </div>

  );
}
