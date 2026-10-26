import sys
import os
from datetime import datetime, date

# Ensure root directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from extensions import db
from models.user import User
from models.project import Project
from models.workflow_state import WorkflowState
from models.issue import Issue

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
    sample_users = [
        {"name": "Admin User", "email": "admin@bugflow.com", "role": "ADMIN", "password": "password123"},
        {"name": "Ravi Kumar", "email": "ravi@bugflow.com", "role": "DEVELOPER", "password": "password123"},
        {"name": "Priya Sharma", "email": "priya@bugflow.com", "role": "TESTER", "password": "password123"},
        {"name": "Arun S", "email": "arun@bugflow.com", "role": "PROJECT_MANAGER", "password": "password123"},
        {"name": "Sneha R", "email": "sneha@bugflow.com", "role": "ADMIN", "password": "password123"},
        {"name": "Anu", "email": "anu@bugflow.com", "role": "PROJECT_MANAGER", "password": "password123"}
    ]

    user_map = {}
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
            db.session.commit()
        user_map[u["email"]] = user

    print("-> Verifying and seeding Projects...")
    admin_user = user_map.get("admin@bugflow.com")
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
