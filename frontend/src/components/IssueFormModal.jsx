import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import { sprintService } from '../services/sprintService';
import { issueService } from '../services/issueService';
import { useAuth } from '../context/AuthContext';
import { Sparkles } from 'lucide-react';

export default function IssueFormModal({ isOpen, onClose, onSubmit, initialData }) {
  const { hasRole } = useAuth();
  const canAssignDeveloper = hasRole('ADMIN', 'PROJECT_MANAGER');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    issueType: 'BUG',
    severity: 'HIGH',
    priority: 'HIGH',
    status: 'OPEN',
    affectedModule: 'Core',
    projectId: '',
    sprintId: '',
    assignedToId: '',
    storyPoints: 1,
  });

  const [projects, setProjects] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [advisorNote, setAdvisorNote] = useState(null);

  useEffect(() => {
    if (isOpen) {
      projectService.getAll().then(setProjects).catch(console.error);
      userService.getDevelopers().then(setDevelopers).catch(console.error);
      sprintService.getAll().then(setSprints).catch(console.error);

      if (initialData) {
        setFormData({
          title: initialData.title || '',
          description: initialData.description || '',
          issueType: initialData.issueType || 'BUG',
          severity: initialData.severity || 'HIGH',
          priority: initialData.priority || 'HIGH',
          status: initialData.status || 'OPEN',
          affectedModule: initialData.affectedModule || 'Core',
          projectId: initialData.projectId || '',
          sprintId: initialData.sprintId || '',
          assignedToId: initialData.assignedToId || '',
          storyPoints: initialData.storyPoints || 1,
        });
      } else {
        setFormData({
          title: '',
          description: '',
          issueType: 'BUG',
          severity: 'HIGH',
          priority: 'HIGH',
          status: 'OPEN',
          affectedModule: 'Core',
          projectId: '',
          sprintId: '',
          assignedToId: '',
          storyPoints: 1,
        });
      }
      setAdvisorNote(null);
      setError(null);
    }
  }, [isOpen, initialData]);

  const handleSmartPriorityAdvice = async () => {
    try {
      const advice = await issueService.getPriorityAdvice({
        severity: formData.severity,
        businessImpact: formData.severity,
        affectedModule: formData.affectedModule,
      });
      setFormData((prev) => ({ ...prev, priority: advice.recommendedPriority }));
      setAdvisorNote(advice.reasoning);
    } catch {
      if (formData.severity === 'CRITICAL') {
        setFormData((prev) => ({ ...prev, priority: 'CRITICAL' }));
        setAdvisorNote('Auto-recommended CRITICAL priority for critical defect');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError('Issue title is required');
      return;
    }
    if (!formData.projectId) {
      setError('Please select a project');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        ...formData,
        projectId: Number(formData.projectId),
        sprintId: formData.sprintId ? Number(formData.sprintId) : null,
        storyPoints: Number(formData.storyPoints) || 1,
      };
      if (canAssignDeveloper) {
        payload.assignedToId = formData.assignedToId ? Number(formData.assignedToId) : null;
      } else {
        delete payload.assignedToId;
      }
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save issue');
    } finally {
      setSubmitting(false);
    }
  };

  const modulePresets = [
    'Authentication',
    'Payment Gateway',
    'Checkout & Cart',
    'User Profile',
    'Inventory & Products',
    'Reporting Engine',
    'Database API',
    'Frontend / UI',
    'Core',
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? `Edit Issue: ${initialData.issueKey || ''}` : 'Create New Issue'}
      maxWidth={720}
    >
      <form onSubmit={handleSubmit} style={{ overflowX: 'hidden' }}>
        <div className="modal-body" style={{ padding: '20px 24px', overflowX: 'hidden' }}>
          {error && (
            <div
              style={{
                padding: '10px 14px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#dc2626',
                borderRadius: 8,
                marginBottom: 16,
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          {/* Full-width: Title */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">
              Issue Title <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Payment gateway drops connection during checkout"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              autoFocus
            />
          </div>

          {/* Full-width: Description */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">Description</label>
            <textarea
              className="textarea-field"
              rows={3}
              placeholder="Steps to reproduce, expected vs actual behavior, stack trace..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          {/* 2-Column Responsive Grid */}
          <div className="form-row-2col" style={{ marginBottom: 14 }}>
            {/* Project */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">
                Project <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select
                aria-label="Project"
                className="select-field"
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                required
              >
                <option value="">Select a project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Affected Module */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Affected Module *</label>
              <input
                type="text"
                list="module-options"
                className="input-field"
                placeholder="e.g. Authentication"
                value={formData.affectedModule}
                onChange={(e) => setFormData({ ...formData, affectedModule: e.target.value })}
                required
              />
              <datalist id="module-options">
                {modulePresets.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
          </div>

          {/* 2-Column Grid: Type & Status */}
          <div className="form-row-2col" style={{ marginBottom: 14 }}>
            {/* Issue Type */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Issue Type</label>
              <select
                className="select-field"
                value={formData.issueType}
                onChange={(e) => setFormData({ ...formData, issueType: e.target.value })}
              >
                <option value="BUG">Bug (Defect)</option>
                <option value="FEATURE_REQUEST">Feature Request</option>
                <option value="ENHANCEMENT">Enhancement</option>
                <option value="TASK">Task</option>
                <option value="SUPPORT_TICKET">Support Ticket</option>
                <option value="TECHNICAL_DEBT">Technical Debt</option>
              </select>
            </div>

            {/* Status (Requirement 6) */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Workflow Status</label>
              <select
                className="select-field"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                <option value="OPEN">Open (Triage)</option>
                <option value="IN_PROGRESS">In Progress (Dev)</option>
                <option value="TESTING">Testing (QA)</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed (Completed)</option>
              </select>
            </div>
          </div>

          {/* 2-Column Grid: Severity & Priority */}
          <div className="form-row-2col" style={{ marginBottom: 14 }}>
            {/* Severity */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Severity Level</label>
              <select
                className="select-field"
                value={formData.severity}
                onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
              >
                <option value="CRITICAL">Critical (System Outage)</option>
                <option value="HIGH">High (Major Feature Broken)</option>
                <option value="MEDIUM">Medium (Normal Defect)</option>
                <option value="LOW">Low (Minor / Cosmetic)</option>
              </select>
            </div>

            {/* Priority with AI Advice */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="form-label" style={{ marginBottom: 0 }}>
                  Priority Level
                </label>
                <button
                  type="button"
                  onClick={handleSmartPriorityAdvice}
                  title="Auto-calculate recommended priority based on severity & module"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <Sparkles size={12} color="var(--champagne-gold)" /> AI Priority
                </button>
              </div>
              <select
                className="select-field"
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
              >
                <option value="CRITICAL">Critical (Fix Immediately)</option>
                <option value="HIGH">High (Current Sprint)</option>
                <option value="MEDIUM">Medium (Normal Backlog)</option>
                <option value="LOW">Low (When Time Permits)</option>
              </select>
            </div>
          </div>

          {advisorNote && (
            <div
              style={{
                padding: '8px 12px',
                backgroundColor: 'rgba(13, 148, 136, 0.08)',
                border: '1px solid rgba(13, 148, 136, 0.25)',
                borderRadius: 8,
                color: 'var(--primary)',
                fontSize: '0.8rem',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={14} color="var(--champagne-gold)" />
              <span><strong>AI Scoring:</strong> {advisorNote}</span>
            </div>
          )}

          {/* 3-Column Sub-row: Assignee, Sprint, Story Points */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 14,
            }}
          >
            {/* Assignee */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">
                {initialData ? 'Assigned To' : 'Assign Developer'}
              </label>
              {canAssignDeveloper ? (
                <select
                  aria-label="Assign Developer"
                  className="select-field"
                  value={formData.assignedToId}
                  onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {developers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} (Developer)
                    </option>
                  ))}
                </select>
              ) : (
                <div
                  className="input-field"
                  style={{
                    backgroundColor: 'rgba(148, 163, 184, 0.1)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: '0.84rem',
                  }}
                >
                  {initialData?.assignedTo?.name || 'Unassigned (Admin / PM assigns on triage)'}
                </div>
              )}
            </div>

            {/* Sprint */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Development Sprint</label>
              <select
                className="select-field"
                value={formData.sprintId}
                onChange={(e) => setFormData({ ...formData, sprintId: e.target.value })}
              >
                <option value="">Product Backlog (Unassigned)</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            {/* Story Points */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Story Points</label>
              <input
                type="number"
                min="1"
                max="21"
                className="input-field"
                value={formData.storyPoints}
                onChange={(e) => setFormData({ ...formData, storyPoints: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ padding: '14px 24px' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialData ? 'Save Changes' : 'Create Issue'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
