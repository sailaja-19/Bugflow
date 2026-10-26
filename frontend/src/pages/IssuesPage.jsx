import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Filter, RefreshCw, Edit3, Trash2, Eye, User, Calendar, Layers } from 'lucide-react';
import { issueService } from '../services/issueService';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import { sprintService } from '../services/sprintService';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import IssueFormModal from '../components/IssueFormModal';
import IssueDetailModal from '../components/IssueDetailModal';
import Modal from '../components/Modal';

export default function IssuesPage({ onShowToast }) {
  const [searchParams] = useSearchParams();
  const urlProjectId = searchParams.get('projectId');
  const urlIssueId = searchParams.get('id');

  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterProject, setFilterProject] = useState(urlProjectId || '');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterModule, setFilterModule] = useState('');
  const [filterSprint, setFilterSprint] = useState('');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [detailIssueId, setDetailIssueId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [issueList, projectList, userList, sprintList] = await Promise.all([
        issueService.getAll(),
        projectService.getAll(),
        userService.getAll(),
        sprintService.getAll(),
      ]);
      setIssues(issueList);
      setProjects(projectList);
      setDevelopers(userList);
      setSprints(sprintList);

      if (urlIssueId) {
        setDetailIssueId(Number(urlIssueId));
      }
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load issues', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [urlProjectId, urlIssueId]);

  const handleSaveIssue = async (formData) => {
    try {
      if (editingIssue) {
        await issueService.update(editingIssue.id, formData);
        if (onShowToast) onShowToast('Issue updated successfully!', 'success');
      } else {
        await issueService.create(formData);
        if (onShowToast) onShowToast('Issue reported successfully!', 'success');
      }
      setEditingIssue(null);
      loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await issueService.delete(deleteConfirm.id);
      if (onShowToast) onShowToast(`Issue ${deleteConfirm.issueKey} deleted`, 'success');
      setDeleteConfirm(null);
      loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
    }
  };

  // Distinct modules for filtering
  const moduleOptions = Array.from(new Set(issues.map((i) => i.affectedModule).filter(Boolean)));

  const filteredIssues = issues.filter((issue) => {
    const matchesSearch =
      (issue.issueKey || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      issue.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (issue.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (issue.affectedModule || '').toLowerCase().includes(searchTerm.toLowerCase());

    const matchesProject = !filterProject || String(issue.projectId) === String(filterProject);
    const matchesStatus = !filterStatus || issue.status === filterStatus;
    const matchesPriority = !filterPriority || issue.priority === filterPriority;
    const matchesModule = !filterModule || issue.affectedModule === filterModule;
    const matchesSprint =
      !filterSprint ||
      (filterSprint === 'BACKLOG' ? !issue.sprintId : String(issue.sprintId) === String(filterSprint));

    return matchesSearch && matchesProject && matchesStatus && matchesPriority && matchesModule && matchesSprint;
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header">
        <div>
          <h2 className="page-title">Defect & Issue Tracking</h2>
          <p className="page-subtitle">
            Manage, classify, prioritize, collaborate on, and track software defects across the development lifecycle.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-secondary" onClick={loadData} title="Refresh data">
            <RefreshCw size={16} />
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingIssue(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} /> Report Issue
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="filter-toolbar">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by key, title, module..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <select
            className="select-field"
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            className="select-field"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="TESTING">Testing</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            className="select-field"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
          >
            <option value="">All Priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          {moduleOptions.length > 0 && (
            <select
              className="select-field"
              value={filterModule}
              onChange={(e) => setFilterModule(e.target.value)}
            >
              <option value="">All Modules</option>
              {moduleOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          )}

          <select
            className="select-field"
            value={filterSprint}
            onChange={(e) => setFilterSprint(e.target.value)}
          >
            <option value="">All Sprints & Backlog</option>
            <option value="BACKLOG">Backlog (Unassigned)</option>
            {sprints.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="card table-container">
        {loading ? (
          <div className="loading-state">
            <RefreshCw size={24} className="spin" />
            <p>Loading issues from database...</p>
          </div>
        ) : filteredIssues.length === 0 ? (
          <div className="empty-state">
            <Filter size={32} />
            <p>No issues match your current filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '100px' }}>Key</th>
                  <th>Title</th>
                  <th>Affected Module</th>
                  <th>Sprint</th>
                  <th>Type</th>
                  <th>Severity</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                  <th>Reported</th>
                  <th style={{ width: '120px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredIssues.map((issue) => (
                  <tr key={issue.id}>
                    <td>
                      <span
                        className="issue-key-badge"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setDetailIssueId(issue.id)}
                      >
                        {issue.issueKey}
                      </span>
                    </td>
                    <td>
                      <div
                        style={{ fontWeight: 600, color: 'var(--text-main)', cursor: 'pointer' }}
                        onClick={() => setDetailIssueId(issue.id)}
                      >
                        {issue.title}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {issue.projectName}
                      </div>
                    </td>
                    <td>
                      <span className="badge" style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}>
                        {issue.affectedModule || 'Core'}
                      </span>
                    </td>
                    <td>
                      {issue.sprintName ? (
                        <span className="badge" style={{ backgroundColor: '#ecfdf5', color: '#047857' }}>
                          {issue.sprintName}
                        </span>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          Backlog
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="type-tag">{issue.displayType}</span>
                    </td>
                    <td>
                      <PriorityBadge priority={issue.severity} />
                    </td>
                    <td>
                      <PriorityBadge priority={issue.priority} />
                    </td>
                    <td>
                      <StatusBadge status={issue.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div className="avatar-xs">
                          {issue.assignedTo ? issue.assignedTo.name.charAt(0).toUpperCase() : '?'}
                        </div>
                        <span style={{ fontSize: '0.85rem' }}>
                          {issue.assignedTo ? issue.assignedTo.name : 'Unassigned'}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {formatDate(issue.createdAt)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="action-buttons">
                        <button
                          className="btn-icon"
                          onClick={() => setDetailIssueId(issue.id)}
                          title="View Details & Collaborate"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          className="btn-icon"
                          onClick={() => {
                            setEditingIssue(issue);
                            setModalOpen(true);
                          }}
                          title="Edit Issue"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          className="btn-icon danger"
                          onClick={() => setDeleteConfirm(issue)}
                          title="Delete Issue"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <IssueFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingIssue(null);
        }}
        onSubmit={handleSaveIssue}
        initialData={editingIssue}
      />

      {/* Comprehensive View, Collaborate & Workflow Modal */}
      <IssueDetailModal
        isOpen={Boolean(detailIssueId)}
        issueId={detailIssueId}
        onClose={() => setDetailIssueId(null)}
        onIssueUpdated={loadData}
        onShowToast={onShowToast}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title="Delete Defect"
      >
        <div className="modal-body">
          <p>
            Are you sure you want to permanently delete defect <strong>{deleteConfirm?.issueKey}</strong>?
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: 8 }}>
            This will also delete associated comments, file attachments, and activity history. This action cannot be undone.
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setDeleteConfirm(null)}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={handleDelete}>
            Confirm Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
