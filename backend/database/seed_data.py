import sys
import os
import secrets
import string
from datetime import datetime, date

# Ensure root directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from extensions import db
from models.user import User
from models.project import Project
from models.workflow_state import WorkflowState
from models.issue import Issue
from models.comment import Comment
from models.attachment import Attachment
from models.activity import IssueActivity

ADMIN_EMAIL_DEFAULT = 'admin@.in'


def _resolve_admin_credentials():
    """Return the admin email and password.
    
    Password comes from ADMIN_PASSWORD env var; if unset, a strong
    cryptographically random password is generated and marked to be printed once.
    """
    admin_email = os.environ.get('ADMIN_EMAIL', ADMIN_EMAIL_DEFAULT).strip() or ADMIN_EMAIL_DEFAULT
    admin_password = os.environ.get('ADMIN_PASSWORD', '').strip()
    was_generated = False

    if not admin_password:
        # Generate a 20-char cryptographically strong random password
        alphabet = string.ascii_letters + string.digits + "!@#$%^&*()-_=+"
        admin_password = ''.join(secrets.choice(alphabet) for _ in range(20))
        was_generated = True

    return admin_email, admin_password, was_generated


def _reassign_user_relationships(old_user_id, new_user_id):
    """Safely migrate all relational references from old_user_id to new_user_id."""
    if old_user_id == new_user_id:
        return
    Project.query.filter_by(created_by=old_user_id).update({'created_by': new_user_id})
    Issue.query.filter_by(created_by=old_user_id).update({'created_by': new_user_id})
    Issue.query.filter_by(assigned_to=old_user_id).update({'assigned_to': new_user_id})
    Comment.query.filter_by(user_id=old_user_id).update({'user_id': new_user_id})
    Attachment.query.filter_by(uploaded_by=old_user_id).update({'uploaded_by': new_user_id})
    IssueActivity.query.filter_by(user_id=old_user_id).update({'user_id': new_user_id})


def sync_admin_account(admin_email, admin_password):
    """Safely upsert the single BugPass admin account with no duplicate admin records."""
    # 1. Look for existing admin user by target email first
    admin_user = User.query.filter_by(email=admin_email).first()

    # 2. Look for legacy admin accounts (by old emails or Admin User name)
    legacy_admins = User.query.filter(
        (User.email.in_(['admin@mail.com', 'admin@bugflow.com', 'admin@test.com'])) |
        ((User.name == 'Admin User') & (User.email != admin_email))
    ).all()

    try:
        if admin_user:
            # Update the existing admin record in-place
            admin_user.name = 'Admin User'
            admin_user.role = 'ADMIN'
            admin_user.set_password(admin_password)

            # Consolidate and eliminate any duplicate legacy admin accounts
            for legacy in legacy_admins:
                if legacy.id != admin_user.id:
                    print(f"   Consolidating legacy admin account ({legacy.email}) into {admin_email}...")
                    _reassign_user_relationships(legacy.id, admin_user.id)
                    db.session.delete(legacy)

            db.session.commit()
            print(f"   Updated existing admin account: {admin_user.email} (ADMIN)")
        elif legacy_admins:
            # Promote the first legacy admin to the primary admin account
            primary_legacy = legacy_admins[0]
            print(f"   Migrating legacy admin ({primary_legacy.email}) to {admin_email}...")
            primary_legacy.email = admin_email
            primary_legacy.name = 'Admin User'
            primary_legacy.role = 'ADMIN'
            primary_legacy.set_password(admin_password)

            # Consolidate any additional duplicates
            for extra in legacy_admins[1:]:
                if extra.id != primary_legacy.id:
                    print(f"   Consolidating secondary admin ({extra.email}) into {admin_email}...")
                    _reassign_user_relationships(extra.id, primary_legacy.id)
                    db.session.delete(extra)

            db.session.commit()
            admin_user = primary_legacy
            print(f"   Successfully updated admin account to {admin_email} (ADMIN)")
        else:
            # Create the initial admin account
            admin_user = User(name='Admin User', email=admin_email, role='ADMIN')
            admin_user.set_password(admin_password)
            db.session.add(admin_user)
            db.session.commit()
            print(f"   Created admin account: {admin_email} (ADMIN)")

        # Ensure no other user has role ADMIN (only admin_email is admin)
        other_admins = User.query.filter(User.role == 'ADMIN', User.id != admin_user.id).all()
        for oa in other_admins:
            print(f"   Removing conflicting admin role from {oa.email} -> PROJECT_MANAGER...")
            oa.role = 'PROJECT_MANAGER'
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        raise RuntimeError(f"Failed to safely upsert admin account: {e}") from e

    return admin_user


