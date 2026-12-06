# BugFlow — Intelligent Software Defect Tracking & Resolution Platform

A modern enterprise full-stack defect tracking and agile lifecycle platform built with a **React 19 (Vite)** frontend, a **Python Flask REST API** backend, and a **PostgreSQL 16** relational database.

---

## Milestone 2 Deliverables Overview

BugFlow expands from the Milestone 1 Issue Tracking Foundation to a fully integrated Agile Defect Resolution platform implementing all **5 Mentor's Official Milestone 2 Modules**:

| Module | Description | Key Capabilities |
|---|---|---|
| **1. Issue Classification & Prioritization** | Multi-dimensional defect categorization | Severity levels (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), Priority matrix, Affected Module tagging (Authentication, Payment Gateway, Checkout, etc.), AI/Algorithmic Priority Advisor (`/api/issues/priority-advisor`) |
| **2. Collaboration Module** | Team communication and digital assets | Real-time thread comments with author role badges, file attachments with secure storage/download, and chronological issue audit history |
| **3. Sprint Planning & Backlog Management** | Agile iterative development support | Iteration sprints (`PLANNED`, `ACTIVE`, `COMPLETED`), backlog grooming, interactive visual Kanban board with quick stage transition controls |
| **4. Workflow Automation & Issue Lifecycle** | Strict state machine lifecycle validation | Enforces permitted lifecycle stages (`OPEN` &rarr; `IN_PROGRESS` &rarr; `TESTING` &rarr; `RESOLVED` &rarr; `CLOSED`). Automatically rejects invalid stage skips (e.g. `OPEN` to `CLOSED`) with HTTP 400 Bad Request, while recording audit timeline logs |
| **5. Database Integration & Testing** | PostgreSQL schema persistence and automated testing | Multi-table relational schema (`users`, `projects`, `issues`, `workflow_states`, `sprints`, `comments`, `attachments`, `issue_activities`) backed by a 26-test automated suite (100% passing) |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19 · Vite 8 · React Router 7 · Axios · Lucide Icons · Recharts |
| **Backend** | Python 3.11+ · Flask 3.x · Flask-SQLAlchemy · Flask-Login · Flask-CORS · PyJWT |
| **Database** | PostgreSQL 16 (portable engine or system service) · psycopg (psycopg3) driver |
| **Authentication** | JWT Bearer Tokens (RFC 7519 compliant) & Flask Session support |
| **Test Engine** | Pytest 9.x · SQLite in-memory & PostgreSQL live integration tests |

---

## Quick Start & Execution

### Option A: One-Click Unified Launcher (`run.bat`)
Double-click `run.bat` in the project root to start PostgreSQL, initialize database tables, launch the Flask API on port 5000, start Vite on port 5173, and launch your browser automatically:
```bat
run.bat
```

### Option B: Dedicated Launchers
- `start-backend.bat` — Starts PostgreSQL daemon and Flask REST API on `http://127.0.0.1:5000`
- `start-frontend.bat` — Starts React Vite development server on `http://localhost:5173`
- `stop-all.bat` — Cleanly stops all running backend and PostgreSQL processes

### Option C: Manual Terminal Setup

#### Terminal 1 — Backend (Flask REST API)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python database\migrate_ms2.py
python app.py
```
- **Backend API Base:** [http://127.0.0.1:5000/api](http://127.0.0.1:5000/api)

#### Terminal 2 — Frontend (React Vite)
```powershell
cd frontend
npm install
npm run dev
```
- **Frontend Application:** [http://localhost:5173/](http://localhost:5173/)

---

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@mail.com` | Set via `ADMIN_PASSWORD` env var (or auto-generated on startup) |
| **Project Manager** | `arun@bugflow.com` | `password123` |
| **Developer** | `ravi@bugflow.com` | `password123` |
| **Tester** | `priya@bugflow.com` | `password123` |

---

## Database Architecture (PostgreSQL Schema)

The database schema (`bugflow_db`) consists of 8 interconnected relational tables:

