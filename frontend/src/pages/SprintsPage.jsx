import React, { useState, useEffect } from 'react';
import {
  Plus,
  Play,
  CheckCircle,
  Clock,
  Calendar,
  Layers,
  AlertCircle,
  ArrowRight,
  MoveRight,
  RefreshCw,
  FolderKanban,
  User,
  Trash2,
  ListPlus,
  Edit3,
  MinusCircle
} from 'lucide-react';
import { sprintService } from '../services/sprintService';
import { projectService } from '../services/projectService';
import { issueService } from '../services/issueService';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import IssueDetailModal from '../components/IssueDetailModal';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';

export default function SprintsPage({ onShowToast }) {
  const { hasRole } = useAuth();
  const canManageSprints = hasRole('ADMIN', 'PROJECT_MANAGER');
  const [sprints, setSprints] = useState([]);
  const [selectedSprintId, setSelectedSprintId] = useState('');
  const [selectedSprint, setSelectedSprint] = useState(null);
  const [boardData, setBoardData] = useState({
    OPEN: [],
    IN_PROGRESS: [],
    TESTING: [],
    RESOLVED: [],
    CLOSED: [],
  });
  const [backlogIssues, setBacklogIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [detailIssueId, setDetailIssueId] = useState(null);
  const [sprintFormData, setSprintFormData] = useState({
    name: '',
    goal: '',
    startDate: '',
    endDate: '',
    projectId: '',
    status: 'PLANNED',
  });
  const [editFormData, setEditFormData] = useState({
    name: '',
    goal: '',
    startDate: '',
    endDate: '',
    status: 'PLANNED',
  });

  const openEditModal = () => {
    if (!selectedSprint) return;
    setEditFormData({
      name: selectedSprint.name || '',
      goal: selectedSprint.goal || '',
      startDate: selectedSprint.startDate || '',
      endDate: selectedSprint.endDate || '',
      status: selectedSprint.status || 'PLANNED',
    });
    setEditModalOpen(true);
  };

  const handleEditSprint = async (e) => {
    e.preventDefault();
    if (!selectedSprint) return;
    if (!editFormData.name.trim()) {
      if (onShowToast) onShowToast('Sprint name is required', 'error');
      return;
    }

    try {
      await sprintService.update(selectedSprint.id, editFormData);
      if (onShowToast) onShowToast(`Sprint "${editFormData.name}" updated successfully`, 'success');
      setEditModalOpen(false);
      await loadAll();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to update sprint', 'error');
    }
  };

  const handleRemoveFromSprint = async (issueId) => {
    if (!selectedSprintId) return;
    try {
      await sprintService.removeIssue(selectedSprintId, issueId);
      if (onShowToast) onShowToast('Issue moved back to product backlog', 'success');
      await loadSprintBoard(selectedSprintId);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to remove issue from sprint', 'error');
    }
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sprintList, projectList] = await Promise.all([
        sprintService.getAll(),
        projectService.getAll(),
      ]);
      setSprints(sprintList);
      setProjects(projectList);

      let currentId = selectedSprintId;
      if (!currentId && sprintList.length > 0) {
        // default to active sprint, or first sprint
        const active = sprintList.find((s) => s.status === 'ACTIVE') || sprintList[0];
        currentId = active.id;
        setSelectedSprintId(active.id);
      }

      if (currentId) {
        await loadSprintBoard(currentId);
      } else {
        const backlog = await sprintService.getBacklog();
        setBacklogIssues(backlog);
      }
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load sprints', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadSprintBoard = async (sprintId) => {
    try {
      const [boardRes, backlogRes] = await Promise.all([
        sprintService.getBoard(sprintId),
        sprintService.getBacklog(),
      ]);
      setSelectedSprint(boardRes.sprint);
      setBoardData(boardRes.columns);
      setBacklogIssues(backlogRes);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load board', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSprintSelect = async (e) => {
    const sId = Number(e.target.value);
    setSelectedSprintId(sId);
    if (sId) {
      await loadSprintBoard(sId);
    }
  };

  const handleCreateSprint = async (e) => {
    e.preventDefault();
    if (!sprintFormData.name.trim() || !sprintFormData.projectId) {
      if (onShowToast) onShowToast('Sprint name and project are required', 'error');
      return;
    }

    try {
      const newSprint = await sprintService.create({
        ...sprintFormData,
        projectId: Number(sprintFormData.projectId),
      });
      if (onShowToast) onShowToast(`Sprint "${newSprint.name}" created`, 'success');
      setCreateModalOpen(false);
      setSprintFormData({
        name: '',
        goal: '',
        startDate: '',
        endDate: '',
        projectId: '',
        status: 'PLANNED',
      });
      setSelectedSprintId(newSprint.id);
      loadAll();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to create sprint', 'error');
    }
  };

  const handleStatusChange = async (sprintId, newStatus) => {
    try {
      await sprintService.updateStatus(sprintId, newStatus);
      if (onShowToast) onShowToast(`Sprint status updated to ${newStatus}`, 'success');
      loadAll();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to update sprint', 'error');
    }
  };

  const handleDeleteSprint = async (sprintId) => {
    if (!window.confirm('Delete this sprint? Issues will be returned to the product backlog.')) return;
    try {
      await sprintService.delete(sprintId);
      if (onShowToast) onShowToast('Sprint deleted and issues moved to backlog', 'success');
      setSelectedSprintId('');
      loadAll();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to delete sprint', 'error');
    }
  };

  const handleAssignToSprint = async (issueId) => {
    if (!selectedSprintId) return;
    try {
      await sprintService.assignIssue(selectedSprintId, issueId);
      if (onShowToast) onShowToast('Issue assigned to sprint', 'success');
      await loadSprintBoard(selectedSprintId);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to assign issue', 'error');
    }
  };

  const handleQuickTransition = async (issueId, nextStatus) => {
    try {
      await issueService.updateStatus(issueId, nextStatus);
      if (onShowToast) onShowToast(`Issue moved to ${nextStatus}`, 'success');
      if (selectedSprintId) await loadSprintBoard(selectedSprintId);
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'OPEN', label: 'Open', color: '#64748b' },
    { key: 'IN_PROGRESS', label: 'In Progress', color: '#0284c7' },
    { key: 'TESTING', label: 'Testing', color: '#f59e0b' },
    { key: 'RESOLVED', label: 'Resolved', color: '#10b981' },
    { key: 'CLOSED', label: 'Closed', color: '#475569' },
  ];

  return (
    <div className="page-container" style={{ width: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, letterSpacing: '-0.02em' }}>
            Sprint Planning & Backlog Management
          </h2>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Organize team tasks into development iterations, run Kanban workflows, and groom product backlog.
          </p>
        </div>

        {canManageSprints && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-primary" onClick={() => setCreateModalOpen(true)}>
              <Plus size={16} /> Create Sprint
            </button>
          </div>
        )}
      </div>

      {/* Sprint Selection and Overview Controls */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          padding: '16px 20px',
          marginBottom: 24,
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          {/* Left selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-main)' }}>Select Sprint:</span>
            <select
              className="select-field"
              value={selectedSprintId || ''}
              onChange={handleSprintSelect}
              style={{ minWidth: 260, fontWeight: 600 }}
            >
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.displayStatus}) — {s.projectName}
                </option>
              ))}
            </select>
          </div>

          {/* Right Status Actions */}
          {selectedSprint && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                className="badge"
                style={{
                  fontSize: '0.82rem',
                  padding: '5px 12px',
                  backgroundColor: selectedSprint.status === 'ACTIVE' ? '#dcfce7' : selectedSprint.status === 'COMPLETED' ? '#f1f5f9' : '#fef3c7',
                  color: selectedSprint.status === 'ACTIVE' ? '#166534' : selectedSprint.status === 'COMPLETED' ? '#475569' : '#92400e',
                  border: '1px solid currentColor',
                }}
              >
                {selectedSprint.displayStatus}
              </span>

              {canManageSprints && selectedSprint.status === 'PLANNED' && (
                <button
                  className="btn btn-secondary"
                  onClick={() => handleStatusChange(selectedSprint.id, 'ACTIVE')}
                  style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', fontSize: '0.82rem' }}
                >
                  <Play size={14} color="#16a34a" /> Start Sprint
                </button>
              )}

              {canManageSprints && selectedSprint.status === 'ACTIVE' && (
                <button
                  className="btn btn-secondary"
                  onClick={() => handleStatusChange(selectedSprint.id, 'COMPLETED')}
                  style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', fontSize: '0.82rem' }}
                >
                  <CheckCircle size={14} color="#0284c7" /> Complete Sprint
                </button>
              )}

              {canManageSprints && (
                <>
                  <button
                    className="btn btn-secondary"
                    onClick={openEditModal}
                    title="Edit sprint details"
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', fontSize: '0.82rem' }}
                  >
                    <Edit3 size={14} /> Edit Sprint
                  </button>

                  <button
                    className="btn btn-secondary"
                    onClick={() => handleDeleteSprint(selectedSprint.id)}
                    title="Delete sprint"
                    style={{ padding: '6px 10px', color: '#dc2626' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Sprint Goal & Progress Banner */}
        {selectedSprint && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>Sprint Goal</span>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: 500 }}>
                {selectedSprint.goal || 'No goal set for this sprint.'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Timeline</span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 600 }}>
                  {selectedSprint.startDate || '—'} &rarr; {selectedSprint.endDate || '—'}
                </span>
              </div>

              <div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Issues Resolved</span>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 600 }}>
                  {selectedSprint.resolvedIssues + selectedSprint.closedIssues} / {selectedSprint.totalIssues} ({selectedSprint.completionPercentage}%)
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Visual Kanban Sprint Board */}
      <div style={{ marginBottom: 30 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={18} color="var(--primary)" /> Sprint Board (Interactive Workflow Stages)
          </h3>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Click an issue card for comments, attachments, timeline & stage transitions
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 14, overflowX: 'auto', paddingBottom: 10 }}>
          {columns.map((col) => {
            const issuesInCol = boardData[col.key] || [];
            return (
              <div
                key={col.key}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: '440px',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                }}
              >
                {/* Column Header */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTop: `3px solid ${col.color}`,
                    borderTopLeftRadius: 10,
                    borderTopRightRadius: 10,
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                    {col.label}
                  </span>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      backgroundColor: 'var(--bg-app)',
                      padding: '2px 8px',
                      borderRadius: 12,
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {issuesInCol.length}
                  </span>
                </div>

                {/* Cards List */}
                <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflowY: 'auto' }}>
                  {issuesInCol.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-muted)', fontSize: '0.82rem', fontStyle: 'italic' }}>
                      No issues in this stage
                    </div>
                  ) : (
                    issuesInCol.map((iss) => (
                      <div
                        key={iss.id}
                        onClick={() => setDetailIssueId(iss.id)}
                        style={{
                          backgroundColor: 'var(--bg-app)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 8,
                          padding: '12px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = 'var(--primary)';
                          e.currentTarget.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = 'var(--border-color)';
                          e.currentTarget.style.transform = 'none';
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary)' }}>
                            {iss.issueKey}
                          </span>
                          <PriorityBadge priority={iss.priority} />
                        </div>

                        <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: 8, lineHeight: 1.3 }}>
                          {iss.title}
                        </div>

                        {iss.affectedModule && (
                          <div style={{ marginBottom: 8 }}>
                            <span style={{ fontSize: '0.72rem', backgroundColor: '#eef2ff', color: '#4f46e5', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
                              {iss.affectedModule}
                            </span>
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid var(--border-color)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <User size={13} /> {iss.assignedTo?.name || 'Unassigned'}
                          </span>
                          <span>{iss.storyPoints || 1} pts</span>
                        </div>

                        {/* Quick permitted transition buttons & Remove to Backlog */}
                        <div style={{ marginTop: 8, paddingTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {iss.allowedTransitions && iss.allowedTransitions.map((target) => (
                              <button
                                key={target}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleQuickTransition(iss.id, target);
                                }}
                                style={{
                                  padding: '3px 6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 600,
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-color)',
                                  borderRadius: 4,
                                  color: 'var(--primary)',
                                  cursor: 'pointer',
                                }}
                              >
                                &rarr; {target.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                          {canManageSprints && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveFromSprint(iss.id);
                              }}
                              title="Remove from sprint to backlog"
                              style={{
                                padding: '3px 6px',
                                fontSize: '0.68rem',
                                fontWeight: 600,
                                backgroundColor: '#fef2f2',
                                border: '1px solid #fecaca',
                                borderRadius: 4,
                                color: '#dc2626',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                            >
                              <MinusCircle size={10} /> Backlog
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Product Backlog Section */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          padding: '20px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FolderKanban size={18} color="var(--primary)" /> Product Backlog ({backlogIssues.length} Unplanned Issues)
            </h3>
            <p style={{ margin: '2px 0 0 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Assign unallocated issues to your active iteration below.
            </p>
          </div>
        </div>

        {backlogIssues.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            Backlog is completely empty! All issues have been assigned to development sprints.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Title</th>
                  <th>Affected Module</th>
                  <th>Type</th>
                  <th>Severity</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {backlogIssues.map((iss) => (
                  <tr key={iss.id}>
                    <td>
                      <span
                        style={{ fontWeight: 700, color: 'var(--primary)', cursor: 'pointer' }}
                        onClick={() => setDetailIssueId(iss.id)}
                      >
                        {iss.issueKey}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{ fontWeight: 600, color: 'var(--text-main)', cursor: 'pointer' }}
                        onClick={() => setDetailIssueId(iss.id)}
                      >
                        {iss.title}
                      </span>
                    </td>
                    <td>
                      <span className="badge" style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}>
                        {iss.affectedModule || 'Core'}
                      </span>
                    </td>
                    <td>{iss.displayType}</td>
                    <td><PriorityBadge priority={iss.severity} /></td>
                    <td><PriorityBadge priority={iss.priority} /></td>
                    <td><StatusBadge status={iss.status} /></td>
                    <td>
                      {canManageSprints && selectedSprintId ? (
                        <button
                          className="btn btn-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 4 }}
                          onClick={() => handleAssignToSprint(iss.id)}
                        >
                          <ListPlus size={14} /> Add to Sprint
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Select a sprint</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Sprint Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create New Sprint"
      >
        <form onSubmit={handleCreateSprint}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Sprint Name *</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Sprint 3 - Checkout & Performance"
                value={sprintFormData.name}
                onChange={(e) => setSprintFormData({ ...sprintFormData, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Sprint Goal</label>
              <textarea
                className="textarea-field"
                rows="2"
                placeholder="What is the objective of this development cycle?"
                value={sprintFormData.goal}
                onChange={(e) => setSprintFormData({ ...sprintFormData, goal: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Project *</label>
              <select
                className="select-field"
                value={sprintFormData.projectId}
                onChange={(e) => setSprintFormData({ ...sprintFormData, projectId: e.target.value })}
                required
              >
                <option value="">Select project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Start Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={sprintFormData.startDate}
                  onChange={(e) => setSprintFormData({ ...sprintFormData, startDate: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">End Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={sprintFormData.endDate}
                  onChange={(e) => setSprintFormData({ ...sprintFormData, endDate: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create Sprint
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Sprint Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Sprint Details"
      >
        <form onSubmit={handleEditSprint}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Sprint Name *</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Sprint 3 - Checkout & Performance"
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Sprint Goal</label>
              <textarea
                className="textarea-field"
                rows="2"
                placeholder="What is the objective of this development cycle?"
                value={editFormData.goal}
                onChange={(e) => setEditFormData({ ...editFormData, goal: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Status</label>
              <select
                className="select-field"
                value={editFormData.status}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
              >
                <option value="PLANNED">Planned</option>
                <option value="ACTIVE">Active (In Progress)</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Start Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={editFormData.startDate}
                  onChange={(e) => setEditFormData({ ...editFormData, startDate: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">End Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={editFormData.endDate}
                  onChange={(e) => setEditFormData({ ...editFormData, endDate: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      {/* Detailed Issue Modal with Collaboration & Workflow */}
      <IssueDetailModal
        isOpen={Boolean(detailIssueId)}
        issueId={detailIssueId}
        onClose={() => setDetailIssueId(null)}
        onIssueUpdated={() => {
          if (selectedSprintId) loadSprintBoard(selectedSprintId);
        }}
        onShowToast={onShowToast}
      />
    </div>
  );
}
