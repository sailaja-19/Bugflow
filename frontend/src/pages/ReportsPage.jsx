import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';
import {
  RefreshCw,
  Clock,
  TrendingUp,
  Filter,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Code2,
  Users,
  Layers,
  Download,
  Award,
  FolderKanban,
} from 'lucide-react';
import { analyticsService } from '../services/analyticsService';
import { projectService } from '../services/projectService';
import MetricCard from '../components/MetricCard';

export default function ReportsPage({ onShowToast }) {
  const [analytics, setAnalytics] = useState(null);
  const [productivity, setProductivity] = useState(null);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const pid = selectedProjectId !== 'all' ? selectedProjectId : null;
      const [analyticsData, prodData, projectsData] = await Promise.all([
        analyticsService.getQualityAnalytics(pid),
        analyticsService.getProductivityAnalytics(pid),
        projectService.getAll().catch(() => []),
      ]);
      setAnalytics(analyticsData);
      setProductivity(prodData);
      setProjects(projectsData || []);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load software quality analytics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [selectedProjectId]);

  const summary = productivity?.summary || analytics || {};
  const totalDefects = summary.totalIssues ?? 0;
  const openCount = summary.openIssues ?? 0;
  const inProgressCount = summary.inProgressIssues ?? 0;
  const testingCount = summary.testingIssues ?? 0;
  const resolvedCount = summary.resolvedIssues ?? 0;
  const closedCount = summary.closedIssues ?? 0;
  const bugFixRate = summary.bugFixRate ?? analytics?.resolutionRate ?? 0;

  const statusData = [
    { name: 'Open', value: openCount, color: '#0284c7' },
    { name: 'In Progress', value: inProgressCount, color: '#0d9488' },
    { name: 'Testing', value: testingCount, color: '#7c3aed' },
    { name: 'Resolved', value: resolvedCount, color: '#10b981' },
    { name: 'Closed', value: closedCount, color: '#475569' },
  ].filter((d) => d.value > 0);

  const priorityDist = (productivity?.priorityDistribution || []).map((p) => ({
    name: p.name,
    count: p.count,
    fill: p.name === 'CRITICAL' ? '#dc2626' : p.name === 'HIGH' ? '#ea580c' : p.name === 'MEDIUM' ? '#f59e0b' : '#64748b',
  }));

  const severityDist = (productivity?.severityDistribution || []).map((s) => ({
    name: s.name,
    count: s.count,
    fill: s.name === 'CRITICAL' ? '#b91c1c' : s.name === 'HIGH' ? '#f97316' : s.name === 'MEDIUM' ? '#06b6d4' : '#10b981',
  }));

  const monthlyTrends = (analytics?.monthlyTrends || productivity?.monthlyTrends || []).map((m) => ({
    month: m.month,
    Reported: m.newIssues ?? m.reported ?? 0,
    Resolved: m.resolvedIssues ?? m.resolved ?? 0,
  }));

  const developerStats = productivity?.developerStats || [];
  const projectStats = productivity?.projectStats || [];
  const sprintProgress = productivity?.sprintProgress || [];
  const defectDensityList = analytics?.defectDensity || [];
  const moduleRiskList = analytics?.moduleRiskAnalysis || [];

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Issues', totalDefects],
      ['Open Issues', openCount],
      ['In Progress Issues', inProgressCount],
      ['Testing Issues', testingCount],
      ['Resolved Issues', resolvedCount],
      ['Closed Issues', closedCount],
      ['Bug Fix Rate (%)', bugFixRate],
      ['Avg Resolution Hours', summary.avgResolutionHours ?? 0],
      [],
      ['Developer', 'Role', 'Assigned', 'Resolved', 'Fix Rate (%)'],
      ...developerStats.map((d) => [d.name, d.role, d.assignedCount, d.resolvedCount, d.fixRate]),
      [],
      ['Project', 'Total Issues', 'Resolved', 'Resolution Rate (%)', 'KLOC', 'Defect Density'],
      ...projectStats.map((p) => [p.name, p.totalIssues, p.resolvedIssues, p.resolutionRate, p.kloc ?? 'N/A', p.defectDensity ?? 'N/A']),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bugflow_analytics_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    if (onShowToast) onShowToast('Analytics report exported as CSV', 'success');
  };

  const getDensityBadge = (status) => {
    if (!status) return null;
    if (status.includes('Optimal')) {
      return (
        <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.74rem', fontWeight: 700, backgroundColor: 'rgba(16, 185, 129, 0.14)', color: '#059669', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <ShieldCheck size={13} /> {status}
        </span>
      );
    }
    if (status.includes('Moderate')) {
      return (
        <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.74rem', fontWeight: 700, backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#d97706', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Activity size={13} /> {status}
        </span>
      );
    }
    if (status.includes('High')) {
      return (
        <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.74rem', fontWeight: 700, backgroundColor: 'rgba(239, 68, 68, 0.14)', color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <ShieldAlert size={13} /> {status}
        </span>
      );
    }
    return (
      <span style={{ padding: '3px 10px', borderRadius: 999, fontSize: '0.74rem', fontWeight: 600, backgroundColor: 'var(--bg-glass)', color: 'var(--text-muted)' }}>
        {status}
      </span>
    );
  };

  const getRiskBadge = (risk) => {
    const level = (risk || '').toUpperCase();
    if (level === 'HIGH') return <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#fee2e2', color: '#b91c1c' }}>HIGH RISK</span>;
    if (level === 'MEDIUM') return <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#fef3c7', color: '#b45309' }}>MEDIUM RISK</span>;
    if (level === 'LOW') return <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#dcfce7', color: '#15803d' }}>LOW RISK</span>;
    return <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.72rem', fontWeight: 600, backgroundColor: 'var(--bg-glass)', color: 'var(--text-muted)' }}>{risk}</span>;
  };

  return (
    <div>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            Advanced Productivity &amp; Quality Analytics
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Real-time PostgreSQL analytics: bug fix rate, developer productivity, sprint progress, priority/severity distribution, and defect density.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, backgroundColor: 'var(--bg-glass-input)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '6px 12px' }}>
            <Filter size={15} color="var(--primary)" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                fontWeight: 600,
                fontSize: '0.84rem',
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

          <button onClick={handleExportCsv} className="btn btn-outline">
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button onClick={fetchReports} disabled={loading} className="btn btn-primary">
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 6 Metric Cards */}
      <div className="metrics-grid" style={{ marginBottom: 22 }}>
        <MetricCard type="total" label="Total Issues" value={totalDefects} />
        <MetricCard type="open" label="Open Issues" value={openCount} />
        <MetricCard type="in_progress" label="In Progress" value={inProgressCount} />
        <MetricCard type="sprint" label="In Testing" value={testingCount} />
        <MetricCard type="resolved" label="Resolved" value={resolvedCount} />
        <MetricCard type="closed" label="Closed" value={closedCount} />
      </div>

      {/* Productivity KPI Highlights Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, marginBottom: 22 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title"><Award size={17} color="#059669" /> Bug Fix Rate</h3>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Resolved + Closed / Total</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: '2.2rem', fontWeight: 800, color: '#059669', lineHeight: 1 }}>{bugFixRate}%</span>
            <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              ({resolvedCount + closedCount} of {totalDefects} issues)
            </span>
          </div>
          <div style={{ height: 8, background: 'rgba(148, 163, 184, 0.2)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ width: `${Math.min(bugFixRate, 100)}%`, height: '100%', background: 'linear-gradient(90deg, #06b6d4, #10b981)' }} />
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title"><Clock size={17} color="var(--royal-blue)" /> Average Issue Resolution Time</h3>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>resolved_at - created_at</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
            <span style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
              {summary.avgResolutionHours ?? 0}
            </span>
            <span style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--text-muted)' }}>Hours</span>
            <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary)' }}>
              ({summary.avgResolutionDays ?? 0} Days)
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Calculated live from PostgreSQL resolved timestamps.
          </p>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title"><TrendingUp size={17} color="#7c3aed" /> Defect Density Standard</h3>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>IEEE Software Metric</span>
          </div>
          <div style={{ padding: '8px 12px', background: 'var(--bg-glass)', border: '1px solid var(--border-color)', borderRadius: 8, fontFamily: 'monospace', fontWeight: 700, fontSize: '0.86rem', color: 'var(--primary)', marginBottom: 8 }}>
            Defect Density = Total Defects / Software Size (KLOC)
          </div>
          <div style={{ display: 'flex', gap: 12, fontSize: '0.76rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
            <span>Optimal: <strong>&le; 1.0</strong></span>
            <span>Moderate: <strong>1.0 – 3.0</strong></span>
            <span>High Risk: <strong>&gt; 3.0</strong></span>
          </div>
        </div>
      </div>

      {/* Charts Grid: Status Donut, Priority Bar, Severity Bar, Monthly Trends */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 22 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title">Status Breakdown</h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Live PostgreSQL</span>
          </div>
          <div style={{ height: 260 }}>
            {statusData.length === 0 ? (
              <div className="empty-state">No issue status data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} innerRadius={52} outerRadius={82} dataKey="value" paddingAngle={3}>
                    {statusData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title">Priority Distribution</h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>By Priority</span>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityDist} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip />
                <Bar dataKey="count" name="Issues" radius={[6, 6, 0, 0]}>
                  {priorityDist.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title">Severity Distribution</h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>By Severity</span>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityDist} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip />
                <Bar dataKey="count" name="Defects" radius={[6, 6, 0, 0]}>
                  {severityDist.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <h3 className="card-title">Monthly Issue Trends</h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Reported vs Resolved</span>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrends} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="Reported" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="Resolved" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Developer-Wise Issue Statistics & Sprint Progress */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 20, marginBottom: 22 }}>
        <div className="card" style={{ marginBottom: 0, padding: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ padding: '16px 20px', marginBottom: 0, borderBottom: '1px solid var(--border-color)' }}>
            <h3 className="card-title"><Users size={17} color="var(--primary)" /> Developer-wise Issue Statistics</h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Workload &amp; Fix Rate</span>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Assigned</th>
                  <th>Open / Active</th>
                  <th>Resolved</th>
                  <th>Fix Rate</th>
                </tr>
              </thead>
              <tbody>
                {developerStats.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No developer assignments yet.</td></tr>
                ) : developerStats.map((dev) => (
                  <tr key={dev.userId}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{dev.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{dev.role}</div>
                    </td>
                    <td style={{ fontWeight: 700 }}>{dev.assignedCount}</td>
                    <td>{dev.openCount + dev.inProgressCount + dev.testingCount}</td>
                    <td style={{ color: '#059669', fontWeight: 700 }}>{dev.resolvedCount}</td>
                    <td><strong>{dev.fixRate}%</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0, padding: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ padding: '16px 20px', marginBottom: 0, borderBottom: '1px solid var(--border-color)' }}>
            <h3 className="card-title"><Layers size={17} color="#7c3aed" /> Sprint-wise Progress</h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Completion &amp; Story Points</span>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sprint</th>
                  <th>Status</th>
                  <th>Issues</th>
                  <th>Story Pts</th>
                  <th>Progress</th>
                </tr>
              </thead>
              <tbody>
                {sprintProgress.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No sprints created yet.</td></tr>
                ) : sprintProgress.map((sp) => (
                  <tr key={sp.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{sp.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{sp.projectName}</div>
                    </td>
                    <td><span className="badge badge-in_progress">{sp.status}</span></td>
                    <td>{sp.resolvedIssues} / {sp.totalIssues}</td>
                    <td>{sp.storyPointsCompleted} / {sp.storyPointsTotal}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ width: 64, height: 6, background: 'rgba(148,163,184,0.25)', borderRadius: 99, overflow: 'hidden' }}>
                          <div style={{ width: `${sp.completionPercentage}%`, height: '100%', background: '#0d9488' }} />
                        </div>
                        <strong>{sp.completionPercentage}%</strong>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Project-wise Statistics & Defect Density */}
      <div className="card" style={{ marginBottom: 22, padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '16px 20px', marginBottom: 0, borderBottom: '1px solid var(--border-color)' }}>
          <h3 className="card-title"><FolderKanban size={17} color="var(--royal-blue)" /> Project-wise Issue Statistics &amp; Defect Density</h3>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>PostgreSQL Live Aggregation</span>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Total Issues</th>
                <th>Open / Active</th>
                <th>Resolved</th>
                <th>Resolution Rate</th>
                <th>Size (KLOC)</th>
                <th>Defect Density</th>
                <th>Quality Status</th>
              </tr>
            </thead>
            <tbody>
              {projectStats.map((ps) => {
                const densityEntry = defectDensityList.find((d) => d.projectId === ps.id);
                return (
                  <tr key={ps.id}>
                    <td style={{ fontWeight: 700 }}>{ps.name}</td>
                    <td style={{ fontWeight: 700 }}>{ps.totalIssues}</td>
                    <td>{ps.openIssues + ps.inProgressIssues + ps.testingIssues}</td>
                    <td style={{ color: '#059669', fontWeight: 700 }}>{ps.resolvedIssues}</td>
                    <td><strong>{ps.resolutionRate}%</strong></td>
                    <td>{ps.kloc !== null ? `${ps.kloc} KLOC` : <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Not set</span>}</td>
                    <td>{ps.defectDensity !== null ? <strong>{ps.defectDensity} / KLOC</strong> : 'N/A'}</td>
                    <td>{getDensityBadge(densityEntry?.status)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Module-wise Defect Risk Analysis */}
      <div className="card" style={{ marginBottom: 0, padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '16px 20px', marginBottom: 0, borderBottom: '1px solid var(--border-color)' }}>
          <h3 className="card-title"><ShieldAlert size={17} color="#dc2626" /> Module-wise Defect Risk Analysis</h3>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Defect Concentration</span>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Module / Component</th>
                <th>Defects</th>
                <th>Share</th>
                <th>Risk Level</th>
              </tr>
            </thead>
            <tbody>
              {moduleRiskList.length === 0 ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No module records found.</td></tr>
              ) : moduleRiskList.map((m, idx) => (
                <tr key={idx}>
                  <td style={{ fontWeight: 600 }}>{m.module}</td>
                  <td style={{ fontWeight: 700 }}>{m.defects}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ flex: 1, maxWidth: 160, height: 6, backgroundColor: 'rgba(148,163,184,0.2)', borderRadius: 3, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.min(m.percentage, 100)}%`,
                            height: '100%',
                            backgroundColor: (m.riskLevel || '').toUpperCase() === 'HIGH' ? '#dc2626' : (m.riskLevel || '').toUpperCase() === 'MEDIUM' ? '#f59e0b' : '#10b981',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{m.percentage}%</span>
                    </div>
                  </td>
                  <td>{getRiskBadge(m.riskLevel)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
