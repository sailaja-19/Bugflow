import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import MetricCard from '../components/MetricCard';
import ThemeToggle from '../components/ThemeToggle';
import { ThemeProvider } from '../context/ThemeContext';
import Sidebar from '../components/Sidebar';
import GitHubPage from '../pages/GitHubPage';
import IssuesPage from '../pages/IssuesPage';
import IssueFormModal from '../components/IssueFormModal';
import IssueDetailModal from '../components/IssueDetailModal';
import { githubService } from '../services/githubService';
import { issueService } from '../services/issueService';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import { sprintService } from '../services/sprintService';
import { commentService } from '../services/commentService';
import { attachmentService } from '../services/attachmentService';
import { activityService } from '../services/activityService';

const mockAuth = {
  user: { id: 1, name: 'Admin Lead', email: 'admin@bugflow.com', role: 'ADMIN' },
  logout: vi.fn(),
  hasRole: (...roles) => roles.includes(mockAuth.user?.role),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

describe('BugFlow UI & Role-Based Navigation Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.user = { id: 1, name: 'Admin Lead', email: 'admin@bugflow.com', role: 'ADMIN' };
  });

  it('renders StatusBadge labels and CSS classes accurately', () => {
    const { rerender } = render(<StatusBadge status="IN_PROGRESS" />);
    expect(screen.getByText('In Progress')).toHaveClass('badge-in_progress');

    rerender(<StatusBadge status="TESTING" />);
    expect(screen.getByText('Testing')).toHaveClass('badge-testing');

    rerender(<StatusBadge status="RESOLVED" />);
    expect(screen.getByText('Resolved')).toHaveClass('badge-resolved');

    rerender(<StatusBadge status="CLOSED" />);
    expect(screen.getByText('Closed')).toHaveClass('badge-closed');
  });

  it('renders PriorityBadge levels correctly', () => {
    const { rerender } = render(<PriorityBadge priority="CRITICAL" />);
    expect(screen.getByText('Critical')).toHaveClass('badge-priority-critical');

    rerender(<PriorityBadge priority="LOW" />);
    expect(screen.getByText('Low')).toHaveClass('badge-priority-low');
  });

  it('renders MetricCard and toggles ThemeToggle between Light and Dark mode', () => {
    render(
      <ThemeProvider>
        <MetricCard type="open" label="Open Defects" value={14} />
        <ThemeToggle />
      </ThemeProvider>
    );
    expect(screen.getByText('Open Defects')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();

    const btn = screen.getByRole('button', { name: /Switch to Dark mode/i });
    fireEvent.click(btn);
    expect(screen.getByRole('button', { name: /Switch to Light mode/i })).toBeInTheDocument();
  });

  it('enforces role-filtered navigation items in Sidebar across all 4 roles', () => {
    const { unmount } = render(
      <MemoryRouter>
        <Sidebar collapsed={false} />
      </MemoryRouter>
    );
    expect(screen.getByText('Users')).toBeInTheDocument();
    expect(screen.getByText('Database')).toBeInTheDocument();
    expect(screen.getByText('GitHub & CI/CD')).toBeInTheDocument();
    unmount();

    mockAuth.user = { id: 2, name: 'PM Arun', role: 'PROJECT_MANAGER' };
    const { unmount: unmountPm } = render(
      <MemoryRouter>
        <Sidebar collapsed={false} />
      </MemoryRouter>
    );
    expect(screen.getByText('Users')).toBeInTheDocument();
    expect(screen.getByText('GitHub & CI/CD')).toBeInTheDocument();
    expect(screen.queryByText('Database')).not.toBeInTheDocument();
    unmountPm();

    mockAuth.user = { id: 4, name: 'QA Priya', role: 'TESTER' };
    render(
      <MemoryRouter>
        <Sidebar collapsed={false} />
      </MemoryRouter>
    );
    expect(screen.getByText('Issues')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.queryByText('Users')).not.toBeInTheDocument();
    expect(screen.queryByText('Database')).not.toBeInTheDocument();
    expect(screen.queryByText('GitHub & CI/CD')).not.toBeInTheDocument();
  });
});

