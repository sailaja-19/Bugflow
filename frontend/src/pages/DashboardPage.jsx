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
  Filter,
  Clock,
  Activity,
  CheckCircle2,
  AlertTriangle,
  FolderGit2,
  TrendingUp,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
} from 'recharts';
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
  const { user, hasRole } = useAuth();
  const [activeTab, setActiveTab] = useState('live'); // 'live' | 'jira' | 'ml'

  // Live Workspace Data
  const [stats, setStats] = useState(null);
  const [recentIssues, setRecentIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [loadingLive, setLoadingLive] = useState(true);
  const [liveError, setLiveError] = useState(null);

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
    setLiveError(null);
    try {
      const params = selectedProjectId !== 'all' ? { projectId: selectedProjectId } : {};
      const [statsData, issuesData, projectsData] = await Promise.all([
        dashboardService.getStats(params),
        dashboardService.getRecentIssues(),
        projectService.getAll().catch(() => []),
      ]);
      setStats(statsData);
      setRecentIssues(issuesData || []);
      setProjects(projectsData || []);
    } catch (err) {
      setLiveError(err.message || 'Failed to connect to backend server');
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
  }, [selectedProjectId]);

  useEffect(() => {
    if (activeTab === 'jira') {
      fetchJiraAnalytics();
    } else if (activeTab === 'ml') {
      fetchMLMetrics();
    }
  }, [activeTab]);

  const handleCreateIssue = async (formData) => {
    await issueService.create(formData);
    if (onShowToast) onShowToast('Issue created successfully!', 'success');
    fetchDashboardData();
  };

  const handleCreateProject = async (formData) => {
    await projectService.create(formData);
    if (onShowToast) onShowToast('Project created successfully!', 'success');
    fetchDashboardData();
  };

  const openCount = stats?.openIssues ?? 0;
  const inProgressCount = stats?.inProgressIssues ?? 0;
  const resolvedCount = stats?.resolvedIssues ?? 0;
  const closedCount = stats?.closedIssues ?? 0;
  const pendingCount = stats?.pendingIssues ?? (openCount + inProgressCount);
  const totalCount = stats?.totalIssues ?? (openCount + inProgressCount + resolvedCount + closedCount);
  const projectsCount = stats?.totalProjects ?? stats?.projectsCount ?? (projects.length || 0);

  // Status Pie Chart Data
  const statusChartData = [
    { name: 'Open', value: openCount, color: '#ef4444' },
    { name: 'In Progress', value: inProgressCount, color: '#f59e0b' },
    { name: 'Resolved', value: resolvedCount, color: '#10b981' },
    { name: 'Closed', value: closedCount, color: '#8b5cf6' },
  ].filter((item) => item.value > 0);

  // Severity Bar Chart Data
  const severityBreakdown = stats?.severityCounts || stats?.severityBreakdown || {};
  const severityChartData = [
    { name: 'Critical', count: severityBreakdown.CRITICAL || 0, fill: '#dc2626' },
    { name: 'High', count: severityBreakdown.HIGH || 0, fill: '#ea580c' },
    { name: 'Medium', count: severityBreakdown.MEDIUM || 0, fill: '#f59e0b' },
    { name: 'Low', count: severityBreakdown.LOW || 0, fill: '#10b981' },
  ];

  // Monthly Defect Trends Data
  const monthlyTrendsData = (stats?.monthlyTrends || []).map((m) => ({
    month: m.month,
    Reported: m.reported || 0,
    Resolved: m.resolved || 0,
  }));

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
            Welcome back, {user?.name || 'Admin'}! Real-time defect metrics, quality monitoring, and repository telemetry.
          </p>
        </div>

        {activeTab === 'live' && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Project Filter (Milestone 3 Day 4) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '4px 10px' }}>
              <Filter size={15} color="var(--primary)" />
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value="all">All Projects ({projects.length})</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {hasRole('ADMIN', 'PROJECT_MANAGER') && (
              <button onClick={() => setProjectModalOpen(true)} className="btn btn-outline">
                <Plus size={16} />
                <span>New Project</span>
              </button>
            )}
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
          {/* Live Error Banner */}
          {liveError && !stats && (
            <div
              className="card"
              style={{
                padding: '20px 24px',
                marginBottom: 24,
                borderLeft: '4px solid #ef4444',
                backgroundColor: 'rgba(239, 68, 68, 0.05)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 14,
              }}
            >
              <div>
                <h4 style={{ margin: '0 0 4px 0', color: '#b91c1c', fontSize: '1rem', fontWeight: 700 }}>
                  Unable to connect to workspace database
                </h4>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  {liveError}. Please verify that the backend API server is running on port 5000.
                </p>
              </div>
              <button
                className="btn btn-primary"
                onClick={fetchDashboardData}
                disabled={loadingLive}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', fontSize: '0.85rem' }}
              >
                <RefreshCw size={14} className={loadingLive ? 'spin' : ''} />
                <span>Retry Connection</span>
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loadingLive && !stats && (
            <div className="card" style={{ padding: '48px 24px', textAlign: 'center', marginBottom: 24 }}>
              <RefreshCw size={28} className="spin" style={{ color: 'var(--primary)', margin: '0 auto 14px' }} />
              <h4 style={{ margin: '0 0 6px 0', color: 'var(--text-primary)', fontSize: '1.1rem', fontWeight: 700 }}>
                Loading Workspace Intelligence...
              </h4>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                Fetching live PostgreSQL issue statistics and recent telemetry.
              </p>
            </div>
          )}

          {/* 7 Metric Cards (Milestone 3 Day 4 Requirement) */}
          <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 20 }}>
            <MetricCard type="total" label="Total Issues" value={totalCount} />
            <MetricCard type="open" label="Open Issues" value={openCount} />
            <MetricCard type="in_progress" label="In Progress" value={inProgressCount} />
            <MetricCard type="resolved" label="Resolved" value={resolvedCount} />
            <MetricCard type="closed" label="Closed Issues" value={closedCount} />
            <MetricCard type="pending" label="Pending Issues" value={pendingCount} />
            <Link to="/projects" style={{ textDecoration: 'none' }}>
              <MetricCard type="projects" label="Total Projects" value={projectsCount} />
            </Link>
          </div>

          {/* Software Quality & Defect Density Indicators Bar (Milestone 3 Day 3) */}
          <div
            className="card"
            style={{
              padding: '16px 20px',
              marginBottom: 24,
              backgroundColor: 'var(--bg-app)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: 'rgba(16, 185, 129, 0.12)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                    Avg Resolution Time
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {stats?.avgResolutionHours ?? 0} hrs <span style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-muted)' }}>({stats?.avgResolutionDays ?? 0} days)</span>
                  </div>
                </div>
              </div>

              <div style={{ width: 1, height: 36, backgroundColor: 'var(--border-color)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: 'rgba(49, 94, 251, 0.12)', color: 'var(--royal-blue)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <TrendingUp size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                    Defect Density Overview
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 2, flexWrap: 'wrap' }}>
                    {(stats?.defectDensityList || []).slice(0, 3).map((d) => (
                      <span
                        key={d.projectId}
                        style={{
                          fontSize: '0.78rem',
                          padding: '2px 8px',
                          borderRadius: 999,
                          backgroundColor: 'var(--card-bg)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          fontWeight: 600,
                        }}
                      >
                        {d.projectName}: <strong>{d.defectDensity !== null ? `${d.defectDensity} / KLOC` : 'KLOC unconfigured'}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <Link
              to="/reports"
              style={{
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                textDecoration: 'none',
              }}
            >
              Full Analytics Report <ArrowUpRight size={14} />
            </Link>
          </div>

          {/* 3 Visual Charts Row (Milestone 3 Day 4) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 20,
              marginBottom: 24,
            }}
          >
            {/* Chart 1: Status Distribution */}
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header" style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)' }}>
                <h3 className="card-title" style={{ fontSize: '0.96rem' }}>Status Distribution</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Live PostgreSQL</span>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '16px' }}>
                <div style={{ position: 'relative', width: 190, height: 190 }}>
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
                        data={statusChartData.length ? statusChartData : [{ name: 'None', value: 1, color: '#e2e8f0' }]}
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {statusChartData.map((entry, index) => (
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
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                      {totalCount}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: 2 }}>
                      Total
                    </div>
                  </div>
                </div>

                {/* Status Legend */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: '100%', marginTop: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', borderRadius: 6, backgroundColor: 'var(--bg-app)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#ef4444' }} /> Open
                    </span>
                    <strong style={{ fontSize: '0.82rem' }}>{openCount}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', borderRadius: 6, backgroundColor: 'var(--bg-app)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#f59e0b' }} /> In Prog
                    </span>
                    <strong style={{ fontSize: '0.82rem' }}>{inProgressCount}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', borderRadius: 6, backgroundColor: 'var(--bg-app)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#10b981' }} /> Resolved
                    </span>
                    <strong style={{ fontSize: '0.82rem' }}>{resolvedCount}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', borderRadius: 6, backgroundColor: 'var(--bg-app)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#8b5cf6' }} /> Closed
                    </span>
                    <strong style={{ fontSize: '0.82rem' }}>{closedCount}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart 2: Severity-wise Issues Bar Chart */}
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header" style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)' }}>
                <h3 className="card-title" style={{ fontSize: '0.96rem' }}>Defect Severity Breakdown</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>By Severity</span>
              </div>
              <div className="card-body" style={{ padding: '16px', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Issues">
                      {severityChartData.map((entry, index) => (
                        <Cell key={`sev-cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Monthly Defect Trends Line Chart */}
            <div className="card" style={{ marginBottom: 0 }}>
              <div className="card-header" style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)' }}>
                <h3 className="card-title" style={{ fontSize: '0.96rem' }}>Monthly Defect Trends</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Reported vs Resolved</span>
              </div>
              <div className="card-body" style={{ padding: '16px', height: 260 }}>
                {monthlyTrendsData.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    No monthly trend data recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyTrendsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 8,
                          border: '1px solid var(--border-color)',
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="Reported" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="Resolved" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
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
                      {recentIssues.slice(0, 6).map((issue) => (
                        <tr key={issue.id}>
                          <td style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                            <Link to={`/issues?id=${issue.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                              {issue.issueKey || `ISSUE-${issue.id}`}
                            </Link>
                          </td>
                          <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
