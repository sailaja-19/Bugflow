import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import { sprintService } from '../services/sprintService';
import { issueService } from '../services/issueService';
import { Sparkles } from 'lucide-react';

export default function IssueFormModal({ isOpen, onClose, onSubmit, initialData }) {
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
      userService.getAll().then(setDevelopers).catch(console.error);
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
      // Fallback local rule
      if (formData.severity === 'CRITICAL') {
        setFormData((prev) => ({ ...prev, priority: 'CRITICAL' }));
        setAdvisorNote('Auto-recommended CRITICAL priority for critical defect');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError('Title is required');
      return;
    }
    if (!formData.projectId) {
      setError('Please select a project');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        ...formData,
        projectId: Number(formData.projectId),
        sprintId: formData.sprintId ? Number(formData.sprintId) : null,
        assignedToId: formData.assignedToId ? Number(formData.assignedToId) : null,
        storyPoints: Number(formData.storyPoints) || 1,
      });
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
    >
      <form onSubmit={handleSubmit}>
        <div className="modal-body">
          {error && (
            <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', color: '#b91c1c', borderRadius: 6, marginBottom: 16, fontSize: '0.88rem' }}>
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Issue Title *</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Payment gateway drops connection during checkout"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="textarea-field"
              rows="3"
              placeholder="Provide detailed reproduction steps, logs, expected vs actual result..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Project *</label>
              <select
                className="select-field"
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                required
              >
                <option value="">Select a project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Affected Module / Component *</label>
              <input
                type="text"
                list="module-options"
                className="input-field"
                placeholder="e.g. Payment Gateway"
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

          <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
            <div className="form-group">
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

            <div className="form-group">
              <label className="form-label">Severity Level</label>
              <select
                className="select-field"
                value={formData.severity}
                onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
              >
                <option value="CRITICAL">Critical (System Down)</option>
                <option value="HIGH">High (Major Feature Broken)</option>
                <option value="MEDIUM">Medium (Normal Defect)</option>
                <option value="LOW">Low (Trivial / Cosmetic)</option>
              </select>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Priority Level</label>
                <button
                  type="button"
                  onClick={handleSmartPriorityAdvice}
                  title="Auto-calculate priority based on severity & module"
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
                  <Sparkles size={12} /> Auto
                </button>
              </div>
              <select
                className="select-field"
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                style={{ marginTop: 6 }}
              >
                <option value="CRITICAL">Critical (Fix Immediately)</option>
                <option value="HIGH">High (Next Sprint / Hotfix)</option>
                <option value="MEDIUM">Medium (Normal Backlog)</option>
                <option value="LOW">Low (When Time Permits)</option>
              </select>
            </div>
          </div>

          {advisorNote && (
            <div style={{ padding: '8px 12px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, color: '#166534', fontSize: '0.8rem', marginBottom: 14 }}>
              <strong>AI Priority Scoring:</strong> {advisorNote}
            </div>
          )}

          <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Assign To</label>
              <select
                className="select-field"
                value={formData.assignedToId}
                onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {developers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Sprint</label>
              <select
                className="select-field"
                value={formData.sprintId}
                onChange={(e) => setFormData({ ...formData, sprintId: e.target.value })}
              >
                <option value="">Product Backlog</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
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

        <div className="modal-footer">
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
