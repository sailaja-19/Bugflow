import pytest
from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User
from models.project import Project

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        user = User(name="Test Admin", email="admin@test.com", role="ADMIN")
        user.set_password("password123")
        db.session.add(user)
        db.session.commit()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

def test_project_crud(client):
    # Log in
    client.post('/login', data={'email': 'admin@test.com', 'password': 'password123'})

    # Create project
    response = client.post('/projects/create', data={
        'name': 'E-Commerce Platform',
        'description': 'Online web shop'
    }, follow_redirects=True)
    assert response.status_code == 200
    assert b"E-Commerce Platform" in response.data

    # Verify duplicate name rejection
    dup_response = client.post('/projects/create', data={
        'name': 'E-Commerce Platform',
        'description': 'Duplicate shop'
    }, follow_redirects=True)
    assert b"already exists" in dup_response.data
