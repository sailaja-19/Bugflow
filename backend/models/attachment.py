from datetime import datetime
from extensions import db
from models.user import User

class Attachment(db.Model):
    __tablename__ = 'attachments'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    issue_id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), db.ForeignKey('issues.id', ondelete='CASCADE'), nullable=False, index=True)
    filename = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, nullable=False, default=0)
    content_type = db.Column(db.String(100), nullable=True)
    uploaded_by = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    uploaded_at = db.Column(db.DateTime, default=datetime.now)

    # Relationships
    issue = db.relationship('Issue', back_populates='attachments')
    uploader = db.relationship('User', foreign_keys=[uploaded_by])

    def to_dict(self):
        user_obj = self.uploader or (db.session.get(User, self.uploaded_by) if self.uploaded_by else None)
        return {
            'id': self.id,
            'issueId': self.issue_id,
            'issue_id': self.issue_id,
            'filename': self.filename,
            'originalFilename': self.original_filename,
            'original_filename': self.original_filename,
            'filePath': self.file_path,
            'fileSize': self.file_size,
            'file_size': self.file_size,
            'contentType': self.content_type,
            'content_type': self.content_type,
            'uploadedById': self.uploaded_by,
            'uploaded_by': self.uploaded_by,
            'uploadedByName': user_obj.name if user_obj else 'System User',
            'uploadedAt': self.uploaded_at.isoformat() if self.uploaded_at else None,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None,
            'downloadUrl': f"/api/attachments/{self.id}/download",
        }

    def __repr__(self):
        return f"<Attachment {self.id}: {self.original_filename} on Issue {self.issue_id}>"
