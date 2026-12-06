# BugFlow User Guide

Welcome to **BugFlow – Intelligent Software Defect Tracking & Resolution Platform**.

---

## 1. Login & Role Permissions

Sign in at `/login` using your email and password. BugFlow enforces Role-Based Access Control (RBAC) across four roles:

| Role | Capabilities | Restricted Actions |
|---|---|---|
| **Admin** | Full oversight: Manage Users, Projects, Issues, Sprints, Workflow States, GitHub & CI/CD, Database Tables, Reports, Settings | — |
| **Project Manager** | Manage Projects, Issues, Assignments, Sprints, Backlog, GitHub Integration, View Users Directory & Analytics Reports | Cannot create/edit/delete Users or access Database Tables admin console |
| **Developer** | View Projects & Sprints, Report & Update Issues, Assign/Pick up Issues, Post Comments, Upload Attachments, Link GitHub Commits, View Analytics | Cannot create/delete Projects or Sprints, delete Issues, or manage Users/GitHub Config |
| **Tester** | Report Bugs, Edit Own Reported Bugs, Transition Testing/Verification Statuses (`TESTING -> RESOLVED -> CLOSED`), Comment & Upload Screenshots/Logs, View Sprints & Reports | Cannot assign Issues, delete Issues/Projects/Sprints, or access Users/Database/GitHub Config |

---

## 2. Managing Projects

1. Navigate to **Projects** in the left sidebar.
2. Click **Create Project** (Admin / Project Manager).
3. Enter **Project Name**, **Description**, optional **Software Size (KLOC)** (used for IEEE Defect Density calculation), and click **Create Project**.
4. Click the **Issues** pill on any project card to filter issues for that project.

---

## 3. Reporting, Classifying & Assigning Issues

1. Open **Issues** (or click **New Issue** from the Dashboard).
2. Click **Report Issue**.
3. Provide **Title**, **Description**, **Project**, **Affected Module** (e.g., `Authentication`, `Checkout`), **Issue Type**, **Severity**, and **Priority** (click **AI Priority** for automatic severity/impact scoring).
4. Optionally select an **Assigned Developer**, **Sprint**, and **Story Points**.
5. Use the search bar and dropdown filters (Project, Status, Priority, Module, Sprint) to locate issues, or use the **⋮** menu on any row for quick status changes or re-assignment.

---

## 4. Collaboration (Comments, Attachments & Timeline)

1. Click any issue key (e.g., `BUG-001`) or the **Eye** icon to open the **Issue Detail Modal**.
2. **Comments Tab:** Post updates or troubleshooting notes; all comments record author name, role, and timestamp.
3. **Attachments Tab:** Upload screenshots, `.log`, `.pdf`, `.txt`, `.csv`, `.zip`, or Office documents (max 25 MB) and download them securely.
4. **Activity Timeline Tab:** Inspect the complete chronological audit trail (`CREATED`, `ASSIGNMENT`, `STATUS_CHANGE`, `COMMENT_ADDED`, `ATTACHMENT_ADDED`, `SPRINT_ASSIGNED`, `GITHUB_SYNC_TRANSITION`).
5. **GitHub Tab:** Link specific commit SHAs manually or view commits automatically linked via webhooks.

---

## 5. Workflow & Sprint Management

- **Workflow Page (`/workflow`):** Displays all issues grouped into the 5 lifecycle stages (`OPEN -> IN_PROGRESS -> TESTING -> RESOLVED -> CLOSED`). Clicking valid transition buttons advances or reopens issues while enforcing state-machine rules.
- **Sprints Page (`/sprints`):**
  - PMs/Admins can create sprints (`PLANNED`), click **Start Sprint** (`ACTIVE`), and **Complete Sprint** (`COMPLETED`).
  - Assign unallocated issues from the **Product Backlog** table into the selected sprint, or move sprint cards back to Backlog.

---

## 6. Dashboard, Advanced Reports & Notifications

- **Dashboard (`/dashboard`):** Features 3 tabs: **Live Workspace** (real PostgreSQL KPIs and charts), **Apache JIRA Analytics**, and **ML Model & AI Estimator** (real-time resolution time estimator).
- **Reports (`/reports`):** Provides total/open/in-progress/testing/resolved/closed counts, **Bug Fix Rate %**, **Average Resolution Time**, **Priority & Severity distributions**, **Monthly Trends**, **Developer-wise Statistics**, **Sprint Progress**, **Project Defect Density (KLOC)**, **Module Risk Analysis**, and **Export CSV**.
- **Notification Bell (Top Bar):** Click the bell icon to view live recent activity across all issues and jump straight to any ticket.
