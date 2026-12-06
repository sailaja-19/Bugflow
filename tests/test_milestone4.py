import io
import hmac
import hashlib
import json
import time
import datetime
import jwt
import pytest

from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.sprint import Sprint
from models.github import GitHubConfig


@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()

        admin = User(name='Admin Lead', email='admin@bugflow.com', role='ADMIN')
        admin.set_password('admin123')
        pm = User(name='PM Arun', email='pm@bugflow.com', role='PROJECT_MANAGER')
        pm.set_password('pm1234')
        dev = User(name='Dev Ravi', email='dev@bugflow.com', role='DEVELOPER')
        dev.set_password('dev1234')
        tester = User(name='QA Priya', email='tester@bugflow.com', role='TESTER')
        tester.set_password('test123')
        db.session.add_all([admin, pm, dev, tester])
        db.session.commit()

        proj = Project(name='Core Platform', description='Main app', kloc=10.0, created_by=admin.id)
        db.session.add(proj)
        db.session.commit()

        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def login_headers(client, email, password):
    res = client.post('/api/auth/login', json={'email': email, 'password': password})
    assert res.status_code == 200
    token = res.get_json()['token']
    return {'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'}


# ==============================================================================
# DAY 1: COMPLETE END-TO-END INTEGRATION TESTS
# ==============================================================================

def test_end_to_end_milestone4_workflow(app, client):
    admin_h = login_headers(client, 'admin@bugflow.com', 'admin123')
    pm_h = login_headers(client, 'pm@bugflow.com', 'pm1234')
    dev_h = login_headers(client, 'dev@bugflow.com', 'dev1234')
    tester_h = login_headers(client, 'tester@bugflow.com', 'test123')

    # 1. PM creates a project
    p_res = client.post('/api/projects', headers=pm_h, json={
        'name': 'Milestone 4 Portal',
        'description': 'Integrated defect suite',
        'kloc': 5.0,
    })
    assert p_res.status_code == 201
    proj_id = p_res.get_json()['id']

    # 2. Tester reports an issue
    iss_res = client.post('/api/issues', headers=tester_h, json={
        'title': 'Checkout throws 500 on empty cart',
        'description': 'Reproduced on staging',
        'issueType': 'BUG',
        'severity': 'CRITICAL',
        'priority': 'CRITICAL',
        'affectedModule': 'Checkout',
        'projectId': proj_id,
        'storyPoints': 5,
    })
    assert iss_res.status_code == 201
    issue_id = iss_res.get_json()['id']

    # 3. PM assigns issue to Developer
    with app.app_context():
        dev_id = User.query.filter_by(email='dev@bugflow.com').first().id
    assign_res = client.patch(f'/api/issues/{issue_id}/assign', headers=pm_h, json={'developerId': dev_id})
    assert assign_res.status_code == 200
    assert assign_res.get_json()['assignedToId'] == dev_id

    # 4. Developer adds comment and attachment
    c_res = client.post(f'/api/issues/{issue_id}/comments', headers=dev_h, json={
        'content': 'Identified null cart guard missing in handler.'
    })
    assert c_res.status_code == 201

    att_res = client.post(
        f'/api/issues/{issue_id}/attachments',
        headers={'Authorization': dev_h['Authorization']},
        data={'file': (io.BytesIO(b'Stacktrace line 42'), 'trace.log')},
        content_type='multipart/form-data',
    )
    assert att_res.status_code == 201

    # 5. PM creates Sprint & assigns issue
    sp_res = client.post('/api/sprints', headers=pm_h, json={
        'name': 'Sprint M4-1',
        'goal': 'Release stability',
        'projectId': proj_id,
        'status': 'ACTIVE',
    })
    assert sp_res.status_code == 201
    sprint_id = sp_res.get_json()['id']
    assert client.post(f'/api/sprints/{sprint_id}/assign-issue', headers=pm_h, json={'issueId': issue_id}).status_code == 200

    # 6. Workflow transitions: OPEN -> IN_PROGRESS -> TESTING -> RESOLVED -> CLOSED
    assert client.patch(f'/api/issues/{issue_id}/status', headers=dev_h, json={'status': 'IN_PROGRESS'}).status_code == 200
    assert client.patch(f'/api/issues/{issue_id}/status', headers=dev_h, json={'status': 'TESTING'}).status_code == 200
    assert client.patch(f'/api/issues/{issue_id}/status', headers=tester_h, json={'status': 'RESOLVED', 'resolutionNotes': 'Verified fix'}).status_code == 200
    assert client.patch(f'/api/issues/{issue_id}/status', headers=tester_h, json={'status': 'CLOSED'}).status_code == 200

    # 7. Verify Productivity Analytics & Notifications reflect real DB records
    prod_res = client.get('/api/analytics/productivity', headers=admin_h)
    assert prod_res.status_code == 200
    prod = prod_res.get_json()
    assert prod['summary']['closedIssues'] >= 1
    assert prod['summary']['bugFixRate'] == 100.0
    assert any(d['userId'] == dev_id and d['resolvedCount'] >= 1 for d in prod['developerStats'])
    assert any(s['id'] == sprint_id and s['completionPercentage'] == 100.0 for s in prod['sprintProgress'])

    notif_res = client.get('/api/notifications', headers=admin_h)
    assert notif_res.status_code == 200
    assert len(notif_res.get_json()) >= 4


