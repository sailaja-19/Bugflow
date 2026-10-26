import os
import datetime
from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_login import current_user
import jwt
from werkzeug.utils import secure_filename
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.workflow_state import WorkflowState
from models.sprint import Sprint
from models.comment import Comment
from models.attachment import Attachment
from models.activity import IssueActivity
from sqlalchemy import func, text

api_bp = Blueprint('api', __name__, url_prefix='/api')

def get_upload_folder():
    upload_folder = os.path.join(current_app.root_path, 'uploads')
    os.makedirs(upload_folder, exist_ok=True)
    return upload_folder

def generate_token(user):
    secret = current_app.config.get('SECRET_KEY', 'default-bugflow-secret-key')
    payload = {
        'sub': str(user.id),
        'email': user.email,
        'role': user.role,
        'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=7),
        'iat': datetime.datetime.now(datetime.timezone.utc)
    }
    return jwt.encode(payload, secret, algorithm='HS256')

def get_auth_user():
    auth_header = request.headers.get('Authorization')
    if auth_header and auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
        try:
            secret = current_app.config.get('SECRET_KEY', 'default-bugflow-secret-key')
            payload = jwt.decode(token, secret, algorithms=['HS256'])
            user_id = payload.get('sub')
            if user_id:
                return db.session.get(User, int(user_id))
        except Exception:
            pass
    if current_user and current_user.is_authenticated:
        return current_user
    return None

def log_activity(issue_id, activity_type, old_val=None, new_val=None, details=None):
    user = get_auth_user()
    user_id = user.id if user else None
    activity = IssueActivity(
        issue_id=issue_id,
        user_id=user_id,
        activity_type=activity_type,
        old_value=str(old_val) if old_val is not None else None,
        new_value=str(new_val) if new_val is not None else None,
        details=details
    )
    db.session.add(activity)

# ==============================================================================
# AUTH ENDPOINTS
# ==============================================================================

@api_bp.route('/auth/login', methods=['POST'])
def api_login():
    data = request.get_json(silent=True) or {}
    email = data.get('email', '').strip()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'message': 'Email and password are required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({'message': 'Invalid email or password'}), 401

    token = generate_token(user)
    return jsonify({
        'token': token,
        'user': user.to_dict()
    }), 200

