import React, { useState, useEffect } from 'react';
import { Check, AlertCircle, RefreshCw, Server, Database as DbIcon, ShieldCheck } from 'lucide-react';
import { healthService } from '../services/healthService';

export default function DatabaseConnectionCard() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await healthService.getDatabaseHealth();
      setHealth(data);
    } catch (err) {
      setError(err.message || 'Failed to ping database health check');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const isConnected = health && health.connected;

  return (
    <div className="card" style={{ maxWidth: 840, margin: '0 auto 28px' }}>
      <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <DbIcon size={20} color="#2563eb" />
          <h2 className="card-title" style={{ fontSize: '1.15rem' }}>PostgreSQL Connection Status</h2>
        </div>
        <button
          onClick={fetchHealth}
          disabled={loading}
          className="btn btn-outline btn-sm"
          title="Refresh connection status"
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          <span>{loading ? 'Checking...' : 'Refresh Status'}</span>
        </button>
      </div>

      <div className="card-body">
        {isConnected ? (
          <div className="pg-connection-banner">
            <div className="pg-connection-badge-icon">
              <Check size={26} strokeWidth={3} />
            </div>
            <div>
              <div className="pg-status-title">Database Connected Successfully!</div>
              <div className="pg-status-desc">
                PostgreSQL database &apos;{health?.databaseName || 'bugflow_db'}&apos; is connected and ready.
              </div>
            </div>
          </div>
        ) : (
          <div
            className="pg-connection-banner"
            style={{ backgroundColor: '#fef2f2', borderColor: '#fca5a5' }}
          >
            <div
              className="pg-connection-badge-icon"
              style={{ backgroundColor: '#ef4444' }}
            >
              <AlertCircle size={26} strokeWidth={3} />
            </div>
            <div>
              <div className="pg-status-title" style={{ color: '#991b1b' }}>
                Database Connection Check Pending / Disconnected
              </div>
              <div className="pg-status-desc" style={{ color: '#b91c1c' }}>
                {error || health?.message || 'Unable to establish connection to PostgreSQL.'}
              </div>
            </div>
          </div>
        )}

        <div style={{ marginBottom: 20 }}>
          <h4 style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
            Database Configuration
          </h4>
          <div className="config-grid">
            <div className="config-item">
              <span className="config-key">Database Type</span>
              <span className="config-val">{health?.databaseType || 'PostgreSQL'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Database Name</span>
              <span className="config-val">{health?.databaseName || 'bugflow_db'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Username</span>
              <span className="config-val">{health?.username || 'postgres'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Host</span>
              <span className="config-val">{health?.host || 'localhost'}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Port</span>
              <span className="config-val">{health?.port || 5432}</span>
            </div>
            <div className="config-item">
              <span className="config-key">Authentication</span>
              <span className="config-val" style={{ color: '#059669' }}>Trust / Password</span>
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '16px 20px',
            backgroundColor: 'var(--bg-glass-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={18} strokeWidth={2.5} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Application Status
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {health?.applicationStatus || 'Python Flask application is running on port 5000 with PostgreSQL.'}
            </div>
          </div>
          {health?.timestamp && (
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              Checked: {health.timestamp}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
