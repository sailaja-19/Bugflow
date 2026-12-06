import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Server, CheckCircle, Save, KeyRound } from 'lucide-react';
import DatabaseConnectionCard from '../components/DatabaseConnectionCard';

export default function SettingsPage({ onShowToast }) {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      if (onShowToast) onShowToast('Display name cannot be empty', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      if (onShowToast) onShowToast('Profile updated successfully', 'success');
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
          System &amp; Account Settings
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
          Platform configuration, live database health, and active user security settings.
        </p>
      </div>

      {/* Database Connection Status Card */}
      <DatabaseConnectionCard />

      {/* Account Info & Password Update Card */}
      <div className="card" style={{ maxWidth: 840, margin: '0 auto 24px' }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <User size={20} color="#2563eb" />
            <h3 className="card-title">User Profile &amp; Security</h3>
          </div>
        </div>
        <div>
          <div className="config-grid" style={{ marginBottom: 18 }}>
            <div className="config-item">
              <span className="config-key">Full Name</span>
              <span className="config-val">{user?.name || '—'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Email</span>
              <span className="config-val">{user?.email || '—'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Assigned Role</span>
              <span className="config-val" style={{ color: 'var(--primary)' }}>{user?.role || '—'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Authentication</span>
              <span className="config-val">JWT Bearer (HS256)</span>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} style={{ paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <div className="form-row-2col">
              <div className="form-group">
                <label className="form-label">Update Display Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Current Password (for password change)</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="form-row-2col" style={{ alignItems: 'end' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <KeyRound size={13} /> New Password (optional, min 6 chars)
                </label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Leave blank to keep current password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} />
                  <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* System Architecture Reference Card */}
      <div className="card" style={{ maxWidth: 840, margin: '0 auto' }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Server size={20} color="var(--primary)" />
            <h3 className="card-title">BugFlow System Specifications</h3>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle size={17} color="#10b981" />
            <span><strong>Backend:</strong> Python Flask 3.1 + Flask-SQLAlchemy with PostgreSQL psycopg3 driver &amp; OpenAPI 3.0 REST API</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle size={17} color="#10b981" />
            <span><strong>Frontend:</strong> React 19 + Vite 8 + Lucide Icons + Recharts with Bright Luminous Glassmorphism</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle size={17} color="#10b981" />
            <span><strong>Database:</strong> PostgreSQL 16 on port 5432, database: <code>bugflow_db</code></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle size={17} color="#10b981" />
            <span><strong>Security:</strong> Werkzeug/BCrypt password hashing, JWT Bearer auth, Role-Based Access Control (RBAC), XSS &amp; upload validation</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle size={17} color="#10b981" />
            <span><strong>API Docs:</strong> Interactive OpenAPI specification available at <code>/api/docs</code> and <code>/api/openapi.json</code></span>
          </div>
        </div>
      </div>
    </div>
  );
}