```
                  ┌──────────────┐
                  │    users     │
                  └──────┬───────┘
                         │
        ┌────────────────┼────────────────┐
        │ created_by     │ assigned_to    │ uploaded_by / user_id
        ▼                ▼                ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────────┐
│   projects   │  │    issues    │  │     comments     │
└──────┬───────┘  └──────┬───────┘  └──────────────────┘
       │                 │
       │                 ├──────────────────► ┌──────────────────┐
       ▼                 │                    │   attachments    │
┌──────────────┐         │                    └──────────────────┘
│   sprints    ├─────────┤
└──────────────┘         ▼
                  ┌──────────────────┐
                  │ issue_activities │
                  └──────────────────┘
```

1. **`users`** — User accounts with encrypted passwords and roles (`ADMIN`, `PROJECT_MANAGER`, `DEVELOPER`, `TESTER`).
2. **`projects`** — Software projects with name, description, and created date.
3. **`workflow_states`** — Recognized workflow stage definitions (`Open`, `In Progress`, `Testing`, `Resolved`, `Closed`).
4. **`sprints`** — Development iterations with `name`, `goal`, `start_date`, `end_date`, `status` (`PLANNED`, `ACTIVE`, `COMPLETED`), and foreign key to `projects`.
5. **`issues`** — Defects and tickets containing:
   - `id`, `issue_key` (e.g. `BUG-001`, `FEAT-001`)
   - `title`, `description`
   - `issue_type` (`BUG`, `FEATURE_REQUEST`, `ENHANCEMENT`, `TASK`, `SUPPORT_TICKET`, `TECHNICAL_DEBT`)
   - `severity` & `priority` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`)
   - `status` (`OPEN`, `IN_PROGRESS`, `TESTING`, `RESOLVED`, `CLOSED`)
   - `affected_module` (VARCHAR(100), e.g. `Authentication`, `Payment Gateway`, `Checkout`)
   - `project_id`, `sprint_id`, `created_by`, `assigned_to`
   - `resolution_notes`, `story_points`
6. **`comments`** — Discussion threads linked to issues with timestamps and author references.
7. **`attachments`** — Uploaded defect screenshots, error logs, and documents with file metadata.
8. **`issue_activities`** — Detailed chronological timeline of all status changes, assignments, attachments, comments, and sprint changes.

---

## REST API Specification

### Authentication
- `POST /api/auth/login` — Authenticate and receive JWT Bearer token
- `POST /api/auth/register` — Register a new account
- `GET /api/auth/me` — Get current logged-in user details

### Issues & Classification
- `GET /api/issues` — Query issues with filters (`status`, `severity`, `priority`, `projectId`, `sprintId`, `affectedModule`, `search`)
- `POST /api/issues` — Create a new issue (supports classification, affected module, sprint, story points)
- `GET /api/issues/<id>` — Get single issue details
- `PUT /api/issues/<id>` — Update issue attributes (validates workflow transition if status changed)
- `PATCH /api/issues/<id>/status` — Update issue workflow status (strictly validates allowed transitions; rejects invalid ones with HTTP 400)
- `PATCH /api/issues/<id>/assign` — Assign issue to a developer
- `DELETE /api/issues/<id>` — Delete an issue and its cascade dependencies
- `POST /api/issues/priority-advisor` — Algorithmic priority scorer based on severity, business impact, and module

### Collaboration (Comments, Attachments & Timeline)
- `GET /api/issues/<id>/comments` — Retrieve issue comment thread
- `POST /api/issues/<id>/comments` — Post a new comment
- `DELETE /api/comments/<id>` — Delete comment
- `GET /api/issues/<id>/attachments` — Retrieve uploaded attachments
- `POST /api/issues/<id>/attachments` — Upload file attachment (`multipart/form-data`)
- `GET /api/attachments/<id>/download` — Download attached file
- `DELETE /api/attachments/<id>` — Delete attachment
- `GET /api/issues/<id>/activities` — Retrieve chronological audit timeline

### Sprints & Backlog
- `GET /api/sprints` — List sprints (filter by `projectId`, `status`)
- `POST /api/sprints` — Create new sprint
- `GET /api/sprints/<id>` — Get sprint details and its assigned issues
- `PUT /api/sprints/<id>` — Update sprint parameters
- `PATCH /api/sprints/<id>/status` — Start (`ACTIVE`) or Complete (`COMPLETED`) a sprint
- `DELETE /api/sprints/<id>` — Delete sprint (returns issues to Backlog)
- `GET /api/sprints/<id>/board` — Get visual Kanban board grouped by columns (`OPEN`, `IN_PROGRESS`, `TESTING`, `RESOLVED`, `CLOSED`)
- `POST /api/sprints/<id>/assign-issue` — Allocate an issue to the sprint
- `GET /api/backlog` — Get all unallocated backlog issues

---

## Workflow Lifecycle & State Machine Rules

In accordance with the Mentor's Official PPT Workflow Lifecycle, state transitions are validated by the backend state machine:

```
┌──────┐      ┌─────────────┐      ┌─────────┐      ┌──────────┐      ┌────────┐
│ OPEN │ ───► │ IN_PROGRESS │ ───► │ TESTING │ ───► │ RESOLVED │ ───► │ CLOSED │
└──────┘      └──────┬──────┘      └────┬────┘      └────┬─────┘      └────┬───┘
                     │                  │                │                 │
                     ▼                  ▼                ▼                 ▼
                   [Back to           [Failed &        [Reopened]        [Reopened]
                    Backlog]         Sent Back]