def seed():
    db.create_all()
    print("-> Verifying and seeding Workflow States...")
    states = ['Open', 'In Progress', 'Testing', 'Resolved', 'Closed']
    for state_name in states:
        if not WorkflowState.query.filter_by(state_name=state_name).first():
            ws = WorkflowState(state_name=state_name)
            db.session.add(ws)
    db.session.commit()

    print("-> Verifying and seeding Users...")
    admin_email, admin_password, was_generated = _resolve_admin_credentials()

    # Safely upsert the single admin account
    admin_user = sync_admin_account(admin_email, admin_password)

    if was_generated:
        print(f"\n{'='*64}")
        print(f"  BUGPASS ADMIN TEMPORARY PASSWORD (ADMIN_PASSWORD unset):")
        print(f"  Email:    {admin_email}")
        print(f"  Password: {admin_password}")
        print(f"{'='*64}\n", flush=True)

    sample_users = [
        {"name": "Ravi Kumar", "email": "ravi@bugflow.com", "role": "DEVELOPER", "password": "password123"},
        {"name": "Priya Sharma", "email": "priya@bugflow.com", "role": "TESTER", "password": "password123"},
        {"name": "Arun S", "email": "arun@bugflow.com", "role": "PROJECT_MANAGER", "password": "password123"},
        {"name": "Sneha R", "email": "sneha@bugflow.com", "role": "PROJECT_MANAGER", "password": "password123"},
        {"name": "Anu", "email": "anu@bugflow.com", "role": "PROJECT_MANAGER", "password": "password123"}
    ]

    user_map = {admin_email: admin_user}
    for u in sample_users:
        user = User.query.filter_by(email=u["email"]).first()
        if not user:
            user = User(name=u["name"], email=u["email"], role=u["role"])
            user.set_password(u["password"])
            db.session.add(user)
            db.session.commit()
            print(f"   Created user: {u['name']} ({u['role']})")
        else:
            # Ensure password hash is valid
            user.set_password(u["password"])
            user.role = u["role"]
            db.session.commit()
        user_map[u["email"]] = user

    print("-> Verifying and seeding Projects...")
    admin_id = admin_user.id if admin_user else None

    sample_projects = [
        {"name": "Online Shopping", "description": "E-commerce web application", "created_date": date(2025, 4, 26)},
        {"name": "Hospital Management", "description": "Patient care system", "created_date": date(2025, 4, 28)}
    ]

    proj_map = {}
    for p in sample_projects:
        project = Project.query.filter_by(name=p["name"]).first()
        if not project:
            project = Project(
                name=p["name"],
                description=p["description"],
                created_date=p["created_date"],
                created_by=admin_id
            )
            db.session.add(project)
            db.session.commit()
            print(f"   Created project: {p['name']}")
        proj_map[p["name"]] = project

    print("-> Verifying and seeding Issues...")
    shopping_proj = proj_map.get("Online Shopping")
    hospital_proj = proj_map.get("Hospital Management")

    sample_issues = [
        {
            "key": "BUG-001",
            "title": "Login button not working",
            "description": "User clicks the login button on checkout and nothing happens.",
            "type": "BUG",
            "severity": "HIGH",
            "priority": "HIGH",
            "status": "OPEN",
            "project_id": shopping_proj.id,
            "created_by": user_map["priya@bugflow.com"].id,
            "assigned_to": user_map["ravi@bugflow.com"].id
        },
        {
            "key": "BUG-002",
            "title": "Payment failure",
            "description": "Payment gateway drops request during checkout with 504 timeout.",
            "type": "BUG",
            "severity": "HIGH",
            "priority": "HIGH",
            "status": "IN_PROGRESS",
            "project_id": shopping_proj.id,
            "created_by": user_map["priya@bugflow.com"].id,
            "assigned_to": user_map["priya@bugflow.com"].id
        },
        {
            "key": "FEAT-001",
            "title": "Add dark mode",
            "description": "Support dark theme toggle for accessibility and reduced eye strain.",
            "type": "FEATURE_REQUEST",
            "severity": "MEDIUM",
            "priority": "MEDIUM",
            "status": "OPEN",
            "project_id": shopping_proj.id,
            "created_by": user_map["arun@bugflow.com"].id,
            "assigned_to": user_map["arun@bugflow.com"].id
        },
        {
            "key": "BUG-003",
            "title": "Wrong total in dashboard",
            "description": "Revenue aggregation ignores discount vouchers leading to inflated sums.",
            "type": "BUG",
            "severity": "LOW",
            "priority": "LOW",
            "status": "RESOLVED",
            "project_id": hospital_proj.id,
            "created_by": user_map["sneha@bugflow.com"].id,
            "assigned_to": user_map["sneha@bugflow.com"].id
        },
        {
            "key": "BUG-004",
            "title": "Application crash",
            "description": "Memory leak occurs when exporting large patient data PDF reports.",
            "type": "BUG",
            "severity": "CRITICAL",
            "priority": "CRITICAL",
            "status": "IN_PROGRESS",
            "project_id": hospital_proj.id,
            "created_by": user_map["ravi@bugflow.com"].id,
            "assigned_to": user_map["ravi@bugflow.com"].id
        }
    ]

    for item in sample_issues:
        issue = Issue.query.filter_by(issue_key=item["key"]).first()
        if not issue:
            issue = Issue(
                issue_key=item["key"],
                title=item["title"],
                description=item["description"],
                issue_type=item["type"],
                severity=item["severity"],
                priority=item["priority"],
                status=item["status"],
                project_id=item["project_id"],
                created_by=item["created_by"],
                assigned_to=item["assigned_to"]
            )
            db.session.add(issue)
            print(f"   Created issue: {item['key']} - {item['title']}")
    db.session.commit()
    print("-> All seed data verified and synchronized with PostgreSQL!")

if __name__ == '__main__':
    from app import create_app
    app = create_app()
    with app.app_context():
        seed()
