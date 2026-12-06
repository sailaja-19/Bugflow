import hmac
import hashlib
import json
import pytest
from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.github import GitHubConfig, GitHubCommit, GitHubSyncEvent


@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()

        # Seed Admin & Developer
        admin = User(name="Admin User", email="admin@.in", role="ADMIN")
        admin.set_password("admin@123")
        dev = User(name="Jane Developer", email="jane@test.com", role="DEVELOPER")
        dev.set_password("dev123")
        db.session.add_all([admin, dev])
        db.session.commit()

        # Seed Project with KLOC for Defect Density
        p1 = Project(name="E-Commerce Core", description="Core platform", kloc=15.0, created_by=admin.id)
        p2 = Project(name="Mobile App", description="iOS & Android app", kloc=8.0, created_by=admin.id)
        db.session.add_all([p1, p2])
        db.session.commit()

        # Seed GitHub Config
        gh_cfg = GitHubConfig(
            repo_owner="enterprise",
            repo_name="ecommerce-platform",
            repo_url="https://github.com/enterprise/ecommerce-platform",
            webhook_secret="test_webhook_secret_key",
            sync_rule="RESOLVE_ON_FIX",
            is_connected=True,
        )
        db.session.add(gh_cfg)
        db.session.commit()

        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def get_auth_headers(client, email="admin@.in", password="admin@123"):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    token = res.get_json().get("token")
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ==========================================
# DAY 1: REST API DEVELOPMENT & ISSUE CRUD
# ==========================================
def test_issue_crud_rest_lifecycle(app, client):
    headers = get_auth_headers(client)

    # 1. Create Issue (POST 201)
    res_create = client.post(
        "/api/issues",
        headers=headers,
        json={
            "title": "Payment gateway timeout on checkout",
            "description": "Stripe webhook times out after 30s",
            "issueType": "BUG",
            "severity": "CRITICAL",
            "priority": "HIGH",
            "projectId": 1,
            "module": "Payments",
        },
    )
    assert res_create.status_code == 201
    issue_data = res_create.get_json()
    assert issue_data["id"] is not None
    issue_id = issue_data["id"]
    assert issue_data["status"] == "OPEN"

    # 2. Read Issue (GET 200)
    res_get = client.get(f"/api/issues/{issue_id}", headers=headers)
    assert res_get.status_code == 200
    assert res_get.get_json()["title"] == "Payment gateway timeout on checkout"

    # 3. Status Transition via PUT /api/issues/<id>/status
    res_status = client.put(
        f"/api/issues/{issue_id}/status",
        headers=headers,
        json={"status": "IN_PROGRESS", "notes": "Investigating logs"},
    )
    assert res_status.status_code == 200
    assert res_status.get_json()["status"] == "IN_PROGRESS"

    # 4. Assignment via PUT /api/issues/<id>/assign
    with app.app_context():
        dev = User.query.filter_by(email="jane@test.com").first()
        dev_id = dev.id

    res_assign = client.put(
        f"/api/issues/{issue_id}/assign",
        headers=headers,
        json={"assignedTo": dev_id},
    )
    assert res_assign.status_code == 200
    assert res_assign.get_json()["assignedToId"] == dev_id

    # 5. Project Issues Endpoint GET /api/projects/<id>/issues
    res_proj_issues = client.get("/api/projects/1/issues", headers=headers)
    assert res_proj_issues.status_code == 200
    assert len(res_proj_issues.get_json()) >= 1


# ==========================================
# DAY 2 & 3: REPORTING & DEFECT QUALITY METRICS
# ==========================================
def test_quality_analytics_and_defect_density(app, client):
    headers = get_auth_headers(client)

    # Create 2 issues under project 1 (kloc=15.0)
    client.post(
        "/api/issues",
        headers=headers,
        json={
            "title": "Bug A",
            "issueType": "BUG",
            "severity": "HIGH",
            "priority": "HIGH",
            "projectId": 1,
            "module": "Auth",
        },
    )
    res_b = client.post(
        "/api/issues",
        headers=headers,
        json={
            "title": "Bug B",
            "issueType": "BUG",
            "severity": "LOW",
            "priority": "LOW",
            "projectId": 1,
            "module": "Auth",
        },
    )
    b_id = res_b.get_json()["id"]

    # Resolve Bug B to test resolution time
    client.put(
        f"/api/issues/{b_id}/status",
        headers=headers,
        json={"status": "RESOLVED"},
    )

    # Call /api/analytics/quality
    res = client.get("/api/analytics/quality", headers=headers)
    assert res.status_code == 200
    data = res.get_json()

    assert data["totalIssues"] >= 2
    assert "pendingIssues" in data
    assert "avgResolutionHours" in data
    assert "defectDensity" in data
    assert "moduleRiskAnalysis" in data
    assert "monthlyTrends" in data

    # Check defect density list
    ecom = next((d for d in data["defectDensity"] if d["projectName"] == "E-Commerce Core"), None)
    assert ecom is not None
    assert ecom["kloc"] == 15.0
    assert ecom["totalDefects"] >= 2
    # Defect density = defects / 15.0
    expected_density = round(ecom["totalDefects"] / 15.0, 2)
    assert ecom["defectDensity"] == expected_density


