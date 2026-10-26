import pytest
from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from services.issue_service import IssueService

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        admin = User(name="Admin", email="admin@test.com", role="ADMIN")
        admin.set_password("password123")
        dev = User(name="Developer One", email="dev@test.com", role="DEVELOPER")
        dev.set_password("password123")
        db.session.add_all([admin, dev])
        db.session.commit()

        project = Project(name="Mobile App", created_by=admin.id)
        db.session.add(project)
        db.session.commit()

        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

def test_issue_creation_and_key_generation(app):
    with app.app_context():
        p = Project.query.filter_by(name="Mobile App").first()
        admin = User.query.filter_by(email="admin@test.com").first()

        issue1 = IssueService.create_issue(
            title="App crashes on startup",
            description="Null pointer exception on SplashActivity",
            issue_type="BUG",
            severity="CRITICAL",
            priority="CRITICAL",
            project_id=p.id,
            created_by=admin.id
        )
        assert issue1.issue_key == "BUG-001"
        assert issue1.status == "OPEN"

        issue2 = IssueService.create_issue(
            title="Add biometric login",
            description="Fingerprint support",
            issue_type="FEATURE_REQUEST",
            severity="MEDIUM",
            priority="MEDIUM",
            project_id=p.id,
            created_by=admin.id
        )
        assert issue2.issue_key == "FEAT-002" or issue2.issue_key.startswith("FEAT-")

def test_issue_workflow_status_transition(app):
    with app.app_context():
        p = Project.query.filter_by(name="Mobile App").first()
        admin = User.query.filter_by(email="admin@test.com").first()
        dev = User.query.filter_by(email="dev@test.com").first()

        issue = IssueService.create_issue(
            title="Defect testing workflow",
            description="Testing transition pipeline",
            issue_type="BUG",
            severity="HIGH",
            priority="HIGH",
            project_id=p.id,
            assigned_to=dev.id,
            created_by=admin.id
        )

        IssueService.update_issue_status(issue, 'IN_PROGRESS', dev)
        assert issue.status == 'IN_PROGRESS'

        IssueService.update_issue_status(issue, 'TESTING', dev)
        assert issue.status == 'TESTING'

        IssueService.update_issue_status(issue, 'RESOLVED', admin)
        assert issue.status == 'RESOLVED'
