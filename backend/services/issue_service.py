from extensions import db
from models.issue import Issue
from models.user import User
from models.project import Project

class IssueService:
    VALID_STATUSES = ['OPEN', 'IN_PROGRESS', 'TESTING', 'RESOLVED', 'CLOSED']
    VALID_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']
    VALID_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']
    VALID_TYPES = ['BUG', 'FEATURE_REQUEST', 'ENHANCEMENT', 'TASK']

    @staticmethod
    def get_filtered_issues(project_id=None, status=None, priority=None, severity=None, assigned_to=None, search_query=None):
        query = Issue.query

        if project_id:
            try:
                query = query.filter(Issue.project_id == int(project_id))
            except ValueError:
                pass

        if status:
            query = query.filter(Issue.status == status.upper())

        if priority:
            query = query.filter(Issue.priority == priority.upper())

        if severity:
            query = query.filter(Issue.severity == severity.upper())

        if assigned_to:
            try:
                query = query.filter(Issue.assigned_to == int(assigned_to))
            except ValueError:
                pass

        if search_query:
            term = f"%{search_query.strip()}%"
            query = query.filter(
                (Issue.title.ilike(term)) |
                (Issue.issue_key.ilike(term)) |
                (Issue.description.ilike(term))
            )

        return query.order_by(Issue.created_at.desc(), Issue.id.desc()).all()

    @staticmethod
    def create_issue(title, description, issue_type, severity, priority, project_id, assigned_to=None, created_by=None, status='OPEN'):
        prefix = 'FEAT' if issue_type == 'FEATURE_REQUEST' else 'BUG'
        key = Issue.generate_next_key(prefix=prefix)

        issue = Issue(
            issue_key=key,
            title=title.strip(),
            description=description.strip() if description else None,
            issue_type=issue_type.upper(),
            severity=severity.upper(),
            priority=priority.upper(),
            status=status.upper(),
            project_id=int(project_id),
            assigned_to=int(assigned_to) if assigned_to else None,
            created_by=int(created_by) if created_by else None
        )
        db.session.add(issue)
        db.session.commit()
        return issue

    @staticmethod
    def update_issue_status(issue, new_status, user):
        new_status = new_status.upper()
        if new_status not in IssueService.VALID_STATUSES:
            raise ValueError(f"Invalid status: {new_status}")
            
        # Role permission checks:
        # Developers can update status to IN_PROGRESS or RESOLVED
        # Testers can update to TESTING or REOPEN/CLOSED
        # Admin / PM can update to any status
        if user.role == 'DEVELOPER' and issue.assigned_to != user.id and not user.is_admin():
            raise PermissionError("Developers can only update status of issues assigned to them.")

        issue.status = new_status
        db.session.commit()
        return issue
