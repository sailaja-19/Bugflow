import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  RefreshCw,
  ExternalLink,
  Calendar,
  ArrowUpRight,
  Database,
  Brain,
  Layers,
  Sparkles,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import MetricCard from '../components/MetricCard';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import IssueFormModal from '../components/IssueFormModal';
import ProjectFormModal from '../components/ProjectFormModal';
import JiraAnalyticsView from '../components/JiraAnalyticsView';
import MLEvaluationView from '../components/MLEvaluationView';
import { dashboardService } from '../services/dashboardService';
import { issueService } from '../services/issueService';
import { projectService } from '../services/projectService';
import { mlService } from '../services/mlService';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage({ onShowToast }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('live'); // 'live' | 'jira' | 'ml'

  // Live Workspace Data
  const [stats, setStats] = useState(null);
  const [recentIssues, setRecentIssues] = useState([]);
  const [loadingLive, setLoadingLive] = useState(true);

  // Jira Analytics Data
  const [jiraAnalytics, setJiraAnalytics] = useState(null);
  const [jiraLoading, setJiraLoading] = useState(false);

  // ML Evaluation Data
  const [mlMetrics, setMlMetrics] = useState(null);
  const [mlLoading, setMlLoading] = useState(false);

  // Modals
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const fetchDashboardData = async () => {
    setLoadingLive(true);
    try {
      const [statsData, issuesData] = await Promise.all([
        dashboardService.getStats(),
        dashboardService.getRecentIssues(),
      ]);
      setStats(statsData);
      setRecentIssues(issuesData);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoadingLive(false);
    }
  };

  const fetchJiraAnalytics = async () => {
    if (jiraAnalytics) return;
    setJiraLoading(true);
    try {
      const data = await mlService.getAnalytics();
      setJiraAnalytics(data);
    } catch (err) {
      if (onShowToast) onShowToast('Failed to load Apache JIRA analytics', 'error');
    } finally {
      setJiraLoading(false);
    }
  };

  const fetchMLMetrics = async () => {
    if (mlMetrics) return;
    setMlLoading(true);
    try {
      const data = await mlService.getMetrics();
      setMlMetrics(data);
    } catch (err) {
      if (onShowToast) onShowToast('Failed to load ML metrics', 'error');
    } finally {
      setMlLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    if (activeTab === 'jira') {
      fetchJiraAnalytics();
    } else if (activeTab === 'ml') {
      fetchMLMetrics();
    }
  }, [activeTab]);

  const handleCreateIssue = async (formData) => {
    await issueService.createIssue(formData);
    if (onShowToast) onShowToast('Issue created successfully!', 'success');
    fetchDashboardData();
  };

  const handleCreateProject = async (formData) => {
    await projectService.createProject(formData);
    if (onShowToast) onShowToast('Project created successfully!', 'success');
    fetchDashboardData();
  };

  const openCount = stats?.openIssues ?? 2;
  const inProgressCount = stats?.inProgressIssues ?? 2;
  const resolvedCount = stats?.resolvedIssues ?? 1;
  const totalCount = stats?.totalIssues ?? (openCount + inProgressCount + resolvedCount);

  const chartData = [
    { name: 'Open', value: openCount, color: '#ef4444' },
    { name: 'In Progress', value: inProgressCount, color: '#f59e0b' },
    { name: 'Resolved', value: resolvedCount, color: '#10b981' },
  ].filter((item) => item.value > 0);

  const formatDisplayType = (type) => {
    if (!type) return 'Bug';
    if (type === 'FEATURE_REQUEST') return 'Feature';
    return type.charAt(0) + type.slice(1).toLowerCase();
  };

  return (
    <div>
      {/* Header welcome banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <h2
            style={{
              fontSize: '1.65rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              marginBottom: 4,
              letterSpacing: '-0.02em',
            }}
          >
            Dashboard &amp; Intelligence
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
            Welcome back, {user?.name || 'Admin'}! Live workspace defect tracking &amp; Apache ML analytics.
          </p>
        </div>

        {activeTab === 'live' && (
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={() => setProjectModalOpen(true)} className="btn btn-outline">
              <Plus size={16} />
              <span>New Project</span>
            </button>
            <button onClick={() => setIssueModalOpen(true)} className="btn btn-primary">
              <Plus size={16} />
              <span>New Issue</span>
            </button>
            <button
              onClick={fetchDashboardData}
              disabled={loadingLive}
              className="btn btn-outline"
              style={{ padding: '9px 12px' }}
              title="Refresh statistics"
            >
              <RefreshCw size={16} className={loadingLive ? 'spin' : ''} />
            </button>
          </div>
        )}
      </div>

      {/* Modern Glassmorphic Sub-Navigation Tabs */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: 5,
          borderRadius: 999,
          backgroundColor: 'var(--bg-glass-btn)',
          backdropFilter: 'blur(10px)',
          border: '1px solid var(--border-glass)',
          marginBottom: 24,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('live')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 18px',
            borderRadius: 999,
            border: 'none',
            fontSize: '0.86rem',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.2s',
            background: activeTab === 'live' ? 'linear-gradient(135deg, var(--royal-blue), var(--royal-blue-hover))' : 'transparent',
            color: activeTab === 'live' ? '#ffffff' : 'var(--text-secondary)',
            boxShadow: activeTab === 'live' ? '0 2px 8px rgba(49, 94, 251, 0.35)' : 'none',
          }}
        >
          <Layers size={15} />
          <span>Live Workspace</span>
          <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: 999, background: activeTab === 'live' ? 'rgba(255, 255, 255, 0.25)' : 'var(--primary-light)', color: activeTab === 'live' ? '#ffffff' : 'var(--primary)' }}>
            PostgreSQL
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('jira')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 18px',
            borderRadius: 999,
            border: 'none',
            fontSize: '0.86rem',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.2s',
            background: activeTab === 'jira' ? 'linear-gradient(135deg, var(--royal-blue), var(--royal-blue-hover))' : 'transparent',
            color: activeTab === 'jira' ? '#ffffff' : 'var(--text-secondary)',
            boxShadow: activeTab === 'jira' ? '0 2px 8px rgba(49, 94, 251, 0.35)' : 'none',
          }}
        >
          <Database size={15} />
          <span>Apache JIRA Analytics</span>
          <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: 999, background: activeTab === 'jira' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(57, 217, 255, 0.15)', color: activeTab === 'jira' ? '#ffffff' : '#0284C7' }}>
            200K Issues
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ml')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 18px',
            borderRadius: 999,
            border: 'none',
            fontSize: '0.86rem',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.2s',
            background: activeTab === 'ml' ? 'linear-gradient(135deg, #8057FF, #6B3BFB)' : 'transparent',
            color: activeTab === 'ml' ? '#ffffff' : 'var(--text-secondary)',
            boxShadow: activeTab === 'ml' ? '0 2px 8px rgba(128, 87, 255, 0.4)' : 'none',
          }}
        >
          <Brain size={15} />
          <span>ML Model &amp; AI Estimator</span>
          <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: 999, background: activeTab === 'ml' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(128, 87, 255, 0.15)', color: activeTab === 'ml' ? '#ffffff' : '#8057FF' }}>
            Ridge + TF-IDF
          </span>
        </button>
      </div>

      {/* Tab 1: Live Workspace Content */}
      {activeTab === 'live' && (
        <div>
          {/* 5 Metric Cards */}
          <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
            <MetricCard type="total" label="Total Issues" value={stats?.totalIssues ?? 0} />
            <MetricCard type="open" label="Open Issues" value={stats?.openIssues ?? 0} />
            <MetricCard type="in_progress" label="In Progress" value={stats?.inProgressIssues ?? 0} />
            <MetricCard type="resolved" label="Resolved" value={stats?.resolvedIssues ?? 0} />
            <Link to="/sprints" style={{ textDecoration: 'none' }}>
              <MetricCard type="sprint" label="Active Sprints" value={stats?.activeSprints ?? 0} />
            </Link>
          </div>

          {/* Main Grid: Donut Chart & Recent Issues Table */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(320px, 1fr) minmax(480px, 1.8fr)',
              gap: 24,
              alignItems: 'stretch',
            }}
          >
            {/* Issue Status Overview Chart Card */}
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <h3 className="card-title">Live Workspace Status Overview</h3>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ position: 'relative', width: 220, height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip
                        formatter={(val, name) => [`${val} Issues`, name]}
                        contentStyle={{
                          borderRadius: 8,
                          border: '1px solid var(--border-color)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <Pie
                        data={chartData.length ? chartData : [{ name: 'None', value: 1, color: '#e2e8f0' }]}
                        innerRadius={65}
                        outerRadius={95}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      textAlign: 'center',
                      pointerEvents: 'none',
                    }}
                  >
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                      {totalCount}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: 4 }}>
                      Total
                    </div>
                  </div>
                </div>

                {/* Custom Legend */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    width: '100%',
                    marginTop: 20,
                    padding: '0 20px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#ef4444' }} />
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Open</span>
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>{openCount}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#f59e0b' }} />
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>In Progress</span>
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>{inProgressCount}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#10b981' }} />
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Resolved</span>
                    </div>
                    <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>{resolvedCount}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Issues Table Card */}
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header">
                <h3 className="card-title">Recent Workspace Issues</h3>
                <Link
                  to="/issues"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.84rem',
                    color: 'var(--primary)',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  View All <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {loadingLive ? (
                  <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading recent issues...
                  </div>
                ) : recentIssues.length === 0 ? (
                  <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                    No issues recorded yet. Click &quot;New Issue&quot; above to create one.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Key</th>
                          <th>Title</th>
                          <th>Type</th>
                          <th>Priority</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentIssues.slice(0, 5).map((issue) => (
                          <tr key={issue.id}>
                            <td style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                              <Link to={`/issues?id=${issue.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                                {issue.issueKey || `ISSUE-${issue.id}`}
                              </Link>
                            </td>
                            <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <span title={issue.title} style={{ fontWeight: 500 }}>
                                {issue.title}
                              </span>
                            </td>
                            <td>
                              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                                {formatDisplayType(issue.issueType)}
                              </span>
                            </td>
                            <td>
                              <PriorityBadge priority={issue.priority} />
                            </td>
                            <td>
                              <StatusBadge status={issue.status} />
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
        </div>
      )}

      {/* Tab 2: Apache JIRA Historical Analytics */}
      {activeTab === 'jira' && (
        <JiraAnalyticsView analytics={jiraAnalytics} loading={jiraLoading} />
      )}

      {/* Tab 3: Machine Learning Model Evaluation & Live Estimator */}
      {activeTab === 'ml' && (
        <MLEvaluationView metrics={mlMetrics} loading={mlLoading} onShowToast={onShowToast} />
      )}

      {/* Modals */}
      <IssueFormModal
        isOpen={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        onSubmit={handleCreateIssue}
      />
      <ProjectFormModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSubmit={handleCreateProject}
      />
    </div>
  );
}