# ==========================================
# DAY 5: GITHUB INTEGRATION & WEBHOOK HMAC
# ==========================================
def test_github_config_and_commit_linking(app, client):
    headers = get_auth_headers(client)

    # 1. GET GitHub Config
    res_cfg = client.get("/api/github/config", headers=headers)
    assert res_cfg.status_code == 200
    cfg_data = res_cfg.get_json()
    assert cfg_data["repoOwner"] == "enterprise"
    assert cfg_data["repoName"] == "ecommerce-platform"
    assert cfg_data["isConnected"] is True

    # 2. Test Connection endpoint
    res_test = client.post("/api/github/test-connection", headers=headers)
    assert res_test.status_code == 200
    assert res_test.get_json()["success"] is True

    # 3. Create an issue and link a commit
    res_iss = client.post(
        "/api/issues",
        headers=headers,
        json={
            "title": "Memory leak in background sync worker",
            "issueType": "BUG",
            "severity": "CRITICAL",
            "priority": "HIGH",
            "projectId": 1,
        },
    )
    iss_id = res_iss.get_json()["id"]

    res_link = client.post(
        f"/api/issues/{iss_id}/commits",
        headers=headers,
        json={
            "sha": "9f8a7b6c5d4e3f2a1b0c",
            "message": "fix: release thread pools on worker shutdown",
            "author": "octocat",
            "url": "https://github.com/enterprise/ecommerce-platform/commit/9f8a7b6c5d4e3f2a1b0c",
        },
    )
    assert res_link.status_code == 201

    # Verify linked commits
    res_commits = client.get(f"/api/issues/{iss_id}/commits", headers=headers)
    assert res_commits.status_code == 200
    commits_list = res_commits.get_json()
    assert len(commits_list) == 1
    assert commits_list[0]["commitSha"] == "9f8a7b6c5d4e3f2a1b0c"


def test_github_webhook_hmac_and_auto_resolve(app, client):
    headers = get_auth_headers(client)

    # Create issue #1 to be referenced by webhook
    res_iss = client.post(
        "/api/issues",
        headers=headers,
        json={
            "title": "Null pointer on user profile load",
            "issueType": "BUG",
            "severity": "HIGH",
            "priority": "HIGH",
            "projectId": 1,
        },
    )
    issue_id = res_iss.get_json()["id"]

    # Construct GitHub webhook push payload referencing issue
    payload = {
        "repository": {
            "name": "ecommerce-platform",
            "owner": {"login": "enterprise"},
        },
        "commits": [
            {
                "id": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4",
                "message": f"fix: resolve null check during profile render, closes #{issue_id}",
                "author": {"name": "Octo Cat", "email": "octocat@github.com"},
                "url": f"https://github.com/enterprise/ecommerce-platform/commit/e3b0c442",
            }
        ],
    }
    raw_payload = json.dumps(payload).encode("utf-8")

    # Compute valid HMAC-SHA256 signature using secret "test_webhook_secret_key"
    secret = b"test_webhook_secret_key"
    signature = "sha256=" + hmac.new(secret, raw_payload, hashlib.sha256).hexdigest()

    # 1. Test Webhook with invalid signature (should reject with 401)
    res_invalid = client.post(
        "/api/github/webhook",
        data=raw_payload,
        headers={
            "Content-Type": "application/json",
            "X-GitHub-Event": "push",
            "X-Hub-Signature-256": "sha256=invalid_signature_hex_value",
            "X-GitHub-Delivery": "delivery-uuid-001",
        },
    )
    assert res_invalid.status_code == 401

    # 2. Test Webhook with VALID HMAC signature
    res_valid = client.post(
        "/api/github/webhook",
        data=raw_payload,
        headers={
            "Content-Type": "application/json",
            "X-GitHub-Event": "push",
            "X-Hub-Signature-256": signature,
            "X-GitHub-Delivery": "delivery-uuid-002",
        },
    )
    assert res_valid.status_code == 200
    res_json = res_valid.get_json()
    assert res_json["status"] in ("SUCCESS", "success")
    assert issue_id in res_json["linkedIssues"]

    # Verify that Issue was auto-resolved
    res_issue_check = client.get(f"/api/issues/{issue_id}", headers=headers)
    assert res_issue_check.status_code == 200
    assert res_issue_check.get_json()["status"] == "RESOLVED"

    # Verify sync history
    res_history = client.get("/api/github/sync-history", headers=headers)
    assert res_history.status_code == 200
    events = res_history.get_json()
    assert len(events) >= 1
    assert any(e["deliveryId"] == "delivery-uuid-002" for e in events)