@api_bp.route('/auth/register', methods=['POST'])
def api_register():
    data = request.get_json(silent=True) or {}
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    role = data.get('role', 'TESTER').upper()

    if not name or not email or not password:
        return jsonify({'message': 'Name, email, and password are required'}), 400

    if len(password) < 6:
        return jsonify({'message': 'Password must be at least 6 characters'}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({'message': 'An account with this email already exists'}), 400

    if role not in ('ADMIN', 'PROJECT_MANAGER', 'DEVELOPER', 'TESTER'):
        role = 'TESTER'

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = generate_token(user)
    return jsonify({
        'token': token,
        'user': user.to_dict()
    }), 201

@api_bp.route('/auth/me', methods=['GET'])
def api_me():
    user = get_auth_user()
    if not user:
        return jsonify({'message': 'Unauthorized'}), 401
    return jsonify(user.to_dict()), 200

# ==============================================================================
# DASHBOARD ENDPOINTS
# ==============================================================================

@api_bp.route('/dashboard/stats', methods=['GET'])
def api_dashboard_stats():
    total_issues = Issue.query.count()
    open_issues = Issue.query.filter(Issue.status.in_(['OPEN', 'Open'])).count()
    in_progress = Issue.query.filter(Issue.status.in_(['IN_PROGRESS', 'In Progress'])).count()
    testing_issues = Issue.query.filter(Issue.status.in_(['TESTING', 'Testing'])).count()
    resolved_issues = Issue.query.filter(Issue.status.in_(['RESOLVED', 'Resolved'])).count()
    closed_issues = Issue.query.filter(Issue.status.in_(['CLOSED', 'Closed'])).count()

    total_projects = Project.query.count()
    total_users = User.query.count()
    total_sprints = Sprint.query.count()
    active_sprints = Sprint.query.filter_by(status='ACTIVE').count()

    # Breakdown by Priority
    priority_counts = {
        'CRITICAL': Issue.query.filter_by(priority='CRITICAL').count(),
        'HIGH': Issue.query.filter_by(priority='HIGH').count(),
        'MEDIUM': Issue.query.filter_by(priority='MEDIUM').count(),
        'LOW': Issue.query.filter_by(priority='LOW').count(),
    }

    # Breakdown by Severity
    severity_counts = {
        'CRITICAL': Issue.query.filter_by(severity='CRITICAL').count(),
        'HIGH': Issue.query.filter_by(severity='HIGH').count(),
        'MEDIUM': Issue.query.filter_by(severity='MEDIUM').count(),
        'LOW': Issue.query.filter_by(severity='LOW').count(),
    }

    # Breakdown by Module
    module_counts = {}
    for mod, count in db.session.query(Issue.affected_module, func.count(Issue.id)).group_by(Issue.affected_module).all():
        module_counts[mod or 'Core'] = count

    # Breakdown by Project
    project_counts = {}
    for p in Project.query.all():
        project_counts[p.name] = len(p.issues)

    return jsonify({
        'totalIssues': total_issues,
        'openIssues': open_issues,
        'inProgressIssues': in_progress,
        'testingIssues': testing_issues,
        'resolvedIssues': resolved_issues,
        'closedIssues': closed_issues,
        'totalProjects': total_projects,
        'totalUsers': total_users,
        'totalSprints': total_sprints,
        'activeSprints': active_sprints,
        'issuesByPriority': priority_counts,
        'severityCounts': severity_counts,
        'issuesByModule': module_counts,
        'issuesByProject': project_counts,
    }), 200

@api_bp.route('/dashboard/recent-issues', methods=['GET'])
def api_dashboard_recent_issues():
    issues = Issue.query.order_by(Issue.created_at.desc()).limit(10).all()
    return jsonify([i.to_dict() for i in issues]), 200

# ==============================================================================
# ISSUES ENDPOINTS (Classification, Prioritization & Lifecycle)
# ==============================================================================

@api_bp.route('/issues', methods=['GET'])
def api_get_issues():
    query = Issue.query

    status = request.args.get('status')
    if status and status != 'ALL':
        query = query.filter(Issue.status == status)

    severity = request.args.get('severity')
    if severity and severity != 'ALL':
        query = query.filter(Issue.severity == severity)

    priority = request.args.get('priority')
    if priority and priority != 'ALL':
        query = query.filter(Issue.priority == priority)

    project_id = request.args.get('projectId') or request.args.get('project_id')
    if project_id and project_id != 'ALL':
        query = query.filter(Issue.project_id == int(project_id))

    sprint_id = request.args.get('sprintId') or request.args.get('sprint_id')
    if sprint_id and sprint_id != 'ALL':
        if sprint_id == 'BACKLOG':
            query = query.filter(Issue.sprint_id.is_(None))
        else:
            query = query.filter(Issue.sprint_id == int(sprint_id))

    assigned_to = request.args.get('assignedTo') or request.args.get('assignedToId') or request.args.get('assigned_to')
    if assigned_to and assigned_to != 'ALL':
        query = query.filter(Issue.assigned_to == int(assigned_to))

    module = request.args.get('affectedModule') or request.args.get('module')
    if module and module != 'ALL':
        query = query.filter(Issue.affected_module == module)

    search = request.args.get('search', '').strip()
    if search:
        search_pattern = f"%{search}%"
        query = query.filter(
            (Issue.title.ilike(search_pattern)) |
            (Issue.issue_key.ilike(search_pattern)) |
            (Issue.description.ilike(search_pattern)) |
            (Issue.affected_module.ilike(search_pattern))
        )

    issues = query.order_by(Issue.created_at.desc()).all()
    return jsonify([i.to_dict() for i in issues]), 200

@api_bp.route('/issues/<int:issue_id>', methods=['GET'])
def api_get_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': f'Issue with ID {issue_id} not found'}), 404
    return jsonify(issue.to_dict()), 200

@api_bp.route('/issues/key/<string:issue_key>', methods=['GET'])
def api_get_issue_by_key(issue_key):
    issue = Issue.query.filter_by(issue_key=issue_key).first()
    if not issue:
        return jsonify({'message': f'Issue with key {issue_key} not found'}), 404
    return jsonify(issue.to_dict()), 200

@api_bp.route('/issues', methods=['POST'])
def api_create_issue():
    data = request.get_json(silent=True) or {}
    title = data.get('title', '').strip()
    if not title:
        return jsonify({'message': 'Title is required'}), 400

    project_id = data.get('projectId') or data.get('project_id')
    if not project_id:
        return jsonify({'message': 'Project ID is required'}), 400

    issue_type = data.get('issueType') or data.get('issue_type') or 'BUG'
    prefix = 'FEAT' if issue_type in ('FEATURE_REQUEST', 'FEATURE') else 'BUG'
    issue_key = Issue.generate_next_key(prefix=prefix)

    current_auth = get_auth_user()
    created_by_id = current_auth.id if current_auth else None

    assigned_to_id = data.get('assignedToId') or data.get('assignedTo') or data.get('assigned_to')
    if assigned_to_id:
        assigned_to_id = int(assigned_to_id)

    sprint_id = data.get('sprintId') or data.get('sprint_id')
    if sprint_id:
        sprint_id = int(sprint_id)

    severity = (data.get('severity') or 'HIGH').upper()
    priority = (data.get('priority') or 'HIGH').upper()
    affected_module = (data.get('affectedModule') or data.get('affected_module') or 'Core').strip()

    issue = Issue(
        issue_key=issue_key,
        title=title,
        description=data.get('description', ''),
        issue_type=issue_type,
        severity=severity,
        priority=priority,
        status=data.get('status', 'OPEN').upper(),
        affected_module=affected_module,
        project_id=int(project_id),
        sprint_id=sprint_id,
        created_by=created_by_id,
        assigned_to=assigned_to_id,
        story_points=data.get('storyPoints') or data.get('story_points') or 1,
        resolution_notes=data.get('resolutionNotes') or data.get('resolution_notes')
    )
    db.session.add(issue)
    db.session.commit()

    # Log Creation Activity
    log_activity(
        issue_id=issue.id,
        activity_type='CREATED',
        new_val=issue.status,
        details=f"Issue {issue.issue_key} created with type '{issue.display_type}', severity '{issue.severity}', priority '{issue.priority}', module '{issue.affected_module}'"
    )
    db.session.commit()

    return jsonify(issue.to_dict()), 201

@api_bp.route('/issues/<int:issue_id>', methods=['PUT'])
def api_update_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}

    # Check status transition validity if status is changing
    new_status = data.get('status')
    if new_status and new_status != issue.status:
        if not Issue.is_valid_transition(issue.status, new_status):
            allowed = Issue.get_allowed_transitions(issue.status)
            return jsonify({
                'message': f"Invalid workflow transition from '{issue.status}' to '{new_status}'. Permitted transitions: {allowed}",
                'currentStatus': issue.status,
                'attemptedStatus': new_status,
                'allowedTransitions': allowed
            }), 400

        old_status = issue.status
        issue.status = new_status
        log_activity(
            issue_id=issue.id,
            activity_type='STATUS_CHANGE',
            old_val=old_status,
            new_val=new_status,
            details=f"Workflow transitioned from {old_status} to {new_status}"
        )

    if 'title' in data:
        issue.title = data['title']
    if 'description' in data:
        issue.description = data['description']
    if 'issueType' in data or 'issue_type' in data:
        issue.issue_type = data.get('issueType') or data.get('issue_type')
    if 'severity' in data:
        issue.severity = data['severity'].upper()
    if 'priority' in data:
        issue.priority = data['priority'].upper()
    if 'affectedModule' in data or 'affected_module' in data:
        issue.affected_module = data.get('affectedModule') or data.get('affected_module') or 'Core'
    if 'resolutionNotes' in data or 'resolution_notes' in data:
        issue.resolution_notes = data.get('resolutionNotes') or data.get('resolution_notes')
    if 'storyPoints' in data or 'story_points' in data:
        issue.story_points = data.get('storyPoints') or data.get('story_points')

    if 'projectId' in data or 'project_id' in data:
        p_id = data.get('projectId') or data.get('project_id')
        if p_id:
            issue.project_id = int(p_id)

    if 'sprintId' in data or 'sprint_id' in data:
        s_id = data.get('sprintId') or data.get('sprint_id')
        old_sprint_id = issue.sprint_id
        issue.sprint_id = int(s_id) if s_id else None
        if old_sprint_id != issue.sprint_id:
            log_activity(
                issue_id=issue.id,
                activity_type='SPRINT_ASSIGNED',
                old_val=old_sprint_id,
                new_val=issue.sprint_id,
                details=f"Sprint assignment changed to {issue.sprint.name if issue.sprint else 'Backlog'}"
            )

    if 'assignedToId' in data or 'assignedTo' in data or 'assigned_to' in data:
        a_id = data.get('assignedToId') or data.get('assignedTo') or data.get('assigned_to')
        new_assignee_id = int(a_id) if a_id else None
        if new_assignee_id != issue.assigned_to:
            old_name = issue.assignee.name if issue.assignee else 'Unassigned'
            issue.assigned_to = new_assignee_id
            new_assignee = db.session.get(User, new_assignee_id) if new_assignee_id else None
            new_name = new_assignee.name if new_assignee else 'Unassigned'
            log_activity(
                issue_id=issue.id,
                activity_type='ASSIGNMENT',
                old_val=old_name,
                new_val=new_name,
                details=f"Assigned to {new_name}"
            )

    db.session.commit()
    return jsonify(issue.to_dict()), 200

