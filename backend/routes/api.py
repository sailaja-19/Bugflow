import os
import re
import hmac
import json
import hashlib
import datetime
import time
import urllib.request
import urllib.error
from flask import Blueprint, request, jsonify, current_app, send_from_directory, g, make_response
from werkzeug.utils import secure_filename
from sqlalchemy import func, text
from sqlalchemy.orm import joinedload, selectinload

from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.workflow_state import WorkflowState
from models.sprint import Sprint
from models.comment import Comment
from models.attachment import Attachment
from models.activity import IssueActivity
from models.github import GitHubConfig, GitHubCommit, GitHubSyncEvent
from utils.decorators import api_auth_required, api_role_required, resolve_api_auth

api_bp = Blueprint('api', __name__, url_prefix='/api')

LEGACY_DEMO_GITHUB_TOKEN = 'ghp_demoTokenBugFlowMilestone3SecureKey1234'
LEGACY_DEMO_WEBHOOK_SECRET = 'bf_whsec_9876543210abcdef'
EMAIL_REGEX = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
SCRIPT_TAG_RE = re.compile(r'<\s*script[^>]*>.*?<\s*/\s*script\s*>', re.IGNORECASE | re.DOTALL)
EVENT_HANDLER_RE = re.compile(r'\bon\w+\s*=\s*["\']?[^"\'>\s]+', re.IGNORECASE)
HTML_TAG_RE = re.compile(r'<[^>]+>')


def sanitize_text(value, max_len=None, allow_newlines=True):
    """Strip unsafe script/event payloads and HTML tags from user input."""
    if value is None:
        return ''
    text_val = str(value).replace('\x00', '')
    text_val = SCRIPT_TAG_RE.sub('', text_val)
    text_val = EVENT_HANDLER_RE.sub('', text_val)
    text_val = re.sub(r'javascript\s*:', '', text_val, flags=re.IGNORECASE)
    text_val = HTML_TAG_RE.sub('', text_val)
    if not allow_newlines:
        text_val = ' '.join(text_val.split())
    else:
        text_val = text_val.strip()
    if max_len and len(text_val) > max_len:
        text_val = text_val[:max_len]
    return text_val


def get_upload_folder():
    upload_folder = os.path.join(current_app.root_path, 'uploads')
    os.makedirs(upload_folder, exist_ok=True)
    return upload_folder


def generate_token(user):
    import jwt
    secret = current_app.config.get('SECRET_KEY', 'default-bugflow-secret-key')
    expiry_hours = int(current_app.config.get('JWT_EXPIRY_HOURS', 24))
    now = datetime.datetime.now(datetime.timezone.utc)
    payload = {
        'sub': str(user.id),
        'email': user.email,
        'role': user.role,
        'exp': now + datetime.timedelta(hours=expiry_hours),
        'iat': now,
    }
    return jwt.encode(payload, secret, algorithm='HS256')


def get_auth_user():
    if hasattr(g, 'api_user') and g.api_user is not None:
        return g.api_user
    user, _, _ = resolve_api_auth()
    return user


def log_activity(issue_id, activity_type, old_val=None, new_val=None, details=None):
    user = get_auth_user()
    user_id = user.id if user else None
    activity = IssueActivity(
        issue_id=issue_id,
        user_id=user_id,
        activity_type=activity_type,
        old_value=str(old_val) if old_val is not None else None,
        new_value=str(new_val) if new_val is not None else None,
        details=details,
    )
    db.session.add(activity)


def _issue_eager_query():
    return Issue.query.options(
        joinedload(Issue.project),
        joinedload(Issue.sprint),
        joinedload(Issue.assignee),
        joinedload(Issue.reporter),
        selectinload(Issue.comments),
        selectinload(Issue.attachments),
        selectinload(Issue.github_commits),
    )


def _validate_developer_assignee(raw_assignee_id):
    """Validate optional developer assignee ID; allows None/blank for unassigned issues."""
    if raw_assignee_id is None:
        return None, None, None
    raw_str = str(raw_assignee_id).strip()
    if not raw_str or raw_str.lower() in ('null', 'undefined', 'none'):
        return None, None, None
    try:
        dev_id = int(raw_str)
    except (ValueError, TypeError):
        return None, jsonify({'message': 'Invalid developer ID'}), 400
    assignee = db.session.get(User, dev_id)
    if not assignee:
        return None, jsonify({'message': 'Selected developer does not exist'}), 404
    if (assignee.role or '').upper() != 'DEVELOPER':
        return None, jsonify({'message': f"User '{assignee.name}' does not have the DEVELOPER role"}), 400
    return assignee, None, None


def _get_github_env():
    owner = (os.environ.get('GITHUB_OWNER') or os.environ.get('GITHUB_REPO_OWNER') or '').strip()
    repo = (os.environ.get('GITHUB_REPO') or os.environ.get('GITHUB_REPO_NAME') or '').strip()
    api_url = os.environ.get('GITHUB_API_URL', 'https://api.github.com').strip().rstrip('/') or 'https://api.github.com'
    token = os.environ.get('GITHUB_TOKEN', '').strip()
    secret = os.environ.get('GITHUB_WEBHOOK_SECRET', '').strip()
    return {
        'owner': owner,
        'repo': repo,
        'api_url': api_url,
        'token': token,
        'secret': secret,
    }


def _effective_github_token(config=None):
    """Return active GitHub PAT without mixing in legacy demo tokens."""
    db_tok = (config.access_token or '').strip() if config else ''
    if db_tok and db_tok != LEGACY_DEMO_GITHUB_TOKEN:
        return db_tok
    env_tok = os.environ.get('GITHUB_TOKEN', '').strip()
    if env_tok and env_tok != LEGACY_DEMO_GITHUB_TOKEN:
        return env_tok
    return ''


def _effective_github_secret(config=None):
    db_sec = (config.webhook_secret or '').strip() if config else ''
    if db_sec and db_sec != LEGACY_DEMO_WEBHOOK_SECRET:
        return db_sec
    return os.environ.get('GITHUB_WEBHOOK_SECRET', '').strip()


def _resolve_github_config_with_env():
    """Load GitHubConfig and align repo identity with .env without storing env PAT in PostgreSQL."""
    env_cfg = _get_github_env()
    env_owner = env_cfg['owner']
    env_name = env_cfg['repo']
    env_secret = env_cfg['secret']

    config = GitHubConfig.query.first()
    changed = False
    if not config:
        config = GitHubConfig(
            repo_owner=env_owner,
            repo_name=env_name,
            repo_url=f"https://github.com/{env_owner}/{env_name}" if (env_owner and env_name) else '',
            access_token='',
            webhook_secret=env_secret,
            auto_sync_enabled=True,
            sync_rule='RESOLVE_ON_FIX',
            is_connected=False,
        )
        db.session.add(config)
        db.session.commit()
        return config

    # Scrub legacy hardcoded demo token/secret so we never fake authentication
    if config.access_token == LEGACY_DEMO_GITHUB_TOKEN:
        config.access_token = ''
        config.is_connected = False
        changed = True
    if config.webhook_secret == LEGACY_DEMO_WEBHOOK_SECRET and not env_secret:
        config.webhook_secret = ''
        changed = True

    if env_owner and config.repo_owner in ('', 'bugflow', 'bugflow-org'):
        config.repo_owner = env_owner
        changed = True
    if env_name and config.repo_name in ('', 'bugflow-platform'):
        config.repo_name = env_name
        changed = True
    if env_secret and not config.webhook_secret:
        config.webhook_secret = env_secret
        changed = True

    if config.repo_owner and config.repo_name:
        expected_url = f"https://github.com/{config.repo_owner}/{config.repo_name}"
        if not config.repo_url or 'bugflow-org/bugflow-platform' in (config.repo_url or ''):
            config.repo_url = expected_url
            changed = True

    if changed:
        db.session.commit()
    return config


