from flask import Blueprint, render_template
from flask_login import login_required
from extensions import db
from models.issue import Issue
from models.project import Project
from models.user import User
from sqlalchemy import func

reports_bp = Blueprint('reports', __name__)

@reports_bp.route('/reports')
@login_required
def index():
    total_issues = Issue.query.count()

    # Status distribution
    status_stats = db.session.query(
        Issue.status, func.count(Issue.id)
    ).group_by(Issue.status).all()
    status_data = {s[0]: s[1] for s in status_stats}

    # Priority distribution
    priority_stats = db.session.query(
        Issue.priority, func.count(Issue.id)
    ).group_by(Issue.priority).all()
    priority_data = {p[0]: p[1] for p in priority_stats}

    # Severity distribution
    severity_stats = db.session.query(
        Issue.severity, func.count(Issue.id)
    ).group_by(Issue.severity).all()
    severity_data = {s[0]: s[1] for s in severity_stats}

    # Issues by project
    project_stats = db.session.query(
        Project.name, func.count(Issue.id)
    ).join(Issue, Issue.project_id == Project.id).group_by(Project.name).all()

    # Assigned vs unassigned
    assigned_count = Issue.query.filter(Issue.assigned_to.isnot(None)).count()
    unassigned_count = Issue.query.filter(Issue.assigned_to.is_(None)).count()

    # Calculated metrics
    resolved_count = sum(status_data.get(s, 0) for s in ['RESOLVED', 'CLOSED'])
    resolution_rate = round((resolved_count / total_issues * 100), 1) if total_issues > 0 else 0

    return render_template(
        'reports.html',
        total_issues=total_issues,
        status_data=status_data,
        priority_data=priority_data,
        severity_data=severity_data,
        project_stats=project_stats,
        assigned_count=assigned_count,
        unassigned_count=unassigned_count,
        resolution_rate=resolution_rate,
        total_projects=Project.query.count(),
        total_users=User.query.count()
    )