@api_bp.route('/issues/<int:issue_id>', methods=['DELETE'])
def api_delete_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    db.session.delete(issue)
    db.session.commit()
    return jsonify({'message': f'Issue {issue.issue_key} deleted successfully'}), 200

@api_bp.route('/issues/<int:issue_id>/status', methods=['PATCH'])
def api_update_issue_status(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    new_status = (data.get('status') or '').strip().upper()
    if not new_status:
        return jsonify({'message': 'Status is required'}), 400

    # Workflow transition validation
    if not Issue.is_valid_transition(issue.status, new_status):
        allowed = Issue.get_allowed_transitions(issue.status)
        return jsonify({
            'message': f"Invalid workflow transition from '{issue.status}' to '{new_status}'. Allowed transitions: {allowed}",
            'currentStatus': issue.status,
            'attemptedStatus': new_status,
            'allowedTransitions': allowed
        }), 400

    old_status = issue.status
    issue.status = new_status
    if 'resolutionNotes' in data or 'resolution_notes' in data:
        issue.resolution_notes = data.get('resolutionNotes') or data.get('resolution_notes')

    log_activity(
        issue_id=issue.id,
        activity_type='STATUS_CHANGE',
        old_val=old_status,
        new_val=new_status,
        details=issue.resolution_notes or f"Status changed from {old_status} to {new_status}"
    )

    db.session.commit()
    return jsonify(issue.to_dict()), 200

@api_bp.route('/issues/<int:issue_id>/assign', methods=['PATCH'])
def api_assign_issue(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    dev_id = data.get('developerId') or data.get('assignedToId') or data.get('assigned_to')
    new_assignee_id = int(dev_id) if dev_id else None

    old_name = issue.assignee.name if issue.assignee else 'Unassigned'
    issue.assigned_to = new_assignee_id
    new_assignee = db.session.get(User, new_assignee_id) if new_assignee_id else None
    new_name = new_assignee.name if new_assignee else 'Unassigned'

    log_activity(
        issue_id=issue.id,
        activity_type='ASSIGNMENT',
        old_val=old_name,
        new_val=new_name,
        details=f"Assigned to {new_name}"
    )

    db.session.commit()
    return jsonify(issue.to_dict()), 200

# ==============================================================================
# PRIORITY ADVISOR (Issue Classification & Prioritization)
# ==============================================================================

@api_bp.route('/issues/priority-advisor', methods=['POST'])
def api_priority_advisor():
    data = request.get_json(silent=True) or {}
    severity = (data.get('severity') or 'HIGH').upper()
    impact = (data.get('businessImpact') or data.get('impact') or 'MEDIUM').upper()
    module = data.get('affectedModule') or data.get('module') or 'Core'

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
        'reasoning': reasoning
    }), 200

