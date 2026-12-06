import React, { useState, useEffect } from 'react';
import {
  X,
  MessageSquare,
  Paperclip,
  History,
  Info,
  CheckCircle2,
  Clock,
  ArrowRight,
  AlertTriangle,
  Send,
  Upload,
  Download,
  Trash2,
  User,
  Layers,
  Calendar,
  AlertCircle,
  GitCommit,
  ExternalLink,
  Plus,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import PriorityBadge from './PriorityBadge';
import { issueService } from '../services/issueService';
import { commentService } from '../services/commentService';
import { attachmentService } from '../services/attachmentService';
import { activityService } from '../services/activityService';
import { githubService } from '../services/githubService';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';

export default function IssueDetailModal({ isOpen, onClose, issueId, onIssueUpdated, onShowToast }) {
  const { hasRole } = useAuth();
  const canAssignDeveloper = hasRole('ADMIN', 'PROJECT_MANAGER');
  const [activeTab, setActiveTab] = useState('overview'); // overview, comments, attachments, timeline
  const [issue, setIssue] = useState(null);
  const [developers, setDevelopers] = useState([]);
  const [assigningDev, setAssigningDev] = useState(false);
  const [loading, setLoading] = useState(true);

  // Comments state
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Attachments state
  const [attachments, setAttachments] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Activities state
  const [activities, setActivities] = useState([]);

  // Transition tester state
  const [selectedTestStatus, setSelectedTestStatus] = useState('');
  const [transitionError, setTransitionError] = useState(null);
  const [transitionLoading, setTransitionLoading] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');

  // GitHub Commits state (Milestone 3 Day 5)
  const [githubCommits, setGithubCommits] = useState([]);
  const [linkCommitOpen, setLinkCommitOpen] = useState(false);
  const [commitForm, setCommitForm] = useState({ sha: '', message: '', author: '', url: '' });
  const [linkingCommit, setLinkingCommit] = useState(false);

  const loadIssueData = async () => {
    if (!issueId) return;
    setLoading(true);
    try {
      const [issueData, commentData, attachmentData, activityData, commitsData] = await Promise.all([
        issueService.getById(issueId),
        commentService.getByIssueId(issueId),
        attachmentService.getByIssueId(issueId),
        activityService.getByIssueId(issueId),
        githubService.getIssueCommits(issueId).catch(() => []),
      ]);
      setIssue(issueData);
      setComments(commentData);
      setAttachments(attachmentData);
      setActivities(activityData);
      setGithubCommits(commitsData || []);
      setTransitionError(null);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to load issue details', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && issueId) {
      loadIssueData();
      if (canAssignDeveloper) {
        userService.getDevelopers().then(setDevelopers).catch(() => setDevelopers([]));
      }
    }
  }, [isOpen, issueId, canAssignDeveloper]);

  if (!isOpen) return null;

  const handleAssigneeChange = async (e) => {
    const rawVal = e.target.value;
    const nextDevId = rawVal ? Number(rawVal) : null;
    setAssigningDev(true);
    try {
      const updated = await issueService.assignDeveloper(issue.id, nextDevId);
      setIssue(updated);
      const updatedActivities = await activityService.getByIssueId(issue.id);
      setActivities(updatedActivities);
      if (onShowToast) {
        onShowToast(
          updated.assignedTo?.name
            ? `Assigned ${issue.issueKey} to ${updated.assignedTo.name}`
            : `${issue.issueKey} marked Unassigned`,
          'success'
        );
      }
      if (onIssueUpdated) onIssueUpdated();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to update developer assignment', 'error');
    } finally {
      setAssigningDev(false);
    }
  };

  const handleStatusTransition = async (targetStatus) => {
    setTransitionLoading(true);
    setTransitionError(null);
    try {
      await issueService.updateStatus(issue.id, targetStatus, resolutionNotes.trim() || undefined);
      if (onShowToast) onShowToast(`Workflow transitioned to ${targetStatus}`, 'success');
      setResolutionNotes('');
      await loadIssueData();
      if (onIssueUpdated) onIssueUpdated();
    } catch (err) {
      setTransitionError(err.message);
      if (onShowToast) onShowToast(err.message, 'error');
    } finally {
      setTransitionLoading(false);
    }
  };

  const handleLinkCommit = async (e) => {
    e.preventDefault();
    if (!commitForm.sha.trim() || !commitForm.message.trim()) return;
    setLinkingCommit(true);
    try {
      await githubService.linkCommit(issue.id, commitForm);
      if (onShowToast) onShowToast('GitHub commit linked successfully', 'success');
      setCommitForm({ sha: '', message: '', author: '', url: '' });
      setLinkCommitOpen(false);
      const updatedCommits = await githubService.getIssueCommits(issue.id);
      setGithubCommits(updatedCommits);
      if (onIssueUpdated) onIssueUpdated();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to link commit', 'error');
    } finally {
      setLinkingCommit(false);
    }
  };

  const handleUnlinkCommit = async (commitId) => {
    try {
      await githubService.unlinkCommit(issue.id, commitId);
      if (onShowToast) onShowToast('Commit unlinked', 'success');
      const updatedCommits = await githubService.getIssueCommits(issue.id);
      setGithubCommits(updatedCommits);
      if (onIssueUpdated) onIssueUpdated();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to unlink commit', 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setSubmittingComment(true);
    try {
      await commentService.addComment(issue.id, newComment.trim());
      setNewComment('');
      if (onShowToast) onShowToast('Comment posted', 'success');
      const updatedComments = await commentService.getByIssueId(issue.id);
      setComments(updatedComments);
      const updatedActivities = await activityService.getByIssueId(issue.id);
      setActivities(updatedActivities);
      if (onIssueUpdated) onIssueUpdated();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Failed to post comment', 'error');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleUploadFile = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploadingFile(true);
    try {
      await attachmentService.upload(issue.id, selectedFile);
      setSelectedFile(null);
      if (onShowToast) onShowToast('Attachment uploaded successfully', 'success');
      const updatedAttachments = await attachmentService.getByIssueId(issue.id);
      setAttachments(updatedAttachments);
      const updatedActivities = await activityService.getByIssueId(issue.id);
      setActivities(updatedActivities);
      if (onIssueUpdated) onIssueUpdated();
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const workflowStages = ['OPEN', 'IN_PROGRESS', 'TESTING', 'RESOLVED', 'CLOSED'];
  const allowedTransitions = issue?.allowedTransitions || [];

  return (
    <div className="modal-backdrop">
      <div className="modal-container" style={{ maxWidth: '880px', width: '92%' }}>
        {/* Header */}
        <div className="modal-header" style={{ alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary)', letterSpacing: '-0.01em' }}>
                {issue?.issueKey || 'Issue'}
              </span>
              {issue && <StatusBadge status={issue.status} />}
              {issue && <PriorityBadge priority={issue.priority} />}
              {issue?.affectedModule && (
                <span className="badge" style={{ backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe' }}>
                  Module: {issue.affectedModule}
                </span>
              )}
            </div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-main)', fontWeight: 700 }}>
              {issue?.title || 'Loading issue...'}
            </h3>
          </div>
          <button className="modal-close" onClick={onClose} title="Close">
            <X size={20} />
          </button>
        </div>

        {/* Tab Bar */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', padding: '0 20px', gap: 8, backgroundColor: 'var(--bg-card)' }}>
          <button
            onClick={() => setActiveTab('overview')}
            style={{
              padding: '12px 14px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'overview' ? 700 : 500,
              color: activeTab === 'overview' ? 'var(--primary)' : 'var(--text-muted)',
              borderBottom: activeTab === 'overview' ? '2px solid var(--primary)' : '2px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.9rem',
            }}
          >
            <Info size={16} /> Overview & Workflow
          </button>

          <button
            onClick={() => setActiveTab('comments')}
            style={{
              padding: '12px 14px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'comments' ? 700 : 500,
              color: activeTab === 'comments' ? 'var(--primary)' : 'var(--text-muted)',
              borderBottom: activeTab === 'comments' ? '2px solid var(--primary)' : '2px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.9rem',
            }}
          >
            <MessageSquare size={16} /> Comments ({comments.length})
          </button>

          <button
            onClick={() => setActiveTab('attachments')}
            style={{
              padding: '12px 14px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'attachments' ? 700 : 500,
              color: activeTab === 'attachments' ? 'var(--primary)' : 'var(--text-muted)',
              borderBottom: activeTab === 'attachments' ? '2px solid var(--primary)' : '2px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.9rem',
            }}
          >
            <Paperclip size={16} /> Attachments ({attachments.length})
          </button>

          <button
            onClick={() => setActiveTab('timeline')}
            style={{
              padding: '12px 14px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'timeline' ? 700 : 500,
              color: activeTab === 'timeline' ? 'var(--primary)' : 'var(--text-muted)',
              borderBottom: activeTab === 'timeline' ? '2px solid var(--primary)' : '2px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.9rem',
            }}
          >
            <History size={16} /> Activity Timeline ({activities.length})
          </button>

          <button
            onClick={() => setActiveTab('github')}
            style={{
              padding: '12px 14px',
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              fontWeight: activeTab === 'github' ? 700 : 500,
              color: activeTab === 'github' ? 'var(--primary)' : 'var(--text-muted)',
              borderBottom: activeTab === 'github' ? '2px solid var(--primary)' : '2px solid transparent',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.9rem',
            }}
          >
            <GitCommit size={16} /> GitHub Commits ({githubCommits.length})
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body" style={{ maxHeight: '68vh', overflowY: 'auto', padding: '20px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              Loading issue details...
            </div>
          ) : !issue ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--danger)' }}>
              Issue not found.
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW & WORKFLOW */}
              {activeTab === 'overview' && (
                <div>
                  {/* WORKFLOW PIPELINE & TRANSITION ENGINE */}
                  <div style={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '16px', marginBottom: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ArrowRight size={17} color="var(--primary)" /> Issue Lifecycle & Workflow Automation
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Current Stage: <strong>{issue.displayStatus}</strong>
                      </span>
                    </div>

                    {/* Visual Stages Progress */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16, overflowX: 'auto', paddingBottom: 6 }}>
                      {workflowStages.map((st, idx) => {
                        const isCurrent = (issue.status || '').toUpperCase().replace(' ', '_') === st;
                        const isPast = workflowStages.indexOf((issue.status || '').toUpperCase().replace(' ', '_')) > idx;
                        return (
                          <React.Fragment key={st}>
                            <div
                              style={{
                                padding: '6px 12px',
                                borderRadius: 20,
                                fontSize: '0.78rem',
                                fontWeight: isCurrent ? 700 : 500,
                                backgroundColor: isCurrent ? 'var(--primary)' : isPast ? '#dcfce7' : 'var(--bg-card)',
                                color: isCurrent ? '#fff' : isPast ? '#166534' : 'var(--text-muted)',
                                border: isCurrent ? '1px solid var(--primary)' : isPast ? '1px solid #bbf7d0' : '1px solid var(--border-color)',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {st.replace('_', ' ')}
                            </div>
                            {idx < workflowStages.length - 1 && (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>&rarr;</span>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>

                    {/* Valid Permitted Transition Action Buttons */}
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>
                        Permitted Next Transitions:
                      </label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {allowedTransitions.length === 0 ? (
                          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            No further automatic transitions from this final state.
                          </span>
                        ) : (
                          allowedTransitions.map((target) => (
                            <button
                              key={target}
                              onClick={() => handleStatusTransition(target)}
                              disabled={transitionLoading}
                              className="btn btn-primary"
                              style={{ padding: '7px 14px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}
                            >
                              <CheckCircle2 size={15} /> Move to {target.replace('_', ' ')}
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Optional Resolution Notes */}
                    {(issue.status === 'TESTING' || issue.status === 'IN_PROGRESS') && (
                      <div style={{ marginTop: 10 }}>
                        <input
                          type="text"
                          className="input-field"
                          placeholder="Optional resolution notes (e.g. Bug verified in build 1.4)"
                          value={resolutionNotes}
                          onChange={(e) => setResolutionNotes(e.target.value)}
                          style={{ fontSize: '0.85rem', padding: '6px 12px' }}
                        />
                      </div>
                    )}

                    {/* Interactive Invalid Transition Rejection Demonstration */}
                    <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px dashed var(--border-color)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                        <AlertTriangle size={15} color="#d97706" />
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#92400e' }}>
                          Mentor Review Tester: Verify Backend Rejection of Invalid Transitions
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <select
                          className="select-field"
                          value={selectedTestStatus}
                          onChange={(e) => setSelectedTestStatus(e.target.value)}
                          style={{ fontSize: '0.82rem', padding: '5px 10px', maxWidth: '220px' }}
                        >
                          <option value="">Select any stage to attempt...</option>
                          {workflowStages.map((s) => (
                            <option key={s} value={s}>
                              {s.replace('_', ' ')} {allowedTransitions.includes(s) ? '(Valid)' : '(Invalid Attempt)'}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={!selectedTestStatus || transitionLoading}
                          onClick={() => handleStatusTransition(selectedTestStatus)}
                          style={{ padding: '5px 12px', fontSize: '0.82rem' }}
                        >
                          Attempt Transition
                        </button>
                      </div>

                      {transitionError && (
                        <div style={{ marginTop: 8, padding: '8px 12px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, color: '#b91c1c', fontSize: '0.82rem', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                          <div>
                            <strong>Backend Rejected Invalid Transition:</strong>
                            <div>{transitionError}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div style={{ marginBottom: 20 }}>
                    <h4 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>
                      Description
                    </h4>
                    <div style={{ backgroundColor: 'var(--bg-app)', padding: '14px', borderRadius: 8, fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>
                      {issue.description || 'No description provided.'}
                    </div>
                  </div>

                  {/* Property Details Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                    <div style={{ padding: '12px', backgroundColor: 'var(--bg-app)', borderRadius: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Affected Module</span>
                      <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>{issue.affectedModule || 'Core'}</strong>
                    </div>

                    <div style={{ padding: '12px', backgroundColor: 'var(--bg-app)', borderRadius: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Sprint</span>
                      <strong style={{ fontSize: '0.92rem', color: issue.sprintName ? 'var(--primary)' : 'var(--text-muted)' }}>
                        {issue.sprintName || 'Backlog (Unassigned)'}
                      </strong>
                    </div>

                    <div style={{ padding: '12px', backgroundColor: 'var(--bg-app)', borderRadius: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Assigned To</span>
                      {canAssignDeveloper ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={`issues-assignee-avatar ${!issue.assignedTo?.name ? 'unassigned' : ''}`}>
                            {issue.assignedTo?.name ? issue.assignedTo.name.charAt(0).toUpperCase() : '?'}
                          </span>
                          <select
                            aria-label="Assigned To"
                            className="select-field"
                            value={issue.assignedToId || ''}
                            onChange={handleAssigneeChange}
                            disabled={assigningDev}
                            style={{ padding: '5px 10px', fontSize: '0.85rem', flex: 1, minWidth: 0 }}
                          >
                            <option value="">Unassigned</option>
                            {developers.map((dev) => (
                              <option key={dev.id} value={dev.id}>
                                {dev.name} (Developer)
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={`issues-assignee-avatar ${!issue.assignedTo?.name ? 'unassigned' : ''}`}>
                            {issue.assignedTo?.name ? issue.assignedTo.name.charAt(0).toUpperCase() : '?'}
                          </span>
                          <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>
                            {issue.assignedTo?.name || 'Unassigned'}
                          </strong>
                        </div>
                      )}
                    </div>

                    <div style={{ padding: '12px', backgroundColor: 'var(--bg-app)', borderRadius: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Reporter</span>
                      <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>{issue.createdBy?.name || 'Admin'}</strong>
                    </div>

                    <div style={{ padding: '12px', backgroundColor: 'var(--bg-app)', borderRadius: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Story Points</span>
                      <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>{issue.storyPoints || 1} pts</strong>
                    </div>

                    <div style={{ padding: '12px', backgroundColor: 'var(--bg-app)', borderRadius: 8 }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Created Date</span>
                      <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>{formatDate(issue.createdAt)}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: COMMENTS */}
              {activeTab === 'comments' && (
                <div>
                  {/* Add Comment Form */}
                  <form onSubmit={handleAddComment} style={{ marginBottom: 20 }}>
                    <div className="form-group" style={{ marginBottom: 10 }}>
                      <label className="form-label">Add a Comment / Team Discussion</label>
                      <textarea
                        className="textarea-field"
                        rows="3"
                        placeholder="Write your note, bug analysis, or resolution update..."
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        required
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="submit" className="btn btn-primary" disabled={submittingComment || !newComment.trim()}>
                        <Send size={15} /> {submittingComment ? 'Posting...' : 'Post Comment'}
                      </button>
                    </div>
                  </form>

                  {/* Comments List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {comments.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        No comments yet. Start the conversation above!
                      </div>
                    ) : (
                      comments.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            padding: '12px 16px',
                            backgroundColor: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 8,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: '50%',
                                  backgroundColor: 'var(--primary)',
                                  color: '#fff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                }}
                              >
                                {c.userName ? c.userName.charAt(0).toUpperCase() : 'U'}
                              </div>
                              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                                {c.userName}
                              </span>
                              {c.userRole && (
                                <span className="badge" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>
                                  {c.userRole}
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {formatDate(c.createdAt)}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                            {c.content}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: ATTACHMENTS */}
              {activeTab === 'attachments' && (
                <div>
                  {/* Upload Form */}
                  <form onSubmit={handleUploadFile} style={{ marginBottom: 20, padding: '16px', border: '1px dashed var(--border-color)', borderRadius: 8, backgroundColor: 'var(--bg-app)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <input
                        type="file"
                        id="attachment-file-input"
                        onChange={(e) => setSelectedFile(e.target.files[0])}
                        style={{ fontSize: '0.88rem' }}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={!selectedFile || uploadingFile}
                        style={{ marginLeft: 'auto' }}
                      >
                        <Upload size={15} /> {uploadingFile ? 'Uploading...' : 'Upload Attachment'}
                      </button>
                    </div>
                  </form>

                  {/* Attachments List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {attachments.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        No files or logs attached to this issue.
                      </div>
                    ) : (
                      attachments.map((att) => (
                        <div
                          key={att.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 16px',
                            backgroundColor: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Paperclip size={18} color="var(--primary)" />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                {att.originalFilename}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {formatFileSize(att.fileSize)} &bull; Uploaded by {att.uploadedByName} &bull; {formatDate(att.uploadedAt)}
                              </div>
                            </div>
                          </div>

                          <a
                            href={`${att.downloadUrl}?token=${encodeURIComponent(authService.getToken() || '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}
                          >
                            <Download size={14} /> Download
                          </a>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: ACTIVITY TIMELINE */}
              {activeTab === 'timeline' && (
                <div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {activities.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        No activity records found.
                      </div>
                    ) : (
                      activities.map((act) => (
                        <div
                          key={act.id}
                          style={{
                            display: 'flex',
                            gap: 12,
                            padding: '10px 14px',
                            backgroundColor: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 8,
                          }}
                        >
                          <div
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: '50%',
                              backgroundColor:
                                act.activityType === 'STATUS_CHANGE'
                                  ? '#dbeafe'
                                  : act.activityType === 'COMMENT_ADDED'
                                    ? '#fef3c7'
                                    : act.activityType === 'ATTACHMENT_ADDED'
                                      ? '#e0e7ff'
                                      : '#dcfce7',
                              color:
                                act.activityType === 'STATUS_CHANGE'
                                  ? '#1d4ed8'
                                  : act.activityType === 'COMMENT_ADDED'
                                    ? '#b45309'
                                    : act.activityType === 'ATTACHMENT_ADDED'
                                      ? '#4338ca'
                                      : '#15803d',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <Clock size={16} />
                          </div>

                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                              <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                                {act.userName} ({act.activityType.replace('_', ' ')})
                              </span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {formatDate(act.createdAt)}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                              {act.details || (
                                act.oldValue && act.newValue
                                  ? `Changed from "${act.oldValue}" to "${act.newValue}"`
                                  : act.newValue
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: GITHUB COMMITS (MILESTONE 3) */}
              {activeTab === 'github' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <GitCommit size={18} color="var(--primary)" /> Linked GitHub Commits
                      </h4>
                      <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Track repository commits and pull requests that resolve or reference this issue.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '6px 12px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      onClick={() => setLinkCommitOpen(!linkCommitOpen)}
                    >
                      <Plus size={14} /> {linkCommitOpen ? 'Cancel' : 'Link Commit'}
                    </button>
                  </div>

                  {linkCommitOpen && (
                    <form
                      onSubmit={handleLinkCommit}
                      style={{
                        padding: '14px',
                        backgroundColor: 'var(--bg-app)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 8,
                        marginBottom: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>
                        Link a Git Commit
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Commit SHA (e.g. 7b3e10a or 40-char SHA) *"
                          value={commitForm.sha}
                          onChange={(e) => setCommitForm({ ...commitForm, sha: e.target.value })}
                          required
                          style={{ fontSize: '0.85rem' }}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Author (e.g. octocat)"
                          value={commitForm.author}
                          onChange={(e) => setCommitForm({ ...commitForm, author: e.target.value })}
                          style={{ fontSize: '0.85rem' }}
                        />
                      </div>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Commit Message (e.g. fix: resolve null pointer exception) *"
                        value={commitForm.message}
                        onChange={(e) => setCommitForm({ ...commitForm, message: e.target.value })}
                        required
                        style={{ fontSize: '0.85rem' }}
                      />
                      <input
                        type="url"
                        className="form-control"
                        placeholder="GitHub Commit URL (e.g. https://github.com/owner/repo/commit/...)"
                        value={commitForm.url}
                        onChange={(e) => setCommitForm({ ...commitForm, url: e.target.value })}
                        style={{ fontSize: '0.85rem' }}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                          onClick={() => setLinkCommitOpen(false)}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="btn btn-primary"
                          style={{ padding: '6px 14px', fontSize: '0.82rem' }}
                          disabled={linkingCommit}
                        >
                          {linkingCommit ? 'Linking...' : 'Save Commit'}
                        </button>
                      </div>
                    </form>
                  )}

                  {githubCommits.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '32px', backgroundColor: 'var(--bg-app)', border: '1px dashed var(--border-color)', borderRadius: 8, color: 'var(--text-muted)' }}>
                      <GitCommit size={32} style={{ opacity: 0.4, marginBottom: 8 }} />
                      <div style={{ fontWeight: 600 }}>No commits linked yet</div>
                      <div style={{ fontSize: '0.8rem', marginTop: 4 }}>
                        Link commits manually or push commits mentioning <code>#{issue.id}</code> to your connected repository.
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {githubCommits.map((c) => (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 14px',
                            backgroundColor: 'var(--bg-app)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                color: 'var(--primary)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                marginTop: 2,
                              }}
                            >
                              <GitCommit size={16} />
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span
                                  style={{
                                    fontFamily: 'monospace',
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    padding: '2px 6px',
                                    backgroundColor: 'var(--card-bg)',
                                    borderRadius: 4,
                                    border: '1px solid var(--border-color)',
                                    color: 'var(--primary)',
                                  }}
                                >
                                  {c.commitSha ? c.commitSha.substring(0, 7) : 'commit'}
                                </span>
                                <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                                  {c.commitMessage}
                                </span>
                              </div>
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4, display: 'flex', gap: 12 }}>
                                <span>Author: <strong>{c.commitAuthor || c.authorName || 'GitHub Developer'}</strong></span>
                                <span>Linked: {c.createdAt ? formatDate(c.createdAt) : 'Recently'}</span>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {c.commitUrl && (
                              <a
                                href={c.commitUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-outline"
                                style={{ padding: '4px 8px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4 }}
                              >
                                <ExternalLink size={12} /> View
                              </a>
                            )}
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                              onClick={() => handleUnlinkCommit(c.id)}
                              title="Unlink commit"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            BugFlow Issue Tracking Platform
          </span>
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
