import pytest
from app import create_app
from config import TestingConfig
from extensions import db
from models.user import User

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        # Create test admin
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

def test_login_page_renders(client):
    response = client.get('/login')
    assert response.status_code == 200
    assert b"Login to BugFlow" in response.data
    assert b"Software Issue Tracking & Resolution Platform" in response.data

def test_login_success(client):
    response = client.post('/login', data={
        'email': 'admin@test.com',
        'password': 'password123'
    }, follow_redirects=True)
    assert response.status_code == 200
    assert b"Welcome back, Test Admin!" in response.data

def test_login_invalid_password(client):
    response = client.post('/login', data={
        'email': 'admin@test.com',
        'password': 'wrongpassword'
    }, follow_redirects=True)
    assert response.status_code == 200
    assert b"Invalid email or password" in response.data

def test_logout(client):
    # Log in first
    client.post('/login', data={
        'email': 'admin@test.com',
        'password': 'password123'
    })
    response = client.get('/logout', follow_redirects=True)
    assert response.status_code == 200
    assert b"You have been logged out successfully" in response.data
