# BugFlow REST API Documentation (v4.0)

Interactive OpenAPI 3.0 documentation is also served directly by the backend at:
- **OpenAPI JSON:** `GET /api/openapi.json`
- **API Explorer UI:** `GET /api/docs`

All protected endpoints require a valid JWT Bearer token in the `Authorization` header:
```http
Authorization: Bearer <jwt_token>
```
Every response includes the `X-Response-Time-Ms` performance header and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).

---

## 1. Authentication

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Authenticate with `{email, password}` and receive `{token, expiresIn, user}` |
| `POST` | `/api/auth/register` | Public | Register a new user (`PROJECT_MANAGER`, `DEVELOPER`, or `TESTER`) |
| `GET` | `/api/auth/me` | Bearer | Get authenticated user profile |
| `PUT` | `/api/auth/profile` | Bearer | Update own display name and password (`{name, currentPassword, newPassword}`) |
| `POST` | `/api/auth/logout` | Bearer | Sign out active session |

**Error Responses:**
- `400 Bad Request`: Validation error (missing fields, invalid email, password < 6 chars)
- `401 Unauthorized`: Invalid credentials, missing token, `TOKEN_EXPIRED`, or `INVALID_TOKEN`

---

## 2. Dashboard & Advanced Analytics

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/stats` | All | Live KPIs, status/priority/severity counts, avg resolution time, defect density, monthly trends (`?projectId=`) |
| `GET` | `/api/dashboard/recent-issues` | All | Latest 10 issues |
| `GET` | `/api/notifications` | All | Latest 12 issue activity notifications |
| `GET` | `/api/reports/summary` | All | Summary metrics alias for reporting |
| `GET` | `/api/analytics/quality` | All | Quality metrics: resolution rate, defect density (KLOC), module risk analysis |
| `GET` | `/api/analytics/productivity` | All | Developer-wise stats, project-wise stats, sprint progress, bug fix rate, priority & severity distributions |

---

## 3. Issues, Classification & Workflow

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `GET` | `/api/issues` | All | List/filter issues (`status`, `severity`, `priority`, `projectId`, `sprintId`, `assignedTo`, `affectedModule`, `search`, `page`, `limit`, `paginated=1`) |
| `POST` | `/api/issues` | All | Create issue (`{title, projectId, description, issueType, severity, priority, affectedModule, storyPoints}`) |
| `GET` | `/api/issues/<id>` | All | Get single issue details + linked commits |
| `PUT` | `/api/issues/<id>` | Admin, PM, Dev, Reporter | Update issue fields & validated workflow status |
| `DELETE` | `/api/issues/<id>` | Admin, PM | Delete issue and cascade records |
| `PATCH` | `/api/issues/<id>/status` | All | Transition status (`OPEN -> IN_PROGRESS -> TESTING -> RESOLVED -> CLOSED`), returns `400` on invalid skip unless `autoTransition=true` |
| `PATCH` | `/api/issues/<id>/assign` | Admin, PM, Dev | Assign issue to a user (`{developerId}`) |
| `POST` | `/api/issues/priority-advisor` | All | Compute priority recommendation (`{severity, businessImpact, affectedModule}`) |

---

## 4. Collaboration (Comments, Attachments & Timeline)

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `GET` | `/api/issues/<id>/comments` | All | List comments on issue |
| `POST` | `/api/issues/<id>/comments` | All | Post sanitized comment (`{content}`) |
| `PUT` | `/api/comments/<id>` | Author, Admin | Edit comment |
| `DELETE` | `/api/comments/<id>` | Author, Admin | Delete comment |
| `GET` | `/api/issues/<id>/attachments` | All | List attachments |
| `POST` | `/api/issues/<id>/attachments` | All | Upload attachment (`multipart/form-data`, max 25MB, safe extension allowlist) |
| `GET` | `/api/attachments/<id>/download` | All | Download attachment (`Authorization` header or `?token=`) |
| `DELETE` | `/api/attachments/<id>` | Uploader, Admin, PM | Delete attachment |
| `GET` | `/api/issues/<id>/activities` | All | Chronological audit timeline |

---

## 5. Projects, Sprints, Users & Workflow States

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `GET` / `POST` | `/api/projects` | All (GET) / Admin, PM (POST) | List or create projects (`{name, description, kloc}`) |
| `PUT` / `DELETE` | `/api/projects/<id>` | Admin, PM | Update or delete project |
| `GET` / `POST` | `/api/sprints` | All (GET) / Admin, PM (POST) | List or create sprints |
| `GET` | `/api/sprints/<id>/board` | All | Kanban board grouped by stage |
| `POST` | `/api/sprints/<id>/assign-issue` | Admin, PM | Assign issue to sprint |
| `POST` | `/api/sprints/<id>/remove-issue` | Admin, PM | Return issue to backlog |
| `GET` | `/api/backlog` | All | List unassigned backlog issues |
| `GET` | `/api/users/assignees` | All | Minimal user directory `{id, name, role}` for dropdowns |
| `GET` | `/api/users` | Admin, PM | List user accounts (supports `page`, `limit`, `search`, `paginated=1`) |
| `POST` / `PUT` / `DELETE` | `/api/users` | Admin | Create, update, or delete user accounts |
| `GET` / `POST` / `DELETE` | `/api/workflow-states` | All (GET) / Admin (POST, DELETE) | Manage recognized workflow states |

---

## 6. GitHub Integration, ML Estimator & Health

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| `GET` / `POST` | `/api/github/config` | Admin, PM | Retrieve (masked) or save GitHub repo config |
| `POST` | `/api/github/test-connection` | Admin, PM | Perform real GitHub REST API check against configured repo & PAT |
| `GET` | `/api/github/repo` | All | Fetch live repository metadata (name, owner, visibility, defaultBranch, openIssuesCount) |
| `GET` | `/api/github/branches` | All | Fetch repository branches from GitHub REST API |
| `GET` | `/api/github/commits` | All | Fetch recent repo commits with `BUG-XXX` key matching |
| `GET` | `/api/github/pulls` | All | Fetch repository pull requests from GitHub REST API |
| `GET` | `/api/github/repo-issues` | All | Fetch repository GitHub issues (excluding PRs) |
| `POST` | `/api/github/sync` | Admin, PM, Dev | Sync live commits, link `fixes #BUG-001` references to BugFlow issues, and log `GitHubSyncEvent` |
| `POST` | `/api/github/webhook` | HMAC-SHA256 | Process GitHub `ping`/`push` events with `X-Hub-Signature-256` & `X-GitHub-Delivery` idempotency |
| `GET` | `/api/github/sync-history` | All | Retrieve webhook sync audit log |
| `GET` | `/api/ml/status` | Public | ML training status |
| `GET` | `/api/ml/metrics` / `/api/ml/analytics` | All | Held-out test metrics & historical Apache JIRA analytics |
| `POST` | `/api/ml/predict` | All | Estimate resolution days and recommended priority |
| `GET` | `/api/health` / `/api/health/database` | Public | API and live PostgreSQL health checks |
