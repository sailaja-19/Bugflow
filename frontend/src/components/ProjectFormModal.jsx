import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { userService } from '../services/userService';
import { FolderKanban, User, Calendar, CheckCircle } from 'lucide-react';

export default function ProjectFormModal({ isOpen, onClose, onSubmit, initialData }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    ownerId: '',
    status: 'ACTIVE',
    startDate: '',
    endDate: '',
    kloc: '',
  });

  const [users, setUsers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      userService.getAssignees().then(setUsers).catch(console.error);

      if (initialData) {
        setFormData({
          name: initialData.name || '',
          description: initialData.description || '',
          ownerId: initialData.createdBy || initialData.created_by || initialData.ownerId || '',
          status: initialData.status || 'ACTIVE',
          startDate: initialData.startDate || initialData.createdDate || '',
          endDate: initialData.endDate || '',
          kloc: initialData.kloc != null ? String(initialData.kloc) : '',
        });
      } else {
        setFormData({
          name: '',
          description: '',
          ownerId: '',
          status: 'ACTIVE',
          startDate: new Date().toISOString().split('T')[0],
          endDate: '',
          kloc: '',
        });
      }
      setError(null);
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('Project name is required');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        ...formData,
        name: formData.name.trim(),
        created_by: formData.ownerId ? Number(formData.ownerId) : undefined,
        kloc: formData.kloc ? parseFloat(formData.kloc) : null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save project');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? `Edit Project: ${initialData.name}` : 'Create New Project'}
      maxWidth={620}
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

          {/* Project Name */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">
              Project Name <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. Enterprise Payment Platform"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              autoFocus
            />
          </div>

          {/* Description */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">Project Description</label>
            <textarea
              className="textarea-field"
              rows={3}
              placeholder="Outline project scope, architecture, key deliverables..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          {/* 2-Column Grid: Owner & Status */}
          <div className="form-row-2col" style={{ marginBottom: 14 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Project Owner / Lead</label>
              <select
                className="select-field"
                value={formData.ownerId}
                onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
              >
                <option value="">Select Project Lead...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Project Status</label>
              <select
                className="select-field"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                <option value="ACTIVE">Active (In Development)</option>
                <option value="PLANNING">Planning (Backlog Grooming)</option>
                <option value="COMPLETED">Completed (Production)</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          </div>

          {/* 2-Column Grid: Dates */}
          <div className="form-row-2col">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Start Date</label>
              <input
                type="date"
                className="input-field"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Target Completion Date</label>
              <input
                type="date"
                className="input-field"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              />
            </div>
          </div>

          {/* Software Size in KLOC for Defect Density Calculation */}
          <div className="form-group" style={{ marginTop: 14, marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Software Size (KLOC)</span>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Required for Defect Density Metric</span>
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              className="input-field"
              placeholder="e.g. 12.5 (Thousand Lines of Code)"
              value={formData.kloc}
              onChange={(e) => setFormData({ ...formData, kloc: e.target.value })}
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
              Defect Density formula = Total Defects / Software Size (KLOC). Leave blank if unavailable.
            </span>
          </div>
        </div>

        <div className="modal-footer" style={{ padding: '14px 24px' }}>
          <button type="button" onClick={onClose} className="btn btn-secondary" disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialData ? 'Save Changes' : 'Create Project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
