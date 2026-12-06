import React, { useState, useEffect } from 'react';
import { Plus, Search, RefreshCw, Trash2, Edit3, Shield, Database as DbIcon, Check } from 'lucide-react';
import { userService } from '../services/userService';
import { projectService } from '../services/projectService';
import { issueService } from '../services/issueService';
import { workflowService } from '../services/workflowService';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import DatabaseConnectionCard from '../components/DatabaseConnectionCard';
import UserFormModal from '../components/UserFormModal';
import ProjectFormModal from '../components/ProjectFormModal';
import IssueFormModal from '../components/IssueFormModal';
import Modal from '../components/Modal';

export default function DatabasePage({ onShowToast }) {
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'projects' | 'issues' | 'workflow'
  const [searchTerm, setSearchTerm] = useState('');

  // Data states
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [issues, setIssues] = useState([]);
  const [workflowStates, setWorkflowStates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [stateModalOpen, setStateModalOpen] = useState(false);
  const [newStateName, setNewStateName] = useState('');

  // Edit / Delete selections
  const [editingItem, setEditingItem] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { type, id, name }

  const loadData = async () => {
    setLoading(true);
    try {
      const [u, p, i, w] = await Promise.all([
        userService.getAll(),
        projectService.getAll(),
        issueService.getAll(),
        workflowService.getAll(),
      ]);
      setUsers(u);
      setProjects(p);
      setIssues(i);
      setWorkflowStates(w);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load database records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Format date helper matching screenshot: "Apr 27, 2025"
  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  const formatRole = (role) => {
    switch (role) {
      case 'ADMIN': return 'Admin';
      case 'PROJECT_MANAGER': return 'Project Manager';
      case 'DEVELOPER': return 'Developer';
      case 'TESTER': return 'Tester';
      default: return role;
    }
  };

  const formatType = (type) => {
    if (!type) return 'Bug';
    if (type === 'FEATURE_REQUEST') return 'Feature';
    return type.charAt(0) + type.slice(1).toLowerCase();
  };

  // CRUD Handlers
  const handleSaveUser = async (data) => {
    if (editingItem) {
      await userService.update(editingItem.id, data);
      if (onShowToast) onShowToast('User updated successfully!', 'success');
    } else {
      await userService.create(data);
      if (onShowToast) onShowToast('User added successfully!', 'success');
    }
    setEditingItem(null);
    loadData();
  };

  const handleSaveProject = async (data) => {
    if (editingItem) {
      await projectService.update(editingItem.id, data);
      if (onShowToast) onShowToast('Project updated successfully!', 'success');
    } else {
      await projectService.create(data);
      if (onShowToast) onShowToast('Project added successfully!', 'success');
    }
    setEditingItem(null);
    loadData();
  };

  const handleSaveIssue = async (data) => {
    if (editingItem) {
      await issueService.update(editingItem.id, data);
      if (onShowToast) onShowToast('Issue updated successfully!', 'success');
    } else {
      await issueService.create(data);
      if (onShowToast) onShowToast('Issue added successfully!', 'success');
    }
    setEditingItem(null);
    loadData();
  };

  const handleAddState = async (e) => {
    e.preventDefault();
    if (!newStateName.trim()) return;
    try {
      await workflowService.create({ stateName: newStateName.trim() });
      if (onShowToast) onShowToast('Workflow state added successfully!', 'success');
      setNewStateName('');
      setStateModalOpen(false);
      loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.type === 'user') await userService.delete(deleteConfirm.id);
      if (deleteConfirm.type === 'project') await projectService.delete(deleteConfirm.id);
      if (deleteConfirm.type === 'issue') await issueService.delete(deleteConfirm.id);
      if (deleteConfirm.type === 'workflow') await workflowService.delete(deleteConfirm.id);

      if (onShowToast) onShowToast(`${deleteConfirm.name} deleted successfully`, 'success');
      setDeleteConfirm(null);
      loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to delete record', 'error');
    }
  };

  return (
    <div>
      {/* Header and Controls */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
      }}>
        <div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            Database Tables
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
            Live PostgreSQL data records management for BugFlow schema.
          </p>
        </div>


        <div style={{ display: 'flex', gap: 12 }}>
          {activeTab === 'users' && (
            <button
              onClick={() => { setEditingItem(null); setUserModalOpen(true); }}
              className="btn btn-primary"
            >
              <Plus size={16} />
              <span>+ Add User</span>
            </button>
          )}
          {activeTab === 'projects' && (
            <button
              onClick={() => { setEditingItem(null); setProjectModalOpen(true); }}
              className="btn btn-primary"
            >
              <Plus size={16} />
              <span>+ Add Project</span>
            </button>
          )}
          {activeTab === 'issues' && (
            <button
              onClick={() => { setEditingItem(null); setIssueModalOpen(true); }}
              className="btn btn-primary"
            >
              <Plus size={16} />
              <span>+ Add Issue</span>
            </button>
          )}
          {activeTab === 'workflow' && (
            <button
              onClick={() => setStateModalOpen(true)}
              className="btn btn-primary"
            >
              <Plus size={16} />
              <span>+ Add State</span>
            </button>
          )}
          <button
            onClick={loadData}
            disabled={loading}
            className="btn btn-outline"
            title="Refresh database records"
          >
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Tabs Navigation (Screenshot 3) */}
      <div className="tabs-nav">
        <button
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => { setActiveTab('users'); setSearchTerm(''); }}
        >
          Users ({users.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'projects' ? 'active' : ''}`}
          onClick={() => { setActiveTab('projects'); setSearchTerm(''); }}
        >
          Projects ({projects.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'issues' ? 'active' : ''}`}
          onClick={() => { setActiveTab('issues'); setSearchTerm(''); }}
        >
          Issues ({issues.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'workflow' ? 'active' : ''}`}
          onClick={() => { setActiveTab('workflow'); setSearchTerm(''); }}
        >
          Workflow States ({workflowStates.length})
        </button>
      </div>

      {/* Search Bar */}
      <div style={{ marginBottom: 20, maxWidth: 360 }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: 38 }}
            placeholder={`Search ${activeTab}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Main Table Card (Screenshot 3) */}
      <div className="card">
        <div className="card-header" style={{ textTransform: 'capitalize' }}>
          <h3 className="card-title">{activeTab}</h3>
        </div>

        <div className="table-responsive">
          {/* USERS TABLE */}
          {activeTab === 'users' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>ID</th>
                  <th style={{ width: '22%' }}>Name</th>
                  <th style={{ width: '28%' }}>Email</th>
                  <th style={{ width: '18%' }}>Role</th>
                  <th style={{ width: '14%' }}>Created Date</th>
                  <th style={{ width: '10%' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {users
                  .filter((u) => u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map((u) => (
                    <tr key={u.id}>
                      <td style={{ color: '#64748b', fontWeight: 600 }}>{u.id}</td>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td style={{ color: '#475569' }}>{u.email}</td>
                      <td>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 10px',
                          borderRadius: 6,
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          backgroundColor: u.role === 'ADMIN' ? '#fef2f2' : u.role === 'DEVELOPER' ? '#ecfdf5' : u.role === 'TESTER' ? '#f5f3ff' : '#eff6ff',
                          color: u.role === 'ADMIN' ? '#ef4444' : u.role === 'DEVELOPER' ? '#059669' : u.role === 'TESTER' ? '#7c3aed' : '#2563eb',
                        }}>
                          {formatRole(u.role)}
                        </span>
                      </td>
                      <td style={{ color: '#64748b' }}>{formatDate(u.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => { setEditingItem(u); setUserModalOpen(true); }}
                            className="btn btn-sm btn-edit"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ type: 'user', id: u.id, name: u.name })}
                            className="btn btn-sm btn-delete"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {/* PROJECTS TABLE */}
          {activeTab === 'projects' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>ID</th>
                  <th style={{ width: '28%' }}>Name</th>
                  <th style={{ width: '40%' }}>Description</th>
                  <th style={{ width: '14%' }}>Created Date</th>
                  <th style={{ width: '10%' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {projects
                  .filter((p) => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || (p.description || '').toLowerCase().includes(searchTerm.toLowerCase()))
                  .map((p) => (
                    <tr key={p.id}>
                      <td style={{ color: '#64748b', fontWeight: 600 }}>{p.id}</td>
                      <td style={{ fontWeight: 600 }}>{p.name}</td>
                      <td style={{ color: '#475569' }}>{p.description || '—'}</td>
                      <td style={{ color: '#64748b' }}>{formatDate(p.createdDate)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => { setEditingItem(p); setProjectModalOpen(true); }}
                            className="btn btn-sm btn-edit"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ type: 'project', id: p.id, name: p.name })}
                            className="btn btn-sm btn-delete"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {/* ISSUES TABLE */}
          {activeTab === 'issues' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>ID</th>
                  <th style={{ width: '24%' }}>Title</th>
                  <th style={{ width: '10%' }}>Type</th>
                  <th style={{ width: '11%' }}>Status</th>
                  <th style={{ width: '10%' }}>Priority</th>
                  <th style={{ width: '15%' }}>Assigned To</th>
                  <th style={{ width: '10%' }}>Created Date</th>
                  <th style={{ width: '10%' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {issues
                  .filter((i) => (i.issueKey || '').toLowerCase().includes(searchTerm.toLowerCase()) || i.title.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map((i) => (
                    <tr key={i.id}>
                      <td style={{ color: '#475569', fontWeight: 700 }}>{i.issueKey}</td>
                      <td style={{ fontWeight: 600 }}>{i.title}</td>
                      <td style={{ color: '#64748b' }}>{formatType(i.issueType)}</td>
                      <td>
                        <StatusBadge status={i.status} />
                      </td>
                      <td>
                        <PriorityBadge priority={i.priority} />
                      </td>
                      <td style={{ color: '#475569' }}>{i.assignedTo?.name || i.assignedToName || 'Unassigned'}</td>
                      <td style={{ color: '#64748b' }}>{formatDate(i.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => { setEditingItem(i); setIssueModalOpen(true); }}
                            className="btn btn-sm btn-edit"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ type: 'issue', id: i.id, name: i.issueKey })}
                            className="btn btn-sm btn-delete"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {/* WORKFLOW STATES TABLE */}
          {activeTab === 'workflow' && (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '15%' }}>ID</th>
                  <th style={{ width: '65%' }}>State Name</th>
                  <th style={{ width: '20%' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {workflowStates
                  .filter((w) => w.stateName.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map((w) => (
                    <tr key={w.id}>
                      <td style={{ color: '#64748b', fontWeight: 600 }}>{w.id}</td>
                      <td style={{ fontWeight: 600 }}>{w.stateName}</td>
                      <td>
                        <button
                          onClick={() => setDeleteConfirm({ type: 'workflow', id: w.id, name: w.stateName })}
                          className="btn btn-sm btn-delete"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* PostgreSQL Connection Confirmation Card (Screenshot 4) */}
      <DatabaseConnectionCard />

      {/* Modals */}
      <UserFormModal
        isOpen={userModalOpen}
        onClose={() => { setUserModalOpen(false); setEditingItem(null); }}
        onSubmit={handleSaveUser}
        initialData={editingItem}
      />

      <ProjectFormModal
        isOpen={projectModalOpen}
        onClose={() => { setProjectModalOpen(false); setEditingItem(null); }}
        onSubmit={handleSaveProject}
        initialData={editingItem}
      />

      <IssueFormModal
        isOpen={issueModalOpen}
        onClose={() => { setIssueModalOpen(false); setEditingItem(null); }}
        onSubmit={handleSaveIssue}
        initialData={editingItem}
      />

      {/* Add Workflow State Modal */}
      <Modal
        isOpen={stateModalOpen}
        onClose={() => setStateModalOpen(false)}
        title="Add Workflow State"
      >
        <form onSubmit={handleAddState}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Workflow State Name *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Under Review"
                value={newStateName}
                onChange={(e) => setNewStateName(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" onClick={() => setStateModalOpen(false)} className="btn btn-outline">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add State
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Confirm Deletion"
        maxWidth={460}
      >
        <div className="modal-body">
          <p style={{ color: '#475569', fontSize: '0.94rem' }}>
            Are you sure you want to permanently delete <strong>{deleteConfirm?.name}</strong> from PostgreSQL?
            This operation cannot be undone.
          </p>
        </div>
        <div className="modal-footer">
          <button onClick={() => setDeleteConfirm(null)} className="btn btn-outline">
            Cancel
          </button>
          <button onClick={executeDelete} className="btn btn-primary" style={{ backgroundColor: '#ef4444' }}>
            Yes, Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