def test_github_config_never_exposes_token_and_checks_status(app, client):
    admin_h = login_headers(client, 'admin@bugflow.com', 'admin123')
    res = client.post('/api/github/config', headers=admin_h, json={
        'repoOwner': 'octo-org',
        'repoName': 'bugflow-repo',
        'accessToken': 'ghp_secretTokenValue9999',
        'webhookSecret': 'my_hmac_secret',
        'autoSyncEnabled': True,
    })
    assert res.status_code == 200
    cfg = res.get_json()['config']
    assert 'ghp_secretTokenValue9999' not in json.dumps(cfg)
    assert cfg['hasToken'] is True
    assert cfg['maskedToken'] == 'ghp_****9999'
    # Before Test Connection succeeds, isConnected & autoSyncActive must be False
    assert cfg['isConnected'] is False
    assert cfg['autoSyncActive'] is False

    # Test Connection + Sync + Repo / Branches / Pulls / Repo-Issues endpoints
    test_res = client.post('/api/github/test-connection', headers=admin_h)
    assert test_res.status_code == 200
    assert test_res.get_json()['success'] is True

    sync_res = client.post('/api/github/sync', headers=admin_h)
    assert sync_res.status_code == 200
    assert sync_res.get_json()['success'] is True

    assert client.get('/api/github/repo', headers=admin_h).status_code == 200
    assert client.get('/api/github/branches', headers=admin_h).status_code == 200
    assert client.get('/api/github/pulls', headers=admin_h).status_code == 200
    assert client.get('/api/github/repo-issues', headers=admin_h).status_code == 200


# ==============================================================================
# DAY 2: PERFORMANCE & PAGINATION TESTS
# ==============================================================================

def test_pagination_and_response_time_headers(app, client):
    admin_h = login_headers(client, 'admin@bugflow.com', 'admin123')
    with app.app_context():
        proj = Project.query.first()
        admin = User.query.filter_by(email='admin@bugflow.com').first()
        bulk = [
            Issue(
                issue_key=f'BUG-{100 + idx}',
                title=f'Load Test Issue {idx}',
                description='Bulk performance check',
                issue_type='BUG',
                severity='MEDIUM',
                priority='MEDIUM',
                status='OPEN' if idx % 2 == 0 else 'RESOLVED',
                affected_module='API',
                project_id=proj.id,
                created_by=admin.id,
            )
            for idx in range(55)
        ]
        db.session.add_all(bulk)
        db.session.commit()

    t0 = time.perf_counter()
    res = client.get('/api/issues?page=2&limit=20&paginated=1', headers=admin_h)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    assert res.status_code == 200
    assert 'X-Response-Time-Ms' in res.headers
    assert res.headers.get('X-Total-Count') == '55'
    assert res.headers.get('X-Total-Pages') == '3'
    data = res.get_json()
    assert len(data['items']) == 20
    assert data['total'] == 55
    assert data['page'] == 2
    assert elapsed_ms < 500.0

    # Dashboard & productivity endpoints also include timing header and execute fast
    d_res = client.get('/api/dashboard/stats', headers=admin_h)
    assert d_res.status_code == 200
    assert d_res.get_json()['totalIssues'] == 55
    assert float(d_res.headers['X-Response-Time-Ms']) < 500.0


