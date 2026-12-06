import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  GitCommit,
  GitBranch,
  GitPullRequest,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Copy,
  Check,
  Radio,
  Sliders,
  History,
  FileCode,
  Bug,
  Globe,
  Lock,
  Sparkles,
} from 'lucide-react';
import { githubService } from '../services/githubService';

function GitHubIcon({ size = 20, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
    </svg>
  );
}

export default function GitHubPage({ onShowToast }) {
  const [config, setConfig] = useState(null);
  const [repoInfo, setRepoInfo] = useState(null);
  const [repoError, setRepoError] = useState(null);
  const [branches, setBranches] = useState([]);
  const [pulls, setPulls] = useState([]);
  const [repoIssues, setRepoIssues] = useState([]);
  const [commits, setCommits] = useState([]);
  const [syncHistory, setSyncHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [activityTab, setActivityTab] = useState('commits'); // commits | pulls | issues

  const [formData, setFormData] = useState({
    repoOwner: '',
    repoName: '',
    repoUrl: '',
    accessToken: '',
    webhookSecret: '',
    autoSyncEnabled: true,
    syncRule: 'RESOLVE_ON_FIX',
  });

  const [testResult, setTestResult] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [configData, repoRes, branchRes, commitsData, pullsRes, issuesRes, historyData] = await Promise.all([
        githubService.getConfig(),
        githubService.getRepoDetails().catch(() => null),
        githubService.getBranches().catch(() => ({ items: [] })),
        githubService.getCommits().catch(() => []),
        githubService.getPullRequests().catch(() => ({ items: [] })),
        githubService.getRepoIssues().catch(() => ({ items: [] })),
        githubService.getSyncHistory().catch(() => []),
      ]);

      setConfig(configData);
      if (repoRes?.repo) {
        setRepoInfo(repoRes.repo);
        setRepoError(null);
      } else {
        setRepoInfo(null);
        if (repoRes?.message) {
          setRepoError({ statusCode: repoRes.statusCode, message: repoRes.message, hint: repoRes.permissionHint });
        } else {
          setRepoError(null);
        }
      }

      setBranches(branchRes?.items || []);
      setCommits(Array.isArray(commitsData) ? commitsData : []);
      setPulls(pullsRes?.items || []);
      setRepoIssues(issuesRes?.items || []);
      setSyncHistory(Array.isArray(historyData) ? historyData : []);

      setFormData({
        repoOwner: configData.repoOwner || '',
        repoName: configData.repoName || '',
        repoUrl: configData.repoUrl || '',
        accessToken: '',
        webhookSecret: '',
        autoSyncEnabled: configData.autoSyncEnabled ?? true,
        syncRule: configData.syncRule || 'RESOLVE_ON_FIX',
      });
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load GitHub settings', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await githubService.testConnection();
      setTestResult(res);
      if (res.repo) setRepoInfo(res.repo);
      if (res.success) {
        setRepoError(null);
        if (onShowToast) onShowToast(res.message, 'success');
      } else {
        setRepoError({ statusCode: res.statusCode, message: res.message, hint: res.permissionHint });
        if (onShowToast) onShowToast(res.message, 'error');
      }
      await loadAll();
    } catch (err) {
      setTestResult({ success: false, message: err.message || 'Connection test failed' });
      if (onShowToast) onShowToast(err.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleSyncRepository = async () => {
    setSyncing(true);
    try {
      const res = await githubService.syncRepository();
      if (res.success) {
        if (onShowToast) onShowToast(res.message, 'success');
      } else {
        if (onShowToast) onShowToast(res.message || 'Synchronization failed', 'error');
      }
      await loadAll();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'GitHub sync failed', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await githubService.saveConfig(formData);
      setConfig(res.config);
      if (onShowToast) onShowToast('GitHub repository settings saved! Run Test Connection to verify access.', 'success');
      setFormData((prev) => ({ ...prev, accessToken: '', webhookSecret: '' }));
      await loadAll();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to save configuration', 'error');
    } finally {
      setSaving(false);
    }
  };

  const webhookUrl = `${window.location.protocol}//${window.location.hostname}:5000/api/github/webhook`;

  const copyWebhookUrl = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
    if (onShowToast) onShowToast('Webhook URL copied to clipboard!', 'success');
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(29, 78, 216, 0.25)',
              }}
            >
              <GitHubIcon size={20} />
            </div>
            <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
              GitHub Integration &amp; CI/CD Synchronization
            </h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem', margin: 0 }}>
            Real-time GitHub REST API connectivity, branch &amp; commit inspection, PR/issue tracking, and webhook synchronization.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={handleSyncRepository} disabled={syncing || loading}>
            <Sparkles size={16} />
            <span>{syncing ? 'Syncing...' : 'Sync Commits'}</span>
          </button>
          <button className="btn btn-secondary" onClick={loadAll} disabled={loading} title="Refresh integration status">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Top Status Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, marginBottom: 24 }}>
        {/* Connection State & Live Repo Metadata Card */}
        <div className="card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                Repository Connection
              </span>
              <span
                className="badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  backgroundColor: config?.isConnected ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                  color: config?.isConnected ? '#047857' : '#dc2626',
                  borderColor: 'currentColor',
                }}
              >
                {config?.isConnected ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                <span>{config?.isConnected ? 'Connected & Verified' : 'Disconnected / Unverified'}</span>
              </span>
            </div>

            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
              {repoInfo?.fullName || (config?.repoOwner && config?.repoName ? `${config.repoOwner}/${config.repoName}` : 'Repository Not Configured')}
            </h3>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              {repoInfo && (
                <>
                  <span className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(59, 130, 246, 0.12)', color: '#1d4ed8' }}>
                    {repoInfo.private ? <Lock size={11} /> : <Globe size={11} />}
                    <span style={{ textTransform: 'capitalize' }}>{repoInfo.visibility || (repoInfo.private ? 'private' : 'public')}</span>
                  </span>
                  <span className="badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(13, 148, 136, 0.12)', color: '#0f766e' }}>
                    <GitBranch size={11} />
                    <span>{repoInfo.defaultBranch || 'main'}</span>
                  </span>
                  <span className="badge" style={{ background: 'rgba(124, 58, 237, 0.12)', color: '#6d28d9' }}>
                    Owner: {repoInfo.owner || config?.repoOwner}
                  </span>
                </>
              )}
            </div>

            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>
              Last Verified Sync: {formatDate(config?.lastSyncedAt)}
            </p>
            {repoError && !config?.isConnected && (
              <p style={{ fontSize: '0.78rem', color: '#dc2626', marginTop: 6, marginBottom: 0 }}>
                {repoError.statusCode ? `HTTP ${repoError.statusCode}: ` : ''}{repoError.message}
              </p>
            )}
          </div>

          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-color)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleTestConnection}
              disabled={testing}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <RefreshCw size={14} className={testing ? 'spin' : ''} />
              <span>{testing ? 'Testing Connection...' : 'Test Connection'}</span>
            </button>

            {config?.repoUrl && (
              <a
                href={config.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}
              >
                <span>View on GitHub</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>

        {/* Sync Rule Card */}
        <div className="card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                CI/CD Sync Rule
              </span>
              <Sliders size={18} color="var(--primary)" />
            </div>

            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
              {config?.syncRule === 'RESOLVE_ON_FIX'
                ? 'Automated Resolution (Resolve on Fix)'
                : config?.syncRule === 'COMMENT_ONLY'
                  ? 'Reference Only (Comment on Issue)'
                  : 'Manual Verification'}
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
              Commits matching keywords (e.g. <code>fixes #BUG-001</code>) link to issues and automate lifecycle transitions.
            </p>
          </div>

          <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Webhook Auto-Sync:</span>
            <span
              style={{
                fontSize: '0.82rem',
                fontWeight: 700,
                color: config?.autoSyncActive
                  ? '#059669'
                  : !config?.autoSyncEnabled
                    ? '#dc2626'
                    : '#d97706',
              }}
            >
              {config?.autoSyncActive
                ? 'ACTIVE'
                : !config?.autoSyncEnabled
                  ? 'PAUSED'
                  : !config?.isConnected
                    ? 'INACTIVE (UNVERIFIED)'
                    : 'INACTIVE (NO WEBHOOK SECRET)'}
            </span>
          </div>
        </div>

        {/* Webhook Endpoint Card */}
        <div className="card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                Webhook Listener
              </span>
              <Radio size={18} color="#0d9488" />
            </div>

            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
              GitHub Webhook Payload URL:
            </div>
            <div
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.05)',
                padding: '8px 12px',
                borderRadius: 8,
                fontFamily: 'monospace',
                fontSize: '0.82rem',
                wordBreak: 'break-all',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                marginBottom: 8,
              }}
            >
              {webhookUrl}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={copyWebhookUrl}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            {copiedWebhook ? <Check size={14} color="#059669" /> : <Copy size={14} />}
            <span>{copiedWebhook ? 'Copied!' : 'Copy Webhook URL'}</span>
          </button>
        </div>
      </div>

      {/* Test Result Alert if present */}
      {testResult && (
        <div
          className="card"
          style={{
            padding: '16px 20px',
            marginBottom: 24,
            borderLeft: `4px solid ${testResult.success ? '#10b981' : '#ef4444'}`,
            backgroundColor: testResult.success ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {testResult.success ? <CheckCircle2 size={20} color="#059669" /> : <AlertCircle size={20} color="#dc2626" />}
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.94rem', color: testResult.success ? '#065f46' : '#991b1b' }}>
                {testResult.success ? 'Connected & Verified' : `Connection Test Failed${testResult.statusCode ? ` (HTTP ${testResult.statusCode})` : ''}`}
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {testResult.message}
              </div>
              {testResult.permissionHint && !testResult.success && (
                <div style={{ fontSize: '0.78rem', color: '#991b1b', marginTop: 4 }}>
                  Required Permissions: {testResult.permissionHint}
                </div>
              )}
              {testResult.success && testResult.repo && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Repo: <strong>{testResult.repo.fullName || testResult.repo.name}</strong> &bull; Visibility:{' '}
                  <strong style={{ textTransform: 'capitalize' }}>{testResult.repo.visibility || 'public'}</strong> &bull; Default Branch:{' '}
                  <strong>{testResult.repo.defaultBranch}</strong> &bull; Stars: {testResult.repo.stars ?? 0}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTestResult(null)}
            className="btn btn-outline btn-sm"
            style={{ fontSize: '0.78rem', padding: '4px 8px' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Repository Branches Strip */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <GitBranch size={18} color="#0d9488" />
            <span>Repository Branches</span>
          </h3>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            {branches.length} branch(es) detected
          </span>
        </div>
        <div className="card-body">
          {branches.length === 0 ? (
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              No branches returned yet. Click <strong>Test Connection</strong> or check repository read permissions.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {branches.map((b) => (
                <div
                  key={b.name}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 14px',
                    borderRadius: 10,
                    background: 'rgba(255, 255, 255, 0.55)',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.86rem',
                  }}
                >
                  <GitBranch size={14} color="#0d9488" />
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{b.name}</span>
                  <code style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{b.shortSha}</code>
                  {b.protected && (
                    <span className="badge" style={{ fontSize: '0.7rem', background: 'rgba(16, 185, 129, 0.12)', color: '#047857' }}>
                      Protected
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Grid: Settings Form & Webhook Setup Guide */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, marginBottom: 28 }}>
        {/* Repository Configuration Form */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sliders size={18} color="var(--primary)" />
              <span>Repository &amp; Authentication Settings</span>
            </h3>
          </div>

          <form onSubmit={handleSaveConfig} className="card-body" style={{ padding: '0 0 4px 0' }}>
            <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Repository Owner *</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. sailaja-19"
                  value={formData.repoOwner}
                  onChange={(e) => setFormData({ ...formData, repoOwner: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Repository Name *</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Bugflow"
                  value={formData.repoName}
                  onChange={(e) => setFormData({ ...formData, repoName: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Repository Web URL</label>
              <input
                type="url"
                className="input-field"
                placeholder="https://github.com/sailaja-19/Bugflow"
                value={formData.repoUrl}
                onChange={(e) => setFormData({ ...formData, repoUrl: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>GitHub Personal Access Token (PAT)</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {config?.hasToken
                    ? `Active (${config.tokenSource || 'backend'}): ${config.maskedToken}`
                    : 'No token configured'}
                </span>
              </label>
              <input
                type="password"
                className="input-field"
                placeholder={config?.hasToken ? 'Managed securely via backend .env (leave blank)' : 'Configure GITHUB_TOKEN in backend/.env'}
                value={formData.accessToken}
                onChange={(e) => setFormData({ ...formData, accessToken: e.target.value })}
              />
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                PAT lives strictly in <code>backend/.env</code> and is never exposed in API responses, browser storage, or logs.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Webhook Secret (HMAC-SHA256)</label>
              <input
                type="password"
                className="input-field"
                placeholder={config?.hasWebhookSecret ? '•••••••••••••••• (Leave blank to keep current)' : 'Enter webhook secret for signature verification'}
                value={formData.webhookSecret}
                onChange={(e) => setFormData({ ...formData, webhookSecret: e.target.value })}
              />
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
                Used to validate incoming <code>X-Hub-Signature-256</code> headers from GitHub.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Synchronization Rule</label>
              <select
                className="select-field"
                value={formData.syncRule}
                onChange={(e) => setFormData({ ...formData, syncRule: e.target.value })}
              >
                <option value="RESOLVE_ON_FIX">Resolve on Fix (Automated transition to RESOLVED when commit contains fix/close)</option>
                <option value="COMMENT_ONLY">Comment Only (Link commit and add issue comment without moving status)</option>
                <option value="MANUAL">Manual Verification (Record commit reference only)</option>
              </select>
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <input
                type="checkbox"
                id="autoSyncCheck"
                checked={formData.autoSyncEnabled}
                onChange={(e) => setFormData({ ...formData, autoSyncEnabled: e.target.checked })}
                style={{ width: 17, height: 17, cursor: 'pointer' }}
              />
              <label htmlFor="autoSyncCheck" style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                Enable Real-Time Webhook Synchronization
              </label>
            </div>

            <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving Settings...' : 'Save Configuration'}
              </button>
            </div>
          </form>
        </div>

        {/* Webhook & CI/CD Setup Guide Card */}
        <div className="card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column' }}>
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileCode size={18} color="#059669" />
              <span>GitHub Setup Instructions</span>
            </h3>
          </div>

          <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Follow these steps in your GitHub repository to synchronize commits and webhooks with BugFlow:
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', backgroundColor: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                  1
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                  <strong>Add Webhook in GitHub:</strong> Go to <em>Settings &rarr; Webhooks &rarr; Add webhook</em> in <code>{config?.repoOwner || 'sailaja-19'}/{config?.repoName || 'Bugflow'}</code>.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', backgroundColor: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                  2
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                  <strong>Payload URL &amp; Secret:</strong> Set Payload URL to <code>{webhookUrl}</code>, Content type to <code>application/json</code>, and match your Webhook Secret.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', backgroundColor: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                  3
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                  <strong>Trigger Events:</strong> Choose <em>Just the push event</em> (or individual push/pull/issue events) and click <em>Add webhook</em>.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ width: 24, height: 24, borderRadius: '50%', backgroundColor: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                  4
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                  <strong>Reference Issues in Commits:</strong> Include any BugFlow key and use <strong>Sync Commits</strong> above:
                  <div style={{ marginTop: 6, backgroundColor: 'rgba(15, 23, 42, 0.05)', padding: '6px 10px', borderRadius: 4, fontFamily: 'monospace', fontSize: '0.8rem' }}>
                    git commit -m &quot;fixes #BUG-001 prevent null session&quot;
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} color={config?.hasWebhookSecret ? '#059669' : '#d97706'} />
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {config?.hasWebhookSecret
                  ? 'HMAC-SHA256 webhook secret configured & signature verification active.'
                  : 'Webhook secret not set yet — save a secret to enable HMAC-SHA256 verification for inbound GitHub webhooks.'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Repository Activity Tabs: Commits, Pull Requests, GitHub Issues */}
      <div className="card" style={{ marginBottom: 28 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${activityTab === 'commits' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActivityTab('commits')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <GitCommit size={15} />
              <span>Commits ({commits.length})</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activityTab === 'pulls' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActivityTab('pulls')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <GitPullRequest size={15} />
              <span>Pull Requests ({pulls.length})</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activityTab === 'issues' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActivityTab('issues')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Bug size={15} />
              <span>Repository Issues ({repoIssues.length})</span>
            </button>
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Live feed from {config?.repoOwner && config?.repoName ? `${config.repoOwner}/${config.repoName}` : 'GitHub'}
          </span>
        </div>

        <div className="card-body" style={{ padding: 0 }}>
          {activityTab === 'commits' && (
            commits.length === 0 ? (
              <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
                No commits fetched yet. Verify connection above and click <strong>Refresh</strong>.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '110px' }}>Commit SHA</th>
                      <th>Message</th>
                      <th style={{ width: '150px' }}>Linked Issue</th>
                      <th style={{ width: '160px' }}>Author</th>
                      <th style={{ width: '160px' }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commits.map((c, idx) => (
                      <tr key={c.commitSha || idx}>
                        <td>
                          <a
                            href={c.commitUrl || `https://github.com/commit/${c.commitSha}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              color: 'var(--primary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              textDecoration: 'none',
                            }}
                          >
                            <span>{c.shortSha || c.commitSha?.slice(0, 7)}</span>
                            <ExternalLink size={12} />
                          </a>
                        </td>
                        <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                          {c.commitMessage}
                        </td>
                        <td>
                          {c.matchedIssueKey ? (
                            <span
                              className="badge"
                              style={{
                                backgroundColor: c.linkedInDb ? 'rgba(16, 185, 129, 0.14)' : 'rgba(13, 148, 136, 0.12)',
                                color: c.linkedInDb ? '#047857' : '#0d9488',
                                fontWeight: 700,
                                borderColor: 'currentColor',
                              }}
                            >
                              {c.matchedIssueKey}{c.linkedInDb ? ' ✓' : ''}
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              None detected
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          {c.commitAuthor}
                        </td>
                        <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          {formatDate(c.commitDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activityTab === 'pulls' && (
            pulls.length === 0 ? (
              <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
                No open or closed Pull Requests found in this GitHub repository yet.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '90px' }}>PR #</th>
                      <th>Title</th>
                      <th style={{ width: '110px' }}>State</th>
                      <th style={{ width: '180px' }}>Branches</th>
                      <th style={{ width: '140px' }}>Author</th>
                      <th style={{ width: '160px' }}>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pulls.map((pr) => (
                      <tr key={pr.number}>
                        <td>
                          <a href={pr.url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                            #{pr.number}
                          </a>
                        </td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{pr.title}</td>
                        <td>
                          <span className="badge" style={{ background: pr.state === 'OPEN' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(124, 58, 237, 0.14)', color: pr.state === 'OPEN' ? '#047857' : '#6d28d9' }}>
                            {pr.mergedAt ? 'MERGED' : pr.state}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {pr.headBranch} &rarr; {pr.baseBranch}
                        </td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{pr.author}</td>
                        <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{formatDate(pr.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activityTab === 'issues' && (
            repoIssues.length === 0 ? (
              <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
                No GitHub repository issues found in this repository yet.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '90px' }}>Issue #</th>
                      <th>Title</th>
                      <th style={{ width: '110px' }}>State</th>
                      <th style={{ width: '150px' }}>Author</th>
                      <th style={{ width: '160px' }}>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repoIssues.map((gi) => (
                      <tr key={gi.number}>
                        <td>
                          <a href={gi.url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                            #{gi.number}
                          </a>
                        </td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{gi.title}</td>
                        <td>
                          <span className="badge" style={{ background: gi.state === 'OPEN' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(100, 116, 139, 0.16)', color: gi.state === 'OPEN' ? '#047857' : '#475569' }}>
                            {gi.state}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{gi.author}</td>
                        <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{formatDate(gi.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      </div>

      {/* CI/CD Synchronization & Webhook Audit Log */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <History size={18} color="#d4af37" />
            <span>CI/CD &amp; Webhook Synchronization Audit Log</span>
          </h3>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Real-time event processing history
          </span>
        </div>

        <div className="card-body" style={{ padding: 0 }}>
          {syncHistory.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
              No synchronization events recorded in audit log.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '90px' }}>Status</th>
                    <th style={{ width: '130px' }}>Event</th>
                    <th style={{ width: '130px' }}>Delivery ID</th>
                    <th style={{ width: '120px' }}>Matched Issues</th>
                    <th>Action Taken</th>
                    <th style={{ width: '160px' }}>Processed Time</th>
                  </tr>
                </thead>
                <tbody>
                  {syncHistory.map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <span
                          className="badge"
                          style={{
                            fontSize: '0.72rem',
                            padding: '2px 8px',
                            backgroundColor:
                              ev.status === 'SUCCESS'
                                ? 'rgba(16, 185, 129, 0.12)'
                                : 'rgba(239, 68, 68, 0.12)',
                            color: ev.status === 'SUCCESS' ? '#059669' : '#dc2626',
                            borderColor: 'currentColor',
                          }}
                        >
                          {ev.status}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                        {ev.eventType}
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {ev.deliveryId || 'api-sync'}
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.84rem' }}>
                          {ev.matchedIssues || 'None'}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                        {ev.actionTaken}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {formatDate(ev.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
