import json
import pytest
from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.workflow_state import WorkflowState

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        # Seed test data
        admin = User(name='Admin Test', email='admin@bugflow.com', role='ADMIN')
        admin.set_password('password123')
        db.session.add(admin)

        p = Project(name='Test Proj', description='Desc', created_by=1)
        db.session.add(p)

        ws = WorkflowState(state_name='Open')
        db.session.add(ws)

        db.session.commit()

        issue = Issue(
            issue_key='BUG-001',
            title='Test Bug',
            description='Test description',
            issue_type='BUG',
            severity='HIGH',
            priority='HIGH',
            status='OPEN',
            project_id=p.id,
            created_by=admin.id
        )
        db.session.add(issue)
        db.session.commit()

        yield app
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

def test_api_login_success(client):
    res = client.post('/api/auth/login', json={
        'email': 'admin@bugflow.com',
        'password': 'password123'
    })
    assert res.status_code == 200
    data = res.get_json()
    assert 'token' in data
    assert data['user']['email'] == 'admin@bugflow.com'

def test_api_login_invalid(client):
    res = client.post('/api/auth/login', json={
        'email': 'admin@bugflow.com',
        'password': 'wrongpassword'
    })
    assert res.status_code == 401
    assert 'Invalid' in res.get_json()['message']

def test_api_dashboard_stats(client):
    res = client.get('/api/dashboard/stats')
    assert res.status_code == 200
    data = res.get_json()
    assert data['totalIssues'] >= 1
    assert 'openIssues' in data
    assert 'issuesByPriority' in data

def test_api_issues_crud(client):
    # GET
    res = client.get('/api/issues')
    assert res.status_code == 200
    issues = res.get_json()
    assert len(issues) >= 1
    assert issues[0]['issueKey'] == 'BUG-001'

    # POST
    create_res = client.post('/api/issues', json={
        'title': 'New API Issue',
        'description': 'Created via API test',
        'projectId': 1,
        'issueType': 'BUG',
        'severity': 'MEDIUM',
        'priority': 'MEDIUM',
        'status': 'OPEN'
    })
    assert create_res.status_code == 201
    new_issue = create_res.get_json()
    assert new_issue['title'] == 'New API Issue'
    issue_id = new_issue['id']

    # PATCH status
    patch_res = client.patch(f'/api/issues/{issue_id}/status', json={'status': 'IN_PROGRESS'})
    assert patch_res.status_code == 200
    assert patch_res.get_json()['status'] == 'IN_PROGRESS'

    # DELETE
    del_res = client.delete(f'/api/issues/{issue_id}')
    assert del_res.status_code == 200

def test_api_projects_and_users(client):
    # Projects
    p_res = client.get('/api/projects')
    assert p_res.status_code == 200
    assert len(p_res.get_json()) >= 1

    # Users
    u_res = client.get('/api/users')
    assert u_res.status_code == 200
    assert len(u_res.get_json()) >= 1

    # Workflow States
    w_res = client.get('/api/workflow-states')
    assert w_res.status_code == 200
    assert len(w_res.get_json()) >= 1

def test_api_health(client):
    res = client.get('/api/health')
    assert res.status_code == 200
    assert res.get_json()['status'] == 'UP'
