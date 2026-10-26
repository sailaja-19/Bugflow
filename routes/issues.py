from flask import Blueprint, render_template, request, flash, redirect, url_for, abort
from flask_login import login_required, current_user
from extensions import db
from models.issue import Issue
from models.project import Project
from models.user import User
from services.issue_service import IssueService
from utils.decorators import role_required, pm_or_admin_required

issues_bp = Blueprint('issues', __name__)

@issues_bp.route('/issues')
@login_required
def index():
    project_id = request.args.get('project_id', '')
    status = request.args.get('status', '')
    priority = request.args.get('priority', '')
    severity = request.args.get('severity', '')
    assigned_to = request.args.get('assigned_to', '')
    search = request.args.get('search', '')

    issues = IssueService.get_filtered_issues(
        project_id=project_id,
        status=status,
        priority=priority,
        severity=severity,
        assigned_to=assigned_to,
        search_query=search
    )

    projects = Project.query.order_by(Project.name).all()
    developers = User.query.filter(User.role.in_(['DEVELOPER', 'ADMIN', 'PROJECT_MANAGER'])).order_by(User.name).all()

    return render_template(
        'issues.html',
        issues=issues,
        projects=projects,
        developers=developers,
        selected_project=project_id,
        selected_status=status,
        selected_priority=priority,
        selected_severity=severity,
        selected_assigned_to=assigned_to,
        search=search,
        total_count=len(issues)
    )

@issues_bp.route('/issues/<int:issue_id>')
@login_required
def detail(issue_id):
    issue = Issue.query.get_or_404(issue_id)
    developers = User.query.filter(User.role.in_(['DEVELOPER', 'ADMIN', 'PROJECT_MANAGER'])).order_by(User.name).all()
    workflow_steps = [
        {'key': 'OPEN', 'label': 'Reported / Open', 'completed': True},
        {'key': 'IN_PROGRESS', 'label': 'In Progress / Fix', 'completed': issue.status in ('IN_PROGRESS', 'TESTING', 'RESOLVED', 'CLOSED')},
        {'key': 'TESTING', 'label': 'Testing / QA', 'completed': issue.status in ('TESTING', 'RESOLVED', 'CLOSED')},
        {'key': 'RESOLVED', 'label': 'Resolved', 'completed': issue.status in ('RESOLVED', 'CLOSED')},
        {'key': 'CLOSED', 'label': 'Closed', 'completed': issue.status == 'CLOSED'},
    ]
    return render_template('issue_detail.html', issue=issue, developers=developers, workflow_steps=workflow_steps)

@issues_bp.route('/issues/create', methods=['GET', 'POST'])
@login_required
def create():
    projects = Project.query.order_by(Project.name).all()
    developers = User.query.filter(User.role.in_(['DEVELOPER', 'ADMIN', 'PROJECT_MANAGER'])).order_by(User.name).all()

    if not projects:
        flash('Please create a project first before reporting an issue.', 'warning')
        return redirect(url_for('projects.create'))

    if request.method == 'POST':
        title = request.form.get('title', '').strip()
        description = request.form.get('description', '').strip()
        issue_type = request.form.get('issue_type', 'BUG').upper()
        severity = request.form.get('severity', 'MEDIUM').upper()
        priority = request.form.get('priority', 'MEDIUM').upper()
        project_id = request.form.get('project_id')
        assigned_to = request.form.get('assigned_to') or None
        status = request.form.get('status', 'OPEN').upper()

        if not title:
            flash('Issue title is required.', 'danger')
            return render_template('issue_form.html', action='create', issue=None, projects=projects, developers=developers)

        if not project_id:
            flash('Please select a project.', 'danger')
            return render_template('issue_form.html', action='create', issue=None, projects=projects, developers=developers)

        try:
            issue = IssueService.create_issue(
                title=title,
                description=description,
                issue_type=issue_type,
                severity=severity,
                priority=priority,
                project_id=project_id,
                assigned_to=assigned_to,
                created_by=current_user.id,
                status=status
            )
            flash(f"Defect '{issue.issue_key}' created successfully!", 'success')
            return redirect(url_for('issues.detail', issue_id=issue.id))
        except Exception as e:
            db.session.rollback()
            flash(f"Error creating issue: {str(e)}", 'danger')

    return render_template('issue_form.html', action='create', issue=None, projects=projects, developers=developers)

@issues_bp.route('/issues/<int:issue_id>/edit', methods=['GET', 'POST'])
@login_required
def edit(issue_id):
    issue = Issue.query.get_or_404(issue_id)
    projects = Project.query.order_by(Project.name).all()
    developers = User.query.filter(User.role.in_(['DEVELOPER', 'ADMIN', 'PROJECT_MANAGER'])).order_by(User.name).all()

    # Permissions: Dev can only edit if assigned or admin/pm
    if current_user.role == 'DEVELOPER' and issue.assigned_to != current_user.id and not current_user.is_admin():
        flash('You are only permitted to update issues assigned to you.', 'warning')
        return redirect(url_for('issues.detail', issue_id=issue.id))

    if request.method == 'POST':
        title = request.form.get('title', '').strip()
        description = request.form.get('description', '').strip()
        issue_type = request.form.get('issue_type', issue.issue_type).upper()
        severity = request.form.get('severity', issue.severity).upper()
        priority = request.form.get('priority', issue.priority).upper()
        project_id = request.form.get('project_id', issue.project_id)
        assigned_to = request.form.get('assigned_to')
        status = request.form.get('status', issue.status).upper()

        if not title:
            flash('Issue title is required.', 'danger')
            return render_template('issue_form.html', action='edit', issue=issue, projects=projects, developers=developers)

        issue.title = title
        issue.description = description if description else None
        issue.issue_type = issue_type
        issue.severity = severity
        issue.priority = priority
        issue.project_id = int(project_id)
        issue.assigned_to = int(assigned_to) if assigned_to else None
        issue.status = status

        db.session.commit()
        flash(f"Issue '{issue.issue_key}' updated successfully!", 'success')
        return redirect(url_for('issues.detail', issue_id=issue.id))

    return render_template('issue_form.html', action='edit', issue=issue, projects=projects, developers=developers)

@issues_bp.route('/issues/<int:issue_id>/status', methods=['POST'])
@login_required
def update_status(issue_id):
    issue = Issue.query.get_or_404(issue_id)
    new_status = request.form.get('status')
    
    try:
        IssueService.update_issue_status(issue, new_status, current_user)
        flash(f"Status of {issue.issue_key} updated to {issue.display_status}.", 'success')
    except PermissionError as pe:
        flash(str(pe), 'danger')
    except Exception as e:
        flash(f"Error updating status: {str(e)}", 'danger')

    next_url = request.form.get('next')
    if next_url:
        return redirect(next_url)
    return redirect(url_for('issues.detail', issue_id=issue.id))

@issues_bp.route('/issues/<int:issue_id>/delete', methods=['POST'])
@login_required
@pm_or_admin_required
def delete(issue_id):
    issue = Issue.query.get_or_404(issue_id)
    key = issue.issue_key
    db.session.delete(issue)
    db.session.commit()
    flash(f"Defect '{key}' deleted successfully.", 'warning')
    return redirect(url_for('issues.index'))