def _github_api_request(config, endpoint_suffix='', timeout=8):
    """Execute an authenticated GitHub REST API GET request; never expose token in logs or errors."""
    if not config or not config.repo_owner or not config.repo_name:
        return False, 400, None, 'Repository owner and name are not configured.', 'Configure GITHUB_OWNER and GITHUB_REPO in backend/.env.'

    token = _effective_github_token(config)
    if not token:
        return False, 401, None, (
            'GitHub Personal Access Token (GITHUB_TOKEN) is not configured in backend/.env.'
        ), 'Required fine-grained PAT permissions: Metadata (Read), Contents (Read), Issues (Read), Pull requests (Read).'

    base_url = _get_github_env()['api_url']
    api_url = f"{base_url}/repos/{config.repo_owner}/{config.repo_name}{endpoint_suffix}"
    headers = {
        'User-Agent': 'BugFlow-Issue-Tracker/4.0',
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Authorization': f"Bearer {token}",
    }

    req = urllib.request.Request(api_url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            raw = response.read().decode('utf-8')
            data = json.loads(raw) if raw else {}
            return True, response.status, data, None, None
    except urllib.error.HTTPError as e:
        gh_msg = ''
        accepted_perms = e.headers.get('X-Accepted-GitHub-Permissions', '') if e.headers else ''
        try:
            err_body = json.loads(e.read().decode('utf-8'))
            gh_msg = err_body.get('message', '')
        except Exception:
            pass
        hint = None
        if e.code == 401:
            msg = f"GitHub authentication failed (HTTP 401): {gh_msg or 'Bad or expired Personal Access Token.'}"
            hint = 'Verify GITHUB_TOKEN in backend/.env is valid and not expired.'
        elif e.code == 403:
            msg = f"GitHub authorization denied (HTTP 403): {gh_msg or 'Insufficient PAT permissions or API rate limit exceeded.'}"
            hint = accepted_perms or 'Grant repository read permissions: Metadata (Read), Contents (Read), Issues (Read), Pull requests (Read).'
        elif e.code == 404:
            msg = f"GitHub endpoint/repository '{config.repo_owner}/{config.repo_name}{endpoint_suffix}' not found (HTTP 404)."
            hint = 'Verify repository owner/name and ensure the PAT has access to this repository.'
        else:
            msg = f"GitHub API error (HTTP {e.code}): {gh_msg or e.reason}"
        return False, e.code, None, msg, hint
    except Exception as ex:
        return False, 503, None, f"Unable to reach GitHub API: {str(ex)}", 'Check backend network connectivity to api.github.com.'


def _compute_resolution_hours(issues):
    durations = []
    for iss in issues:
        if iss.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'):
            end_time = iss.resolved_at or iss.updated_at
            if end_time and iss.created_at:
                hrs = (end_time - iss.created_at).total_seconds() / 3600.0
                if hrs >= 0:
                    durations.append(hrs)
    if not durations:
        return 0.0, 0.0
    avg_h = round(sum(durations) / len(durations), 1)
    return avg_h, round(avg_h / 24.0, 1)


def _compute_monthly_trends(issues):
    today = datetime.date.today()
    buckets = []
    bucket_map = {}
    for i in range(5, -1, -1):
        y = today.year
        m = today.month - i
        while m <= 0:
            m += 12
            y -= 1
        label = datetime.date(y, m, 1).strftime('%b %Y')
        key = f"{y:04d}-{m:02d}"
        entry = {'month': label, 'key': key, 'created': 0, 'resolved': 0}
        buckets.append(entry)
        bucket_map[(y, m)] = entry

    for iss in issues:
        if iss.created_at:
            b = bucket_map.get((iss.created_at.year, iss.created_at.month))
            if b:
                b['created'] += 1
        r_date = iss.resolved_at or (iss.updated_at if iss.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed') else None)
        if r_date:
            b = bucket_map.get((r_date.year, r_date.month))
            if b:
                b['resolved'] += 1

    return [
        {
            'month': b['month'],
            'key': b['key'],
            'newIssues': b['created'],
            'reported': b['created'],
            'resolved': b['resolved'],
            'resolvedIssues': b['resolved'],
            'pending': max(0, b['created'] - b['resolved']),
            'pendingIssues': max(0, b['created'] - b['resolved']),
        }
        for b in buckets
    ]


# ==============================================================================
# AUTH ENDPOINTS
# ==============================================================================

@api_bp.route('/auth/login', methods=['POST'])
def api_login():
    try:
        data = request.get_json(silent=True) or {}
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''

        if not email or not password:
            return jsonify({'message': 'Please enter both email and password.'}), 400

        user = User.query.filter_by(email=email).first()
        if not user or not user.check_password(password):
            return jsonify({'message': 'Invalid email or password. Please try again.'}), 401

        token = generate_token(user)
        return jsonify({
            'token': token,
            'expiresIn': int(current_app.config.get('JWT_EXPIRY_HOURS', 24)) * 3600,
            'user': user.to_dict(),
        }), 200
    except Exception as e:
        current_app.logger.error(f"Login error: {e}")
        return jsonify({'message': 'Authentication service error. Please try again.'}), 500


@api_bp.route('/auth/register', methods=['POST'])
def api_register():
    data = request.get_json(silent=True) or {}
    name = sanitize_text(data.get('name', ''), max_len=120, allow_newlines=False)
    email = (data.get('email') or '').strip().lower()
    password = data.get('password', '')
    requested_role = (data.get('role') or 'TESTER').strip().upper()

    if not name or not email or not password:
        return jsonify({'message': 'Name, email, and password are required'}), 400

    if not EMAIL_REGEX.match(email):
        return jsonify({'message': 'Please provide a valid email address'}), 400

    if len(password) < 6:
        return jsonify({'message': 'Password must be at least 6 characters'}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({'message': 'An account with this email already exists'}), 400

    # Prevent privilege escalation via public registration
    role = requested_role if requested_role in ('PROJECT_MANAGER', 'DEVELOPER', 'TESTER') else 'TESTER'

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = generate_token(user)
    return jsonify({
        'token': token,
        'expiresIn': int(current_app.config.get('JWT_EXPIRY_HOURS', 24)) * 3600,
        'user': user.to_dict(),
    }), 201


@api_bp.route('/auth/logout', methods=['POST'])
@api_auth_required
def api_logout():
    try:
        from flask_login import logout_user
        logout_user()
    except Exception:
        pass
    return jsonify({'message': 'Logged out successfully'}), 200


@api_bp.route('/auth/me', methods=['GET'])
@api_auth_required
def api_me():
    return jsonify(g.api_user.to_dict()), 200


@api_bp.route('/auth/profile', methods=['PUT'])
@api_auth_required
def api_update_profile():
    user = g.api_user
    data = request.get_json(silent=True) or {}

    if 'name' in data:
        clean_name = sanitize_text(data.get('name'), max_len=120, allow_newlines=False)
        if not clean_name:
            return jsonify({'message': 'Name cannot be empty'}), 400
        user.name = clean_name

    new_pw = data.get('newPassword') or ''
    if new_pw:
        curr_pw = data.get('currentPassword') or ''
        if not user.check_password(curr_pw):
            return jsonify({'message': 'Current password is incorrect'}), 400
        if len(new_pw) < 6:
            return jsonify({'message': 'New password must be at least 6 characters'}), 400
        user.set_password(new_pw)

    db.session.commit()
    return jsonify({'message': 'Profile updated successfully', 'user': user.to_dict()}), 200


# ==============================================================================
# DASHBOARD & ADVANCED ANALYTICS ENDPOINTS
# ==============================================================================

@api_bp.route('/dashboard/stats', methods=['GET'])
@api_bp.route('/reports/summary', methods=['GET'])
@api_auth_required
def api_dashboard_stats():
    project_id = request.args.get('projectId') or request.args.get('project_id')
    query = Issue.query
    if project_id and str(project_id).upper() != 'ALL':
        try:
            query = query.filter_by(project_id=int(project_id))
        except ValueError:
            return jsonify({'message': 'Invalid projectId parameter'}), 400

    # Single query fetch instead of 15+ separate COUNT/SELECT queries
    all_issues = query.all()
    all_projects = Project.query.options(selectinload(Project.issues)).all()

    total_issues = len(all_issues)
    open_issues = sum(1 for i in all_issues if i.status in ('OPEN', 'Open'))
    in_progress = sum(1 for i in all_issues if i.status in ('IN_PROGRESS', 'In Progress'))
    testing_issues = sum(1 for i in all_issues if i.status in ('TESTING', 'Testing'))
    resolved_issues = sum(1 for i in all_issues if i.status in ('RESOLVED', 'Resolved'))
    closed_issues = sum(1 for i in all_issues if i.status in ('CLOSED', 'Closed'))

    pending_issues = open_issues + in_progress + testing_issues
    resolved_total = resolved_issues + closed_issues

    total_projects = len(all_projects)
    total_users = User.query.count()
    total_sprints = Sprint.query.count()
    active_sprints = Sprint.query.filter_by(status='ACTIVE').count()

    priority_counts = {'CRITICAL': 0, 'HIGH': 0, 'MEDIUM': 0, 'LOW': 0}
    severity_counts = {'CRITICAL': 0, 'HIGH': 0, 'MEDIUM': 0, 'LOW': 0}
    module_counts = {}
    for iss in all_issues:
        p_key = (iss.priority or 'MEDIUM').upper()
        if p_key in priority_counts:
            priority_counts[p_key] += 1
        s_key = (iss.severity or 'MEDIUM').upper()
        if s_key in severity_counts:
            severity_counts[s_key] += 1
        mod = iss.affected_module or 'Core'
        module_counts[mod] = module_counts.get(mod, 0) + 1

    project_counts = {p.name: len(p.issues) for p in all_projects}

    avg_res_hours, avg_res_days = _compute_resolution_hours(all_issues)
    avg_res_text = f"{avg_res_hours} hrs ({avg_res_days} days)"

    defect_density_list = []
    for p in all_projects:
        p_defects = len(p.issues)
        kloc_val = p.kloc
        if kloc_val and kloc_val > 0:
            density = round(p_defects / kloc_val, 2)
            density_status = 'Available'
        else:
            density = None
            density_status = 'Configurable - Size not set'
        defect_density_list.append({
            'projectId': p.id,
            'projectName': p.name,
            'totalIssues': p_defects,
            'kloc': kloc_val,
            'defectDensity': density,
            'status': density_status,
        })

    monthly_trends = _compute_monthly_trends(all_issues)
    bug_fix_rate = round((resolved_total / total_issues * 100), 1) if total_issues > 0 else 0.0

    return jsonify({
        'totalIssues': total_issues,
        'openIssues': open_issues,
        'inProgressIssues': in_progress,
        'testingIssues': testing_issues,
        'resolvedIssues': resolved_issues,
        'closedIssues': closed_issues,
        'pendingIssues': pending_issues,
        'resolvedTotal': resolved_total,
        'bugFixRate': bug_fix_rate,
        'totalProjects': total_projects,
        'projectsCount': total_projects,
        'totalUsers': total_users,
        'totalSprints': total_sprints,
        'activeSprints': active_sprints,
        'issuesByPriority': priority_counts,
        'severityCounts': severity_counts,
        'severityBreakdown': severity_counts,
        'issuesByModule': module_counts,
        'issuesByProject': project_counts,
        'avgResolutionHours': avg_res_hours,
        'avgResolutionDays': avg_res_days,
        'avgResolutionTime': avg_res_text,
        'avgResolutionTimeText': avg_res_text,
        'defectDensityList': defect_density_list,
        'monthlyTrends': monthly_trends,
    }), 200


@api_bp.route('/analytics/quality', methods=['GET'])
@api_auth_required
def api_analytics_quality():
    project_id = request.args.get('projectId') or request.args.get('project_id')
    query = Issue.query
    if project_id and str(project_id).upper() != 'ALL':
        try:
            query = query.filter_by(project_id=int(project_id))
        except ValueError:
            return jsonify({'message': 'Invalid projectId parameter'}), 400

    all_issues = query.all()
    all_projects = Project.query.options(selectinload(Project.issues)).all()

    total = len(all_issues)
    open_c = sum(1 for i in all_issues if i.status in ('OPEN', 'Open'))
    in_prog_c = sum(1 for i in all_issues if i.status in ('IN_PROGRESS', 'In Progress'))
    testing_c = sum(1 for i in all_issues if i.status in ('TESTING', 'Testing'))
    resolved_c = sum(1 for i in all_issues if i.status in ('RESOLVED', 'Resolved'))
    closed_c = sum(1 for i in all_issues if i.status in ('CLOSED', 'Closed'))

    pending_c = open_c + in_prog_c + testing_c
    resolved_total = resolved_c + closed_c
    resolution_rate = round((resolved_total / total * 100), 1) if total > 0 else 0.0

    avg_res_hours, avg_res_days = _compute_resolution_hours(all_issues)

    module_totals = {}
    for iss in all_issues:
        mod = iss.affected_module or 'Core'
        module_totals[mod] = module_totals.get(mod, 0) + 1

    module_analysis = []
    for mod, cnt in sorted(module_totals.items(), key=lambda x: x[1], reverse=True):
        pct = round((cnt / total * 100), 1) if total > 0 else 0.0
        risk = 'HIGH' if pct >= 25 else ('MEDIUM' if pct >= 12 else 'LOW')
        module_analysis.append({
            'module': mod,
            'defects': cnt,
            'percentage': pct,
            'riskLevel': risk,
        })

    project_summaries = []
    for p in all_projects:
        p_issues = p.issues
        p_tot = len(p_issues)
        p_op = sum(1 for i in p_issues if i.status in ('OPEN', 'Open', 'IN_PROGRESS', 'In Progress', 'TESTING', 'Testing'))
        p_res = sum(1 for i in p_issues if i.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'))
        p_rate = round((p_res / p_tot * 100), 1) if p_tot > 0 else 0.0
        p_density = round(p_tot / p.kloc, 2) if (p.kloc and p.kloc > 0) else None
        p_avg_h, _ = _compute_resolution_hours(p_issues)

        project_summaries.append({
            'id': p.id,
            'name': p.name,
            'kloc': p.kloc,
            'totalIssues': p_tot,
            'pendingIssues': p_op,
            'resolvedIssues': p_res,
            'resolutionRate': p_rate,
            'defectDensity': p_density,
            'avgResolutionHours': p_avg_h,
        })

    defect_density = []
    for ps in project_summaries:
        status_label = 'Configurable - Software size not set'
        if ps['defectDensity'] is not None:
            if ps['defectDensity'] <= 1.0:
                status_label = 'Optimal (<= 1.0)'
            elif ps['defectDensity'] <= 3.0:
                status_label = 'Moderate (1.0-3.0)'
            else:
                status_label = 'High Defect Risk (> 3.0)'

        defect_density.append({
            'projectId': ps['id'],
            'projectName': ps['name'],
            'projectKey': ps['name'][:4].upper(),
            'kloc': ps['kloc'],
            'totalIssues': ps['totalIssues'],
            'totalDefects': ps['totalIssues'],
            'defectDensity': ps['defectDensity'],
            'status': status_label,
        })

    monthly_trends = _compute_monthly_trends(all_issues)

    return jsonify({
        'totalIssues': total,
        'openIssues': open_c,
        'inProgressIssues': in_prog_c,
        'testingIssues': testing_c,
        'resolvedIssues': resolved_c,
        'closedIssues': closed_c,
        'pendingIssues': pending_c,
        'resolvedTotal': resolved_total,
        'resolutionRate': resolution_rate,
        'bugFixRate': resolution_rate,
        'avgResolutionHours': avg_res_hours,
        'avgResolutionDays': avg_res_days,
        'avgResolutionTime': f"{avg_res_hours} hrs ({avg_res_days} days)",
        'defectDensity': defect_density,
        'moduleAnalysis': module_analysis,
        'moduleRiskAnalysis': module_analysis,
        'projectSummaries': project_summaries,
        'monthlyTrends': monthly_trends,
    }), 200


@api_bp.route('/analytics/productivity', methods=['GET'])
@api_auth_required
def api_analytics_productivity():
    """Milestone 4 Day 5: Complete PostgreSQL-backed Productivity & Advanced Analytics."""
    project_id = request.args.get('projectId') or request.args.get('project_id')
    issue_query = Issue.query.options(joinedload(Issue.assignee), joinedload(Issue.project))
    sprint_query = Sprint.query.options(selectinload(Sprint.issues), joinedload(Sprint.project))

    if project_id and str(project_id).upper() != 'ALL':
        try:
            pid = int(project_id)
            issue_query = issue_query.filter_by(project_id=pid)
            sprint_query = sprint_query.filter_by(project_id=pid)
        except ValueError:
            return jsonify({'message': 'Invalid projectId parameter'}), 400

    issues = issue_query.all()
    users = User.query.order_by(User.name.asc()).all()
    projects = Project.query.options(selectinload(Project.issues)).order_by(Project.id.asc()).all()
    sprints = sprint_query.order_by(Sprint.created_at.desc()).all()

    total = len(issues)
    open_c = sum(1 for i in issues if i.status in ('OPEN', 'Open'))
    in_prog_c = sum(1 for i in issues if i.status in ('IN_PROGRESS', 'In Progress'))
    testing_c = sum(1 for i in issues if i.status in ('TESTING', 'Testing'))
    resolved_c = sum(1 for i in issues if i.status in ('RESOLVED', 'Resolved'))
    closed_c = sum(1 for i in issues if i.status in ('CLOSED', 'Closed'))
    resolved_total = resolved_c + closed_c
    bug_fix_rate = round((resolved_total / total * 100), 1) if total > 0 else 0.0
    avg_res_hours, avg_res_days = _compute_resolution_hours(issues)

    # Developer / Member statistics
    issues_by_user = {}
    for iss in issues:
        if iss.assigned_to:
            issues_by_user.setdefault(iss.assigned_to, []).append(iss)

    developer_stats = []
    for u in users:
        u_issues = issues_by_user.get(u.id, [])
        if u.role in ('DEVELOPER', 'PROJECT_MANAGER', 'ADMIN') or u_issues:
            u_tot = len(u_issues)
            u_open = sum(1 for i in u_issues if i.status in ('OPEN', 'Open'))
            u_prog = sum(1 for i in u_issues if i.status in ('IN_PROGRESS', 'In Progress'))
            u_test = sum(1 for i in u_issues if i.status in ('TESTING', 'Testing'))
            u_res = sum(1 for i in u_issues if i.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'))
            u_rate = round((u_res / u_tot * 100), 1) if u_tot > 0 else 0.0
            u_avg_h, _ = _compute_resolution_hours(u_issues)
            developer_stats.append({
                'userId': u.id,
                'name': u.name,
                'role': u.role,
                'assignedCount': u_tot,
                'openCount': u_open,
                'inProgressCount': u_prog,
                'testingCount': u_test,
                'resolvedCount': u_res,
                'fixRate': u_rate,
                'avgResolutionHours': u_avg_h,
            })

    # Project statistics
    project_stats = []
    for p in projects:
        p_issues = p.issues
        p_tot = len(p_issues)
        p_open = sum(1 for i in p_issues if i.status in ('OPEN', 'Open'))
        p_prog = sum(1 for i in p_issues if i.status in ('IN_PROGRESS', 'In Progress'))
        p_test = sum(1 for i in p_issues if i.status in ('TESTING', 'Testing'))
        p_res = sum(1 for i in p_issues if i.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'))
        p_rate = round((p_res / p_tot * 100), 1) if p_tot > 0 else 0.0
        p_avg_h, _ = _compute_resolution_hours(p_issues)
        project_stats.append({
            'id': p.id,
            'name': p.name,
            'kloc': p.kloc,
            'totalIssues': p_tot,
            'openIssues': p_open,
            'inProgressIssues': p_prog,
            'testingIssues': p_test,
            'resolvedIssues': p_res,
            'resolutionRate': p_rate,
            'defectDensity': round(p_tot / p.kloc, 2) if (p.kloc and p.kloc > 0) else None,
            'avgResolutionHours': p_avg_h,
        })

    # Sprint progress
    sprint_progress = []
    for s in sprints:
        s_issues = s.issues or []
        s_tot = len(s_issues)
        s_res = sum(1 for i in s_issues if i.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'))
        pts_total = sum((i.story_points or 1) for i in s_issues)
        pts_done = sum((i.story_points or 1) for i in s_issues if i.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'))
        sprint_progress.append({
            'id': s.id,
            'name': s.name,
            'projectName': s.project.name if s.project else 'Project',
            'status': s.status,
            'startDate': s.start_date.isoformat() if s.start_date else None,
            'endDate': s.end_date.isoformat() if s.end_date else None,
            'totalIssues': s_tot,
            'resolvedIssues': s_res,
            'completionPercentage': round((s_res / s_tot * 100), 1) if s_tot > 0 else 0.0,
            'storyPointsTotal': pts_total,
            'storyPointsCompleted': pts_done,
        })

    priority_dist = [
        {'name': lvl, 'count': sum(1 for i in issues if (i.priority or '').upper() == lvl)}
        for lvl in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')
    ]
    severity_dist = [
        {'name': lvl, 'count': sum(1 for i in issues if (i.severity or '').upper() == lvl)}
        for lvl in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')
    ]

    return jsonify({
        'summary': {
            'totalIssues': total,
            'openIssues': open_c,
            'inProgressIssues': in_prog_c,
            'testingIssues': testing_c,
            'resolvedIssues': resolved_c,
            'closedIssues': closed_c,
            'pendingIssues': open_c + in_prog_c + testing_c,
            'resolvedTotal': resolved_total,
            'bugFixRate': bug_fix_rate,
            'avgResolutionHours': avg_res_hours,
            'avgResolutionDays': avg_res_days,
        },
        'developerStats': developer_stats,
        'projectStats': project_stats,
        'sprintProgress': sprint_progress,
        'priorityDistribution': priority_dist,
        'severityDistribution': severity_dist,
        'monthlyTrends': _compute_monthly_trends(issues),
    }), 200


@api_bp.route('/dashboard/recent-issues', methods=['GET'])
@api_auth_required
def api_dashboard_recent_issues():
    issues = _issue_eager_query().order_by(Issue.created_at.desc()).limit(10).all()
    return jsonify([i.to_dict() for i in issues]), 200


@api_bp.route('/notifications', methods=['GET'])
@api_auth_required
def api_get_notifications():
    """Return latest issue activity entries for the Navbar notification center."""
    activities = (
        IssueActivity.query.options(joinedload(IssueActivity.issue), joinedload(IssueActivity.user))
        .order_by(IssueActivity.created_at.desc())
        .limit(12)
        .all()
    )
    items = []
    for act in activities:
        items.append({
            'id': act.id,
            'issueId': act.issue_id,
            'issueKey': act.issue.issue_key if act.issue else f"#{act.issue_id}",
            'issueTitle': act.issue.title if act.issue else 'Issue Activity',
            'activityType': act.activity_type,
            'userName': act.user.name if act.user else 'System',
            'details': act.details or f"{act.activity_type.replace('_', ' ')}",
            'createdAt': act.created_at.isoformat() if act.created_at else None,
        })
    return jsonify(items), 200


# ==============================================================================
# ISSUES ENDPOINTS (Classification, Prioritization, Pagination & Lifecycle)
# ==============================================================================

@api_bp.route('/issues', methods=['GET'])
@api_auth_required
def api_get_issues():
    query = _issue_eager_query()

    status = request.args.get('status')
    if status and status != 'ALL':
        query = query.filter(Issue.status == status.upper())

    severity = request.args.get('severity')
    if severity and severity != 'ALL':
        query = query.filter(Issue.severity == severity.upper())

    priority = request.args.get('priority')
    if priority and priority != 'ALL':
        query = query.filter(Issue.priority == priority.upper())

    project_id = request.args.get('projectId') or request.args.get('project_id')
    if project_id and project_id != 'ALL':
        try:
            query = query.filter(Issue.project_id == int(project_id))
        except ValueError:
            return jsonify({'message': 'Invalid projectId filter'}), 400

    sprint_id = request.args.get('sprintId') or request.args.get('sprint_id')
    if sprint_id and sprint_id != 'ALL':
        if sprint_id == 'BACKLOG':
            query = query.filter(Issue.sprint_id.is_(None))
        else:
            try:
                query = query.filter(Issue.sprint_id == int(sprint_id))
            except ValueError:
                return jsonify({'message': 'Invalid sprintId filter'}), 400

    assigned_to = request.args.get('assignedTo') or request.args.get('assignedToId') or request.args.get('assigned_to')
    if assigned_to and assigned_to != 'ALL':
        try:
            query = query.filter(Issue.assigned_to == int(assigned_to))
        except ValueError:
            return jsonify({'message': 'Invalid assignedTo filter'}), 400

    module = request.args.get('affectedModule') or request.args.get('module')
    if module and module != 'ALL':
        query = query.filter(Issue.affected_module == module)

    search = (request.args.get('search') or '').strip()
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (Issue.title.ilike(search_pattern)) |
            (Issue.issue_key.ilike(search_pattern)) |
            (Issue.description.ilike(search_pattern)) |
            (Issue.affected_module.ilike(search_pattern))
        )

    ordered = query.order_by(Issue.created_at.desc(), Issue.id.desc())

    # Optional pagination while preserving array response compatibility
    page_param = request.args.get('page')
    limit_param = request.args.get('limit') or request.args.get('per_page')
    paginated_flag = request.args.get('paginated') in ('1', 'true', 'True')

    if page_param or limit_param or paginated_flag:
        try:
            page = max(1, int(page_param or 1))
            limit = min(200, max(1, int(limit_param or 20)))
        except ValueError:
            return jsonify({'message': 'Invalid pagination parameters'}), 400

        total = ordered.count()
        total_pages = max(1, (total + limit - 1) // limit)
        issues = ordered.offset((page - 1) * limit).limit(limit).all()
        items = [i.to_dict() for i in issues]

        if paginated_flag:
            resp = make_response(jsonify({
                'items': items,
                'total': total,
                'page': page,
                'limit': limit,
                'totalPages': total_pages,
            }), 200)
        else:
            resp = make_response(jsonify(items), 200)

        resp.headers['X-Total-Count'] = str(total)
        resp.headers['X-Page'] = str(page)
        resp.headers['X-Limit'] = str(limit)
        resp.headers['X-Total-Pages'] = str(total_pages)
        return resp

    issues = ordered.all()
    resp = make_response(jsonify([i.to_dict() for i in issues]), 200)
    resp.headers['X-Total-Count'] = str(len(issues))
    return resp


@api_bp.route('/issues/<int:issue_id>', methods=['GET'])
@api_auth_required
def api_get_issue(issue_id):
    issue = _issue_eager_query().filter(Issue.id == issue_id).first()
    if not issue:
        return jsonify({'message': f'Issue with ID {issue_id} not found'}), 404
    res = issue.to_dict()
    res['githubCommits'] = [c.to_dict() for c in issue.github_commits]
    return jsonify(res), 200


@api_bp.route('/issues/key/<string:issue_key>', methods=['GET'])
@api_auth_required
def api_get_issue_by_key(issue_key):
    issue = _issue_eager_query().filter(Issue.issue_key == issue_key).first()
    if not issue:
        return jsonify({'message': f'Issue with key {issue_key} not found'}), 404
    return jsonify(issue.to_dict()), 200


@api_bp.route('/issues', methods=['POST'])
@api_auth_required
def api_create_issue():
    data = request.get_json(silent=True) or {}
    title = sanitize_text(data.get('title', ''), max_len=250, allow_newlines=False)
    if not title:
        return jsonify({'message': 'Title is required'}), 400

    project_id = data.get('projectId') or data.get('project_id')
    if not project_id:
        return jsonify({'message': 'Project ID is required'}), 400
    try:
        project_id_int = int(project_id)
    except (ValueError, TypeError):
        return jsonify({'message': 'Invalid Project ID'}), 400
    if not db.session.get(Project, project_id_int):
        return jsonify({'message': 'Referenced project not found'}), 404

    issue_type = (data.get('issueType') or data.get('issue_type') or 'BUG').upper()
    if issue_type not in ('BUG', 'FEATURE_REQUEST', 'ENHANCEMENT', 'TASK', 'SUPPORT_TICKET', 'TECHNICAL_DEBT'):
        issue_type = 'BUG'

    prefix = 'FEAT' if issue_type in ('FEATURE_REQUEST', 'FEATURE') else 'BUG'
    issue_key = Issue.generate_next_key(prefix=prefix)

    current_auth = get_auth_user()
    created_by_id = current_auth.id if current_auth else None

    assigned_raw = data.get('assignedToId') if 'assignedToId' in data else (data.get('assignedTo') if 'assignedTo' in data else data.get('assigned_to'))
    assignee_user, err_resp, err_code = _validate_developer_assignee(assigned_raw)
    if err_resp is not None:
        return err_resp, err_code
    if assignee_user and current_auth and current_auth.role not in ('ADMIN', 'PROJECT_MANAGER'):
        return jsonify({'message': 'Only Admin or Project Manager can assign a developer when creating an issue'}), 403
    assigned_to_id = assignee_user.id if assignee_user else None

    sprint_id = data.get('sprintId') or data.get('sprint_id')
    if sprint_id:
        try:
            sprint_id = int(sprint_id)
        except (ValueError, TypeError):
            return jsonify({'message': 'Invalid sprint ID'}), 400

    severity = (data.get('severity') or 'HIGH').upper()
    if severity not in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW'):
        severity = 'HIGH'
    priority = (data.get('priority') or 'HIGH').upper()
    if priority not in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW'):
        priority = 'HIGH'
    status_val = (data.get('status') or 'OPEN').upper()
    if status_val not in ('OPEN', 'IN_PROGRESS', 'TESTING', 'RESOLVED', 'CLOSED'):
        status_val = 'OPEN'

    affected_module = sanitize_text(
        data.get('affectedModule') or data.get('affected_module') or 'Core',
        max_len=100,
        allow_newlines=False,
    ) or 'Core'

    try:
        story_points = min(100, max(1, int(data.get('storyPoints') or data.get('story_points') or 1)))
    except (ValueError, TypeError):
        story_points = 1

    issue = Issue(
        issue_key=issue_key,
        title=title,
        description=sanitize_text(data.get('description', ''), max_len=5000),
        issue_type=issue_type,
        severity=severity,
        priority=priority,
        status=status_val,
        affected_module=affected_module,
        project_id=project_id_int,
        sprint_id=sprint_id,
        created_by=created_by_id,
        assigned_to=assigned_to_id,
        story_points=story_points,
        resolution_notes=sanitize_text(data.get('resolutionNotes') or data.get('resolution_notes') or '', max_len=2000) or None,
    )
    db.session.add(issue)
    db.session.commit()

    log_activity(
        issue_id=issue.id,
        activity_type='CREATED',
        new_val=issue.status,
        details=f"Issue {issue.issue_key} created with type '{issue.display_type}', severity '{issue.severity}', priority '{issue.priority}', module '{issue.affected_module}'",
    )
    if assignee_user:
        log_activity(
            issue_id=issue.id,
            activity_type='ASSIGNMENT',
            old_val='Unassigned',
            new_val=assignee_user.name,
            details=f"Assigned to developer {assignee_user.name}",
        )
    db.session.commit()

    fresh_issue = _issue_eager_query().filter(Issue.id == issue.id).first() or issue
    return jsonify(fresh_issue.to_dict()), 201


@api_bp.route('/issues/<int:issue_id>', methods=['PUT'])
@api_auth_required
def api_update_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    user = g.api_user
    if user.role == 'TESTER' and issue.created_by != user.id:
        return jsonify({'message': 'Testers can only edit issues they reported'}), 403

    data = request.get_json(silent=True) or {}

    new_status = data.get('status')
    if new_status and new_status.upper() != issue.status:
        new_status = new_status.upper()
        if not Issue.is_valid_transition(issue.status, new_status):
            allowed = Issue.get_allowed_transitions(issue.status)
            return jsonify({
                'message': f"Invalid workflow transition from '{issue.status}' to '{new_status}'. Permitted transitions: {allowed}",
                'currentStatus': issue.status,
                'attemptedStatus': new_status,
                'allowedTransitions': allowed,
            }), 400

        old_status = issue.status
        issue.status = new_status
        if new_status in ('RESOLVED', 'CLOSED'):
            if not issue.resolved_at:
                issue.resolved_at = datetime.datetime.now()
        else:
            issue.resolved_at = None
        log_activity(
            issue_id=issue.id,
            activity_type='STATUS_CHANGE',
            old_val=old_status,
            new_val=new_status,
            details=f"Workflow transitioned from {old_status} to {new_status}",
        )

    if 'title' in data:
        clean_title = sanitize_text(data['title'], max_len=250, allow_newlines=False)
        if not clean_title:
            return jsonify({'message': 'Title cannot be empty'}), 400
        issue.title = clean_title
    if 'description' in data:
        issue.description = sanitize_text(data['description'], max_len=5000)
    if 'issueType' in data or 'issue_type' in data:
        issue.issue_type = (data.get('issueType') or data.get('issue_type')).upper()
    if 'severity' in data:
        issue.severity = data['severity'].upper()
    if 'priority' in data:
        issue.priority = data['priority'].upper()
    if 'affectedModule' in data or 'affected_module' in data:
        issue.affected_module = sanitize_text(
            data.get('affectedModule') or data.get('affected_module') or 'Core',
            max_len=100,
            allow_newlines=False,
        ) or 'Core'
    if 'resolutionNotes' in data or 'resolution_notes' in data:
        issue.resolution_notes = sanitize_text(
            data.get('resolutionNotes') or data.get('resolution_notes') or '',
            max_len=2000,
        )
    if 'storyPoints' in data or 'story_points' in data:
        try:
            issue.story_points = min(100, max(1, int(data.get('storyPoints') or data.get('story_points'))))
        except (ValueError, TypeError):
            pass

    if 'projectId' in data or 'project_id' in data:
        p_id = data.get('projectId') or data.get('project_id')
        if p_id:
            issue.project_id = int(p_id)

    if 'sprintId' in data or 'sprint_id' in data:
        s_id = data.get('sprintId') or data.get('sprint_id')
        old_sprint_id = issue.sprint_id
        new_sprint_id = int(s_id) if s_id else None
        issue.sprint_id = new_sprint_id
        if old_sprint_id != new_sprint_id:
            target_sprint = db.session.get(Sprint, new_sprint_id) if new_sprint_id else None
            log_activity(
                issue_id=issue.id,
                activity_type='SPRINT_ASSIGNED',
                old_val=old_sprint_id,
                new_val=new_sprint_id,
                details=f"Sprint assignment changed to {target_sprint.name if target_sprint else 'Backlog'}",
            )

    if 'assignedToId' in data or 'assignedTo' in data or 'assigned_to' in data:
        a_raw = data.get('assignedToId') if 'assignedToId' in data else (data.get('assignedTo') if 'assignedTo' in data else data.get('assigned_to'))
        new_assignee, err_resp, err_code = _validate_developer_assignee(a_raw)
        if err_resp is not None:
            return err_resp, err_code
        new_assignee_id = new_assignee.id if new_assignee else None
        if new_assignee_id != issue.assigned_to:
            if user.role not in ('ADMIN', 'PROJECT_MANAGER'):
                return jsonify({'message': 'Only Admin or Project Manager can change developer assignment'}), 403
            old_name = issue.assignee.name if issue.assignee else 'Unassigned'
            issue.assigned_to = new_assignee_id
            new_name = new_assignee.name if new_assignee else 'Unassigned'
            log_activity(
                issue_id=issue.id,
                activity_type='ASSIGNMENT',
                old_val=old_name,
                new_val=new_name,
                details=f"Assigned to {new_name}",
            )

    db.session.commit()
    fresh_issue = _issue_eager_query().filter(Issue.id == issue.id).first() or issue
    return jsonify(fresh_issue.to_dict()), 200


@api_bp.route('/issues/<int:issue_id>', methods=['DELETE'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_delete_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    db.session.delete(issue)
    db.session.commit()
    return jsonify({'message': f'Issue {issue.issue_key} deleted successfully'}), 200


@api_bp.route('/issues/<int:issue_id>/status', methods=['PUT', 'PATCH'])
@api_auth_required
def api_update_issue_status(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get('status') or '').strip().upper()
    if not new_status:
        return jsonify({'message': 'Status is required'}), 400

    notes = sanitize_text(data.get('resolutionNotes') or data.get('resolution_notes') or data.get('notes') or '', max_len=2000)

    if not Issue.is_valid_transition(issue.status, new_status):
        if data.get('autoTransition') or data.get('auto_transition') or data.get('force'):
            path = Issue.find_transition_path(issue.status, new_status)
            if path:
                for step in path:
                    old_st = issue.status
                    issue.status = step
                    if step in ('RESOLVED', 'CLOSED'):
                        if not issue.resolved_at:
                            issue.resolved_at = datetime.datetime.now()
                    else:
                        issue.resolved_at = None
                    log_activity(
                        issue_id=issue.id,
                        activity_type='STATUS_CHANGE',
                        old_val=old_st,
                        new_val=step,
                        details=notes or f"Status changed from {old_st} to {step}",
                    )
                if notes:
                    issue.resolution_notes = notes
                db.session.commit()
                return jsonify(issue.to_dict()), 200
        allowed = Issue.get_allowed_transitions(issue.status)
        return jsonify({
            'message': f"Invalid workflow transition from '{issue.status}' to '{new_status}'. Allowed transitions: {allowed}",
            'currentStatus': issue.status,
            'attemptedStatus': new_status,
            'allowedTransitions': allowed,
        }), 400

    old_status = issue.status
    issue.status = new_status
    if new_status in ('RESOLVED', 'CLOSED'):
        if not issue.resolved_at:
            issue.resolved_at = datetime.datetime.now()
    else:
        issue.resolved_at = None

    if notes:
        issue.resolution_notes = notes

    log_activity(
        issue_id=issue.id,
        activity_type='STATUS_CHANGE',
        old_val=old_status,
        new_val=new_status,
        details=issue.resolution_notes or f"Status changed from {old_status} to {new_status}",
    )

    db.session.commit()
    return jsonify(issue.to_dict()), 200


@api_bp.route('/issues/<int:issue_id>/assign', methods=['PUT', 'PATCH'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_assign_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'developerId' in data:
        raw_dev_id = data.get('developerId')
    elif 'assignedToId' in data:
        raw_dev_id = data.get('assignedToId')
    elif 'assignedTo' in data:
        raw_dev_id = data.get('assignedTo')
    else:
        raw_dev_id = data.get('assigned_to')

    new_assignee, err_resp, err_code = _validate_developer_assignee(raw_dev_id)
    if err_resp is not None:
        return err_resp, err_code

    new_assignee_id = new_assignee.id if new_assignee else None
    old_name = issue.assignee.name if issue.assignee else 'Unassigned'
    issue.assigned_to = new_assignee_id
    new_name = new_assignee.name if new_assignee else 'Unassigned'

    log_activity(
        issue_id=issue.id,
        activity_type='ASSIGNMENT',
        old_val=old_name,
        new_val=new_name,
        details=f"Assigned to {new_name}",
    )

    db.session.commit()
    fresh_issue = _issue_eager_query().filter(Issue.id == issue.id).first() or issue
    return jsonify(fresh_issue.to_dict()), 200


# ==============================================================================
# PRIORITY ADVISOR
# ==============================================================================

@api_bp.route('/issues/priority-advisor', methods=['POST'])
@api_auth_required
def api_priority_advisor():
    data = request.get_json(silent=True) or {}
    severity = (data.get('severity') or 'HIGH').upper()
    impact = (data.get('businessImpact') or data.get('impact') or 'MEDIUM').upper()
    module = sanitize_text(data.get('affectedModule') or data.get('module') or 'Core', max_len=100, allow_newlines=False)

    recommended_priority, score = Issue.calculate_priority_score(severity, impact)
    reasoning = (
        f"Based on Severity '{severity}' and Business Impact '{impact}' for module '{module}', "
        f"calculated priority score is {score}/80, recommending '{recommended_priority}' priority."
    )

    return jsonify({
        'severity': severity,
        'businessImpact': impact,
        'affectedModule': module,
        'score': score,
        'recommendedPriority': recommended_priority,
        'reasoning': reasoning,
    }), 200


# ==============================================================================
# COLLABORATION MODULE: COMMENTS
# ==============================================================================

@api_bp.route('/issues/<int:issue_id>/comments', methods=['GET'])
@api_auth_required
def api_get_comments(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    comments = (
        Comment.query.options(joinedload(Comment.author))
        .filter_by(issue_id=issue_id)
        .order_by(Comment.created_at.asc())
        .all()
    )
    return jsonify([c.to_dict() for c in comments]), 200


@api_bp.route('/issues/<int:issue_id>/comments', methods=['POST'])
@api_auth_required
def api_add_comment(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    content = sanitize_text(data.get('content') or '', max_len=3000)
    if not content:
        return jsonify({'message': 'Comment content cannot be empty'}), 400

    user = get_auth_user()
    comment = Comment(issue_id=issue_id, user_id=user.id if user else None, content=content)
    db.session.add(comment)
    db.session.commit()

    log_activity(
        issue_id=issue_id,
        activity_type='COMMENT_ADDED',
        details=f"Added a comment: {content[:80]}..." if len(content) > 80 else f"Added a comment: {content}",
    )
    db.session.commit()

    return jsonify(comment.to_dict()), 201


@api_bp.route('/comments/<int:comment_id>', methods=['PUT'])
@api_auth_required
def api_update_comment(comment_id):
    comment = db.session.get(Comment, comment_id)
    if not comment:
        return jsonify({'message': 'Comment not found'}), 404

    user = g.api_user
    if comment.user_id != user.id and user.role != 'ADMIN':
        return jsonify({'message': 'You are not authorized to edit this comment'}), 403

    data = request.get_json(silent=True) or {}
    content = sanitize_text(data.get('content') or '', max_len=3000)
    if not content:
        return jsonify({'message': 'Comment content cannot be empty'}), 400

    comment.content = content
    db.session.commit()
    return jsonify(comment.to_dict()), 200


@api_bp.route('/comments/<int:comment_id>', methods=['DELETE'])
@api_auth_required
def api_delete_comment(comment_id):
    comment = db.session.get(Comment, comment_id)
    if not comment:
        return jsonify({'message': 'Comment not found'}), 404

    user = g.api_user
    if comment.user_id != user.id and user.role != 'ADMIN':
        return jsonify({'message': 'You are not authorized to delete this comment'}), 403

    db.session.delete(comment)
    db.session.commit()
    return jsonify({'message': 'Comment deleted successfully'}), 200


# ==============================================================================
# COLLABORATION MODULE: ATTACHMENTS
# ==============================================================================

@api_bp.route('/issues/<int:issue_id>/attachments', methods=['GET'])
@api_auth_required
def api_get_attachments(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    attachments = Attachment.query.filter_by(issue_id=issue_id).order_by(Attachment.uploaded_at.desc()).all()
    return jsonify([a.to_dict() for a in attachments]), 200


@api_bp.route('/issues/<int:issue_id>/attachments', methods=['POST'])
@api_auth_required
def api_upload_attachment(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    if 'file' not in request.files:
        return jsonify({'message': 'No file part in the request'}), 400

    file = request.files['file']
    if not file or file.filename == '':
        return jsonify({'message': 'No selected file'}), 400

    original_filename = os.path.basename(file.filename)
    ext = original_filename.rsplit('.', 1)[1].lower() if '.' in original_filename else ''
    allowed_extensions = {'png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf', 'doc', 'docx', 'txt', 'csv', 'xlsx', 'xls', 'zip', 'log'}
    if ext not in allowed_extensions:
        return jsonify({'message': f"File type '.{ext}' is not allowed. Supported types: images, PDFs, docs, text, logs, zip"}), 400

    clean_name = secure_filename(original_filename) or f"upload_{int(datetime.datetime.now().timestamp())}"
    unique_filename = f"{issue.issue_key}_{int(datetime.datetime.now().timestamp())}_{clean_name}"

    upload_dir = get_upload_folder()
    file_path = os.path.realpath(os.path.join(upload_dir, unique_filename))
    if not file_path.startswith(os.path.realpath(upload_dir) + os.sep):
        return jsonify({'message': 'Invalid file path'}), 400

    file.save(file_path)

    file_size = os.path.getsize(file_path)
    if file_size > 25 * 1024 * 1024:
        try:
            os.remove(file_path)
        except Exception:
            pass
        return jsonify({'message': 'File size exceeds maximum allowed limit of 25MB'}), 400

    user = get_auth_user()
    attachment = Attachment(
        issue_id=issue_id,
        filename=unique_filename,
        original_filename=clean_name,
        file_path=file_path,
        file_size=file_size,
        content_type=file.content_type,
        uploaded_by=user.id if user else None,
    )
    db.session.add(attachment)
    db.session.commit()

    log_activity(
        issue_id=issue_id,
        activity_type='ATTACHMENT_ADDED',
        details=f"Uploaded attachment '{clean_name}' ({file_size} bytes)",
    )
    db.session.commit()

    return jsonify(attachment.to_dict()), 201


@api_bp.route('/attachments/<int:attachment_id>/download', methods=['GET'])
@api_auth_required
def api_download_attachment(attachment_id):
    attachment = db.session.get(Attachment, attachment_id)
    if not attachment:
        return jsonify({'message': 'Attachment not found'}), 404

    upload_dir = os.path.realpath(get_upload_folder())
    safe_filename = os.path.basename(attachment.filename)
    full_path = os.path.realpath(os.path.join(upload_dir, safe_filename))
    if not full_path.startswith(upload_dir + os.sep) or not os.path.exists(full_path):
        return jsonify({'message': 'Attachment file not found on server'}), 404

    return send_from_directory(
        upload_dir,
        safe_filename,
        as_attachment=True,
        download_name=attachment.original_filename,
    )


@api_bp.route('/attachments/<int:attachment_id>', methods=['DELETE'])
@api_auth_required
def api_delete_attachment(attachment_id):
    attachment = db.session.get(Attachment, attachment_id)
    if not attachment:
        return jsonify({'message': 'Attachment not found'}), 404

    user = g.api_user
    if user.role not in ('ADMIN', 'PROJECT_MANAGER') and attachment.uploaded_by != user.id:
        return jsonify({'message': 'Not authorized to delete this attachment'}), 403

    try:
        if os.path.exists(attachment.file_path):
            os.remove(attachment.file_path)
    except Exception:
        pass

    db.session.delete(attachment)
    db.session.commit()
    return jsonify({'message': 'Attachment deleted successfully'}), 200


# ==============================================================================
# ACTIVITY TIMELINE ENDPOINTS
# ==============================================================================

@api_bp.route('/issues/<int:issue_id>/activities', methods=['GET'])
@api_auth_required
def api_get_issue_activities(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    activities = (
        IssueActivity.query.options(joinedload(IssueActivity.user))
        .filter_by(issue_id=issue_id)
        .order_by(IssueActivity.created_at.desc())
        .all()
    )
    return jsonify([a.to_dict() for a in activities]), 200


# ==============================================================================
# SPRINT PLANNING & BACKLOG MANAGEMENT ENDPOINTS
# ==============================================================================

@api_bp.route('/sprints', methods=['GET'])
@api_auth_required
def api_get_sprints():
    query = Sprint.query.options(selectinload(Sprint.issues), joinedload(Sprint.project))
    project_id = request.args.get('projectId') or request.args.get('project_id')
    if project_id and project_id != 'ALL':
        query = query.filter(Sprint.project_id == int(project_id))

    status = request.args.get('status')
    if status and status != 'ALL':
        query = query.filter(Sprint.status == status.upper())

    sprints = query.order_by(Sprint.created_at.desc()).all()
    return jsonify([s.to_dict() for s in sprints]), 200


@api_bp.route('/sprints/<int:sprint_id>', methods=['GET'])
@api_auth_required
def api_get_sprint(sprint_id):
    sprint = Sprint.query.options(selectinload(Sprint.issues), joinedload(Sprint.project)).filter_by(id=sprint_id).first()
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    res = sprint.to_dict()
    res['issues'] = [i.to_dict() for i in sprint.issues]
    return jsonify(res), 200


@api_bp.route('/sprints', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_create_sprint():
    data = request.get_json(silent=True) or {}
    name = sanitize_text(data.get('name') or '', max_len=150, allow_newlines=False)
    project_id = data.get('projectId') or data.get('project_id')

    if not name or not project_id:
        return jsonify({'message': 'Sprint name and project ID are required'}), 400

    start_date = None
    if data.get('startDate') or data.get('start_date'):
        try:
            start_date = datetime.date.fromisoformat(data.get('startDate') or data.get('start_date'))
        except Exception:
            pass

    end_date = None
    if data.get('endDate') or data.get('end_date'):
        try:
            end_date = datetime.date.fromisoformat(data.get('endDate') or data.get('end_date'))
        except Exception:
            pass

    status_val = (data.get('status') or 'PLANNED').upper()
    if status_val not in ('PLANNED', 'ACTIVE', 'COMPLETED'):
        status_val = 'PLANNED'

    sprint = Sprint(
        name=name,
        goal=sanitize_text(data.get('goal', ''), max_len=1000),
        start_date=start_date,
        end_date=end_date,
        status=status_val,
        project_id=int(project_id),
    )
    db.session.add(sprint)
    db.session.commit()

    return jsonify(sprint.to_dict()), 201


@api_bp.route('/sprints/<int:sprint_id>', methods=['PUT'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_update_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'name' in data:
        clean_name = sanitize_text(data['name'], max_len=150, allow_newlines=False)
        if clean_name:
            sprint.name = clean_name
    if 'goal' in data:
        sprint.goal = sanitize_text(data['goal'], max_len=1000)
    if 'status' in data and data['status'].upper() in ('PLANNED', 'ACTIVE', 'COMPLETED'):
        sprint.status = data['status'].upper()

    if 'startDate' in data or 'start_date' in data:
        try:
            val = data.get('startDate') or data.get('start_date')
            sprint.start_date = datetime.date.fromisoformat(val) if val else None
        except Exception:
            pass

    if 'endDate' in data or 'end_date' in data:
        try:
            val = data.get('endDate') or data.get('end_date')
            sprint.end_date = datetime.date.fromisoformat(val) if val else None
        except Exception:
            pass

    db.session.commit()
    return jsonify(sprint.to_dict()), 200


@api_bp.route('/sprints/<int:sprint_id>/status', methods=['PATCH'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_update_sprint_status(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get('status') or '').strip().upper()
    if new_status not in ('PLANNED', 'ACTIVE', 'COMPLETED'):
        return jsonify({'message': "Invalid sprint status. Must be 'PLANNED', 'ACTIVE', or 'COMPLETED'"}), 400

    sprint.status = new_status
    db.session.commit()
    return jsonify(sprint.to_dict()), 200


@api_bp.route('/sprints/<int:sprint_id>', methods=['DELETE'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_delete_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    for iss in sprint.issues:
        iss.sprint_id = None

    db.session.delete(sprint)
    db.session.commit()
    return jsonify({'message': f'Sprint {sprint.name} deleted successfully'}), 200


@api_bp.route('/sprints/<int:sprint_id>/board', methods=['GET'])
@api_auth_required
def api_get_sprint_board(sprint_id):
    sprint = Sprint.query.options(
        selectinload(Sprint.issues).joinedload(Issue.project),
        selectinload(Sprint.issues).joinedload(Issue.assignee),
        joinedload(Sprint.project),
    ).filter_by(id=sprint_id).first()
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    columns = {'OPEN': [], 'IN_PROGRESS': [], 'TESTING': [], 'RESOLVED': [], 'CLOSED': []}
    for iss in sprint.issues:
        st = iss.status.upper().replace(' ', '_')
        if st in columns:
            columns[st].append(iss.to_dict())
        else:
            columns['OPEN'].append(iss.to_dict())

    return jsonify({'sprint': sprint.to_dict(), 'columns': columns}), 200


@api_bp.route('/sprints/<int:sprint_id>/assign-issue', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_assign_issue_to_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    data = request.get_json(silent=True) or {}
    issue_id = data.get('issueId') or data.get('issue_id')
    if not issue_id:
        return jsonify({'message': 'Issue ID is required'}), 400

    issue = db.session.get(Issue, int(issue_id))
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    if issue.sprint_id == sprint.id:
        return jsonify({'message': f"Issue is already assigned to sprint '{sprint.name}'", 'issue': issue.to_dict()}), 200

    old_sprint = issue.sprint.name if issue.sprint else 'Backlog'
    issue.sprint_id = sprint.id
    log_activity(
        issue_id=issue.id,
        activity_type='SPRINT_ASSIGNED',
        old_val=old_sprint,
        new_val=sprint.name,
        details=f"Assigned to sprint '{sprint.name}'",
    )
    db.session.commit()
    return jsonify(issue.to_dict()), 200


@api_bp.route('/sprints/<int:sprint_id>/remove-issue', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_remove_issue_from_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    data = request.get_json(silent=True) or {}
    issue_id = data.get('issueId') or data.get('issue_id')
    if not issue_id:
        return jsonify({'message': 'Issue ID is required'}), 400

    issue = db.session.get(Issue, int(issue_id))
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    old_sprint = sprint.name
    issue.sprint_id = None
    log_activity(
        issue_id=issue.id,
        activity_type='SPRINT_REMOVED',
        old_val=old_sprint,
        new_val='Backlog',
        details=f"Removed from sprint '{old_sprint}' to backlog",
    )
    db.session.commit()
    return jsonify(issue.to_dict()), 200


@api_bp.route('/backlog', methods=['GET'])
@api_auth_required
def api_get_backlog():
    query = _issue_eager_query().filter(Issue.sprint_id.is_(None))
    project_id = request.args.get('projectId') or request.args.get('project_id')
    if project_id and project_id != 'ALL':
        query = query.filter(Issue.project_id == int(project_id))

    issues = query.order_by(Issue.created_at.desc()).all()
    return jsonify([i.to_dict() for i in issues]), 200


# ==============================================================================
# PROJECTS ENDPOINTS
# ==============================================================================

@api_bp.route('/projects', methods=['GET'])
@api_auth_required
def api_get_projects():
    projects = Project.query.options(selectinload(Project.issues)).order_by(Project.id.asc()).all()
    return jsonify([p.to_dict() for p in projects]), 200


@api_bp.route('/projects/<int:project_id>', methods=['GET'])
@api_auth_required
def api_get_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'message': 'Project not found'}), 404
    return jsonify(project.to_dict()), 200


@api_bp.route('/projects/<int:project_id>/issues', methods=['GET'])
@api_auth_required
def api_get_project_issues(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'message': 'Project not found'}), 404
    issues = _issue_eager_query().filter(Issue.project_id == project_id).order_by(Issue.created_at.desc()).all()
    return jsonify([i.to_dict() for i in issues]), 200


@api_bp.route('/projects', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_create_project():
    data = request.get_json(silent=True) or {}
    name = sanitize_text(data.get('name', ''), max_len=250, allow_newlines=False)
    if not name:
        return jsonify({'message': 'Project name is required'}), 400

    if Project.query.filter_by(name=name).first():
        return jsonify({'message': f'Project with name "{name}" already exists'}), 400

    current_auth = get_auth_user()
    created_by_id = current_auth.id if current_auth else None

    kloc_val = data.get('kloc')
    if kloc_val is not None and kloc_val != '':
        try:
            kloc_val = float(kloc_val)
            if kloc_val <= 0:
                return jsonify({'message': 'Software size (KLOC) must be positive'}), 400
        except (ValueError, TypeError):
            kloc_val = None
    else:
        kloc_val = None

    project = Project(
        name=name,
        description=sanitize_text(data.get('description', ''), max_len=2000),
        created_by=created_by_id,
        kloc=kloc_val,
    )
    db.session.add(project)
    db.session.commit()
    return jsonify(project.to_dict()), 201


@api_bp.route('/projects/<int:project_id>', methods=['PUT'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_update_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'message': 'Project not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'name' in data:
        clean_name = sanitize_text(data['name'], max_len=250, allow_newlines=False)
        if clean_name:
            project.name = clean_name
    if 'description' in data:
        project.description = sanitize_text(data['description'], max_len=2000)
    if 'kloc' in data:
        kloc_val = data.get('kloc')
        try:
            project.kloc = float(kloc_val) if kloc_val is not None and kloc_val != '' else None
        except (ValueError, TypeError):
            pass

    db.session.commit()
    return jsonify(project.to_dict()), 200


@api_bp.route('/projects/<int:project_id>', methods=['DELETE'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_delete_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'message': 'Project not found'}), 404

    db.session.delete(project)
    db.session.commit()
    return jsonify({'message': f'Project {project.name} deleted successfully'}), 200


# ==============================================================================
# USERS ENDPOINTS
# ==============================================================================

@api_bp.route('/users/developers', methods=['GET'])
@api_auth_required
def api_get_developers():
    """Return active users with the DEVELOPER role for issue assignment dropdowns."""
    devs = User.query.filter_by(role='DEVELOPER').order_by(User.name.asc()).all()
    return jsonify([{'id': u.id, 'name': u.name, 'email': u.email, 'role': u.role} for u in devs]), 200


@api_bp.route('/users/assignees', methods=['GET'])
@api_auth_required
def api_get_user_assignees():
    """Minimal directory for assignment dropdowns; supports optional ?role=DEVELOPER filter."""
    role_filter = (request.args.get('role') or '').strip().upper()
    query = User.query
    if role_filter and role_filter != 'ALL':
        query = query.filter_by(role=role_filter)
    users = query.order_by(User.name.asc()).all()
    return jsonify([{'id': u.id, 'name': u.name, 'email': u.email, 'role': u.role} for u in users]), 200


@api_bp.route('/users', methods=['GET'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_get_users():
    role = request.args.get('role')
    search = (request.args.get('search') or '').strip()
    query = User.query
    if role and role != 'ALL':
        query = query.filter_by(role=role.upper())
    if search:
        pat = f"%{search}%"
        query = query.filter((User.name.ilike(pat)) | (User.email.ilike(pat)) | (User.role.ilike(pat)))

    ordered = query.order_by(User.name.asc())
    page_param = request.args.get('page')
    limit_param = request.args.get('limit') or request.args.get('per_page')
    paginated_flag = request.args.get('paginated') in ('1', 'true', 'True')

    if page_param or limit_param or paginated_flag:
        page = max(1, int(page_param or 1))
        limit = min(200, max(1, int(limit_param or 20)))
        total = ordered.count()
        total_pages = max(1, (total + limit - 1) // limit)
        users = ordered.offset((page - 1) * limit).limit(limit).all()
        items = [u.to_dict() for u in users]
        payload = {'items': items, 'total': total, 'page': page, 'limit': limit, 'totalPages': total_pages} if paginated_flag else items
        resp = make_response(jsonify(payload), 200)
        resp.headers['X-Total-Count'] = str(total)
        resp.headers['X-Page'] = str(page)
        resp.headers['X-Total-Pages'] = str(total_pages)
        return resp

    users = ordered.all()
    return jsonify([u.to_dict() for u in users]), 200


@api_bp.route('/users/<int:user_id>', methods=['GET'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_get_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404
    return jsonify(user.to_dict()), 200


@api_bp.route('/users', methods=['POST'])
@api_role_required('ADMIN')
def api_create_user():
    data = request.get_json(silent=True) or {}
    name = sanitize_text(data.get('name', ''), max_len=120, allow_newlines=False)
    email = (data.get('email') or '').strip().lower()
    password = data.get('password', 'password123')
    role = (data.get('role') or 'DEVELOPER').strip().upper()

    if not name or not email:
        return jsonify({'message': 'Name and email are required'}), 400

    if not EMAIL_REGEX.match(email):
        return jsonify({'message': 'Please provide a valid email address'}), 400

    if len(password) < 6:
        return jsonify({'message': 'Password must be at least 6 characters'}), 400

    if role not in ('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'):
        return jsonify({'message': 'Invalid role specified'}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({'message': f'User with email {email} already exists'}), 400

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return jsonify(user.to_dict()), 201


@api_bp.route('/users/<int:user_id>', methods=['PUT'])
@api_role_required('ADMIN')
def api_update_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'name' in data:
        clean_name = sanitize_text(data['name'], max_len=120, allow_newlines=False)
        if clean_name:
            user.name = clean_name
    if 'role' in data and data['role'].strip():
        new_role = data['role'].strip().upper()
        if new_role not in ('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'):
            return jsonify({'message': 'Invalid role specified'}), 400
        user.role = new_role
    if 'password' in data and data['password']:
        if len(data['password']) < 6:
            return jsonify({'message': 'Password must be at least 6 characters'}), 400
        user.set_password(data['password'])

    db.session.commit()
    return jsonify(user.to_dict()), 200


@api_bp.route('/users/<int:user_id>', methods=['DELETE'])
@api_role_required('ADMIN')
def api_delete_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404

    if g.api_user and g.api_user.id == user.id:
        return jsonify({'message': 'You cannot delete your own active Admin account'}), 400

    db.session.delete(user)
    db.session.commit()
    return jsonify({'message': f'User {user.email} deleted successfully'}), 200


# ==============================================================================
# WORKFLOW STATES ENDPOINTS
# ==============================================================================

@api_bp.route('/workflow-states', methods=['GET'])
@api_auth_required
def api_get_workflow_states():
    states = WorkflowState.query.order_by(WorkflowState.id.asc()).all()
    return jsonify([s.to_dict() for s in states]), 200


@api_bp.route('/workflow-states', methods=['POST'])
@api_role_required('ADMIN')
def api_create_workflow_state():
    data = request.get_json(silent=True) or {}
    state_name = sanitize_text(data.get('stateName') or data.get('state_name') or '', max_len=50, allow_newlines=False)
    if not state_name:
        return jsonify({'message': 'State name is required'}), 400

    if WorkflowState.query.filter_by(state_name=state_name).first():
        return jsonify({'message': f'State "{state_name}" already exists'}), 400

    ws = WorkflowState(state_name=state_name)
    db.session.add(ws)
    db.session.commit()
    return jsonify(ws.to_dict()), 201


@api_bp.route('/workflow-states/<int:state_id>', methods=['DELETE'])
@api_role_required('ADMIN')
def api_delete_workflow_state(state_id):
    ws = db.session.get(WorkflowState, state_id)
    if not ws:
        return jsonify({'message': 'Workflow state not found'}), 404

    db.session.delete(ws)
    db.session.commit()
    return jsonify({'message': f'Workflow state "{ws.state_name}" deleted'}), 200


# ==============================================================================
# HEALTH ENDPOINTS
# ==============================================================================

@api_bp.route('/health', methods=['GET'])
def api_health():
    return jsonify({
        'status': 'UP',
        'message': 'BugFlow Flask Backend API is running healthy',
        'timestamp': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }), 200


@api_bp.route('/health/database', methods=['GET'])
def api_health_database():
    t0 = time.perf_counter()
    try:
        result = db.session.execute(text('SELECT current_database(), current_user')).fetchone()
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        db_name = (result[0] if result and result[0] else None) or os.environ.get('DB_NAME', 'bugflow_db')
        db_user = (result[1] if result and result[1] else None) or os.environ.get('DB_USER', 'postgres')
        port = int(os.environ.get('PORT', 5000))
        return jsonify({
            'connected': True,
            'status': 'CONNECTED',
            'databaseType': 'PostgreSQL',
            'databaseName': db_name,
            'username': db_user,
            'host': os.environ.get('DB_HOST', 'localhost'),
            'port': int(os.environ.get('DB_PORT', 5432)),
            'driver': 'psycopg',
            'latencyMs': latency_ms,
            'applicationStatus': f'Python Flask REST API active on port {port} with {db.engine.dialect.name}',
            'timestamp': datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'message': f'Successfully connected to PostgreSQL database {db_name}',
            'serverTime': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }), 200
    except Exception as e:
        return jsonify({
            'connected': False,
            'status': 'DISCONNECTED',
            'databaseType': 'PostgreSQL',
            'error': str(e),
            'message': f'Database connection failed: {str(e)}',
        }), 500


# ==============================================================================
# GITHUB INTEGRATION & WEBHOOKS ENDPOINTS
# ==============================================================================

@api_bp.route('/github/config', methods=['GET'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_get_github_config():
    config = _resolve_github_config_with_env()
    return jsonify(config.to_dict()), 200


@api_bp.route('/github/config', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_save_github_config():
    data = request.get_json(silent=True) or {}
    config = _resolve_github_config_with_env()

    repo_changed = False
    if 'repoOwner' in data or 'repo_owner' in data:
        new_owner = sanitize_text(data.get('repoOwner') or data.get('repo_owner') or '', max_len=100, allow_newlines=False)
        if new_owner != config.repo_owner:
            config.repo_owner = new_owner
            repo_changed = True
    if 'repoName' in data or 'repo_name' in data:
        new_name = sanitize_text(data.get('repoName') or data.get('repo_name') or '', max_len=100, allow_newlines=False)
        if new_name != config.repo_name:
            config.repo_name = new_name
            repo_changed = True
    if 'repoUrl' in data or 'repo_url' in data:
        raw_url = (data.get('repoUrl') or data.get('repo_url') or '').strip()
        if raw_url and not raw_url.startswith(('https://github.com/', 'http://github.com/')):
            return jsonify({'message': 'Repository URL must start with https://github.com/'}), 400
        config.repo_url = raw_url
    elif config.repo_owner and config.repo_name:
        config.repo_url = f"https://github.com/{config.repo_owner}/{config.repo_name}"

    if 'accessToken' in data or 'access_token' in data:
        token_val = (data.get('accessToken') or data.get('access_token') or '').strip()
        if token_val and '****' not in token_val:
            config.access_token = token_val
            repo_changed = True
    if 'webhookSecret' in data or 'webhook_secret' in data:
        sec_val = (data.get('webhookSecret') or data.get('webhook_secret') or '').strip()
        if sec_val and '****' not in sec_val:
            config.webhook_secret = sec_val
    if 'autoSyncEnabled' in data or 'auto_sync_enabled' in data:
        config.auto_sync_enabled = bool(data.get('autoSyncEnabled', data.get('auto_sync_enabled')))
    if 'syncRule' in data or 'sync_rule' in data:
        rule = (data.get('syncRule') or data.get('sync_rule') or 'RESOLVE_ON_FIX').upper()
        if rule in ('RESOLVE_ON_FIX', 'COMMENT_ONLY', 'MANUAL'):
            config.sync_rule = rule

    # Require re-verification whenever repository or token changes
    if repo_changed:
        config.is_connected = False

    db.session.commit()
    return jsonify({
        'message': 'GitHub configuration saved. Run Test Connection to verify repository access.',
        'config': config.to_dict(),
    }), 200


@api_bp.route('/github/test-connection', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER')
def api_test_github_connection():
    config = _resolve_github_config_with_env()

    if not config or not config.repo_owner or not config.repo_name:
        if config:
            config.is_connected = False
            db.session.commit()
        return jsonify({
            'success': False,
            'statusCode': 400,
            'message': 'Repository owner and repository name must be configured in backend/.env or Settings before testing.',
        }), 400

    # Unit-test sandbox shortcut ONLY when Flask TESTING=True (never in live dev/prod)
    if current_app.config.get('TESTING'):
        config.is_connected = True
        config.last_synced_at = datetime.datetime.now()
        db.session.commit()
        return jsonify({
            'success': True,
            'statusCode': 200,
            'message': f"Connected & Verified repository '{config.repo_owner}/{config.repo_name}' (testing mode).",
            'repo': {
                'name': config.repo_name,
                'fullName': f"{config.repo_owner}/{config.repo_name}",
                'owner': config.repo_owner,
                'visibility': 'public',
                'private': False,
                'description': 'Integration repository',
                'stars': 0,
                'openIssuesCount': 0,
                'defaultBranch': 'main',
                'htmlUrl': config.repo_url or f"https://github.com/{config.repo_owner}/{config.repo_name}",
            },
        }), 200

    ok, status_code, resp_data, err_msg, perm_hint = _github_api_request(config, '', timeout=8)
    if ok and resp_data:
        config.is_connected = True
        config.last_synced_at = datetime.datetime.now()
        if resp_data.get('html_url'):
            config.repo_url = resp_data.get('html_url')
        db.session.add(GitHubSyncEvent(
            event_type='connection_test',
            matched_issues='None',
            action_taken=f"Verified GitHub repository access ({resp_data.get('full_name')})",
            status='SUCCESS',
            details=f"HTTP {status_code}; visibility={resp_data.get('visibility', 'public')}; default_branch={resp_data.get('default_branch', 'main')}",
        ))
        db.session.commit()
        return jsonify({
            'success': True,
            'statusCode': status_code,
            'message': f"Connected & Verified GitHub repository '{resp_data.get('full_name')}'!",
            'repo': {
                'name': resp_data.get('name'),
                'fullName': resp_data.get('full_name'),
                'owner': (resp_data.get('owner') or {}).get('login', config.repo_owner),
                'visibility': resp_data.get('visibility') or ('private' if resp_data.get('private') else 'public'),
                'private': bool(resp_data.get('private', False)),
                'description': resp_data.get('description'),
                'stars': resp_data.get('stargazers_count', 0),
                'forksCount': resp_data.get('forks_count', 0),
                'openIssuesCount': resp_data.get('open_issues_count', 0),
                'defaultBranch': resp_data.get('default_branch', 'main'),
                'updatedAt': resp_data.get('updated_at'),
                'htmlUrl': resp_data.get('html_url'),
                'permissions': resp_data.get('permissions', {}),
            },
        }), 200

    config.is_connected = False
    db.session.add(GitHubSyncEvent(
        event_type='connection_test',
        matched_issues='None',
        action_taken='GitHub connection test failed',
        status='FAILED',
        details=f"HTTP {status_code}: {err_msg}",
    ))
    db.session.commit()
    return jsonify({
        'success': False,
        'statusCode': status_code,
        'message': err_msg,
        'permissionHint': perm_hint,
    }), 200


@api_bp.route('/github/repo', methods=['GET'])
@api_auth_required
def api_get_github_repo():
    config = _resolve_github_config_with_env()
    if current_app.config.get('TESTING'):
        return jsonify({
            'connected': bool(config and config.is_connected),
            'statusCode': 200,
            'repo': {
                'name': config.repo_name if config else '',
                'fullName': f"{config.repo_owner}/{config.repo_name}" if config else '',
                'owner': config.repo_owner if config else '',
                'visibility': 'public',
                'private': False,
                'defaultBranch': 'main',
                'htmlUrl': config.repo_url if config else '',
            },
        }), 200

    ok, status_code, resp_data, err_msg, perm_hint = _github_api_request(config, '', timeout=8)
    if not ok or not resp_data:
        return jsonify({
            'connected': False,
            'statusCode': status_code,
            'message': err_msg,
            'permissionHint': perm_hint,
            'repo': None,
        }), 200

    if not config.is_connected:
        config.is_connected = True
        if resp_data.get('html_url'):
            config.repo_url = resp_data.get('html_url')
        db.session.commit()

    return jsonify({
        'connected': True,
        'statusCode': status_code,
        'repo': {
            'name': resp_data.get('name'),
            'fullName': resp_data.get('full_name'),
            'owner': (resp_data.get('owner') or {}).get('login', config.repo_owner),
            'visibility': resp_data.get('visibility') or ('private' if resp_data.get('private') else 'public'),
            'private': bool(resp_data.get('private', False)),
            'description': resp_data.get('description'),
            'stars': resp_data.get('stargazers_count', 0),
            'forksCount': resp_data.get('forks_count', 0),
            'openIssuesCount': resp_data.get('open_issues_count', 0),
            'defaultBranch': resp_data.get('default_branch', 'main'),
            'updatedAt': resp_data.get('updated_at'),
            'htmlUrl': resp_data.get('html_url'),
            'permissions': resp_data.get('permissions', {}),
        },
    }), 200


@api_bp.route('/github/branches', methods=['GET'])
@api_auth_required
def api_get_github_branches():
    config = _resolve_github_config_with_env()
    if current_app.config.get('TESTING'):
        return jsonify({'items': [], 'statusCode': 200, 'error': None}), 200

    ok, status_code, raw_branches, err_msg, perm_hint = _github_api_request(config, '/branches?per_page=25', timeout=6)
    if not ok:
        return jsonify({'items': [], 'statusCode': status_code, 'error': err_msg, 'permissionHint': perm_hint}), 200

    items = [
        {
            'name': b.get('name'),
            'sha': (b.get('commit') or {}).get('sha', ''),
            'shortSha': ((b.get('commit') or {}).get('sha') or '')[:7],
            'commitUrl': (b.get('commit') or {}).get('url'),
            'protected': bool(b.get('protected', False)),
        }
        for b in (raw_branches or [])
    ]
    return jsonify({'items': items, 'statusCode': status_code, 'error': None}), 200


@api_bp.route('/github/pulls', methods=['GET'])
@api_auth_required
def api_get_github_pulls():
    config = _resolve_github_config_with_env()
    if current_app.config.get('TESTING'):
        return jsonify({'items': [], 'statusCode': 200, 'error': None}), 200

    ok, status_code, raw_pulls, err_msg, perm_hint = _github_api_request(config, '/pulls?state=all&per_page=15', timeout=6)
    if not ok:
        return jsonify({'items': [], 'statusCode': status_code, 'error': err_msg, 'permissionHint': perm_hint}), 200

    items = []
    for pr in (raw_pulls or []):
        title = pr.get('title') or ''
        body = pr.get('body') or ''
        m = re.search(r'#?([A-Za-z]+-\d+)', f"{title} {body}")
        items.append({
            'number': pr.get('number'),
            'title': title,
            'state': (pr.get('state') or 'open').upper(),
            'mergedAt': pr.get('merged_at'),
            'author': (pr.get('user') or {}).get('login', 'Unknown'),
            'headBranch': (pr.get('head') or {}).get('ref'),
            'baseBranch': (pr.get('base') or {}).get('ref'),
            'url': pr.get('html_url'),
            'createdAt': pr.get('created_at'),
            'updatedAt': pr.get('updated_at'),
            'matchedIssueKey': m.group(1).upper() if m else None,
        })
    return jsonify({'items': items, 'statusCode': status_code, 'error': None}), 200


@api_bp.route('/github/repo-issues', methods=['GET'])
@api_auth_required
def api_get_github_repo_issues():
    config = _resolve_github_config_with_env()
    if current_app.config.get('TESTING'):
        return jsonify({'items': [], 'statusCode': 200, 'error': None}), 200

    ok, status_code, raw_issues, err_msg, perm_hint = _github_api_request(config, '/issues?state=all&per_page=20', timeout=6)
    if not ok:
        return jsonify({'items': [], 'statusCode': status_code, 'error': err_msg, 'permissionHint': perm_hint}), 200

    items = []
    for gi in (raw_issues or []):
        # GitHub /issues endpoint returns PRs as well; exclude PRs here
        if 'pull_request' in gi:
            continue
        title = gi.get('title') or ''
        m = re.search(r'#?([A-Za-z]+-\d+)', title)
        items.append({
            'number': gi.get('number'),
            'title': title,
            'state': (gi.get('state') or 'open').upper(),
            'author': (gi.get('user') or {}).get('login', 'Unknown'),
            'labels': [lbl.get('name') for lbl in (gi.get('labels') or []) if lbl.get('name')],
            'commentsCount': gi.get('comments', 0),
            'url': gi.get('html_url'),
            'createdAt': gi.get('created_at'),
            'updatedAt': gi.get('updated_at'),
            'matchedIssueKey': m.group(1).upper() if m else None,
        })
    return jsonify({'items': items, 'statusCode': status_code, 'error': None}), 200


@api_bp.route('/github/commits', methods=['GET'])
@api_auth_required
def api_get_github_commits():
    config = _resolve_github_config_with_env()
    commits = []

    if not current_app.config.get('TESTING'):
        ok, status_code, raw_commits, _, _ = _github_api_request(config, '/commits?per_page=15', timeout=6)
        if ok and isinstance(raw_commits, list):
            key_to_issue = {iss.issue_key.upper(): iss for iss in Issue.query.all()}
            linked_shas = {(dc.commit_sha, dc.issue_id) for dc in GitHubCommit.query.all()}
            for c in raw_commits:
                c_sha = c.get('sha', '')
                c_msg = (c.get('commit') or {}).get('message', '')
                c_author = ((c.get('commit') or {}).get('author') or {}).get('name') or (c.get('author') or {}).get('login') or 'Developer'
                c_date = ((c.get('commit') or {}).get('author') or {}).get('date')
                c_url = c.get('html_url')
                m = re.search(r'#?([A-Za-z]+-\d+)', c_msg)
                matched_key = m.group(1).upper() if m else None
                matched_issue = key_to_issue.get(matched_key) if matched_key else None
                commits.append({
                    'commitSha': c_sha,
                    'shortSha': c_sha[:7],
                    'commitMessage': c_msg,
                    'commitAuthor': c_author,
                    'commitDate': c_date,
                    'commitUrl': c_url,
                    'matchedIssueKey': matched_key,
                    'issueId': matched_issue.id if matched_issue else None,
                    'linkedInDb': bool(matched_issue and (c_sha, matched_issue.id) in linked_shas),
                    'source': 'github_api',
                })

    if not commits:
        db_commits = GitHubCommit.query.options(joinedload(GitHubCommit.issue)).order_by(GitHubCommit.created_at.desc()).limit(20).all()
        for dc in db_commits:
            commits.append({
                'commitSha': dc.commit_sha,
                'shortSha': dc.commit_sha[:7],
                'commitMessage': dc.commit_message,
                'commitAuthor': dc.commit_author,
                'commitDate': dc.commit_date.isoformat() if dc.commit_date else None,
                'commitUrl': dc.commit_url,
                'matchedIssueKey': dc.issue.issue_key if dc.issue else None,
                'issueId': dc.issue_id,
                'linkedInDb': True,
                'source': 'database',
            })

    return jsonify(commits), 200


@api_bp.route('/github/sync', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER')
def api_sync_github_repository():
    """Fetch latest commits from GitHub REST API, match BUG-XXX keys, link commits, and update last_synced_at."""
    config = _resolve_github_config_with_env()

    if current_app.config.get('TESTING'):
        config.is_connected = True
        config.last_synced_at = datetime.datetime.now()
        db.session.commit()
        return jsonify({
            'success': True,
            'statusCode': 200,
            'message': 'GitHub sync executed in testing mode.',
            'commitsEvaluated': 0,
            'linkedCount': 0,
            'matchedIssues': [],
            'actionsTaken': [],
        }), 200

    ok_repo, code_repo, repo_data, err_repo, hint_repo = _github_api_request(config, '', timeout=8)
    if not ok_repo:
        config.is_connected = False
        db.session.add(GitHubSyncEvent(
            event_type='manual_sync',
            matched_issues='None',
            action_taken='GitHub synchronization failed',
            status='FAILED',
            details=f"HTTP {code_repo}: {err_repo}",
        ))
        db.session.commit()
        return jsonify({
            'success': False,
            'statusCode': code_repo,
            'message': err_repo,
            'permissionHint': hint_repo,
        }), 200

    ok_commits, code_c, raw_commits, err_c, hint_c = _github_api_request(config, '/commits?per_page=20', timeout=8)
    if not ok_commits:
        db.session.add(GitHubSyncEvent(
            event_type='manual_sync',
            matched_issues='None',
            action_taken='Commit fetch failed during sync',
            status='FAILED',
            details=f"HTTP {code_c}: {err_c}",
        ))
        db.session.commit()
        return jsonify({
            'success': False,
            'statusCode': code_c,
            'message': err_c,
            'permissionHint': hint_c,
        }), 200

    issues_by_key = {iss.issue_key.upper(): iss for iss in Issue.query.all()}
    matched_keys = []
    actions_taken = []
    linked_count = 0
    system_actor = get_auth_user() or User.query.filter_by(role='ADMIN').first() or User.query.first()
    actor_id = system_actor.id if system_actor else None

    fix_pattern = re.compile(r'\b(fix|fixes|fixed|close|closes|closed|resolve|resolves|resolved)\b', re.IGNORECASE)
    for c in (raw_commits or []):
        c_sha = c.get('sha', '')
        c_info = c.get('commit') or {}
        c_msg = c_info.get('message', '')
        c_author = (c_info.get('author') or {}).get('name') or (c.get('author') or {}).get('login') or 'Developer'
        c_date_str = (c_info.get('author') or {}).get('date')
        c_url = c.get('html_url') or f"https://github.com/{config.repo_owner}/{config.repo_name}/commit/{c_sha}"

        found_keys = re.findall(r'#?([A-Za-z]+-\d+)', c_msg)
        for key in {k.upper() for k in found_keys}:
            issue = issues_by_key.get(key)
            if not issue:
                continue
            matched_keys.append(issue.issue_key)

            existing = GitHubCommit.query.filter_by(issue_id=issue.id, commit_sha=c_sha).first()
            if not existing:
                parsed_date = datetime.datetime.now()
                if c_date_str:
                    try:
                        parsed_date = datetime.datetime.fromisoformat(c_date_str.replace('Z', '+00:00')).replace(tzinfo=None)
                    except Exception:
                        pass
                db.session.add(GitHubCommit(
                    issue_id=issue.id,
                    commit_sha=c_sha,
                    commit_message=c_msg,
                    commit_author=c_author,
                    commit_date=parsed_date,
                    commit_url=c_url,
                ))
                db.session.add(IssueActivity(
                    issue_id=issue.id,
                    user_id=actor_id,
                    activity_type='GITHUB_COMMIT_LINKED',
                    new_value=c_sha[:7],
                    details=f"Synced commit {c_sha[:7]} from {config.repo_owner}/{config.repo_name}: {c_msg[:70]}",
                ))
                linked_count += 1
                actions_taken.append(f"Linked commit {c_sha[:7]} to {issue.issue_key}")

            if config.sync_rule == 'RESOLVE_ON_FIX' and fix_pattern.search(c_msg):
                if issue.status not in ('RESOLVED', 'CLOSED'):
                    old_s = issue.status
                    issue.status = 'RESOLVED'
                    issue.resolved_at = datetime.datetime.now()
                    db.session.add(IssueActivity(
                        issue_id=issue.id,
                        user_id=actor_id,
                        activity_type='GITHUB_SYNC_TRANSITION',
                        old_value=old_s,
                        new_value='RESOLVED',
                        details=f"Auto-resolved from commit {c_sha[:7]}",
                    ))
                    actions_taken.append(f"Transitioned {issue.issue_key} {old_s} -> RESOLVED")

    config.is_connected = True
    config.last_synced_at = datetime.datetime.now()
    if repo_data and repo_data.get('html_url'):
        config.repo_url = repo_data.get('html_url')

    first_commit = (raw_commits or [{}])[0]
    first_sha = first_commit.get('sha')
    first_msg = (first_commit.get('commit') or {}).get('message')
    db.session.add(GitHubSyncEvent(
        event_type='manual_sync',
        commit_sha=first_sha,
        commit_message=first_msg,
        matched_issues=', '.join(sorted(set(matched_keys))) if matched_keys else 'None',
        action_taken='; '.join(actions_taken) if actions_taken else f"Evaluated {len(raw_commits or [])} live commit(s); 0 new issue links",
        status='SUCCESS',
        details=f"Synced {config.repo_owner}/{config.repo_name} ({len(raw_commits or [])} commits inspected)",
    ))
    db.session.commit()

    return jsonify({
        'success': True,
        'statusCode': 200,
        'message': f"Synchronized {len(raw_commits or [])} live commit(s) from '{config.repo_owner}/{config.repo_name}'. Linked {linked_count} commit(s).",
        'commitsEvaluated': len(raw_commits or []),
        'linkedCount': linked_count,
        'matchedIssues': sorted(set(matched_keys)),
        'actionsTaken': actions_taken,
        'lastSyncedAt': config.last_synced_at.isoformat(),
    }), 200


@api_bp.route('/issues/<int:issue_id>/commits', methods=['GET'])
@api_auth_required
def api_get_issue_commits(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404
    commits = GitHubCommit.query.filter_by(issue_id=issue_id).order_by(GitHubCommit.commit_date.desc()).all()
    return jsonify([c.to_dict() for c in commits]), 200


@api_bp.route('/issues/<int:issue_id>/commits', methods=['POST'])
@api_role_required('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER')
def api_link_issue_commit(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    sha = sanitize_text(data.get('commitSha') or data.get('commit_sha') or data.get('sha') or '', max_len=64, allow_newlines=False)
    msg = sanitize_text(data.get('commitMessage') or data.get('commit_message') or data.get('message') or '', max_len=1000)

    if not sha or not msg:
        return jsonify({'message': 'Commit SHA and commit message are required'}), 400

    commit_date = datetime.datetime.now()
    if data.get('commitDate') or data.get('commit_date'):
        try:
            commit_date = datetime.datetime.fromisoformat((data.get('commitDate') or data.get('commit_date')).replace('Z', '+00:00'))
        except Exception:
            pass

    config = GitHubConfig.query.first()
    default_url = f"{config.repo_url}/commit/{sha}" if config and config.repo_url else f"https://github.com/commit/{sha}"

    commit = GitHubCommit(
        issue_id=issue_id,
        commit_sha=sha,
        commit_message=msg,
        commit_author=sanitize_text(data.get('commitAuthor') or data.get('commit_author') or data.get('author') or 'Developer', max_len=100, allow_newlines=False),
        commit_date=commit_date,
        commit_url=(data.get('commitUrl') or data.get('commit_url') or data.get('url') or default_url).strip(),
    )
    db.session.add(commit)

    log_activity(
        issue_id=issue.id,
        activity_type='GITHUB_COMMIT_LINKED',
        old_val=None,
        new_val=sha[:7],
        details=f"Linked GitHub commit {sha[:7]}: {msg[:50]}",
    )

    db.session.commit()
    return jsonify(commit.to_dict()), 201


@api_bp.route('/issues/<int:issue_id>/commits/<int:commit_id>', methods=['DELETE'])
@api_role_required('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER')
def api_unlink_issue_commit(issue_id, commit_id):
    commit = GitHubCommit.query.filter_by(id=commit_id, issue_id=issue_id).first()
    if not commit:
        return jsonify({'message': 'Linked commit not found'}), 404

    db.session.delete(commit)
    db.session.commit()
    return jsonify({'message': 'Commit reference unlinked successfully'}), 200


@api_bp.route('/github/webhook', methods=['POST'])
def api_github_webhook():
    config = _resolve_github_config_with_env()
    payload_bytes = request.get_data()

    webhook_secret = _effective_github_secret(config)
    if not webhook_secret:
        return jsonify({'message': 'Webhook secret is not configured. Set GITHUB_WEBHOOK_SECRET before enabling webhooks.'}), 400

    signature_header = request.headers.get('X-Hub-Signature-256')
    if not signature_header:
        return jsonify({'message': 'Missing X-Hub-Signature-256 signature header'}), 401

    expected_sig = 'sha256=' + hmac.new(
        webhook_secret.encode('utf-8'),
        payload_bytes,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(signature_header, expected_sig):
        return jsonify({'message': 'Invalid webhook signature'}), 401

    delivery_id = request.headers.get('X-GitHub-Delivery')
    if delivery_id:
        existing_event = GitHubSyncEvent.query.filter_by(delivery_id=delivery_id).first()
        if existing_event:
            return jsonify({
                'message': 'Webhook already processed (duplicate delivery ignored)',
                'deliveryId': delivery_id,
                'status': existing_event.status,
            }), 200

    data = request.get_json(silent=True) or {}
    event_type = request.headers.get('X-GitHub-Event', 'push')

    if event_type == 'ping':
        if config:
            config.last_synced_at = datetime.datetime.now()
            db.session.commit()
        return jsonify({'message': 'GitHub Ping event received successfully'}), 200

    if event_type != 'push':
        return jsonify({'message': f"Event type '{event_type}' acknowledged (no issue action required)"}), 200

    if config and not config.auto_sync_enabled:
        ev = GitHubSyncEvent(
            event_type=event_type,
            delivery_id=delivery_id,
            matched_issues='None',
            action_taken='Auto-sync paused; push event ignored',
            status='IGNORED',
            details='Auto-sync is disabled in configuration.',
        )
        db.session.add(ev)
        db.session.commit()
        return jsonify({'status': 'IGNORED', 'success': True, 'message': 'Auto-sync is paused'}), 200

    system_actor = User.query.filter_by(role='ADMIN').first() or User.query.first()
    system_actor_id = system_actor.id if system_actor else None

    commits = data.get('commits', [])
    matched_keys = []
    actions_taken = []

    for c in commits:
        c_sha = c.get('id') or c.get('sha') or ''
        c_msg = c.get('message', '')
        c_author = c.get('author', {}).get('name') or c.get('committer', {}).get('name', 'GitHub Committer')
        c_url = c.get('url')

        found_keys = re.findall(r'([A-Za-z]+-\d+)', c_msg)
        found_ids = re.findall(r'#(\d+)', c_msg)
        target_issues = []
        for k in set(found_keys):
            iss = Issue.query.filter(Issue.issue_key.ilike(k)).first()
            if iss and iss not in target_issues:
                target_issues.append(iss)
        for i_str in set(found_ids):
            try:
                iss = db.session.get(Issue, int(i_str))
                if iss and iss not in target_issues:
                    target_issues.append(iss)
            except Exception:
                pass

        for issue in target_issues:
            matched_keys.append(issue.issue_key)
            existing_c = GitHubCommit.query.filter_by(issue_id=issue.id, commit_sha=c_sha).first()
            if not existing_c and c_sha:
                new_c = GitHubCommit(
                    issue_id=issue.id,
                    commit_sha=c_sha,
                    commit_message=c_msg,
                    commit_author=c_author,
                    commit_date=datetime.datetime.now(),
                    commit_url=c_url,
                )
                db.session.add(new_c)

            comment_text = f"GitHub Commit Reference\n{c_sha[:7]} by {c_author}\n\n{c_msg}"
            db.session.add(Comment(issue_id=issue.id, user_id=system_actor_id, content=comment_text))

            is_fix_keyword = bool(re.search(r'\b(fix|fixes|fixed|close|closes|closed|resolve|resolves|resolved)\b', c_msg, re.IGNORECASE))
            if is_fix_keyword and config and config.sync_rule == 'RESOLVE_ON_FIX':
                if issue.status != 'RESOLVED':
                    old_s = issue.status
                    path = Issue.find_transition_path(issue.status, 'RESOLVED')
                    if path:
                        for step in path:
                            issue.status = step
                    else:
                        issue.status = 'RESOLVED'
                    issue.resolved_at = datetime.datetime.now()
                    issue.resolution_notes = f"Auto-resolved via GitHub commit {c_sha[:7]}: {c_msg[:80]}"
                    db.session.add(IssueActivity(
                        issue_id=issue.id,
                        user_id=system_actor_id,
                        activity_type='GITHUB_SYNC_TRANSITION',
                        old_value=old_s,
                        new_value='RESOLVED',
                        details=f"Automated status transition to RESOLVED from commit {c_sha[:7]}",
                    ))
                    actions_taken.append(f"Transitioned {issue.issue_key} from {old_s} to RESOLVED")
            else:
                actions_taken.append(f"Linked commit {c_sha[:7]} to {issue.issue_key}")

    first_commit = commits[0] if commits else {}
    sync_event = GitHubSyncEvent(
        event_type=event_type,
        delivery_id=delivery_id,
        commit_sha=first_commit.get('id') or first_commit.get('sha'),
        commit_message=first_commit.get('message'),
        matched_issues=', '.join(set(matched_keys)) if matched_keys else 'None',
        action_taken='; '.join(actions_taken) if actions_taken else 'Push event processed; no issue keys matched',
        status='SUCCESS',
        details=f"Received push event with {len(commits)} commit(s)",
    )
    db.session.add(sync_event)

    if config:
        config.last_synced_at = datetime.datetime.now()

    db.session.commit()

    return jsonify({
        'status': 'SUCCESS',
        'success': True,
        'message': f"Webhook processed: {len(commits)} commit(s) evaluated",
        'matchedIssues': list(set(matched_keys)),
        'linkedIssues': [int(k.split('-')[-1]) if '-' in k and k.split('-')[-1].isdigit() else k for k in set(matched_keys)],
        'actionsTaken': actions_taken,
    }), 200


@api_bp.route('/github/sync-history', methods=['GET'])
@api_auth_required
def api_get_github_sync_history():
    events = GitHubSyncEvent.query.order_by(GitHubSyncEvent.created_at.desc()).limit(30).all()
    return jsonify([e.to_dict() for e in events]), 200


# ==============================================================================
# OPENAPI / SWAGGER DOCUMENTATION ENDPOINTS (Milestone 4 Day 5)
# ==============================================================================

@api_bp.route('/openapi.json', methods=['GET'])
def api_openapi_spec():
    spec = {
        'openapi': '3.0.3',
        'info': {
            'title': 'BugFlow – Intelligent Software Defect Tracking REST API',
            'version': '4.0.0',
            'description': 'Role-based JWT REST API for BugFlow issue tracking, workflow lifecycle, agile sprints, analytics, ML estimation, and GitHub synchronization.',
        },
        'servers': [{'url': '/api', 'description': 'BugFlow Backend API'}],
        'components': {
            'securitySchemes': {
                'BearerAuth': {'type': 'http', 'scheme': 'bearer', 'bearerFormat': 'JWT'}
            }
        },
        'security': [{'BearerAuth': []}],
        'paths': {
            '/auth/login': {'post': {'tags': ['Auth'], 'summary': 'Authenticate user and issue JWT token', 'security': []}},
            '/auth/register': {'post': {'tags': ['Auth'], 'summary': 'Register a new BugFlow user', 'security': []}},
            '/auth/me': {'get': {'tags': ['Auth'], 'summary': 'Get current authenticated user profile'}},
            '/auth/profile': {'put': {'tags': ['Auth'], 'summary': 'Update own profile or password'}},
            '/auth/logout': {'post': {'tags': ['Auth'], 'summary': 'Sign out current session'}},
            '/dashboard/stats': {'get': {'tags': ['Analytics'], 'summary': 'Live PostgreSQL dashboard KPIs, severity counts, defect density, and trends'}},
            '/dashboard/recent-issues': {'get': {'tags': ['Dashboard'], 'summary': 'Latest 10 issues'}},
            '/analytics/quality': {'get': {'tags': ['Analytics'], 'summary': 'Defect density (KLOC), module risk analysis, resolution time'}},
            '/analytics/productivity': {'get': {'tags': ['Analytics'], 'summary': 'Developer stats, project stats, sprint progress, bug fix rate'}},
            '/issues': {
                'get': {'tags': ['Issues'], 'summary': 'List/filter issues with optional pagination (?page=1&limit=20&paginated=1)'},
                'post': {'tags': ['Issues'], 'summary': 'Report a new issue (all roles)'},
            },
            '/issues/{id}': {
                'get': {'tags': ['Issues'], 'summary': 'Get single issue details'},
                'put': {'tags': ['Issues'], 'summary': 'Update issue attributes and workflow'},
                'delete': {'tags': ['Issues'], 'summary': 'Delete issue (Admin / Project Manager)'},
            },
            '/issues/{id}/status': {'patch': {'tags': ['Workflow'], 'summary': 'Transition issue workflow status with state-machine validation'}},
            '/issues/{id}/assign': {'patch': {'tags': ['Issues'], 'summary': 'Assign issue to developer (Admin / PM / Developer)'}},
            '/issues/priority-advisor': {'post': {'tags': ['Issues'], 'summary': 'Calculate recommended priority score from severity & impact'}},
            '/issues/{id}/comments': {'get': {'tags': ['Collaboration'], 'summary': 'List issue comments'}, 'post': {'tags': ['Collaboration'], 'summary': 'Add issue comment'}},
            '/issues/{id}/attachments': {'get': {'tags': ['Collaboration'], 'summary': 'List attachments'}, 'post': {'tags': ['Collaboration'], 'summary': 'Upload file attachment (max 25MB)'}},
            '/attachments/{id}/download': {'get': {'tags': ['Collaboration'], 'summary': 'Download attachment'}},
            '/issues/{id}/activities': {'get': {'tags': ['Collaboration'], 'summary': 'Chronological issue audit timeline'}},
            '/projects': {'get': {'tags': ['Projects'], 'summary': 'List projects'}, 'post': {'tags': ['Projects'], 'summary': 'Create project (Admin / PM)'}},
            '/projects/{id}': {'get': {'tags': ['Projects'], 'summary': 'Get project'}, 'put': {'tags': ['Projects'], 'summary': 'Update project (Admin / PM)'}, 'delete': {'tags': ['Projects'], 'summary': 'Delete project (Admin / PM)'}},
            '/sprints': {'get': {'tags': ['Sprints'], 'summary': 'List sprints'}, 'post': {'tags': ['Sprints'], 'summary': 'Create sprint (Admin / PM)'}},
            '/sprints/{id}/board': {'get': {'tags': ['Sprints'], 'summary': 'Get sprint Kanban board grouped by stage'}},
            '/sprints/{id}/assign-issue': {'post': {'tags': ['Sprints'], 'summary': 'Assign issue to sprint (Admin / PM)'}},
            '/backlog': {'get': {'tags': ['Sprints'], 'summary': 'List unassigned backlog issues'}},
            '/users': {'get': {'tags': ['Users'], 'summary': 'List users (Admin / PM)'}, 'post': {'tags': ['Users'], 'summary': 'Create user (Admin only)'}},
            '/users/developers': {'get': {'tags': ['Users'], 'summary': 'List active users with the DEVELOPER role for issue assignment'}},
            '/users/assignees': {'get': {'tags': ['Users'], 'summary': 'Minimal user directory for dropdown assignment'}},
            '/github/config': {'get': {'tags': ['GitHub'], 'summary': 'Get GitHub config (masked secrets)'}, 'post': {'tags': ['GitHub'], 'summary': 'Save GitHub config (Admin / PM)'}},
            '/github/test-connection': {'post': {'tags': ['GitHub'], 'summary': 'Verify real GitHub REST API repository connectivity (Admin / PM)'}},
            '/github/repo': {'get': {'tags': ['GitHub'], 'summary': 'Fetch live GitHub repository details (owner, visibility, default branch)'}},
            '/github/branches': {'get': {'tags': ['GitHub'], 'summary': 'Fetch live repository branches from GitHub REST API'}},
            '/github/commits': {'get': {'tags': ['GitHub'], 'summary': 'Fetch live repository commits with BUG-XXX key detection'}},
            '/github/pulls': {'get': {'tags': ['GitHub'], 'summary': 'Fetch live repository pull requests'}},
            '/github/repo-issues': {'get': {'tags': ['GitHub'], 'summary': 'Fetch live repository GitHub issues'}},
            '/github/sync': {'post': {'tags': ['GitHub'], 'summary': 'Sync live GitHub commits and link/resolve BugFlow issues'}},
            '/github/webhook': {'post': {'tags': ['GitHub'], 'summary': 'Receive HMAC-SHA256 signed GitHub push/ping webhooks', 'security': []}},
            '/ml/status': {'get': {'tags': ['ML'], 'summary': 'Check ML model training status'}},
            '/ml/predict': {'post': {'tags': ['ML'], 'summary': 'Predict issue resolution duration and recommended priority'}},
            '/health': {'get': {'tags': ['Health'], 'summary': 'API health check', 'security': []}},
            '/health/database': {'get': {'tags': ['Health'], 'summary': 'Live PostgreSQL connectivity check', 'security': []}},
        },
    }
    return jsonify(spec), 200


@api_bp.route('/docs', methods=['GET'])
def api_swagger_docs():
    """Self-contained interactive OpenAPI 3.0 documentation viewer."""
    html = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>BugFlow API Documentation (OpenAPI 3.0)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #f0f9ff; color: #0f172a; }
    header { background: linear-gradient(135deg, #0f172a, #1e3a8a); color: #fff; padding: 24px 36px; }
    main { max-width: 1100px; margin: 24px auto; padding: 0 20px; }
    .card { background: rgba(255,255,255,0.85); border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px 20px; margin-bottom: 14px; }
    .method { display: inline-block; font-weight: 800; font-size: 12px; padding: 3px 8px; border-radius: 6px; margin-right: 10px; min-width: 60px; text-align: center; }
    .GET { background: #dbeafe; color: #1d4ed8; }
    .POST { background: #d1fae5; color: #047857; }
    .PUT, .PATCH { background: #fef3c7; color: #b45309; }
    .DELETE { background: #fee2e2; color: #b91c1c; }
    code { font-family: ui-monospace, monospace; font-size: 13px; }
  </style>
</head>
<body>
  <header>
    <h1 style="margin:0 0 6px 0;">BugFlow REST API Reference (v4.0)</h1>
    <p style="margin:0;opacity:0.85;">OpenAPI 3.0 Specification: <a href="/api/openapi.json" style="color:#38bdf8;">/api/openapi.json</a></p>
  </header>
  <main id="routes">Loading OpenAPI specification...</main>
  <script>
    fetch('/api/openapi.json').then(r => r.json()).then(spec => {
      const container = document.getElementById('routes');
      container.innerHTML = '';
      Object.entries(spec.paths).forEach(([path, methods]) => {
        Object.entries(methods).forEach(([method, info]) => {
          const div = document.createElement('div');
          div.className = 'card';
          const sec = info.security && info.security.length === 0 ? 'Public / HMAC' : 'JWT Bearer Required';
          div.innerHTML = `<span class="method ${method.toUpperCase()}">${method.toUpperCase()}</span><code>/api${path}</code> — <strong>${info.summary}</strong> <span style="float:right;font-size:12px;color:#475569;">${sec}</span>`;
          container.appendChild(div);
        });
      });
    });
  </script>
</body>
</html>"""
    return html, 200, {'Content-Type': 'text/html; charset=utf-8'}
