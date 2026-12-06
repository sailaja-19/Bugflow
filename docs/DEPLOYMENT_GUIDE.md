# BugFlow Deployment & Setup Documentation

## 1. Prerequisites
- **Python:** 3.11+ (tested on Python 3.13)
- **Node.js:** 20+ & npm
- **Database:** PostgreSQL 16 (or portable PostgreSQL included in `tools/pgsql/`)

---

## 2. Environment Configuration

Copy `backend/.env.example` to `backend/.env` and configure your credentials:

```env
FLASK_ENV=production
FLASK_DEBUG=False
PORT=5000
SECRET_KEY=<generate-strong-64-char-random-secret>
JWT_EXPIRY_HOURS=24
SESSION_COOKIE_SECURE=True
CORS_ORIGINS=https://your-frontend-domain.com

DATABASE_URL=postgresql+psycopg://<db_user>:<db_password>@<db_host>:5432/bugflow_db
DB_HOST=localhost
DB_PORT=5432
DB_NAME=bugflow_db
DB_USER=postgres
DB_PASSWORD=<your_db_password>

ADMIN_EMAIL=admin@bugflow.com
ADMIN_PASSWORD=<your_strong_admin_password>

# GitHub Integration (token stored strictly in backend/.env; never commit real PATs)
GITHUB_OWNER=<your-github-owner>
GITHUB_REPO=<your-github-repo>
GITHUB_API_URL=https://api.github.com
GITHUB_TOKEN=<your-github-pat-with-repo-read-permissions>
GITHUB_WEBHOOK_SECRET=<your-hmac-sha256-webhook-secret>
```

> **Security Note:** Never commit `.env` files, Personal Access Tokens, or `SECRET_KEY` values to source control.

---

## 3. Local Development Setup

### Backend
```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe database\migrate_ms3.py
python run.py
```
`run.py` automatically verifies/starts PostgreSQL on port `5432`, ensures tables and seed data exist, and serves the Flask API at `http://127.0.0.1:5000`.

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
Vite serves the React UI at `http://localhost:5174` (or `5173`) and proxies `/api/*` requests to `http://127.0.0.1:5000`.

---

## 4. Production Deployment

### Option A: Production WSGI (`waitress`) + Built Static Frontend
```powershell
cd frontend
npm run build

cd ..\backend
.\.venv\Scripts\python.exe wsgi.py
```
Serve `frontend/dist` behind Nginx / Caddy / Reverse Proxy and forward `/api/*` to Waitress on port `5000`.

### Option B: Docker & Docker Compose
Set required secrets in your environment or a local `.env` file at the repo root (replacing placeholders), then run:
```bash
docker compose up --build -d
```
This launches:
- `bugflow-postgres` (PostgreSQL 16 with persistent volume `bugflow_pg_data` and healthcheck)
- `bugflow-api` (Multi-stage build containing built React bundle + Python Waitress production server on port `5000`)

---

## 5. GitHub Integration & Webhook Setup
1. Create a GitHub Personal Access Token (`Metadata: Read`, `Contents: Read`, `Issues: Read`, `Pull requests: Read` for fine-grained PATs, or `repo` scope).
2. Add `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_API_URL`, `GITHUB_TOKEN`, and `GITHUB_WEBHOOK_SECRET` to `backend/.env` (tokens remain strictly in `backend/.env`, never in frontend code or git).
3. Click **Test Connection** — BugFlow verifies real repository access via `GET https://api.github.com/repos/{owner}/{repo}`.
4. Use **Sync Commits** (or configure GitHub Webhook **Settings → Webhooks → Add webhook**) to synchronize commits & issue keys:
   - **Payload URL:** `https://<your-public-domain>/api/github/webhook`
   - **Content type:** `application/json`
   - **Secret:** Same value as `GITHUB_WEBHOOK_SECRET`
   - **Event:** `Just the push event`

---

## 6. Troubleshooting

| Symptom | Cause | Resolution |
|---|---|---|
| `ConnectionTimeout` on port `5432` | PostgreSQL service not running | Run `cd backend && python run.py` (auto-starts portable PostgreSQL) or start system PostgreSQL service |
| `GitHub Test Connection Failed (401/404/403)` | Missing/invalid `GITHUB_TOKEN` or missing permissions | Update `GITHUB_OWNER`, `GITHUB_REPO`, and valid `GITHUB_TOKEN` in `backend/.env` |
| `Auto-Sync Status` shows `INACTIVE` | Repository unverified or `GITHUB_WEBHOOK_SECRET` missing | Save webhook secret and verify **Test Connection** passes |
| `401 Session expired` in UI | JWT token expired or `SECRET_KEY` rotated | Sign in again at `/login` |
