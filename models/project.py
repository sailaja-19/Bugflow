from datetime import date
from extensions import db

class Project(db.Model):
    __tablename__ = 'projects'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    created_date = db.Column(db.Date, default=date.today)
    created_by = db.Column(db.BigInteger, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    kloc = db.Column(db.Float, nullable=True, default=None)  # Software size in KLOC for Defect Density metric

    # Relationships
    creator = db.relationship('User', back_populates='created_projects', foreign_keys=[created_by])
    issues = db.relationship('Issue', back_populates='project', cascade='all, delete-orphan', lazy=True)

    @property
    def total_issues_count(self):
        return len(self.issues)

    @property
    def open_issues_count(self):
        return sum(1 for i in self.issues if i.status in ('OPEN', 'Open', 'IN_PROGRESS', 'In Progress', 'TESTING', 'Testing'))

    @property
    def resolved_issues_count(self):
        return sum(1 for i in self.issues if i.status in ('RESOLVED', 'Resolved', 'CLOSED', 'Closed'))

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description or '',
            'createdDate': self.created_date.isoformat() if self.created_date else None,
            'created_date': self.created_date.isoformat() if self.created_date else None,
            'createdBy': self.created_by,
            'created_by': self.created_by,
            'totalIssuesCount': self.total_issues_count,
            'openIssuesCount': self.open_issues_count,
            'resolvedIssuesCount': self.resolved_issues_count,
            'issueCount': self.total_issues_count,
            'kloc': self.kloc,
        }

    def __repr__(self):
        return f"<Project {self.id}: {self.name}>"
