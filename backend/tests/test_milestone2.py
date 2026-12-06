import pytest
import io
import json
from datetime import date, timedelta
from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.sprint import Sprint
from models.comment import Comment
from models.attachment import Attachment
from models.activity import IssueActivity

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        # Create seed admin and developer
        admin = User(name="Admin Reviewer", email="admin@reviewer.com", role="ADMIN")
        admin.set_password("password123")
        developer = User(name="Dev Tester", email="dev@reviewer.com", role="DEVELOPER")
        developer.set_password("password123")
        db.session.add(admin)
        db.session.add(developer)
        db.session.commit()

        project = Project(name="Milestone 2 Platform", description="Test Project", created_by=admin.id)
        db.session.add(project)
        db.session.commit()

        yield app

        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

@pytest.fixture
def auth_headers(client):
    res = client.post('/api/auth/login', json={
        'email': 'admin@reviewer.com',
        'password': 'password123'
    })
    token = res.get_json()['token']
    return {'Authorization': f'Bearer {token}'}

# ==============================================================================
# MODULE 1: ISSUE CLASSIFICATION & PRIORITIZATION
# ==============================================================================

def test_issue_classification_and_module(client, auth_headers):
    project = Project.query.first()
    res = client.post('/api/issues', headers=auth_headers, json={
        'title': 'Payment gateway timeout in checkout',
        'description': 'Customer card processing hangs intermittently',
        'issueType': 'BUG',
        'severity': 'CRITICAL',
        'priority': 'CRITICAL',
        'affectedModule': 'Payment Gateway',
        'projectId': project.id,
        'storyPoints': 5
    })
    assert res.status_code == 201
    data = res.get_json()
    assert data['affectedModule'] == 'Payment Gateway'
    assert data['severity'] == 'CRITICAL'
    assert data['priority'] == 'CRITICAL'
    assert data['issueKey'].startswith('BUG-')

    # Filter issues by module
    filter_res = client.get('/api/issues?affectedModule=Payment Gateway', headers=auth_headers)
    assert filter_res.status_code == 200
    assert len(filter_res.get_json()) == 1

def test_priority_advisor_scoring(client, auth_headers):
    res = client.post('/api/issues/priority-advisor', headers=auth_headers, json={
        'severity': 'CRITICAL',
        'businessImpact': 'CRITICAL',
        'affectedModule': 'Security'
    })
    assert res.status_code == 200
    data = res.get_json()
    assert data['recommendedPriority'] == 'CRITICAL'
    assert data['score'] == 80
    assert 'reasoning' in data

# ==============================================================================
# MODULE 2: COLLABORATION (COMMENTS, ATTACHMENTS & TIMELINE)
# ==============================================================================

def test_comments_and_activity_timeline(client, auth_headers):
    project = Project.query.first()
    issue_res = client.post('/api/issues', headers=auth_headers, json={
        'title': 'Navbar overlapping modal issue',
        'issueType': 'BUG',
        'severity': 'MEDIUM',
        'priority': 'MEDIUM',
        'affectedModule': 'Frontend',
        'projectId': project.id
    })
    issue_id = issue_res.get_json()['id']

    # 1. Add comment
    c_res = client.post(f'/api/issues/{issue_id}/comments', headers=auth_headers, json={
        'content': 'Inspected z-index conflict in header.css; fix in progress.'
    })
    assert c_res.status_code == 201
    comment_data = c_res.get_json()
    assert comment_data['content'] == 'Inspected z-index conflict in header.css; fix in progress.'
    assert comment_data['userName'] == 'Admin Reviewer'

    # 2. Get comments
    get_c_res = client.get(f'/api/issues/{issue_id}/comments', headers=auth_headers)
    assert get_c_res.status_code == 200
    assert len(get_c_res.get_json()) == 1

    # 3. Verify Activity Timeline logged comment
    act_res = client.get(f'/api/issues/{issue_id}/activities', headers=auth_headers)
    assert act_res.status_code == 200
    activities = act_res.get_json()
    types = [a['activityType'] for a in activities]
    assert 'CREATED' in types
    assert 'COMMENT_ADDED' in types

def test_attachment_upload_and_download(client, auth_headers):
    project = Project.query.first()
    issue_res = client.post('/api/issues', headers=auth_headers, json={
        'title': 'Crash log report on boot',
        'issueType': 'BUG',
        'severity': 'HIGH',
        'priority': 'HIGH',
        'affectedModule': 'Database',
        'projectId': project.id
    })
    issue_id = issue_res.get_json()['id']

    # Upload simulated error log
    fake_file = (io.BytesIO(b"FATAL 2026-10-26: Connection pool exhausted"), "error_dump.log")
    upload_res = client.post(
        f'/api/issues/{issue_id}/attachments',
        headers=auth_headers,
        data={'file': fake_file},
        content_type='multipart/form-data'
    )
    assert upload_res.status_code == 201
    att_data = upload_res.get_json()
    assert att_data['originalFilename'] == 'error_dump.log'
    assert att_data['fileSize'] > 0
    att_id = att_data['id']

    # Download attachment (verify unauthenticated rejected and authenticated succeeds)
    assert client.get(f'/api/attachments/{att_id}/download').status_code == 401
    dl_res = client.get(f'/api/attachments/{att_id}/download', headers=auth_headers)
    assert dl_res.status_code == 200
    assert b"Connection pool exhausted" in dl_res.data

    # Check timeline has ATTACHMENT_ADDED
    act_res = client.get(f'/api/issues/{issue_id}/activities', headers=auth_headers)
    types = [a['activityType'] for a in act_res.get_json()]
    assert 'ATTACHMENT_ADDED' in types

