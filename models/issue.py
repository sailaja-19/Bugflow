from datetime import datetime
from extensions import db
import re

class Issue(db.Model):
    __tablename__ = 'issues'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    issue_key = db.Column(db.String(50), unique=True, nullable=False, index=True)
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    issue_type = db.Column(db.String(50), nullable=False)  # BUG, FEATURE_REQUEST, ENHANCEMENT, TASK, SUPPORT_TICKET, TECHNICAL_DEBT
    severity = db.Column(db.String(50), nullable=False, index=True)    # CRITICAL, HIGH, MEDIUM, LOW
    priority = db.Column(db.String(50), nullable=False, index=True)    # CRITICAL, HIGH, MEDIUM, LOW
    status = db.Column(db.String(50), nullable=False, default='OPEN', index=True)      # OPEN, IN_PROGRESS, TESTING, RESOLVED, CLOSED
    affected_module = db.Column(db.String(100), nullable=False, default='Core', index=True)  # Authentication, Payment, Checkout, Dashboard, API, etc.
    project_id = db.Column(db.BigInteger, db.ForeignKey('projects.id', ondelete='CASCADE'), nullable=False, index=True)
    sprint_id = db.Column(db.BigInteger, db.ForeignKey('sprints.id', ondelete='SET NULL'), nullable=True, index=True)
    created_by = db.Column(db.BigInteger, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    assigned_to = db.Column(db.BigInteger, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    resolution_notes = db.Column(db.Text, nullable=True)
    story_points = db.Column(db.Integer, nullable=True, default=1)
    resolved_at = db.Column(db.DateTime, nullable=True)  # Timestamp when issue reached RESOLVED/CLOSED
    created_at = db.Column(db.DateTime, default=datetime.now, index=True)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)

    # Relationships
    project = db.relationship('Project', back_populates='issues')
    sprint = db.relationship('Sprint', back_populates='issues', foreign_keys=[sprint_id])
    reporter = db.relationship('User', back_populates='created_issues', foreign_keys=[created_by])
    assignee = db.relationship('User', back_populates='assigned_issues', foreign_keys=[assigned_to])
    comments = db.relationship('Comment', back_populates='issue', cascade='all, delete-orphan', order_by='Comment.created_at.asc()')
    attachments = db.relationship('Attachment', back_populates='issue', cascade='all, delete-orphan', order_by='Attachment.uploaded_at.desc()')
    activities = db.relationship('IssueActivity', back_populates='issue', cascade='all, delete-orphan', order_by='IssueActivity.created_at.desc()')

    # Workflow Permitted Transitions Map (Mentor Lifecycle: Open -> In Progress -> Testing -> Resolved -> Closed)
    VALID_TRANSITIONS = {
        'OPEN': ['IN_PROGRESS'],
        'IN_PROGRESS': ['TESTING', 'RESOLVED', 'OPEN'],
        'TESTING': ['RESOLVED', 'IN_PROGRESS'],
        'RESOLVED': ['CLOSED', 'IN_PROGRESS', 'OPEN'],
        'CLOSED': ['OPEN', 'IN_PROGRESS']
    }

    @classmethod
    def is_valid_transition(cls, from_status, to_status):
        f = (from_status or 'OPEN').upper().replace(' ', '_')
        t = (to_status or '').upper().replace(' ', '_')
        if f == t:
            return True
        allowed = cls.VALID_TRANSITIONS.get(f, [])
        return t in allowed

    @classmethod
    def get_allowed_transitions(cls, from_status):
        f = (from_status or 'OPEN').upper().replace(' ', '_')
        return cls.VALID_TRANSITIONS.get(f, [])

    @classmethod
    def find_transition_path(cls, from_status, to_status):
        f = (from_status or 'OPEN').upper().replace(' ', '_')
        t = (to_status or '').upper().replace(' ', '_')
        if f == t:
            return []
        from collections import deque
        queue = deque([(f, [])])
        visited = {f}
        while queue:
            curr, path = queue.popleft()
            for neighbor in cls.VALID_TRANSITIONS.get(curr, []):
                if neighbor == t:
                    return path + [neighbor]
                if neighbor not in visited:
                    visited.add(neighbor)
                    queue.append((neighbor, path + [neighbor]))
        return None

    @classmethod
    def calculate_priority_score(cls, severity, impact='MEDIUM'):
        sev_weights = {'CRITICAL': 40, 'HIGH': 30, 'MEDIUM': 20, 'LOW': 10}
        imp_weights = {'CRITICAL': 40, 'HIGH': 30, 'MEDIUM': 20, 'LOW': 10}
        s_score = sev_weights.get(severity.upper(), 20)
        i_score = imp_weights.get(impact.upper(), 20)
        total = s_score + i_score
        if total >= 70:
            return 'CRITICAL', total
        elif total >= 50:
            return 'HIGH', total
        elif total >= 30:
            return 'MEDIUM', total
        return 'LOW', total

    @classmethod
    def generate_next_key(cls, prefix='BUG'):
        latest = cls.query.filter(cls.issue_key.like(f"{prefix}-%")).order_by(cls.id.desc()).first()
        if latest:
            match = re.search(r'(\d+)$', latest.issue_key)
            if match:
                num = int(match.group(1)) + 1
                return f"{prefix}-{num:03d}"
        count = cls.query.count() + 1
        return f"{prefix}-{count:03d}"

    @property
    def display_type(self):
        type_map = {
            'BUG': 'Bug',
            'FEATURE_REQUEST': 'Feature Request',
            'ENHANCEMENT': 'Enhancement',
            'TASK': 'Task',
            'SUPPORT_TICKET': 'Support Ticket',
            'TECHNICAL_DEBT': 'Technical Debt'
        }
        return type_map.get(self.issue_type, self.issue_type.title())

    @property
    def display_status(self):
        status_map = {
            'OPEN': 'Open',
            'IN_PROGRESS': 'In Progress',
            'TESTING': 'Testing',
            'RESOLVED': 'Resolved',
            'CLOSED': 'Closed'
        }
        return status_map.get(self.status, self.status.replace('_', ' ').title())

    @property
    def display_priority(self):
        priority_map = {
            'CRITICAL': 'Critical',
            'HIGH': 'High',
            'MEDIUM': 'Medium',
            'LOW': 'Low'
        }
        return priority_map.get(self.priority, self.priority.title())

    @property
    def display_severity(self):
        severity_map = {
            'CRITICAL': 'Critical',
            'HIGH': 'High',
            'MEDIUM': 'Medium',
            'LOW': 'Low'
        }
        return severity_map.get(self.severity, self.severity.title())

    @property
    def status_badge_class(self):
        s = self.status.upper()
        if s in ('OPEN',):
            return 'status-open'
        elif s in ('IN_PROGRESS', 'IN PROGRESS'):
            return 'status-in-progress'
        elif s in ('TESTING',):
            return 'status-testing'
        elif s in ('RESOLVED',):
            return 'status-resolved'
        elif s in ('CLOSED',):
            return 'status-closed'
        return 'status-default'

    @property
    def priority_badge_class(self):
        p = self.priority.upper()
        if p == 'CRITICAL':
            return 'priority-critical'
        elif p == 'HIGH':
            return 'priority-high'
        elif p == 'MEDIUM':
            return 'priority-medium'
        elif p == 'LOW':
            return 'priority-low'
        return 'priority-default'

    def to_dict(self):
        return {
            'id': self.id,
            'issueKey': self.issue_key,
            'issue_key': self.issue_key,
            'title': self.title,
            'description': self.description or '',
            'issueType': self.issue_type,
            'issue_type': self.issue_type,
            'displayType': self.display_type,
            'severity': self.severity,
            'displaySeverity': self.display_severity,
            'priority': self.priority,
            'displayPriority': self.display_priority,
            'status': self.status,
            'displayStatus': self.display_status,
            'affectedModule': self.affected_module or 'Core',
            'affected_module': self.affected_module or 'Core',
            'projectId': self.project_id,
            'project_id': self.project_id,
            'projectName': self.project.name if self.project else None,
            'project': {'id': self.project.id, 'name': self.project.name} if self.project else None,
            'sprintId': self.sprint_id,
            'sprint_id': self.sprint_id,
            'sprintName': self.sprint.name if self.sprint else None,
            'sprint': {'id': self.sprint.id, 'name': self.sprint.name, 'status': self.sprint.status} if self.sprint else None,
            'assignedToId': self.assigned_to,
            'assigned_to': self.assigned_to,
            'assignedTo': {'id': self.assignee.id, 'name': self.assignee.name, 'email': self.assignee.email, 'role': self.assignee.role} if self.assignee else None,
            'createdById': self.created_by,
            'created_by': self.created_by,
            'createdBy': {'id': self.reporter.id, 'name': self.reporter.name, 'email': self.reporter.email} if self.reporter else None,
            'resolutionNotes': self.resolution_notes or '',
            'resolution_notes': self.resolution_notes or '',
            'storyPoints': self.story_points or 1,
            'story_points': self.story_points or 1,
            'resolvedAt': self.resolved_at.isoformat() if self.resolved_at else None,
            'resolved_at': self.resolved_at.isoformat() if self.resolved_at else None,
            'commentsCount': len(self.comments) if hasattr(self, 'comments') and self.comments is not None else 0,
            'attachmentsCount': len(self.attachments) if hasattr(self, 'attachments') and self.attachments is not None else 0,
            'githubCommitsCount': len(self.github_commits) if hasattr(self, 'github_commits') and self.github_commits is not None else 0,
            'allowedTransitions': self.get_allowed_transitions(self.status),
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updatedAt': self.updated_at.isoformat() if self.updated_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<Issue {self.issue_key}: {self.title} ({self.status})>"
