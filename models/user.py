from datetime import datetime
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db, login_manager

class User(UserMixin, db.Model):
    __tablename__ = 'users'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    name = db.Column(db.String(255), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(50), nullable=False)  # ADMIN, PROJECT_MANAGER, DEVELOPER, TESTER
    created_at = db.Column(db.DateTime, default=datetime.now)

    # Relationships
    created_projects = db.relationship('Project', back_populates='creator', foreign_keys='Project.created_by', lazy=True)
    created_issues = db.relationship('Issue', back_populates='reporter', foreign_keys='Issue.created_by', lazy=True)
    assigned_issues = db.relationship('Issue', back_populates='assignee', foreign_keys='Issue.assigned_to', lazy=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        if not self.password_hash:
            return False
        # Handle standard Werkzeug hash
        try:
            return check_password_hash(self.password_hash, password)
        except Exception:
            # Fallback for plain bcrypt hash if encountered
            if self.password_hash.startswith('$2a$') or self.password_hash.startswith('$2b$'):
                import bcrypt
                return bcrypt.checkpw(password.encode('utf-8'), self.password_hash.encode('utf-8'))
            return False

    # Role helpers
    def is_admin(self):
        return self.role == 'ADMIN'

    def is_project_manager(self):
        return self.role in ('PROJECT_MANAGER', 'ADMIN')

    def is_developer(self):
        return self.role in ('DEVELOPER', 'ADMIN')

    def is_tester(self):
        return self.role in ('TESTER', 'ADMIN')

    def get_role_badge_class(self):
        role_map = {
            'ADMIN': 'badge-danger',
            'PROJECT_MANAGER': 'badge-primary',
            'DEVELOPER': 'badge-info',
            'TESTER': 'badge-success'
        }
        return role_map.get(self.role, 'badge-secondary')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'role': self.role,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<User {self.id}: {self.email} ({self.role})>"

@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))

