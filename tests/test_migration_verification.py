import os
import pytest
from app import create_app
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.workflow_state import WorkflowState
from services.dashboard_service import DashboardService

ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@.in')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'admin@123')

@pytest.fixture
def client():
    app = create_app()
    app.config['TESTING'] = True
    app.config['WTF_CSRF_ENABLED'] = False
    with app.test_client() as client:
        yield client

def test_static_css_accessible(client):
    """Verify CSS files load properly."""
    res = client.get('/static/css/style.css')
    assert res.status_code == 200
    assert b"font-family" in res.data or b"background" in res.data or b":root" in res.data

def test_login_and_dashboard_pages(client):
    """Verify login and dashboard rendering with real PostgreSQL data."""
    # 1. Login page loads
    res = client.get('/login')
    assert res.status_code == 200
    assert b"Login to BugFlow" in res.data

    # 2. Login with seed admin credentials
    login_res = client.post('/login', data={
        'email': ADMIN_EMAIL,
        'password': ADMIN_PASSWORD
    }, follow_redirects=True)
    assert login_res.status_code == 200
    assert b"Dashboard" in login_res.data
    assert b"Admin User" in login_res.data

    # 3. Dashboard loads metrics and real issues
    dash_res = client.get('/dashboard')
    assert dash_res.status_code == 200
    assert b"Total Issues" in dash_res.data
    assert b"Open Issues" in dash_res.data

def test_projects_crud(client):
    """Verify projects list, detail, and creation."""
    # Authenticate
    client.post('/login', data={'email': ADMIN_EMAIL, 'password': ADMIN_PASSWORD})

    # List projects
    res = client.get('/projects')
    assert res.status_code == 200
    assert b"Projects" in res.data

    # Create new project if not exists
    res_create = client.post('/projects/create', data={
        'name': 'Test Verification Suite Project',
        'description': 'Created during live automated verification'
    }, follow_redirects=True)
    assert res_create.status_code == 200
    assert b"Test Verification Suite Project" in res_create.data

def test_issues_crud_and_status_update(client):
    """Verify issues list, create, update, and status change."""
    # Authenticate
    client.post('/login', data={'email': ADMIN_EMAIL, 'password': ADMIN_PASSWORD})

    # List issues
    res = client.get('/issues')
    assert res.status_code == 200
    assert b"Defect Tracking" in res.data or b"Issues" in res.data

    # Find project and user
    project = Project.query.first()
    user = User.query.filter_by(email=ADMIN_EMAIL).first()
    assert project is not None
    assert user is not None

    # Create issue
    res_create = client.post('/issues/create', data={
        'issue_key': 'VERIFY-999',
        'title': 'Automated Verification Defect',
        'description': 'Created to verify full database schema integrity',
        'issue_type': 'BUG',
        'severity': 'HIGH',
        'priority': 'HIGH',
        'project_id': project.id,
        'assigned_to': user.id
    }, follow_redirects=True)
    assert res_create.status_code == 200
    assert b"VERIFY-999" in res_create.data

    # Verify issue appears in database
    created_issue = Issue.query.filter_by(issue_key='VERIFY-999').first()
    assert created_issue is not None
    assert created_issue.title == 'Automated Verification Defect'
    issue_id = created_issue.id

    # Update issue status to IN_PROGRESS
    res_update = client.post(f'/issues/{issue_id}/status', data={
        'status': 'IN_PROGRESS'
    }, follow_redirects=True)
    assert res_update.status_code == 200

    # Verify status in database
    db.session.refresh(created_issue)
    assert created_issue.status == 'IN_PROGRESS'

    # Clean up test defect
    client.post(f'/issues/{issue_id}/delete', follow_redirects=True)

def test_database_and_reports_pages(client):
    """Verify database health page and reports analytics."""
    client.post('/login', data={'email': ADMIN_EMAIL, 'password': ADMIN_PASSWORD})

    # Database viewer
    db_res = client.get('/database')
    assert db_res.status_code == 200
    assert b"PostgreSQL" in db_res.data
    assert b"users" in db_res.data
    assert b"projects" in db_res.data
    assert b"issues" in db_res.data

    # Database connection test page
    conn_res = client.get('/database/connection')
    assert conn_res.status_code == 200
    assert b"Database Connected Successfully" in conn_res.data

    # Reports page
    rep_res = client.get('/reports')
    assert rep_res.status_code == 200
    assert b"Defect Analytics" in rep_res.data
    assert b"Resolution Rate" in rep_res.data