describe('GitHubPage Integration & Truthful Status Rendering', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('never displays fake ACTIVE or Connected status when repository is unverified', async () => {
    vi.spyOn(githubService, 'getConfig').mockResolvedValue({
      repoOwner: 'sailaja-19',
      repoName: 'Bugflow',
      repoUrl: 'https://github.com/sailaja-19/Bugflow',
      hasToken: false,
      hasWebhookSecret: false,
      autoSyncEnabled: true,
      autoSyncActive: false,
      isConnected: false,
      syncRule: 'RESOLVE_ON_FIX',
      lastSyncedAt: null,
    });
    vi.spyOn(githubService, 'getRepoDetails').mockResolvedValue({
      connected: false,
      statusCode: 401,
      message: 'GitHub PAT missing',
      repo: null,
    });
    vi.spyOn(githubService, 'getBranches').mockResolvedValue({ items: [] });
    vi.spyOn(githubService, 'getCommits').mockResolvedValue([]);
    vi.spyOn(githubService, 'getPullRequests').mockResolvedValue({ items: [] });
    vi.spyOn(githubService, 'getRepoIssues').mockResolvedValue({ items: [] });
    vi.spyOn(githubService, 'getSyncHistory').mockResolvedValue([]);

    render(<GitHubPage onShowToast={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Disconnected / Unverified')).toBeInTheDocument();
    });
    expect(screen.queryByText('Connected & Verified')).not.toBeInTheDocument();
    expect(screen.getByText('INACTIVE (UNVERIFIED)')).toBeInTheDocument();
    expect(screen.queryByText('ACTIVE')).not.toBeInTheDocument();
  });

  it('renders live GitHub metadata, branches, commits, PRs, and handles Test Connection & Sync', async () => {
    const toastSpy = vi.fn();
    vi.spyOn(githubService, 'getConfig').mockResolvedValue({
      repoOwner: 'sailaja-19',
      repoName: 'Bugflow',
      repoUrl: 'https://github.com/sailaja-19/Bugflow',
      hasToken: true,
      tokenSource: 'backend .env',
      maskedToken: 'gith****D7bh',
      hasWebhookSecret: false,
      autoSyncEnabled: true,
      autoSyncActive: false,
      isConnected: true,
      syncRule: 'RESOLVE_ON_FIX',
      lastSyncedAt: '2026-12-05T06:00:00',
    });
    vi.spyOn(githubService, 'getRepoDetails').mockResolvedValue({
      connected: true,
      statusCode: 200,
      repo: {
        name: 'Bugflow',
        fullName: 'sailaja-19/Bugflow',
        owner: 'sailaja-19',
        visibility: 'public',
        private: false,
        defaultBranch: 'main',
        stars: 1,
      },
    });
    vi.spyOn(githubService, 'getBranches').mockResolvedValue({
      items: [{ name: 'main', shortSha: '530ab5a', protected: false }],
    });
    vi.spyOn(githubService, 'getCommits').mockResolvedValue([
      {
        commitSha: '530ab5a123456',
        shortSha: '530ab5a',
        commitMessage: 'fixes #BUG-001 initial BugFlow commit',
        commitAuthor: 'Sailaja',
        commitDate: '2026-12-04T10:00:00Z',
        matchedIssueKey: 'BUG-001',
        linkedInDb: true,
      },
    ]);
    vi.spyOn(githubService, 'getPullRequests').mockResolvedValue({ items: [] });
    vi.spyOn(githubService, 'getRepoIssues').mockResolvedValue({ items: [] });
    vi.spyOn(githubService, 'getSyncHistory').mockResolvedValue([]);
    vi.spyOn(githubService, 'testConnection').mockResolvedValue({
      success: true,
      statusCode: 200,
      message: "Connected & Verified GitHub repository 'sailaja-19/Bugflow'!",
      repo: { fullName: 'sailaja-19/Bugflow', visibility: 'public', defaultBranch: 'main', stars: 1 },
    });
    vi.spyOn(githubService, 'syncRepository').mockResolvedValue({
      success: true,
      message: "Synchronized 1 live commit(s) from 'sailaja-19/Bugflow'. Linked 1 commit(s).",
    });

    render(<GitHubPage onShowToast={toastSpy} />);

    await waitFor(() => {
      expect(screen.getByText('sailaja-19/Bugflow')).toBeInTheDocument();
    });
    expect(screen.getByText('Connected & Verified')).toBeInTheDocument();
    expect(screen.getByText('INACTIVE (NO WEBHOOK SECRET)')).toBeInTheDocument();
    expect(screen.getAllByText('530ab5a').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/BUG-001/).length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /Pull Requests/i }));
    expect(screen.getByText(/No open or closed Pull Requests found/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Repository Issues/i }));
    expect(screen.getByText(/No GitHub repository issues found/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Test Connection/i }));
    await waitFor(() => {
      expect(githubService.testConnection).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Sync Commits/i }));
    await waitFor(() => {
      expect(githubService.syncRepository).toHaveBeenCalledTimes(1);
    });
  });
});

