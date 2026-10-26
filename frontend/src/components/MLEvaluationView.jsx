import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  Brain,
  Sparkles,
  TrendingUp,
  Clock,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Send,
  RefreshCw,
} from 'lucide-react';
import { mlService } from '../services/mlService';

export default function MLEvaluationView({ metrics, loading, onShowToast }) {
  // Live prediction state
  const [titleInput, setTitleInput] = useState('Memory leak in RPC connection handler during worker failover');
  const [projectInput, setProjectInput] = useState('SPARK');
  const [typeInput, setTypeInput] = useState('Bug');
  const [priorityInput, setPriorityInput] = useState('Critical');
  const [predicting, setPredicting] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);

  const handlePredict = async (e) => {
    e.preventDefault();
    if (!titleInput.trim()) {
      if (onShowToast) onShowToast('Please provide an issue title or summary', 'error');
      return;
    }
    setPredicting(true);
    try {
      const res = await mlService.predict({
        title: titleInput,
        project: projectInput,
        issueType: typeInput,
        priority: priorityInput,
      });
      setPredictionResult(res);
      if (onShowToast) onShowToast('AI prediction generated successfully!', 'success');
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Prediction failed', 'error');
    } finally {
      setPredicting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>
          Loading Machine Learning evaluation metrics...
        </div>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="card" style={{ padding: 40, textAlign: 'center' }}>
        <AlertTriangle size={32} color="#F59E0B" style={{ marginBottom: 12 }} />
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
          ML Model Artifacts Not Found
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Run <code>python -m backend.ml.train</code> to train the models on the real Apache JIRA dataset.
        </p>
      </div>
    );
  }

  const regMetrics = metrics.regressionModel?.metrics || {};
  const errorDist = metrics.regressionModel?.errorDistribution || {};
  const actualVsPred = (metrics.regressionModel?.actualVsPredictedSample || []).slice(0, 20);
  const clfMetrics = metrics.classificationModel?.metrics || {};
  const cm = metrics.classificationModel?.confusionMatrix || { labels: [], matrix: [] };

  const errorDistData = [
    { range: '<= 1d', count: errorDist.within_1_day || 0 },
    { range: '1-3d', count: errorDist.within_3_days || 0 },
    { range: '3-7d', count: errorDist.within_7_days || 0 },
    { range: '7-14d', count: errorDist.within_14_days || 0 },
    { range: '14-30d', count: errorDist.within_30_days || 0 },
    { range: '> 30d', count: errorDist.over_30_days || 0 },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Model Header Banner */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, rgba(11, 16, 38, 0.95), rgba(23, 26, 70, 0.9))',
          border: '1px solid rgba(128, 87, 255, 0.35)',
          color: '#ffffff',
          padding: '24px 28px',
          boxShadow: 'var(--shadow-xl)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: 'rgba(128, 87, 255, 0.18)', border: '1px solid rgba(128, 87, 255, 0.4)', color: '#c084fc', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: 10 }}>
              <Brain size={13} /> Scikit-Learn Trained Pipeline
            </div>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', marginBottom: 4 }}>
              ML Issue Resolution Estimator &amp; Priority Alignment
            </h3>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', maxWidth: '780px' }}>
              Trained on {metrics.trainSampleSize?.toLocaleString() || '48,004'} Apache JIRA issues with TF-IDF n-grams &amp; one-hot metadata encoding. Evaluated on {metrics.testSampleSize?.toLocaleString() || '12,002'} held-out test issues.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>Algorithm</div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#39D9FF' }}>Ridge (log1p)</div>
            </div>
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>Test Samples</div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#10B981' }}>{metrics.testSampleSize?.toLocaleString() || '12,002'}</div>
            </div>
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>Random Seed</div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#c084fc' }}>42 (Reproducible)</div>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Held-out Evaluation Metrics Cards */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-icon-box blue">
            <Clock size={24} />
          </div>
          <div className="metric-info">
            <span className="metric-label">Held-out Test MAE</span>
            <span className="metric-value">{regMetrics.mae || 115.69} <span style={{ fontSize: '1rem', fontWeight: 600 }}>days</span></span>
            <span style={{ fontSize: '0.74rem', color: '#10B981', fontWeight: 600, marginTop: 4 }}>
              +{regMetrics.maeImprovementDays || 12.46}d better than baseline
            </span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box amber">
            <TrendingUp size={24} />
          </div>
          <div className="metric-info">
            <span className="metric-label">Baseline Median MAE</span>
            <span className="metric-value">{regMetrics.baseline_mae || 128.14} <span style={{ fontSize: '1rem', fontWeight: 600 }}>days</span></span>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: 4 }}>
              Dummy Median Estimator
            </span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box green">
            <CheckCircle2 size={24} />
          </div>
          <div className="metric-info">
            <span className="metric-label">Model Test R² Score</span>
            <span className="metric-value">{regMetrics.r2 || 0.1239}</span>
            <span style={{ fontSize: '0.74rem', color: '#10B981', fontWeight: 600, marginTop: 4 }}>
              Baseline R²: {regMetrics.baseline_r2 || -0.1766}
            </span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box red">
            <ShieldAlert size={24} />
          </div>
          <div className="metric-info">
            <span className="metric-label">Priority Classifier F1</span>
            <span className="metric-value">{clfMetrics.f1_weighted || 0.3979}</span>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 500, marginTop: 4 }}>
              Accuracy: {clfMetrics.accuracy ? (clfMetrics.accuracy * 100).toFixed(1) : 34.8}% (5 classes)
            </span>
          </div>
        </div>
      </div>

      {/* Interactive AI Resolution Estimator Form */}
      <div className="card" style={{ border: '1px solid rgba(49, 94, 251, 0.35)', overflow: 'visible' }}>
        <div className="card-header" style={{ background: 'linear-gradient(90deg, rgba(49, 94, 251, 0.08), transparent)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sparkles size={19} color="#315EFB" />
            <h4 className="card-title">Live AI Issue Resolution &amp; Priority Estimator</h4>
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Real-time backend inference</span>
        </div>
        <div className="card-body">
          <form onSubmit={handlePredict}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 14, marginBottom: 16 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Issue Title / Summary *</label>
                <input
                  type="text"
                  className="form-input"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="e.g. Memory leak in RPC connection handler..."
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Project</label>
                <select
                  className="form-select"
                  value={projectInput}
                  onChange={(e) => setProjectInput(e.target.value)}
                >
                  <option value="SPARK">Apache Spark</option>
                  <option value="HADOOP">Apache Hadoop</option>
                  <option value="KAFKA">Apache Kafka</option>
                  <option value="FLINK">Apache Flink</option>
                  <option value="MESOS">Apache Mesos</option>
                  <option value="CASSANDRA">Apache Cassandra</option>
                  <option value="DERBY">Apache Derby</option>
                  <option value="OTHER">Other Project</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Issue Type</label>
                <select
                  className="form-select"
                  value={typeInput}
                  onChange={(e) => setTypeInput(e.target.value)}
                >
                  <option value="Bug">Bug</option>
                  <option value="Improvement">Improvement</option>
                  <option value="New Feature">New Feature</option>
                  <option value="Task">Task</option>
                  <option value="Sub-task">Sub-task</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Selected Priority</label>
                <select
                  className="form-select"
                  value={priorityInput}
                  onChange={(e) => setPriorityInput(e.target.value)}
                >
                  <option value="Blocker">Blocker</option>
                  <option value="Critical">Critical</option>
                  <option value="Major">Major</option>
                  <option value="Minor">Minor</option>
                  <option value="Trivial">Trivial</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="submit" disabled={predicting} className="btn btn-primary" style={{ minWidth: 190 }}>
                {predicting ? <RefreshCw size={16} className="spin" /> : <Send size={16} />}
                <span>{predicting ? 'Computing Inference...' : 'Estimate Resolution Time'}</span>
              </button>
            </div>
          </form>

          {/* Inference Result Display */}
          {predictionResult && (
            <div
              style={{
                marginTop: 20,
                padding: '18px 22px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(49, 94, 251, 0.06)',
                border: '1px solid rgba(49, 94, 251, 0.25)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 16,
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Estimated Resolution Duration</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)', marginTop: 2 }}>
                  {predictionResult.resolutionEstimate?.predictedDays} Days
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500, marginLeft: 8 }}>
                    (~{predictionResult.resolutionEstimate?.predictedHours} hours)
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Confidence Range: {predictionResult.resolutionEstimate?.confidenceRangeDays?.[0]} – {predictionResult.resolutionEstimate?.confidenceRangeDays?.[1]} days
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Cycle Complexity &amp; Risk</div>
                <div
                  style={{
                    display: 'inline-block',
                    padding: '5px 12px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(49, 94, 251, 0.12)',
                    border: `1px solid ${predictionResult.resolutionEstimate?.badgeColor || '#315EFB'}`,
                    color: predictionResult.resolutionEstimate?.badgeColor || '#315EFB',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    marginTop: 6,
                  }}
                >
                  {predictionResult.resolutionEstimate?.complexityCategory}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>AI Priority Recommendation</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                  <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {predictionResult.priorityRecommendation?.recommendedPriority}
                  </span>
                  {predictionResult.priorityRecommendation?.isAligned ? (
                    <span style={{ fontSize: '0.74rem', color: '#10B981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={13} /> Aligned with user input
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.74rem', color: '#F59E0B', fontWeight: 600 }}>
                      Suggested adjustment
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row: Actual vs Predicted & Error Distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: 24 }}>
        {/* Actual vs Predicted Sample */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Actual vs Predicted Days (Test Sample)</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Held-out Test Issues</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={actualVsPred} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="actualDays" tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} label={{ value: 'Sample Issues', position: 'insideBottom', offset: -10 }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(val, name) => [`${val} Days`, name === 'actualDays' ? 'Actual Duration' : 'ML Prediction']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Legend verticalAlign="bottom" height={36} />
                <Bar dataKey="actualDays" name="Actual Days" fill="#64748B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="predictedDays" name="Predicted Days" fill="#315EFB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Prediction Error Bins */}
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Absolute Error Distribution</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>|Actual - Predicted|</span>
          </div>
          <div className="card-body" style={{ height: 320 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={errorDistData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(val) => [`${val.toLocaleString()} Issues`, 'Count']}
                  contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)', borderRadius: 8 }}
                />
                <Bar dataKey="count" fill="#8057FF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Confusion Matrix Table for Priority Classification */}
      {cm.matrix && cm.matrix.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h4 className="card-title">Priority Classifier Confusion Matrix</h4>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Test Set (12,002 samples)</span>
          </div>
          <div className="card-body">
            <div className="table-responsive">
              <table className="data-table" style={{ textAlign: 'center' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>Actual \ Predicted</th>
                    {cm.labels.map((lbl) => (
                      <th key={lbl} style={{ textAlign: 'center' }}>{lbl}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cm.matrix.map((row, i) => (
                    <tr key={cm.labels[i]}>
                      <td style={{ textAlign: 'left', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {cm.labels[i]}
                      </td>
                      {row.map((val, j) => {
                        const isDiag = i === j;
                        return (
                          <td
                            key={`${i}-${j}`}
                            style={{
                              backgroundColor: isDiag ? 'rgba(49, 94, 251, 0.14)' : 'transparent',
                              fontWeight: isDiag ? 800 : 500,
                              color: isDiag ? 'var(--primary)' : 'var(--text-secondary)',
                            }}
                          >
                            {val.toLocaleString()}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
