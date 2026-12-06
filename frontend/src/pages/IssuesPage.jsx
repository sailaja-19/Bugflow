import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  RefreshCw,
  Edit3,
  Trash2,
  Eye,
  User,
  Calendar,
  Layers,
  MoreVertical,
  Clock,
  ArrowRight,
  CheckCircle2,
  UserCheck,
  ChevronRight,
  AlertTriangle,
  FolderKanban,
} from 'lucide-react';
import { issueService } from '../services/issueService';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import { sprintService } from '../services/sprintService';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import IssueFormModal from '../components/IssueFormModal';
import IssueDetailModal from '../components/IssueDetailModal';
import Modal from '../components/Modal';
import CustomDropdown from '../components/CustomDropdown';
import { useAuth } from '../context/AuthContext';

export default function IssuesPage({ onShowToast }) {
  const { hasRole } = useAuth();
  const [searchParams] = useSearchParams();
  const urlProjectId = searchParams.get('projectId');
  const urlIssueId = searchParams.get('id');

  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterProject, setFilterProject] = useState(urlProjectId || '');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterModule, setFilterModule] = useState('');
  const [filterSprint, setFilterSprint] = useState('');

  // Modals & Action Menus
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [detailIssueId, setDetailIssueId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [activeMenuIssueId, setActiveMenuIssueId] = useState(null);
  const [assignSubmenuIssueId, setAssignSubmenuIssueId] = useState(null);

  useEffect(() => {
    const handleClickOutside = () => {
      setActiveMenuIssueId(null);
      setAssignSubmenuIssueId(null);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleQuickStatus = async (issue, status) => {
    setActiveMenuIssueId(null);
    setAssignSubmenuIssueId(null);
    try {
      await issueService.updateStatus(issue.id, status, null, true);
      if (onShowToast) {
        onShowToast(`Issue ${issue.issueKey} moved to ${status.replace('_', ' ')}`, 'success');
      }
      loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Status transition failed', 'error');
    }
  };

  const handleQuickAssign = async (issue, devId, devName) => {
    setActiveMenuIssueId(null);
    setAssignSubmenuIssueId(null);
    try {
      await issueService.assignDeveloper(issue.id, devId);
      if (onShowToast) {
        onShowToast(`Issue ${issue.issueKey} assigned to ${devName || 'developer'}`, 'success');
      }
      loadData();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Assignment failed', 'error');
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [issueList, projectList, devList, sprintList] = await Promise.all([
        issueService.getAll(),
        projectService.getAll(),
        userService.getDevelopers(),
        sprintService.getAll(),
      ]);
      setIssues(issueList);
      setProjects(projectList);
      setDevelopers(devList);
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
      throw err;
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
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      (issue.issueKey || '').toLowerCase().includes(q) ||
      issue.title.toLowerCase().includes(q) ||
      (issue.description || '').toLowerCase().includes(q) ||
      (issue.affectedModule || '').toLowerCase().includes(q) ||
      (issue.assignedTo?.name || '').toLowerCase().includes(q);

    const matchesProject = !filterProject || String(issue.projectId) === String(filterProject);
    const matchesStatus = !filterStatus || issue.status === filterStatus;
    const matchesPriority = !filterPriority || issue.priority === filterPriority;
    const matchesModule = !filterModule || issue.affectedModule === filterModule;
    const matchesSprint =
      !filterSprint ||
      (filterSprint === 'BACKLOG' ? !issue.sprintId : String(issue.sprintId) === String(filterSprint));

    return matchesSearch && matchesProject && matchesStatus && matchesPriority && matchesModule && matchesSprint;
  });

  const totalPages = Math.max(1, Math.ceil(filteredIssues.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedIssues = filteredIssues.slice((safePage - 1) * pageSize, safePage * pageSize);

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
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 4px 0', letterSpacing: '-0.02em' }}>
            Defect &amp; Issue Tracking
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem', margin: 0 }}>
            Manage, classify, prioritize, collaborate on, and track software defects across the development lifecycle.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-secondary" onClick={loadData} title="Refresh data">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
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

      {/* Filter Toolbar with Premium Custom Dropdowns */}
      <div className="filter-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 20 }}>
        <div className="search-box" style={{ flex: '1 1 220px', minWidth: 200, maxWidth: 360 }}>
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by key, title, module..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="filter-group" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          {/* 1. All Projects */}
          <CustomDropdown
            value={filterProject}
            onChange={(val) => setFilterProject(val)}
            placeholder="All Projects"
            icon={FolderKanban}
            minWidth={160}
            options={[
              { value: '', label: 'All Projects' },
              ...projects.map((p) => ({ value: String(p.id), label: p.name })),
            ]}
          />

          {/* 2. All Statuses */}
          <CustomDropdown
            value={filterStatus}
            onChange={(val) => setFilterStatus(val)}
            placeholder="All Statuses"
            icon={Clock}
            minWidth={140}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'OPEN', label: 'Open', color: '#0284c7' },
              { value: 'IN_PROGRESS', label: 'In Progress', color: '#0d9488' },
              { value: 'TESTING', label: 'Testing', color: '#d97706' },
              { value: 'RESOLVED', label: 'Resolved', color: '#059669' },
              { value: 'CLOSED', label: 'Closed', color: '#475569' },
            ]}
          />

          {/* 3. All Priorities */}
          <CustomDropdown
            value={filterPriority}
            onChange={(val) => setFilterPriority(val)}
            placeholder="All Priorities"
            icon={AlertTriangle}
            minWidth={140}
            options={[
              { value: '', label: 'All Priorities' },
              { value: 'CRITICAL', label: 'Critical', color: '#dc2626' },
              { value: 'HIGH', label: 'High', color: '#ea580c' },
              { value: 'MEDIUM', label: 'Medium', color: '#d4af37' },
              { value: 'LOW', label: 'Low', color: '#64748b' },
            ]}
          />

          {/* 4. All Modules */}
          {moduleOptions.length > 0 && (
            <CustomDropdown
              value={filterModule}
              onChange={(val) => setFilterModule(val)}
              placeholder="All Modules"
              icon={Layers}
              minWidth={140}
              options={[
                { value: '', label: 'All Modules' },
                ...moduleOptions.map((m) => ({ value: m, label: m })),
              ]}
            />
          )}

          {/* 5. All Sprints & Backlog */}
          <CustomDropdown
            value={filterSprint}
            onChange={(val) => setFilterSprint(val)}
            placeholder="All Sprints"
            icon={FolderKanban}
            minWidth={170}
            options={[
              { value: '', label: 'All Sprints & Backlog' },
              { value: 'BACKLOG', label: 'Backlog (Unassigned)' },
              ...sprints.map((s) => ({ value: String(s.id), label: s.name })),
            ]}
          />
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
            <table className="data-table issues-table">
              <colgroup>
                <col style={{ width: '7%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '7%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '8%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Title &amp; Project</th>
                  <th>Module / Sprint</th>
                  <th>Type</th>
                  <th>Severity</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                  <th>Reported</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedIssues.map((issue) => (
                  <tr key={issue.id}>
                    <td>
                      <span
                        className="issue-key-badge"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setDetailIssueId(issue.id)}
                        title="Click to view details"
                      >
                        {issue.issueKey}
                      </span>
                    </td>
                    <td>
                      <div className="issues-title-cell">
                        <div
                          className="issues-title-text"
                          onClick={() => setDetailIssueId(issue.id)}
                          title={issue.title}
                        >
                          {issue.title}
                        </div>
                        <div className="issues-project-text" title={issue.projectName || ''}>
                          {issue.projectName}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                        <span
                          className="badge issues-module-badge"
                          title={issue.affectedModule || 'Core'}
                        >
                          {issue.affectedModule || 'Core'}
                        </span>
                        <span
                          className="issues-sprint-text"
                          style={{ color: issue.sprintName ? '#047857' : 'var(--text-muted)', fontWeight: issue.sprintName ? 600 : 400 }}
                          title={issue.sprintName || 'Backlog'}
                        >
                          {issue.sprintName || 'Backlog'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="type-tag" title={issue.displayType}>{issue.displayType}</span>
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
                      <div
                        className="issues-assignee-cell"
                        title={issue.assignedTo?.name ? `${issue.assignedTo.name} (Developer)` : 'Unassigned'}
                      >
                        <div className={`issues-assignee-avatar ${!issue.assignedTo?.name ? 'unassigned' : ''}`}>
                          {issue.assignedTo?.name ? issue.assignedTo.name.charAt(0).toUpperCase() : '?'}
                        </div>
                        <span className={`issues-assignee-name ${!issue.assignedTo?.name ? 'unassigned' : ''}`}>
                          {issue.assignedTo?.name || 'Unassigned'}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontSize: '0.77rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDate(issue.createdAt)}
                    </td>
                    <td className="actions-cell" style={{ textAlign: 'right', position: 'relative' }}>
                      <div className="action-buttons" style={{ justifyContent: 'flex-end', position: 'relative' }}>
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

                        {/* Three-dot Premium Actions Menu */}
                        <div style={{ position: 'relative', display: 'inline-block' }}>
                          <button
                            type="button"
                            className={`btn-icon ${activeMenuIssueId === issue.id ? 'active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuIssueId(activeMenuIssueId === issue.id ? null : issue.id);
                              setAssignSubmenuIssueId(null);
                            }}
                            title="Actions Menu"
                            style={{
                              backgroundColor: activeMenuIssueId === issue.id ? 'var(--primary-light)' : undefined,
                              color: activeMenuIssueId === issue.id ? 'var(--primary)' : undefined,
                            }}
                          >
                            <MoreVertical size={16} />
                          </button>

                          {activeMenuIssueId === issue.id && (
                            <div
                              className="actions-dropdown-menu"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* 1. Move to In Progress */}
                              <button
                                type="button"
                                className="actions-dropdown-item"
                                disabled={issue.status === 'IN_PROGRESS'}
                                onClick={() => handleQuickStatus(issue, 'IN_PROGRESS')}
                              >
                                <Clock size={14} className="dropdown-item-icon" style={{ color: '#6366f1' }} />
                                <span style={{ flex: 1, textAlign: 'left' }}>Move to In Progress</span>
                                {issue.status === 'IN_PROGRESS' && <span className="dropdown-current-tag">Current</span>}
                              </button>

                              {/* 2. Move to Testing */}
                              <button
                                type="button"
                                className="actions-dropdown-item"
                                disabled={issue.status === 'TESTING'}
                                onClick={() => handleQuickStatus(issue, 'TESTING')}
                              >
                                <ArrowRight size={14} className="dropdown-item-icon" style={{ color: '#f59e0b' }} />
                                <span style={{ flex: 1, textAlign: 'left' }}>Move to Testing</span>
                                {issue.status === 'TESTING' && <span className="dropdown-current-tag">Current</span>}
                              </button>

                              {/* 3. Move to Closed */}
                              <button
                                type="button"
                                className="actions-dropdown-item"
                                disabled={issue.status === 'CLOSED'}
                                onClick={() => handleQuickStatus(issue, 'CLOSED')}
                              >
                                <CheckCircle2 size={14} className="dropdown-item-icon" style={{ color: '#10b981' }} />
                                <span style={{ flex: 1, textAlign: 'left' }}>Move to Closed</span>
                                {issue.status === 'CLOSED' && <span className="dropdown-current-tag">Current</span>}
                              </button>

                              <div className="actions-dropdown-divider" />

                              {hasRole('ADMIN', 'PROJECT_MANAGER') && (
                                <div className="actions-dropdown-submenu-container">
                                  <button
                                    type="button"
                                    className="actions-dropdown-item has-submenu"
                                    onClick={() => setAssignSubmenuIssueId(assignSubmenuIssueId === issue.id ? null : issue.id)}
                                  >
                                    <UserCheck size={14} className="dropdown-item-icon" style={{ color: '#3b82f6' }} />
                                    <span style={{ flex: 1, textAlign: 'left' }}>Assign To Developer</span>
                                    <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                                  </button>

                                  {assignSubmenuIssueId === issue.id && (
                                    <div className="actions-dropdown-submenu">
                                      <div className="submenu-header">Assign Developer</div>
                                      <div className="submenu-list">
                                        {developers.map((dev) => (
                                          <button
                                            key={dev.id}
                                            type="button"
                                            className={`submenu-item ${issue.assignedTo?.id === dev.id ? 'selected' : ''}`}
                                            onClick={() => handleQuickAssign(issue, dev.id, dev.name)}
                                          >
                                            <span className="dev-avatar">{(dev.name || 'D').charAt(0).toUpperCase()}</span>
                                            <span className="dev-name">{dev.name}</span>
                                            <span className="dev-role">(Dev)</span>
                                          </button>
                                        ))}
                                        {issue.assignedTo && (
                                          <button
                                            type="button"
                                            className="submenu-item unassign"
                                            onClick={() => handleQuickAssign(issue, null, 'Unassigned')}
                                          >
                                            <span>Remove Assignee</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}

                              {hasRole('ADMIN', 'PROJECT_MANAGER') && (
                                <>
                                  <div className="actions-dropdown-divider" />
                                  <button
                                    type="button"
                                    className="actions-dropdown-item danger"
                                    onClick={() => {
                                      setActiveMenuIssueId(null);
                                      setDeleteConfirm(issue);
                                    }}
                                  >
                                    <Trash2 size={14} className="dropdown-item-icon" />
                                    <span style={{ flex: 1, textAlign: 'left' }}>Delete Issue</span>
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredIssues.length > pageSize && (
              <div className="pagination-bar">
                <span>
                  Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredIssues.length)} of {filteredIssues.length} issues
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span style={{ padding: '4px 10px', fontWeight: 700 }}>
                    Page {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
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
