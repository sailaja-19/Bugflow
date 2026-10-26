from datetime import datetime
from extensions import db
from models.user import User

class Comment(db.Model):
    __tablename__ = 'comments'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    issue_id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), db.ForeignKey('issues.id', ondelete='CASCADE'), nullable=False, index=True)
    user_id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.now)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)

    # Relationships
    issue = db.relationship('Issue', back_populates='comments')
    author = db.relationship('User', foreign_keys=[user_id])

    def to_dict(self):
        user_obj = self.author or (db.session.get(User, self.user_id) if self.user_id else None)
        return {
            'id': self.id,
            'issueId': self.issue_id,
            'issue_id': self.issue_id,
            'userId': self.user_id,
            'user_id': self.user_id,
            'userName': user_obj.name if user_obj else 'System User',
            'userEmail': user_obj.email if user_obj else None,
            'userRole': user_obj.role if user_obj else None,
            'content': self.content,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updatedAt': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<Comment {self.id} on Issue {self.issue_id}>"
