import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts';
import { BarChart3, RefreshCw, FileText, CheckCircle2, AlertTriangle, Layers } from 'lucide-react';
import { dashboardService } from '../services/dashboardService';
import MetricCard from '../components/MetricCard';

export default function ReportsPage({ onShowToast }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const data = await dashboardService.getStats();
      setStats(data);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load report analytics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  // Format priority data
  const priorityData = [
    { name: 'Critical', count: stats?.issuesByPriority?.CRITICAL || 0, color: '#991b1b' },
    { name: 'High', count: stats?.issuesByPriority?.HIGH || 0, color: '#ef4444' },
    { name: 'Medium', count: stats?.issuesByPriority?.MEDIUM || 0, color: '#f59e0b' },
    { name: 'Low', count: stats?.issuesByPriority?.LOW || 0, color: '#10b981' },
  ];

  // Format status data
  const statusData = [
    { name: 'Open', value: stats?.openIssues || 0, color: '#ef4444' },
    { name: 'In Progress', value: stats?.inProgressIssues || 0, color: '#2563eb' },
    { name: 'Resolved', value: stats?.resolvedIssues || 0, color: '#10b981' },
    { name: 'Closed', value: stats?.closedIssues || 0, color: '#64748b' },
  ].filter(d => d.value > 0);

  // Format project distribution
  const projectData = stats?.issuesByProject
    ? Object.entries(stats.issuesByProject).map(([name, count]) => ({ name, count }))
    : [];

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            Reports &amp; Defect Analytics
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
            Milestone 1 issue breakdown, severity analysis, and project quality metrics.
          </p>
        </div>

        <button onClick={fetchStats} disabled={loading} className="btn btn-outline">
          <RefreshCw size={16} className={loading ? 'spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="metrics-grid">
        <MetricCard type="total" label="Total Defects" value={stats?.totalIssues ?? 0} />
        <MetricCard type="open" label="Open &amp; Pending" value={stats?.openIssues ?? 0} />
        <MetricCard type="in_progress" label="In Progress" value={stats?.inProgressIssues ?? 0} />
        <MetricCard type="resolved" label="Resolved &amp; Closed" value={(stats?.resolvedIssues ?? 0) + (stats?.closedIssues ?? 0)} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: 24 }}>
        {/* Status Breakdown Pie */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Defect Status Distribution</h3>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip formatter={(val, name) => [`${val} Issues`, name]} />
                <Legend verticalAlign="bottom" height={36} />
                <Pie
                  data={statusData.length ? statusData : [{ name: 'No data', value: 1, color: '#e2e8f0' }]}
                  innerRadius={60}
                  outerRadius={95}
                  dataKey="value"
                  label
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`status-cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Breakdown Bar */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issues by Priority</h3>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                <XAxis dataKey="name" tick={{ fontSize: 13 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 13 }} />
                <Tooltip formatter={(val) => [`${val} Issues`, 'Count']} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {priorityData.map((entry, index) => (
                    <Cell key={`priority-cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Projects Breakdown Bar */}
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-header">
            <h3 className="card-title">Defect Density by Project</h3>
          </div>
          <div className="card-body" style={{ height: 280 }}>
            {projectData.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
                No project data recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectData} layout="vertical" margin={{ top: 10, right: 30, left: 40, bottom: 10 }}>
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 13, fontWeight: 500 }} />
                  <Tooltip formatter={(val) => [`${val} Issues`, 'Total']} />
                  <Bar dataKey="count" fill="#2563eb" radius={[0, 6, 6, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