```

### Permitted Transitions:
- `OPEN` &rarr; `IN_PROGRESS`
- `IN_PROGRESS` &rarr; `TESTING`, `RESOLVED`, or `OPEN`
- `TESTING` &rarr; `RESOLVED` (Fix verified), `IN_PROGRESS` (Verification failed)
- `RESOLVED` &rarr; `CLOSED` (Release signoff), `IN_PROGRESS`, or `OPEN`
- `CLOSED` &rarr; `OPEN` or `IN_PROGRESS` (Reopened)

### Enforced Rejections:
Attempting an invalid transition (such as skipping directly from `OPEN` &rarr; `CLOSED` or `OPEN` &rarr; `RESOLVED` without development and testing) returns:
```json
HTTP 400 Bad Request
{
  "message": "Invalid workflow transition from 'OPEN' to 'CLOSED'. Allowed transitions: ['IN_PROGRESS']",
  "currentStatus": "OPEN",
  "attemptedStatus": "CLOSED",
  "allowedTransitions": ["IN_PROGRESS"]
}
```

---

## Mentor Review Demonstration Flow

The following 9-step demonstration flow can be executed live to verify all Milestone 1 & Milestone 2 requirements:

1. **Create an Issue with Classification & Prioritization:**
   - Navigate to `Issues` page &rarr; Click **"Report Issue"**.
   - Fill in: Title (`Payment button times out on checkout`), Issue Type (`Bug`), Severity (`High`), Priority (`High`), and Affected Module (`Payment Gateway`).
   - Click **"Create Issue"** and verify it appears with key `BUG-00X` and badges.

2. **Add a Comment and Upload an Attachment:**
   - Click on the newly created issue to open the **Issue Details & Collaboration Modal**.
   - Switch to the **Comments** tab: Write `"Investigating gateway timeout under load"` and click **"Post Comment"**.
   - Switch to the **Attachments** tab: Choose a file (e.g. error log or screenshot) and click **"Upload Attachment"**. Download it to verify integrity.

3. **View the Activity Timeline:**
   - Switch to the **Activity Timeline** tab.
   - Confirm chronological audit cards are present for: `CREATED`, `COMMENT_ADDED`, and `ATTACHMENT_ADDED`.

4. **Create a Sprint and Assign the Issue:**
   - Navigate to the **"Sprints"** page from the sidebar.
   - Click **"Create Sprint"** &rarr; Enter Name (`Sprint 2 - Core Checkout`), Goal (`Fix checkout timeouts`), select Project &rarr; Click **"Create Sprint"**.
   - In the **Product Backlog** section below, locate the issue and click **"Add to Sprint"**.

5. **Move the Issue Through Valid Workflow Stages:**
   - In the visual Sprint Board, observe the issue card in the **Open** column.
   - Click `→ In Progress` &rarr; Issue transitions to the **In Progress** column.
   - Click `→ Testing` &rarr; Issue transitions to the **Testing** column.
   - Click `→ Resolved` &rarr; Issue transitions to the **Resolved** column.
   - Click `→ Closed` &rarr; Issue transitions to the **Closed** column.

6. **Verify the Sprint Board and Activity History:**
   - Check the Sprint Progress indicator (e.g. `1 / 1 (100%)`).
   - Click the issue card to open the detail modal &rarr; Open **Activity Timeline** to verify all 4 stage transitions were audited with timestamps and usernames.

7. **Attempt an Invalid Transition (Verify Backend Rejection):**
   - Click an issue in the **Open** stage.
   - In the detail modal's **"Mentor Review Tester"** box, choose `Closed (Invalid Attempt)` from the dropdown and click **"Attempt Transition"**.
   - Confirm that the backend returns HTTP 400 and the UI displays the alert:
     `Backend Rejected Invalid Transition: Invalid workflow transition from 'OPEN' to 'CLOSED'. Allowed transitions: ['IN_PROGRESS']`.

8. **Refresh Application and Verify Persistence:**
   - Hard refresh your browser (`Ctrl + F5`).
   - Confirm that the sprint, issues, comments, attachments, and status updates remain persisted in PostgreSQL.

9. **Confirm Existing Milestone 1 Features:**
   - Verify Admin/Dev/Tester login with JWT token authentication.
   - Verify Dashboard statistics and Recharts status breakdown.
   - Verify Database page displaying connected PostgreSQL tables.

---

## Automated Test Results

The test suite runs with `pytest` and validates all authentication, models, API CRUD, workflow transitions, collaboration features, and migration integrity.

To execute the test suite:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

### Verified Test Summary (26 passed in 16.35s):
```
tests/test_api.py::test_api_login_success PASSED                         [  3%]
tests/test_api.py::test_api_login_invalid PASSED                         [  7%]
tests/test_api.py::test_api_dashboard_stats PASSED                       [ 11%]
tests/test_api.py::test_api_issues_crud PASSED                           [ 15%]
tests/test_api.py::test_api_projects_and_users PASSED                    [ 19%]
tests/test_api.py::test_api_health PASSED                                [ 23%]
tests/test_auth.py::test_login_page_renders PASSED                       [ 26%]
tests/test_auth.py::test_login_success PASSED                            [ 30%]
tests/test_auth.py::test_login_invalid_password PASSED                   [ 34%]
tests/test_auth.py::test_logout PASSED                                   [ 38%]
tests/test_issues.py::test_issue_creation_and_key_generation PASSED      [ 42%]
tests/test_issues.py::test_issue_workflow_status_transition PASSED       [ 46%]
tests/test_migration_verification.py::test_static_css_accessible PASSED  [ 50%]
tests/test_migration_verification.py::test_login_and_dashboard_pages PASSED [ 53%]
tests/test_migration_verification.py::test_projects_crud PASSED          [ 57%]
tests/test_migration_verification.py::test_issues_crud_and_status_update PASSED [ 61%]
tests/test_migration_verification.py::test_database_and_reports_pages PASSED [ 65%]
tests/test_milestone2.py::test_issue_classification_and_module PASSED    [ 69%]
tests/test_milestone2.py::test_priority_advisor_scoring PASSED           [ 73%]
tests/test_milestone2.py::test_comments_and_activity_timeline PASSED     [ 76%]
tests/test_milestone2.py::test_attachment_upload_and_download PASSED     [ 80%]
tests/test_milestone2.py::test_sprint_lifecycle_and_board PASSED         [ 84%]
tests/test_milestone2.py::test_workflow_valid_and_invalid_transitions PASSED [ 88%]
tests/test_projects.py::test_project_crud PASSED                         [ 92%]
tests/test_users.py::test_password_hashing PASSED                        [ 96%]
tests/test_users.py::test_role_based_helpers PASSED                      [100%]

======================= 26 passed, 4 warnings in 16.35s =======================
```

---

## Git Safe Commands

To inspect and commit changes locally:
```powershell
# 1. Initialize git if not already present
git init

# 2. Check git status to ensure .env, .venv, uploads, and node_modules are ignored
git status

# 3. Stage the files
git add .

# 4. Commit Milestone 2 deliverables
git commit -m "feat(milestone-2): implement issue classification, collaboration, sprints, workflow lifecycle automation, and database testing"
```
*(Push only to your mentor-approved remote repository and branch when authorized).*
