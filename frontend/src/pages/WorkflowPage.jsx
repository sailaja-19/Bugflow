import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  ArrowRight,
  Filter,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  FolderKanban,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { issueService } from '../services/issueService';
import { projectService } from '../services/projectService';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import IssueDetailModal from '../components/IssueDetailModal';

export default function WorkflowPage({ onShowToast }) {
  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [transitioningId, setTransitioningId] = useState(null);

  // Filters
  const [filterProject, setFilterProject] = useState('ALL');
  const [filterPriority, setFilterPriority] = useState('ALL');

  // Issue Detail Modal
  const [detailIssueId, setDetailIssueId] = useState(null);

  const stages = [
    {
      key: 'OPEN',
      label: 'Open',
      badgeColor: '#3b82f6',
      accentColor: 'rgba(59, 130, 246, 0.15)',
      description: 'Newly reported, triage pending',
      stepNum: 1,
    },
    {
      key: 'IN_PROGRESS',
      label: 'In Progress',
      badgeColor: '#6366f1',
      accentColor: 'rgba(99, 102, 241, 0.15)',
      description: 'Active development & bug fixing',
      stepNum: 2,
    },
    {
      key: 'TESTING',
      label: 'Testing',
      badgeColor: '#f59e0b',
      accentColor: 'rgba(245, 158, 11, 0.15)',
      description: 'QA validation & verification',
      stepNum: 3,
    },
    {
      key: 'RESOLVED',
      label: 'Resolved',
      badgeColor: '#06b6d4',
      accentColor: 'rgba(6, 182, 212, 0.15)',
      description: 'Fix confirmed by QA',
      stepNum: 4,
    },
    {
      key: 'CLOSED',
      label: 'Closed',
      badgeColor: '#10b981',
      accentColor: 'rgba(16, 185, 129, 0.15)',
      description: 'Deployed and completed',
      stepNum: 5,
    },
  ];

  const loadData = async () => {
    setLoading(true);
    try {
      const [issueList, projectList] = await Promise.all([
        issueService.getAll(),
        projectService.getAll(),
      ]);
      setIssues(issueList);
      setProjects(projectList);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load workflow data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStageTransition = async (issue, targetStatus) => {
    if (issue.status === targetStatus) return;
    setTransitioningId(issue.id);
    try {
      await issueService.updateStatus(issue.id, targetStatus, `Stage moved to ${targetStatus} via Workflow pipeline`, true);
      if (onShowToast) {
        onShowToast(`Issue ${issue.issueKey} moved from ${issue.status.replace('_', ' ')} to ${targetStatus.replace('_', ' ')}`, 'success');
      }
      await loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Workflow transition failed', 'error');
    } finally {
      setTransitioningId(null);
    }
  };

  // Filter issues
  const filteredIssues = issues.filter((iss) => {
    const matchesProject = filterProject === 'ALL' || String(iss.projectId) === String(filterProject);
    const matchesPriority = filterPriority === 'ALL' || iss.priority === filterPriority;
    return matchesProject && matchesPriority;
  });

  // Group issues by stage
  const issuesByStage = {
    OPEN: [],
    IN_PROGRESS: [],
    TESTING: [],
    RESOLVED: [],
    CLOSED: [],
  };

  filteredIssues.forEach((iss) => {
    const st = (iss.status || 'OPEN').toUpperCase();
    if (issuesByStage[st]) {
      issuesByStage[st].push(iss);
    } else {
      issuesByStage.OPEN.push(iss);
    }
  });

  return (
    <div className="page-container" style={{ width: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #6366f1 0%, #2563eb 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)' }}>
              <GitBranch size={20} />
            </div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, letterSpacing: '-0.02em' }}>
              Issue Lifecycle Management
            </h1>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Interactive visual pipeline enforcing valid state transitions: <strong>OPEN &rarr; IN PROGRESS &rarr; TESTING &rarr; RESOLVED &rarr; CLOSED</strong>
          </p>
        </div>

        {/* Filters and Refresh */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          {/* Project Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Project:</span>
            <select
              className="select-field glass-select"
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              style={{ padding: '6px 12px', fontSize: '0.85rem', minWidth: 160 }}
            >
              <option value="ALL">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Priority Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>Priority:</span>
            <select
              className="select-field glass-select"
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              style={{ padding: '6px 12px', fontSize: '0.85rem', minWidth: 130 }}
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          <button
            type="button"
            className="btn btn-secondary glass-btn"
            onClick={loadData}
            title="Refresh pipeline data"
            style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Visual Pipeline Progression Bar */}
      <div
        className="glass-card"
        style={{
          borderRadius: 14,
          padding: '16px 20px',
          marginBottom: 24,
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {stages.map((stage, idx) => {
            const count = (issuesByStage[stage.key] || []).length;
            const isLast = idx === stages.length - 1;

            return (
              <React.Fragment key={stage.key}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 150 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      backgroundColor: stage.accentColor,
                      border: `2px solid ${stage.badgeColor}`,
                      color: stage.badgeColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                    }}
                  >
                    {stage.stepNum}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}>
                        {stage.label}
                      </span>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: stage.accentColor,
                          color: stage.badgeColor,
                          padding: '1px 7px',
                          borderRadius: 12,
                          border: `1px solid ${stage.badgeColor}40`,
                        }}
                      >
                        {count}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {stage.description}
                    </span>
                  </div>
                </div>

                {!isLast && (
                  <div style={{ display: 'flex', alignItems: 'center', color: 'var(--border-color)', margin: '0 4px' }}>
                    <ChevronRight size={20} color="var(--text-muted)" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Kanban Pipeline Columns */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(260px, 1fr))',
          gap: 16,
          overflowX: 'auto',
          paddingBottom: 20,
        }}
      >
        {stages.map((stage) => {
          const colIssues = issuesByStage[stage.key] || [];

          return (
            <div
              key={stage.key}
              className="glass-column"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: 14,
                display: 'flex',
                flexDirection: 'column',
                minHeight: '520px',
                boxShadow: 'var(--shadow-sm)',
                overflow: 'hidden',
              }}
            >
              {/* Column Header */}
              <div
                style={{
                  padding: '14px 16px',
                  borderTop: `4px solid ${stage.badgeColor}`,
                  borderBottom: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: 'rgba(255, 255, 255, 0.4)',
                }}
              >
                <div>
                  <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-main)' }}>
                    {stage.label}
                  </span>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Stage {stage.stepNum} of 5
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor: stage.accentColor,
                    color: stage.badgeColor,
                    padding: '2px 9px',
                    borderRadius: 12,
                    border: `1px solid ${stage.badgeColor}40`,
                  }}
                >
                  {colIssues.length}
                </span>
              </div>

              {/* Cards Container */}
              <div
                style={{
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  flex: 1,
                  overflowY: 'auto',
                }}
              >
                {colIssues.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '40px 14px',
                      color: 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontStyle: 'italic',
                      backgroundColor: 'rgba(241, 245, 249, 0.4)',
                      borderRadius: 10,
                      border: '1px dashed var(--border-color)',
                      margin: '10px 0',
                    }}
                  >
                    No issues currently in {stage.label}
                  </div>
                ) : (
                  colIssues.map((iss) => {
                    const isBusy = transitioningId === iss.id;
                    const allowed = iss.allowedTransitions || [];

                    return (
                      <div
                        key={iss.id}
                        className="glass-issue-card"
                        style={{
                          backgroundColor: 'var(--bg-app)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 10,
                          padding: '14px',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                          transition: 'all 0.18s ease',
                          opacity: isBusy ? 0.6 : 1,
                        }}
                      >
                        {/* Header: Key & Priority */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span
                            className="issue-key-badge"
                            onClick={() => setDetailIssueId(iss.id)}
                            style={{ cursor: 'pointer', fontWeight: 800, fontSize: '0.8rem', color: 'var(--primary)' }}
                            title="Click to view details & discussion"
                          >
                            {iss.issueKey}
                          </span>
                          <PriorityBadge priority={iss.priority} />
                        </div>

                        {/* Title */}
                        <div
                          onClick={() => setDetailIssueId(iss.id)}
                          style={{
                            fontSize: '0.9rem',
                            fontWeight: 700,
                            color: 'var(--text-main)',
                            marginBottom: 8,
                            lineHeight: 1.35,
                            cursor: 'pointer',
                          }}
                        >
                          {iss.title}
                        </div>

                        {/* Project & Module Tags */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                          <span style={{ fontSize: '0.72rem', backgroundColor: '#f1f5f9', color: '#475569', padding: '2px 7px', borderRadius: 4, fontWeight: 600 }}>
                            {iss.projectName || 'Project'}
                          </span>
                          {iss.affectedModule && (
                            <span style={{ fontSize: '0.72rem', backgroundColor: '#eef2ff', color: '#4f46e5', padding: '2px 7px', borderRadius: 4, fontWeight: 600 }}>
                              {iss.affectedModule}
                            </span>
                          )}
                        </div>

                        {/* Assignee & Story Points */}
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingTop: 8,
                            borderTop: '1px solid var(--border-color)',
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            marginBottom: 10,
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <User size={13} /> {iss.assignedTo?.name || 'Unassigned'}
                          </span>
                          <span>{iss.storyPoints || 1} pts</span>
                        </div>

                        {/* Stage Transition Controls */}
                        <div style={{ paddingTop: 8, borderTop: '1px dashed var(--border-color)' }}>
                          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Move to Stage:
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {/* Permitted direct transitions */}
                            {allowed.length > 0 ? (
                              allowed.map((targetSt) => {
                                const targetStageObj = stages.find((s) => s.key === targetSt);
                                const targetLabel = targetStageObj ? targetStageObj.label : targetSt.replace('_', ' ');

                                return (
                                  <button
                                    key={targetSt}
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleStageTransition(iss, targetSt)}
                                    className="btn-stage-transition"
                                    style={{
                                      padding: '4px 8px',
                                      fontSize: '0.72rem',
                                      fontWeight: 600,
                                      borderRadius: 6,
                                      backgroundColor: targetStageObj ? targetStageObj.accentColor : '#f1f5f9',
                                      color: targetStageObj ? targetStageObj.badgeColor : 'var(--primary)',
                                      border: `1px solid ${targetStageObj ? targetStageObj.badgeColor : 'var(--border-color)'}`,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      transition: 'all 0.15s ease',
                                    }}
                                  >
                                    <ArrowRight size={11} /> {targetLabel}
                                  </button>
                                );
                              })
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                Terminal stage
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail Modal */}
      <IssueDetailModal
        isOpen={Boolean(detailIssueId)}
        issueId={detailIssueId}
        onClose={() => setDetailIssueId(null)}
        onIssueUpdated={loadData}
        onShowToast={onShowToast}
      />
    </div>
  );
}

