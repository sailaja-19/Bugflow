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
        admin = User(name="Master Admin", email="admin@test.com", role="ADMIN")
        admin.set_password("password123")
        db.session.add(admin)
        db.session.commit()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

def test_password_hashing(app):
    with app.app_context():
        user = User(name="Tester", email="tester@test.com", role="TESTER")
        user.set_password("secretPass!")
        assert user.password_hash != "secretPass!"
        assert user.check_password("secretPass!") is True
        assert user.check_password("wrongPass") is False

def test_role_based_helpers(app):
    with app.app_context():
        admin = User(name="A", email="a@a.com", role="ADMIN")
        pm = User(name="B", email="b@b.com", role="PROJECT_MANAGER")
        dev = User(name="C", email="c@c.com", role="DEVELOPER")
        tester = User(name="D", email="d@d.com", role="TESTER")

        assert admin.is_admin() is True
        assert pm.is_admin() is False
        assert pm.is_project_manager() is True
        assert dev.is_developer() is True
        assert tester.is_tester() is True