# ==============================================================================
# COLLABORATION MODULE: COMMENTS
# ==============================================================================

@api_bp.route('/issues/<int:issue_id>/comments', methods=['GET'])
def api_get_comments(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    comments = Comment.query.filter_by(issue_id=issue_id).order_by(Comment.created_at.asc()).all()
    return jsonify([c.to_dict() for c in comments]), 200

@api_bp.route('/issues/<int:issue_id>/comments', methods=['POST'])
def api_add_comment(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    data = request.get_json(silent=True) or {}
    content = (data.get('content') or '').strip()
    if not content:
        return jsonify({'message': 'Comment content cannot be empty'}), 400

    user = get_auth_user()
    user_id = user.id if user else None

    comment = Comment(
        issue_id=issue_id,
        user_id=user_id,
        content=content
    )
    db.session.add(comment)
    db.session.commit()

    log_activity(
        issue_id=issue_id,
        activity_type='COMMENT_ADDED',
        details=f"Added a comment: {content[:80]}..." if len(content) > 80 else f"Added a comment: {content}"
    )
    db.session.commit()

    return jsonify(comment.to_dict()), 201

@api_bp.route('/comments/<int:comment_id>', methods=['DELETE'])
def api_delete_comment(comment_id):
    comment = db.session.get(Comment, comment_id)
    if not comment:
        return jsonify({'message': 'Comment not found'}), 404

    db.session.delete(comment)
    db.session.commit()
    return jsonify({'message': 'Comment deleted successfully'}), 200

# ==============================================================================
# COLLABORATION MODULE: ATTACHMENTS
# ==============================================================================

@api_bp.route('/issues/<int:issue_id>/attachments', methods=['GET'])
def api_get_attachments(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    attachments = Attachment.query.filter_by(issue_id=issue_id).order_by(Attachment.uploaded_at.desc()).all()
    return jsonify([a.to_dict() for a in attachments]), 200

@api_bp.route('/issues/<int:issue_id>/attachments', methods=['POST'])
def api_upload_attachment(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    if 'file' not in request.files:
        return jsonify({'message': 'No file part in the request'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'message': 'No selected file'}), 400

    original_filename = file.filename
    clean_name = secure_filename(original_filename) or f"upload_{int(datetime.datetime.now().timestamp())}"
    unique_filename = f"{issue.issue_key}_{int(datetime.datetime.now().timestamp())}_{clean_name}"

    upload_dir = get_upload_folder()
    file_path = os.path.join(upload_dir, unique_filename)
    file.save(file_path)

    file_size = os.path.getsize(file_path)
    user = get_auth_user()
    user_id = user.id if user else None

    attachment = Attachment(
        issue_id=issue_id,
        filename=unique_filename,
        original_filename=original_filename,
        file_path=file_path,
        file_size=file_size,
        content_type=file.content_type,
        uploaded_by=user_id
    )
    db.session.add(attachment)
    db.session.commit()

    log_activity(
        issue_id=issue_id,
        activity_type='ATTACHMENT_ADDED',
        details=f"Uploaded attachment '{original_filename}' ({file_size} bytes)"
    )
    db.session.commit()

    return jsonify(attachment.to_dict()), 201

@api_bp.route('/attachments/<int:attachment_id>/download', methods=['GET'])
def api_download_attachment(attachment_id):
    attachment = db.session.get(Attachment, attachment_id)
    if not attachment:
        return jsonify({'message': 'Attachment not found'}), 404

    upload_dir = get_upload_folder()
    return send_from_directory(
        upload_dir,
        attachment.filename,
        as_attachment=True,
        download_name=attachment.original_filename
    )

@api_bp.route('/attachments/<int:attachment_id>', methods=['DELETE'])
def api_delete_attachment(attachment_id):
    attachment = db.session.get(Attachment, attachment_id)
    if not attachment:
        return jsonify({'message': 'Attachment not found'}), 404

    # Try removing file from disk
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
def api_get_issue_activities(issue_id):
    issue = db.session.get(Issue, issue_id)
    if not issue:
        return jsonify({'message': 'Issue not found'}), 404

    activities = IssueActivity.query.filter_by(issue_id=issue_id).order_by(IssueActivity.created_at.desc()).all()
    return jsonify([a.to_dict() for a in activities]), 200

# ==============================================================================
# SPRINT PLANNING & BACKLOG MANAGEMENT ENDPOINTS
# ==============================================================================

@api_bp.route('/sprints', methods=['GET'])
def api_get_sprints():
    query = Sprint.query
    project_id = request.args.get('projectId') or request.args.get('project_id')
    if project_id and project_id != 'ALL':
        query = query.filter(Sprint.project_id == int(project_id))

    status = request.args.get('status')
    if status and status != 'ALL':
        query = query.filter(Sprint.status == status)

    sprints = query.order_by(Sprint.created_at.desc()).all()
    return jsonify([s.to_dict() for s in sprints]), 200

@api_bp.route('/sprints/<int:sprint_id>', methods=['GET'])
def api_get_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    res = sprint.to_dict()
    res['issues'] = [i.to_dict() for i in sprint.issues]
    return jsonify(res), 200

@api_bp.route('/sprints', methods=['POST'])
def api_create_sprint():
    data = request.get_json(silent=True) or {}
    name = (data.get('name') or '').strip()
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

    sprint = Sprint(
        name=name,
        goal=data.get('goal', ''),
        start_date=start_date,
        end_date=end_date,
        status=(data.get('status') or 'PLANNED').upper(),
        project_id=int(project_id)
    )
    db.session.add(sprint)
    db.session.commit()

    return jsonify(sprint.to_dict()), 201

@api_bp.route('/sprints/<int:sprint_id>', methods=['PUT'])
def api_update_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'name' in data and data['name'].strip():
        sprint.name = data['name'].strip()
    if 'goal' in data:
        sprint.goal = data['goal']
    if 'status' in data and data['status'].upper() in ('PLANNED', 'ACTIVE', 'COMPLETED'):
        sprint.status = data['status'].upper()

    if 'startDate' in data or 'start_date' in data:
        try:
            sprint.start_date = datetime.date.fromisoformat(data.get('startDate') or data.get('start_date'))
        except Exception:
            pass

    if 'endDate' in data or 'end_date' in data:
        try:
            sprint.end_date = datetime.date.fromisoformat(data.get('endDate') or data.get('end_date'))
        except Exception:
            pass

    db.session.commit()
    return jsonify(sprint.to_dict()), 200

@api_bp.route('/sprints/<int:sprint_id>/status', methods=['PATCH'])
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
def api_delete_sprint(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    # Move issues to backlog before deleting sprint
    for iss in sprint.issues:
        iss.sprint_id = None

    db.session.delete(sprint)
    db.session.commit()
    return jsonify({'message': f'Sprint {sprint.name} deleted successfully'}), 200

@api_bp.route('/sprints/<int:sprint_id>/board', methods=['GET'])
def api_get_sprint_board(sprint_id):
    sprint = db.session.get(Sprint, sprint_id)
    if not sprint:
        return jsonify({'message': 'Sprint not found'}), 404

    columns = {
        'OPEN': [],
        'IN_PROGRESS': [],
        'TESTING': [],
        'RESOLVED': [],
        'CLOSED': []
    }

    for iss in sprint.issues:
        st = iss.status.upper().replace(' ', '_')
        if st in columns:
            columns[st].append(iss.to_dict())
        else:
            columns['OPEN'].append(iss.to_dict())

    return jsonify({
        'sprint': sprint.to_dict(),
        'columns': columns
    }), 200

@api_bp.route('/sprints/<int:sprint_id>/assign-issue', methods=['POST'])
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

    old_sprint = issue.sprint.name if issue.sprint else 'Backlog'
    issue.sprint_id = sprint.id
    log_activity(
        issue_id=issue.id,
        activity_type='SPRINT_ASSIGNED',
        old_val=old_sprint,
        new_val=sprint.name,
        details=f"Assigned to sprint '{sprint.name}'"
    )
    db.session.commit()
    return jsonify(issue.to_dict()), 200

@api_bp.route('/backlog', methods=['GET'])
def api_get_backlog():
    query = Issue.query.filter(Issue.sprint_id.is_(None))

    project_id = request.args.get('projectId') or request.args.get('project_id')
    if project_id and project_id != 'ALL':
        query = query.filter(Issue.project_id == int(project_id))

    issues = query.order_by(Issue.created_at.desc()).all()
    return jsonify([i.to_dict() for i in issues]), 200

# ==============================================================================
# PROJECTS ENDPOINTS
# ==============================================================================

@api_bp.route('/projects', methods=['GET'])
def api_get_projects():
    projects = Project.query.order_by(Project.id.asc()).all()
    return jsonify([p.to_dict() for p in projects]), 200

@api_bp.route('/projects/<int:project_id>', methods=['GET'])
def api_get_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'message': 'Project not found'}), 404
    return jsonify(project.to_dict()), 200

@api_bp.route('/projects', methods=['POST'])
def api_create_project():
    data = request.get_json(silent=True) or {}
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'message': 'Project name is required'}), 400

    if Project.query.filter_by(name=name).first():
        return jsonify({'message': f'Project with name "{name}" already exists'}), 400

    current_auth = get_auth_user()
    created_by_id = current_auth.id if current_auth else None

    project = Project(
        name=name,
        description=data.get('description', ''),
        created_by=created_by_id
    )
    db.session.add(project)
    db.session.commit()
    return jsonify(project.to_dict()), 201

@api_bp.route('/projects/<int:project_id>', methods=['PUT'])
def api_update_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({'message': 'Project not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'name' in data and data['name'].strip():
        project.name = data['name'].strip()
    if 'description' in data:
        project.description = data['description']

    db.session.commit()
    return jsonify(project.to_dict()), 200

@api_bp.route('/projects/<int:project_id>', methods=['DELETE'])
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

@api_bp.route('/users', methods=['GET'])
def api_get_users():
    role = request.args.get('role')
    query = User.query
    if role and role != 'ALL':
        query = query.filter_by(role=role)
    users = query.order_by(User.name.asc()).all()
    return jsonify([u.to_dict() for u in users]), 200

@api_bp.route('/users/<int:user_id>', methods=['GET'])
def api_get_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404
    return jsonify(user.to_dict()), 200

@api_bp.route('/users', methods=['POST'])
def api_create_user():
    data = request.get_json(silent=True) or {}
    name = data.get('name', '').strip()
    email = data.get('email', '').strip()
    password = data.get('password', 'password123')
    role = data.get('role', 'DEVELOPER').strip().upper()

    if not name or not email:
        return jsonify({'message': 'Name and email are required'}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({'message': f'User with email {email} already exists'}), 400

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return jsonify(user.to_dict()), 201

@api_bp.route('/users/<int:user_id>', methods=['PUT'])
def api_update_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404

    data = request.get_json(silent=True) or {}
    if 'name' in data and data['name'].strip():
        user.name = data['name'].strip()
    if 'role' in data and data['role'].strip():
        user.role = data['role'].strip().upper()
    if 'password' in data and data['password']:
        user.set_password(data['password'])

    db.session.commit()
    return jsonify(user.to_dict()), 200

@api_bp.route('/users/<int:user_id>', methods=['DELETE'])
def api_delete_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'message': 'User not found'}), 404

    db.session.delete(user)
    db.session.commit()
    return jsonify({'message': f'User {user.email} deleted successfully'}), 200

# ==============================================================================
# WORKFLOW STATES ENDPOINTS
# ==============================================================================

@api_bp.route('/workflow-states', methods=['GET'])
def api_get_workflow_states():
    states = WorkflowState.query.order_by(WorkflowState.id.asc()).all()
    return jsonify([s.to_dict() for s in states]), 200

@api_bp.route('/workflow-states', methods=['POST'])
def api_create_workflow_state():
    data = request.get_json(silent=True) or {}
    state_name = (data.get('stateName') or data.get('state_name') or '').strip()
    if not state_name:
        return jsonify({'message': 'State name is required'}), 400

    if WorkflowState.query.filter_by(state_name=state_name).first():
        return jsonify({'message': f'State "{state_name}" already exists'}), 400

    ws = WorkflowState(state_name=state_name)
    db.session.add(ws)
    db.session.commit()
    return jsonify(ws.to_dict()), 201

@api_bp.route('/workflow-states/<int:state_id>', methods=['DELETE'])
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
        'timestamp': datetime.datetime.now(datetime.timezone.utc).isoformat()
    }), 200

@api_bp.route('/health/database', methods=['GET'])
def api_health_database():
    try:
        db.session.execute(text('SELECT 1'))
        db_name = os.environ.get('DB_NAME', 'bugflow_db')
        return jsonify({
            'connected': True,
            'status': 'CONNECTED',
            'databaseName': db_name,
            'host': os.environ.get('DB_HOST', 'localhost'),
            'port': os.environ.get('DB_PORT', '5432'),
            'driver': 'psycopg',
            'message': f'Successfully connected to PostgreSQL database {db_name}',
            'serverTime': datetime.datetime.now(datetime.timezone.utc).isoformat()
        }), 200
    except Exception as e:
        return jsonify({
            'connected': False,
            'status': 'DISCONNECTED',
            'error': str(e)
        }), 500
