import os
from dotenv import load_dotenv

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_ENV_PATH = os.path.join(_BASE_DIR, '.env')
if not os.path.exists(_ENV_PATH):
    _ENV_PATH = os.path.join(os.path.dirname(_BASE_DIR), '.env')
load_dotenv(_ENV_PATH)


class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'bugflow-super-secret-key-2026-milestone1-production')
    JWT_EXPIRY_HOURS = int(os.environ.get('JWT_EXPIRY_HOURS', 24))

    # Database configuration - prefer PostgreSQL psycopg3 driver, fallback to psycopg2
    DATABASE_URL = os.environ.get('DATABASE_URL')
    if not DATABASE_URL:
        db_user = os.environ.get('DB_USER', 'postgres')
        db_password = os.environ.get('DB_PASSWORD', 'postgres')
        db_host = os.environ.get('DB_HOST', 'localhost')
        db_port = os.environ.get('DB_PORT', '5432')
        db_name = os.environ.get('DB_NAME', 'bugflow_db')
        DATABASE_URL = f"postgresql+psycopg://{db_user}:{db_password}@{db_host}:{db_port}/{db_name}?connect_timeout=5"
    elif DATABASE_URL.startswith('postgres://'):
        DATABASE_URL = DATABASE_URL.replace('postgres://', 'postgresql+psycopg://', 1)
        if 'connect_timeout' not in DATABASE_URL:
            DATABASE_URL += '?connect_timeout=5' if '?' not in DATABASE_URL else '&connect_timeout=5'
    elif 'connect_timeout' not in DATABASE_URL and 'postgresql' in DATABASE_URL:
        DATABASE_URL += '?connect_timeout=5' if '?' not in DATABASE_URL else '&connect_timeout=5'

    SQLALCHEMY_DATABASE_URI = DATABASE_URL
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_pre_ping': True,
        'pool_recycle': 300,
    }

    # Security & Upload limits
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    SESSION_COOKIE_SECURE = os.environ.get('SESSION_COOKIE_SECURE', 'False').lower() in ('true', '1', 't')
    PERMANENT_SESSION_LIFETIME = 86400  # 24 hours
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024  # 25 MB max upload

    # CORS allowed origins
    CORS_ORIGINS = [
        o.strip()
        for o in os.environ.get(
            'CORS_ORIGINS',
            'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5000,http://127.0.0.1:5000'
        ).split(',')
        if o.strip()
    ]

    # App port
    PORT = int(os.environ.get('PORT', 5000))
    DEBUG = os.environ.get('FLASK_DEBUG', 'True').lower() in ('true', '1', 't')

    # Admin configuration
    ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@.in')

    # GitHub REST API Configuration (strictly backend environment)
    GITHUB_API_URL = os.environ.get('GITHUB_API_URL', 'https://api.github.com').rstrip('/')
    GITHUB_OWNER = (os.environ.get('GITHUB_OWNER') or os.environ.get('GITHUB_REPO_OWNER') or '').strip()
    GITHUB_REPO = (os.environ.get('GITHUB_REPO') or os.environ.get('GITHUB_REPO_NAME') or '').strip()
    GITHUB_TOKEN = os.environ.get('GITHUB_TOKEN', '').strip()
    GITHUB_WEBHOOK_SECRET = os.environ.get('GITHUB_WEBHOOK_SECRET', '').strip()


class TestingConfig(Config):
    TESTING = True
    WTF_CSRF_ENABLED = False
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'
    SQLALCHEMY_ENGINE_OPTIONS = {}