# ==============================================================================
# MODULE 3: SPRINT PLANNING & BACKLOG MANAGEMENT
# ==============================================================================

def test_sprint_lifecycle_and_board(client, auth_headers):
    project = Project.query.first()

    # 1. Create issue in backlog (no sprint)
    iss_res = client.post('/api/issues', headers=auth_headers, json={
        'title': 'User profile avatar upload broken',
        'issueType': 'BUG',
        'severity': 'MEDIUM',
        'priority': 'MEDIUM',
        'affectedModule': 'User Profile',
        'projectId': project.id
    })
    issue_id = iss_res.get_json()['id']

    # 2. Check backlog endpoint
    backlog_res = client.get('/api/backlog', headers=auth_headers)
    assert backlog_res.status_code == 200
    backlog_ids = [i['id'] for i in backlog_res.get_json()]
    assert issue_id in backlog_ids

    # 3. Create Sprint
    sprint_res = client.post('/api/sprints', headers=auth_headers, json={
        'name': 'Sprint 10 - User Experience',
        'goal': 'Polish profiles and media uploads',
        'startDate': date.today().isoformat(),
        'endDate': (date.today() + timedelta(days=14)).isoformat(),
        'projectId': project.id,
        'status': 'ACTIVE'
    })
    assert sprint_res.status_code == 201
    sprint_id = sprint_res.get_json()['id']

    # 4. Assign issue to sprint
    assign_res = client.post(f'/api/sprints/{sprint_id}/assign-issue', headers=auth_headers, json={
        'issueId': issue_id
    })
    assert assign_res.status_code == 200
    assert assign_res.get_json()['sprintId'] == sprint_id

    # 5. Verify sprint board
    board_res = client.get(f'/api/sprints/{sprint_id}/board', headers=auth_headers)
    assert board_res.status_code == 200
    board_data = board_res.get_json()
    assert 'columns' in board_data
    open_keys = [i['id'] for i in board_data['columns']['OPEN']]
    assert issue_id in open_keys

    # Issue should no longer be in backlog
    b2 = client.get('/api/backlog', headers=auth_headers)
    b2_ids = [i['id'] for i in b2.get_json()]
    assert issue_id not in b2_ids

# ==============================================================================
# MODULE 4: WORKFLOW AUTOMATION & ISSUE LIFECYCLE
# ==============================================================================

def test_workflow_valid_and_invalid_transitions(client, auth_headers):
    project = Project.query.first()
    iss_res = client.post('/api/issues', headers=auth_headers, json={
        'title': 'Critical concurrency deadlock in cart checkout',
        'issueType': 'BUG',
        'severity': 'HIGH',
        'priority': 'HIGH',
        'affectedModule': 'Checkout',
        'projectId': project.id,
        'status': 'OPEN'
    })
    issue_id = iss_res.get_json()['id']

    # -------------------------------------------------------------
    # TEST INVALID TRANSITIONS (Backend MUST reject with HTTP 400)
    # -------------------------------------------------------------
    # 1. OPEN -> CLOSED (Invalid! Direct skip of workflow)
    res_inv1 = client.patch(f'/api/issues/{issue_id}/status', headers=auth_headers, json={'status': 'CLOSED'})
    assert res_inv1.status_code == 400
    assert "Invalid workflow transition from 'OPEN' to 'CLOSED'" in res_inv1.get_json()['message']

    # 2. OPEN -> RESOLVED (Invalid! Must be tested first)
    res_inv2 = client.patch(f'/api/issues/{issue_id}/status', headers=auth_headers, json={'status': 'RESOLVED'})
    assert res_inv2.status_code == 400
    assert "Invalid workflow transition from 'OPEN' to 'RESOLVED'" in res_inv2.get_json()['message']

    # -------------------------------------------------------------
    # TEST VALID WORKFLOW PROGRESSION (Open -> In Progress -> Testing -> Resolved -> Closed)
    # -------------------------------------------------------------
    # Step 1: OPEN -> IN_PROGRESS
    res_v1 = client.patch(f'/api/issues/{issue_id}/status', headers=auth_headers, json={'status': 'IN_PROGRESS'})
    assert res_v1.status_code == 200
    assert res_v1.get_json()['status'] == 'IN_PROGRESS'

    # Step 2: IN_PROGRESS -> TESTING
    res_v2 = client.patch(f'/api/issues/{issue_id}/status', headers=auth_headers, json={'status': 'TESTING'})
    assert res_v2.status_code == 200
    assert res_v2.get_json()['status'] == 'TESTING'

    # Step 3: TESTING -> RESOLVED
    res_v3 = client.patch(f'/api/issues/{issue_id}/status', headers=auth_headers, json={
        'status': 'RESOLVED',
        'resolutionNotes': 'Added row-level lock and transaction retry logic.'
    })
    assert res_v3.status_code == 200
    assert res_v3.get_json()['status'] == 'RESOLVED'

    # Step 4: RESOLVED -> CLOSED
    res_v4 = client.patch(f'/api/issues/{issue_id}/status', headers=auth_headers, json={'status': 'CLOSED'})
    assert res_v4.status_code == 200
    assert res_v4.get_json()['status'] == 'CLOSED'

    # Step 5: Check activity log contains all transition entries
    act_res = client.get(f'/api/issues/{issue_id}/activities', headers=auth_headers)
    assert act_res.status_code == 200
    status_changes = [a for a in act_res.get_json() if a['activityType'] == 'STATUS_CHANGE']
    assert len(status_changes) == 4
