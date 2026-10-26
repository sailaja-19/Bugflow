from datetime import datetime, date
from extensions import db

class Sprint(db.Model):
    __tablename__ = 'sprints'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    name = db.Column(db.String(150), nullable=False)
    goal = db.Column(db.Text, nullable=True)
    start_date = db.Column(db.Date, nullable=True)
    end_date = db.Column(db.Date, nullable=True)
    status = db.Column(db.String(50), nullable=False, default='PLANNED')  # PLANNED, ACTIVE, COMPLETED
    project_id = db.Column(db.BigInteger, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)

    # Relationships
    project = db.relationship('Project', backref=db.backref('sprints', lazy='dynamic', cascade='all, delete-orphan'))
    issues = db.relationship('Issue', back_populates='sprint', foreign_keys='Issue.sprint_id')

    @property
    def display_status(self):
        status_map = {
            'PLANNED': 'Planned',
            'ACTIVE': 'Active',
            'COMPLETED': 'Completed'
        }
        return status_map.get(self.status, self.status.title())

    def to_dict(self):
        issues_list = self.issues if hasattr(self, 'issues') and self.issues is not None else []
        total_count = len(issues_list)
        open_count = sum(1 for i in issues_list if i.status in ('OPEN', 'Open'))
        in_progress_count = sum(1 for i in issues_list if i.status in ('IN_PROGRESS', 'In Progress'))
        testing_count = sum(1 for i in issues_list if i.status in ('TESTING', 'Testing'))
        resolved_count = sum(1 for i in issues_list if i.status in ('RESOLVED', 'Resolved'))
        closed_count = sum(1 for i in issues_list if i.status in ('CLOSED', 'Closed'))

        return {
            'id': self.id,
            'name': self.name,
            'goal': self.goal or '',
            'startDate': self.start_date.isoformat() if self.start_date else None,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'endDate': self.end_date.isoformat() if self.end_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'status': self.status,
            'displayStatus': self.display_status,
            'projectId': self.project_id,
            'project_id': self.project_id,
            'projectName': self.project.name if self.project else None,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'totalIssues': total_count,
            'openIssues': open_count,
            'inProgressIssues': in_progress_count,
            'testingIssues': testing_count,
            'resolvedIssues': resolved_count,
            'closedIssues': closed_count,
            'completionPercentage': round(((resolved_count + closed_count) / total_count * 100) if total_count > 0 else 0, 1),
        }

    def __repr__(self):
        return f"<Sprint {self.id}: {self.name} ({self.status})>"
