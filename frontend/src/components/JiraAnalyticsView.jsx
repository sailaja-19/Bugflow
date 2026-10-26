import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Database,
  Calendar,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';

const COLORS = {
  primary: '#315EFB',
  cyan: '#39D9FF',
  violet: '#8057FF',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#EF4444',
  slate: '#64748B',
};

const PIE_COLORS = ['#10B981', '#315EFB', '#EF4444', '#F59E0B', '#8057FF', '#64748B'];
const PRIORITY_COLORS = {
  Blocker: '#991B1B',
  Critical: '#EF4444',
  Major: '#315EFB',
  Minor: '#10B981',
  Trivial: '#64748B',
};

export default function JiraAnalyticsView({ analytics, loading }) {
  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>
          Loading real Apache JIRA dataset analytics...
        </div>
        <p style={{ fontSize: '0.88rem' }}>Aggregating 200,000+ real issues from the Apache Foundation.</p>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="card" style={{ padding: 40, textAlign: 'center' }}>
        <AlertCircle size={32} color="#EF4444" style={{ marginBottom: 12 }} />
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
          Historical Dataset Not Loaded
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Run <code>python -m backend.ml.preprocess</code> to process the Apache JIRA dataset.
        </p>
      </div>
    );
  }

  const {
    statusDistribution = [],
    priorityDistribution = [],
    typeDistribution = [],
    topProjects = [],
    issuesOverTime = [],
    resolutionTimeBins = [],
    durationStats = {},
    datasetOverview = {},
  } = analytics;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Dataset Overview Banner */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, rgba(11, 16, 38, 0.95), rgba(23, 26, 70, 0.9))',
          border: '1px solid rgba(57, 217, 255, 0.3)',
          color: '#ffffff',
          padding: '24px 28px',
          boxShadow: 'var(--shadow-xl)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: 'rgba(57, 217, 255, 0.15)', border: '1px solid rgba(57, 217, 255, 0.35)', color: '#39D9FF', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: 10 }}>
              <Database size={13} /> Official Kaggle Apache JIRA Dataset
            </div>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', marginBottom: 4 }}>
              Historical Apache Defect &amp; Resolution Analytics
            </h3>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', maxWidth: '780px' }}>
              Public historical issue tracking data from major Apache Software Foundation projects (Spark, Hadoop, Mesos, Cassandra, Flink, Struts, etc.). Separated from your live workspace database.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: 600 }}>Total Scanned</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#39D9FF' }}>
                {datasetOverview.totalScannedRecords?.toLocaleString() || '200,000+'}
              </div>
            </div>
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: 600 }}>Clean Sample</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10B981' }}>
                {datasetOverview.processedSampleRecords?.toLocaleString() || '60,000'}
              </div>
            </div>
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: 600 }}>Median Resolution</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#8057FF' }}>
                {durationStats.median_days || '12.0'} Days
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Status Donut & Priority Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: 24 }}>
        {/* Status Distribution */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Historical Issue Status Distribution</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Real Apache Data</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  formatter={(val, name) => [`${val.toLocaleString()} Issues`, name]}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Legend verticalAlign="bottom" height={36} />
                <Pie
                  data={statusDistribution}
                  innerRadius={65}
                  outerRadius={95}
                  dataKey="value"
                  nameKey="name"
                  paddingAngle={3}
                >
                  {statusDistribution.map((entry, index) => (
                    <Cell key={`status-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Distribution */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Issues by Priority (Apache JIRA)</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>5 Standard Levels</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityDistribution} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(val) => [`${val.toLocaleString()} Issues`, 'Volume']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {priorityDistribution.map((entry, index) => (
                    <Cell key={`prio-${index}`} fill={PRIORITY_COLORS[entry.name] || COLORS.primary} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Issue Type & Project Distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: 24 }}>
        {/* Issue Type */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Issues by Type Breakdown</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Bugs, Enhancements, Tasks</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeDistribution} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(val) => [`${val.toLocaleString()} Issues`, 'Count']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Bar dataKey="count" fill={COLORS.violet} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Project Distribution */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Top Apache Projects Distribution</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Top 10 Projects</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProjects} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11, fill: 'var(--text-secondary)', fontWeight: 600 }} />
                <Tooltip
                  formatter={(val) => [`${val.toLocaleString()} Issues`, 'Total']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Bar dataKey="count" fill={COLORS.cyan} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Issues Over Time & Resolution Duration Bins */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: 24 }}>
        {/* Issues Over Time */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Issues Creation Trend (Monthly)</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Historical Timeline</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={issuesOverTime} margin={{ top: 15, right: 25, left: 10, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="month" angle={-35} textAnchor="end" height={45} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(val) => [`${val.toLocaleString()} Issues`, 'Reported']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Line type="monotone" dataKey="issues" stroke={COLORS.primary} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.primary }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Resolution Time Analysis */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Resolution-Time Distribution</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Created to Closed Duration</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resolutionTimeBins} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(val) => [`${val.toLocaleString()} Resolved Issues`, 'Count']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Bar dataKey="count" fill={COLORS.emerald} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
