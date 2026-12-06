import React, { useState, useEffect } from 'react';
import { Plus, Search, RefreshCw, Users, Shield, Edit3, Trash2 } from 'lucide-react';
import { userService } from '../services/userService';
import UserFormModal from '../components/UserFormModal';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';

export default function UsersPage({ onShowToast }) {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await userService.getAll();
      setUsers(data);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleSaveUser = async (formData) => {
    try {
      if (editingUser) {
        await userService.update(editingUser.id, formData);
        if (onShowToast) onShowToast('User updated successfully!', 'success');
      } else {
        await userService.create(formData);
        if (onShowToast) onShowToast('User created successfully!', 'success');
      }
      setEditingUser(null);
      loadUsers();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
      throw err;
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await userService.delete(deleteConfirm.id);
      if (onShowToast) onShowToast('User removed successfully', 'success');
      setDeleteConfirm(null);
      loadUsers();
    } catch (err) {
      if (onShowToast) onShowToast(err.message, 'error');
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

  const filtered = users.filter((u) =>
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            User &amp; Role Management
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
            Manage user accounts and role assignments across the project.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          {isAdmin && (
            <button
              onClick={() => { setEditingUser(null); setModalOpen(true); }}
              className="btn btn-primary"
            >
              <Plus size={16} />
              <span>Add User</span>
            </button>
          )}
          <button onClick={loadUsers} disabled={loading} className="btn btn-outline">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Role Cards Summary (based on PPT Day 2 Slide 31) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 16,
        marginBottom: 24,
      }}>
        <div className="card" style={{ padding: '16px 20px', marginBottom: 0, borderLeft: '4px solid #ef4444' }}>
          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)', marginBottom: 4 }}>Admin</div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Manage users, projects, database, and system oversight.</p>
        </div>
        <div className="card" style={{ padding: '16px 20px', marginBottom: 0, borderLeft: '4px solid #2563eb' }}>
          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)', marginBottom: 4 }}>Project Manager</div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Manage issues, project backlogs, assignments &amp; progress.</p>
        </div>
        <div className="card" style={{ padding: '16px 20px', marginBottom: 0, borderLeft: '4px solid #10b981' }}>
          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)', marginBottom: 4 }}>Developer</div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>View assigned bugs, resolve technical issues, update status.</p>
        </div>
        <div className="card" style={{ padding: '16px 20px', marginBottom: 0, borderLeft: '4px solid #7c3aed' }}>
          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)', marginBottom: 4 }}>Tester</div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Report defects, verify bug fixes, track testing coverage.</p>
        </div>
      </div>

      <div style={{ marginBottom: 20, maxWidth: 360 }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: 38 }}
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '8%' }}>ID</th>
                <th style={{ width: '24%' }}>Name</th>
                <th style={{ width: '28%' }}>Email</th>
                <th style={{ width: '18%' }}>Role</th>
                <th style={{ width: '12%' }}>Created Date</th>
                <th style={{ width: '10%' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.map((u) => (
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
                      backgroundColor:
                        u.role === 'ADMIN' ? '#fef2f2' :
                          u.role === 'DEVELOPER' ? '#ecfdf5' :
                            u.role === 'TESTER' ? '#f5f3ff' : '#eff6ff',
                      color:
                        u.role === 'ADMIN' ? '#ef4444' :
                          u.role === 'DEVELOPER' ? '#059669' :
                            u.role === 'TESTER' ? '#7c3aed' : '#2563eb',
                    }}>
                      {formatRole(u.role)}
                    </span>
                  </td>
                  <td style={{ color: '#64748b' }}>{formatDate(u.createdAt)}</td>
                  <td>
                    {isAdmin ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => { setEditingUser(u); setModalOpen(true); }}
                          className="btn btn-sm btn-edit"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(u)}
                          className="btn btn-sm btn-delete"
                        >
                          Delete
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length > pageSize && (
            <div className="pagination-bar">
              <span>Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} users</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-outline btn-sm" disabled={safePage <= 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>Previous</button>
                <span style={{ padding: '4px 10px', fontWeight: 700 }}>Page {safePage} / {totalPages}</span>
                <button type="button" className="btn btn-outline btn-sm" disabled={safePage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <UserFormModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setEditingUser(null); }}
        onSubmit={handleSaveUser}
        initialData={editingUser}
      />

      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Confirm User Deletion"
        maxWidth={440}
      >
        <div className="modal-body">
          <p style={{ color: '#475569', fontSize: '0.94rem' }}>
            Are you sure you want to delete user <strong>{deleteConfirm?.name}</strong> ({deleteConfirm?.email})?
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
