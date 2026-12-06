import sys
import os
from datetime import datetime, date, timedelta

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.sprint import Sprint
from models.comment import Comment
from models.attachment import Attachment
from models.activity import IssueActivity

def run_migration():
    app = create_app()
    with app.app_context():
        print("-> Running Milestone 2 Database Migration...")

        # 1. Raw SQL alter table for PostgreSQL if columns don't exist
        engine = db.engine
        with engine.connect() as conn:
            # Check issues table columns
            if engine.dialect.name == 'postgresql':
                conn.execute(db.text("ALTER TABLE issues ADD COLUMN IF NOT EXISTS affected_module VARCHAR(100) DEFAULT 'Core';"))
                conn.execute(db.text("ALTER TABLE issues ADD COLUMN IF NOT EXISTS sprint_id BIGINT;"))
                conn.execute(db.text("ALTER TABLE issues ADD COLUMN IF NOT EXISTS resolution_notes TEXT;"))
                conn.execute(db.text("ALTER TABLE issues ADD COLUMN IF NOT EXISTS story_points INTEGER DEFAULT 1;"))
                conn.commit()
                print("   [OK] PostgreSQL issues table columns verified/added.")

        # 2. Create any missing tables (sprints, comments, attachments, issue_activities)
        db.create_all()
        print("   [OK] All tables verified/created via SQLAlchemy.")

        # 3. Seed sample Sprints if none exist
        shopping_proj = Project.query.filter_by(name="Online Shopping").first()
        hospital_proj = Project.query.filter_by(name="Hospital Management").first()

        if shopping_proj and Sprint.query.filter_by(project_id=shopping_proj.id).count() == 0:
            today = date.today()
            sprint1 = Sprint(
                name="Sprint 1 - Authentication & Core Checkout",
                goal="Deliver stable customer authentication and fix critical payment timeout bugs.",
                start_date=today - timedelta(days=7),
                end_date=today + timedelta(days=7),
                status="ACTIVE",
                project_id=shopping_proj.id
            )
            sprint2 = Sprint(
                name="Sprint 2 - Payment Gateway & Performance",
                goal="Integrate resilient webhooks and enhance database transaction concurrency.",
                start_date=today + timedelta(days=8),
                end_date=today + timedelta(days=22),
                status="PLANNED",
                project_id=shopping_proj.id
            )
            db.session.add(sprint1)
            db.session.add(sprint2)
            db.session.commit()
            print(f"   [OK] Seeded sample sprints for project {shopping_proj.name}.")

        active_sprint = Sprint.query.filter_by(status='ACTIVE').first()
        developer_ravi = User.query.filter_by(email='ravi@bugflow.com').first()
        tester_priya = User.query.filter_by(email='priya@bugflow.com').first()
        admin_user = User.query.filter_by(email='admin@.in').first() or User.query.filter_by(email='admin@mail.com').first()

        # Update issues with affected_module and assign to sprint where appropriate
        issues = Issue.query.all()
        for idx, iss in enumerate(issues):
            if not iss.affected_module or iss.affected_module == 'Core':
                module_choices = ['Authentication', 'Payment Gateway', 'Checkout', 'User Profile', 'Inventory API']
                iss.affected_module = module_choices[idx % len(module_choices)]
            if active_sprint and idx < 3 and not iss.sprint_id:
                iss.sprint_id = active_sprint.id
            db.session.commit()

        # Add sample comments and timeline activities if none exist
        first_issue = Issue.query.first()
        if first_issue and Comment.query.filter_by(issue_id=first_issue.id).count() == 0:
            c1 = Comment(
                issue_id=first_issue.id,
                user_id=developer_ravi.id if developer_ravi else None,
                content="Investigating the checkout button event listener. Looks like a DOM ID mismatch in the bundle."
            )
            c2 = Comment(
                issue_id=first_issue.id,
                user_id=tester_priya.id if tester_priya else None,
                content="Reproduced in Chrome 120 and Edge. Network request payload was not dispatched."
            )
            db.session.add(c1)
            db.session.add(c2)
            db.session.commit()
            print(f"   [OK] Seeded comments for issue {first_issue.issue_key}.")

        if first_issue and IssueActivity.query.filter_by(issue_id=first_issue.id).count() == 0:
            a1 = IssueActivity(
                issue_id=first_issue.id,
                user_id=tester_priya.id if tester_priya else None,
                activity_type="CREATED",
                new_value="OPEN",
                details=f"Issue {first_issue.issue_key} logged with severity {first_issue.severity}"
            )
            a2 = IssueActivity(
                issue_id=first_issue.id,
                user_id=admin_user.id if admin_user else None,
                activity_type="ASSIGNMENT",
                old_value="Unassigned",
                new_value=developer_ravi.name if developer_ravi else "Ravi Kumar",
                details="Assigned issue to developer"
            )
            a3 = IssueActivity(
                issue_id=first_issue.id,
                user_id=developer_ravi.id if developer_ravi else None,
                activity_type="STATUS_CHANGE",
                old_value="OPEN",
                new_value="IN_PROGRESS",
                details="Developer started investigation"
            )
            db.session.add(a1)
            db.session.add(a2)
            db.session.add(a3)
            db.session.commit()
            print(f"   [OK] Seeded activity timeline for issue {first_issue.issue_key}.")

        print("-> Milestone 2 Migration and verification completed successfully!")

if __name__ == '__main__':
    run_migration()