describe('IssuesPage Alignment & Developer Assignment Flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockAuth.user = { id: 1, name: 'Admin Lead', email: 'admin@bugflow.com', role: 'ADMIN' };
  });

  it('renders Issues table Assigned To column cleanly with developer avatar & name', async () => {
    vi.spyOn(issueService, 'getAll').mockResolvedValue([
      {
        id: 10,
        issueKey: 'BUG-010',
        title: 'Checkout crashes on retry',
        projectName: 'Online Shopping',
        projectId: 1,
        affectedModule: 'Checkout',
        sprintName: 'Sprint 1',
        displayType: 'Bug',
        severity: 'HIGH',
        priority: 'CRITICAL',
        status: 'OPEN',
        assignedToId: 2,
        assignedTo: { id: 2, name: 'Ravi Developer', email: 'ravi@bugflow.com', role: 'DEVELOPER' },
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 11,
        issueKey: 'BUG-011',
        title: 'Unassigned backlog defect',
        projectName: 'Online Shopping',
        projectId: 1,
        affectedModule: 'Core',
        displayType: 'Bug',
        severity: 'LOW',
        priority: 'LOW',
        status: 'OPEN',
        assignedToId: null,
        assignedTo: null,
        createdAt: '2026-12-01T11:00:00Z',
      },
    ]);
    vi.spyOn(projectService, 'getAll').mockResolvedValue([{ id: 1, name: 'Online Shopping' }]);
    vi.spyOn(userService, 'getDevelopers').mockResolvedValue([
      { id: 2, name: 'Ravi Developer', email: 'ravi@bugflow.com', role: 'DEVELOPER' },
    ]);
    vi.spyOn(sprintService, 'getAll').mockResolvedValue([{ id: 1, name: 'Sprint 1', status: 'ACTIVE' }]);

    render(
      <MemoryRouter>
        <IssuesPage onShowToast={vi.fn()} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('BUG-010')).toBeInTheDocument();
    });

    expect(screen.getByText('Assigned To')).toBeInTheDocument();
    expect(screen.getByText('Ravi Developer')).toBeInTheDocument();
    expect(screen.getByText('Unassigned')).toBeInTheDocument();
  });

  it('populates Assign Developer dropdown in IssueFormModal and saves selected developer ID', async () => {
    vi.spyOn(projectService, 'getAll').mockResolvedValue([{ id: 1, name: 'Online Shopping' }]);
    vi.spyOn(userService, 'getDevelopers').mockResolvedValue([
      { id: 2, name: 'Ravi Developer', role: 'DEVELOPER' },
    ]);
    vi.spyOn(sprintService, 'getAll').mockResolvedValue([]);
    const onSubmitSpy = vi.fn().mockResolvedValue({});
    const onCloseSpy = vi.fn();

    render(<IssueFormModal isOpen={true} onClose={onCloseSpy} onSubmit={onSubmitSpy} initialData={null} />);

    await waitFor(() => {
      expect(screen.getByText('Ravi Developer (Developer)')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Payment gateway drops/i), { target: { value: 'New bug report' } });
    fireEvent.change(screen.getByLabelText('Project'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Assign Developer'), { target: { value: '2' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Issue/i }));
    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledWith(expect.objectContaining({
        title: 'New bug report',
        projectId: 1,
        assignedToId: 2,
      }));
    });
  });

  it('allows Admin/PM to reassign developer inline inside IssueDetailModal and refreshes table', async () => {
    vi.spyOn(issueService, 'getById').mockResolvedValue({
      id: 10,
      issueKey: 'BUG-010',
      title: 'Checkout crashes',
      description: 'Details',
      status: 'OPEN',
      displayStatus: 'Open',
      priority: 'HIGH',
      severity: 'HIGH',
      affectedModule: 'Checkout',
      assignedToId: null,
      assignedTo: null,
      allowedTransitions: ['IN_PROGRESS'],
      createdAt: '2026-12-01T10:00:00Z',
    });
    vi.spyOn(commentService, 'getByIssueId').mockResolvedValue([]);
    vi.spyOn(attachmentService, 'getByIssueId').mockResolvedValue([]);
    vi.spyOn(activityService, 'getByIssueId').mockResolvedValue([]);
    vi.spyOn(githubService, 'getIssueCommits').mockResolvedValue([]);
    vi.spyOn(userService, 'getDevelopers').mockResolvedValue([
      { id: 2, name: 'Ravi Developer', role: 'DEVELOPER' },
    ]);
    const assignSpy = vi.spyOn(issueService, 'assignDeveloper').mockResolvedValue({
      id: 10,
      issueKey: 'BUG-010',
      title: 'Checkout crashes',
      status: 'OPEN',
      displayStatus: 'Open',
      priority: 'HIGH',
      severity: 'HIGH',
      assignedToId: 2,
      assignedTo: { id: 2, name: 'Ravi Developer', role: 'DEVELOPER' },
      allowedTransitions: ['IN_PROGRESS'],
    });
    const onUpdatedSpy = vi.fn();

    render(
      <IssueDetailModal
        isOpen={true}
        issueId={10}
        onClose={vi.fn()}
        onIssueUpdated={onUpdatedSpy}
        onShowToast={vi.fn()}
      />
    );

    const assignSelect = await screen.findByLabelText('Assigned To');
    fireEvent.change(assignSelect, { target: { value: '2' } });

    await waitFor(() => {
      expect(assignSpy).toHaveBeenCalledWith(10, 2);
      expect(onUpdatedSpy).toHaveBeenCalledTimes(1);
    });
  });
});