# ==============================================================================
# DAY 3: SECURITY, AUTHENTICATION, RBAC & INPUT VALIDATION TESTS
# ==============================================================================

def test_jwt_expiration_and_tampering_rejected(app, client):
    secret = app.config['SECRET_KEY']
    expired_token = jwt.encode(
        {
            'sub': '1',
            'email': 'admin@bugflow.com',
            'role': 'ADMIN',
            'exp': datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=5),
        },
        secret,
        algorithm='HS256',
    )
    res_exp = client.get('/api/issues', headers={'Authorization': f'Bearer {expired_token}'})
    assert res_exp.status_code == 401
    assert res_exp.get_json()['code'] == 'TOKEN_EXPIRED'

    res_bad = client.get('/api/issues', headers={'Authorization': 'Bearer invalid.jwt.token'})
    assert res_bad.status_code == 401
    assert res_bad.get_json()['code'] == 'INVALID_TOKEN'


def test_rbac_enforcement_across_four_roles(app, client):
    admin_h = login_headers(client, 'admin@bugflow.com', 'admin123')
    pm_h = login_headers(client, 'pm@bugflow.com', 'pm1234')
    dev_h = login_headers(client, 'dev@bugflow.com', 'dev1234')
    tester_h = login_headers(client, 'tester@bugflow.com', 'test123')

    # Create an issue as Admin for RBAC checks
    iss_res = client.post('/api/issues', headers=admin_h, json={'title': 'RBAC Target', 'projectId': 1})
    issue_id = iss_res.get_json()['id']

    # TESTER restrictions
    assert client.get('/api/users', headers=tester_h).status_code == 403
    assert client.post('/api/users', headers=tester_h, json={'name': 'X', 'email': 'x@x.com'}).status_code == 403
    assert client.post('/api/projects', headers=tester_h, json={'name': 'Unauthorized'}).status_code == 403
    assert client.post('/api/sprints', headers=tester_h, json={'name': 'S1', 'projectId': 1}).status_code == 403
    assert client.delete(f'/api/issues/{issue_id}', headers=tester_h).status_code == 403
    assert client.patch(f'/api/issues/{issue_id}/assign', headers=tester_h, json={'developerId': 3}).status_code == 403
    assert client.get('/api/github/config', headers=tester_h).status_code == 403
    assert client.post('/api/workflow-states', headers=tester_h, json={'stateName': 'Hacked'}).status_code == 403

    # DEVELOPER restrictions
    assert client.post('/api/users', headers=dev_h, json={'name': 'Y', 'email': 'y@y.com'}).status_code == 403
    assert client.post('/api/projects', headers=dev_h, json={'name': 'DevProj'}).status_code == 403
    assert client.delete(f'/api/issues/{issue_id}', headers=dev_h).status_code == 403
    assert client.get('/api/github/config', headers=dev_h).status_code == 403

    # PROJECT_MANAGER restrictions (cannot manage users or workflow states)
    assert client.post('/api/users', headers=pm_h, json={'name': 'Z', 'email': 'z@z.com'}).status_code == 403
    assert client.post('/api/workflow-states', headers=pm_h, json={'stateName': 'PMState'}).status_code == 403
    assert client.get('/api/users', headers=pm_h).status_code == 200
    assert client.get('/api/github/config', headers=pm_h).status_code == 200

    # Public registration cannot self-escalate to ADMIN
    reg_res = client.post('/api/auth/register', json={
        'name': 'Sneaky User',
        'email': 'sneaky@bugflow.com',
        'password': 'password123',
        'role': 'ADMIN',
    })
    assert reg_res.status_code == 201
    assert reg_res.get_json()['user']['role'] == 'TESTER'


