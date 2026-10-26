from datetime import datetime
from extensions import db
from models.user import User

class IssueActivity(db.Model):
    __tablename__ = 'issue_activities'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    issue_id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), db.ForeignKey('issues.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    activity_type = db.Column(db.String(50), nullable=False)  # STATUS_CHANGE, ASSIGNMENT, COMMENT_ADDED, ATTACHMENT_ADDED, SPRINT_ASSIGNED, CREATED, UPDATED
    old_value = db.Column(db.Text, nullable=True)
    new_value = db.Column(db.Text, nullable=True)
    details = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.now)

    # Relationships
    issue = db.relationship('Issue', back_populates='activities')
    user = db.relationship('User', foreign_keys=[user_id])

    def to_dict(self):
        user_obj = self.user or (db.session.get(User, self.user_id) if self.user_id else None)
        return {
            'id': self.id,
            'issueId': self.issue_id,
            'issue_id': self.issue_id,
            'userId': self.user_id,
            'user_id': self.user_id,
            'userName': user_obj.name if user_obj else 'System',
            'userRole': user_obj.role if user_obj else None,
            'activityType': self.activity_type,
            'activity_type': self.activity_type,
            'oldValue': self.old_value,
            'old_value': self.old_value,
            'newValue': self.new_value,
            'new_value': self.new_value,
            'details': self.details,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<IssueActivity {self.id}: {self.activity_type} on Issue {self.issue_id}>"
