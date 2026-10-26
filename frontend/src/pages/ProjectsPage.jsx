import React, { useState, useEffect } from 'react';
import { Plus, Search, RefreshCw, FolderKanban, Bug, Calendar, Edit3, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { projectService } from '../services/projectService';
import ProjectFormModal from '../components/ProjectFormModal';
import Modal from '../components/Modal';

export default function ProjectsPage({ onShowToast }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const navigate = useNavigate();

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await projectService.getAll();
      setProjects(data);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleSave = async (formData) => {
    try {
      if (editingProject) {
        await projectService.update(editingProject.id, formData);
        if (onShowToast) onShowToast('Project updated successfully!', 'success');
      } else {
        await projectService.create(formData);
        if (onShowToast) onShowToast('Project created successfully!', 'success');
      }
      setEditingProject(null);
      loadProjects();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await projectService.delete(deleteConfirm.id);
      if (onShowToast) onShowToast('Project deleted successfully', 'success');
      setDeleteConfirm(null);
      loadProjects();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
    }
  };

  const filtered = projects.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.description || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            Projects
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
            Manage software projects and view associated defect backlogs.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={() => { setEditingProject(null); setModalOpen(true); }}
            className="btn btn-primary"
          >
            <Plus size={16} />
            <span>Create Project</span>
          </button>
          <button onClick={loadProjects} disabled={loading} className="btn btn-outline">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 20, maxWidth: 360 }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: 38 }}
            placeholder="Search projects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <FolderKanban size={48} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
          <h4 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 4 }}>No Projects Found</h4>
          <p style={{ fontSize: '0.9rem' }}>Create a new project to start organizing defects and tasks.</p>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: 20,
        }}>
          {filtered.map((project) => (
            <div key={project.id} className="card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column' }}>
              <div className="card-header" style={{ padding: '16px 20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 34,
                    height: 34,
                    borderRadius: 8,
                    backgroundColor: 'rgba(49, 94, 251, 0.15)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <FolderKanban size={18} />
                  </div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {project.name}
                  </h3>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    onClick={() => { setEditingProject(project); setModalOpen(true); }}
                    className="btn btn-outline btn-sm"
                    style={{ padding: 5 }}
                    title="Edit project"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(project)}
                    className="btn btn-outline btn-sm"
                    style={{ padding: 5, color: '#ef4444' }}
                    title="Delete project"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <p style={{ color: '#475569', fontSize: '0.9rem', marginBottom: 16, lineHeight: 1.5 }}>
                  {project.description || 'No description provided.'}
                </p>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 14,
                  borderTop: '1px solid #e2e8f0',
                  fontSize: '0.85rem',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748b' }}>
                    <Calendar size={14} />
                    <span>{project.createdDate || 'Apr 26, 2025'}</span>
                  </div>

                  <button
                    onClick={() => navigate(`/issues?projectId=${project.id}`)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: '#eff6ff',
                      color: '#2563eb',
                      border: '1px solid #dbeafe',
                      padding: '4px 10px',
                      borderRadius: 999,
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                    }}
                  >
                    <Bug size={13} />
                    <span>{project.issueCount ?? 0} Issues</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ProjectFormModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingProject(null); }}
        onSubmit={handleSave}
        initialData={editingProject}
      />

      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Confirm Deletion"
        maxWidth={440}
      >
        <div className="modal-body">
          <p style={{ color: '#475569', fontSize: '0.94rem' }}>
            Are you sure you want to delete project <strong>{deleteConfirm?.name}</strong>?
            Any associated issues will also be removed.
          </p>
        </div>
        <div className="modal-footer">
          <button onClick={() => setDeleteConfirm(null)} className="btn btn-outline">
            Cancel
          </button>
          <button onClick={handleDelete} className="btn btn-primary" style={{ backgroundColor: '#ef4444' }}>
            Yes, Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