def test_xss_sqli_upload_validation_and_security_headers(app, client):
    admin_h = login_headers(client, 'admin@bugflow.com', 'admin123')

    # XSS payload sanitization
    res_xss = client.post('/api/issues', headers=admin_h, json={
        'title': '<script>alert("xss")</script>Login crash',
        'description': '<img src=x onerror=alert(1)>Details',
        'projectId': 1,
    })
    assert res_xss.status_code == 201
    created = res_xss.get_json()
    assert '<script>' not in created['title']
    assert 'onerror=' not in created['description']
    assert 'Login crash' in created['title']

    # SQL injection payload in search/login returns safely without 500
    sqli_res = client.get("/api/issues?search=' OR 1=1 --", headers=admin_h)
    assert sqli_res.status_code == 200
    sqli_login = client.post('/api/auth/login', json={'email': "' OR '1'='1", 'password': 'x'})
    assert sqli_login.status_code == 401

    # Dangerous file upload extension rejected
    bad_upload = client.post(
        f"/api/issues/{created['id']}/attachments",
        headers={'Authorization': admin_h['Authorization']},
        data={'file': (io.BytesIO(b'<svg onload=alert(1)>'), 'evil.svg')},
        content_type='multipart/form-data',
    )
    assert bad_upload.status_code == 400

    # Security headers present
    assert sqli_res.headers.get('X-Content-Type-Options') == 'nosniff'
    assert sqli_res.headers.get('X-Frame-Options') == 'SAMEORIGIN'

    # OpenAPI & Docs endpoints available
    assert client.get('/api/openapi.json').status_code == 200
    assert client.get('/api/docs').status_code == 200


def test_developer_assignment_validation_and_persistence(app, client):
    admin_h = login_headers(client, 'admin@bugflow.com', 'admin123')
    pm_h = login_headers(client, 'pm@bugflow.com', 'pm1234')
    dev_h = login_headers(client, 'dev@bugflow.com', 'dev1234')
    tester_h = login_headers(client, 'tester@bugflow.com', 'test123')

    with app.app_context():
        dev2 = User(name='Dev Kavya', email='kavya@bugflow.com', role='DEVELOPER')
        dev2.set_password('dev2345')
        db.session.add(dev2)
        db.session.commit()
        dev1_id = User.query.filter_by(email='dev@bugflow.com').first().id
        dev2_id = dev2.id
        tester_id = User.query.filter_by(email='tester@bugflow.com').first().id

    # /api/users/developers returns strictly DEVELOPER role users
    devs_res = client.get('/api/users/developers', headers=pm_h)
    assert devs_res.status_code == 200
    devs = devs_res.get_json()
    assert len(devs) == 2
    assert all(d['role'] == 'DEVELOPER' for d in devs)

    # Reject assigning non-developer user
    bad_role = client.post('/api/issues', headers=admin_h, json={
        'title': 'Bad role assignee',
        'projectId': 1,
        'assignedToId': tester_id,
    })
    assert bad_role.status_code == 400

    # Reject nonexistent developer user
    missing_dev = client.post('/api/issues', headers=admin_h, json={
        'title': 'Missing dev assignee',
        'projectId': 1,
        'assignedToId': 99999,
    })
    assert missing_dev.status_code == 404

    # Create issue assigned to Dev 1
    c_res = client.post('/api/issues', headers=pm_h, json={
        'title': 'Persist developer assignment check',
        'projectId': 1,
        'assignedToId': dev1_id,
    })
    assert c_res.status_code == 201
    created = c_res.get_json()
    issue_id = created['id']
    assert created['assignedToId'] == dev1_id
    assert created['assignedTo']['name'] == 'Dev Ravi'

    # Non-Admin/PM cannot reassign via /assign or PUT
    assert client.patch(f'/api/issues/{issue_id}/assign', headers=dev_h, json={'developerId': dev2_id}).status_code == 403
    assert client.patch(f'/api/issues/{issue_id}/assign', headers=tester_h, json={'developerId': dev2_id}).status_code == 403

    # Reassign to Dev 2 via /assign and verify DB persistence on reload
    r_res = client.patch(f'/api/issues/{issue_id}/assign', headers=admin_h, json={'developerId': dev2_id})
    assert r_res.status_code == 200
    assert r_res.get_json()['assignedTo']['name'] == 'Dev Kavya'

    get_res = client.get(f'/api/issues/{issue_id}', headers=admin_h)
    assert get_res.status_code == 200
    assert get_res.get_json()['assignedToId'] == dev2_id

    # Unassign cleanly
    u_res = client.put(f'/api/issues/{issue_id}', headers=pm_h, json={'assignedToId': None})
    assert u_res.status_code == 200
    assert u_res.get_json()['assignedToId'] is None
    assert u_res.get_json()['assignedTo'] is None
