import sys
import os
from datetime import datetime, timedelta

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from extensions import db
from models.project import Project
from models.issue import Issue
from models.github import GitHubConfig, GitHubCommit, GitHubSyncEvent

FAKE_DEMO_TOKEN = "ghp_demoTokenBugFlowMilestone3SecureKey1234"


def run_migration():
    app = create_app()
    with app.app_context():
        print("-> Running Milestone 3/4 Database Migration...")

        # 1. Alter tables & add performance indexes
        engine = db.engine
        with engine.connect() as conn:
            if engine.dialect.name == 'postgresql':
                conn.execute(db.text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS kloc FLOAT;"))
                conn.execute(db.text("ALTER TABLE issues ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP;"))
                # Performance indexes for Milestone 4 Day 2
                conn.execute(db.text("CREATE INDEX IF NOT EXISTS ix_issues_status ON issues (status);"))
                conn.execute(db.text("CREATE INDEX IF NOT EXISTS ix_issues_priority ON issues (priority);"))
                conn.execute(db.text("CREATE INDEX IF NOT EXISTS ix_issues_severity ON issues (severity);"))
                conn.execute(db.text("CREATE INDEX IF NOT EXISTS ix_issues_affected_module ON issues (affected_module);"))
                conn.execute(db.text("CREATE INDEX IF NOT EXISTS ix_issues_created_at ON issues (created_at);"))
                conn.commit()
                print("   [OK] PostgreSQL columns and performance indexes verified.")
            elif engine.dialect.name == 'sqlite':
                for stmt in (
                    "ALTER TABLE projects ADD COLUMN kloc FLOAT;",
                    "ALTER TABLE issues ADD COLUMN resolved_at TIMESTAMP;",
                ):
                    try:
                        conn.execute(db.text(stmt))
                        conn.commit()
                    except Exception:
                        pass

        # 2. Create missing tables via SQLAlchemy
        db.create_all()
        print("   [OK] All tables (including GitHub tables) verified.")

        # 3. Populate software size (KLOC) for projects if not set
        shopping = Project.query.filter_by(name="Online Shopping").first()
        if shopping and shopping.kloc is None:
            shopping.kloc = 12.5
            print("   [OK] Set Online Shopping KLOC = 12.5")

        hospital = Project.query.filter_by(name="Hospital Management").first()
        if hospital and hospital.kloc is None:
            hospital.kloc = 28.0
            print("   [OK] Set Hospital Management KLOC = 28.0")

        # 4. Backfill resolved_at on resolved/closed issues
        resolved_issues = Issue.query.filter(
            Issue.status.in_(['RESOLVED', 'Resolved', 'CLOSED', 'Closed']),
            Issue.resolved_at.is_(None),
        ).all()
        for iss in resolved_issues:
            iss.resolved_at = iss.updated_at or (iss.created_at + timedelta(hours=14))
        if resolved_issues:
            print(f"   [OK] Backfilled resolved_at for {len(resolved_issues)} resolved/closed issues.")

        # 5. Clean up any legacy fake demo GitHub token and align repo metadata with .env (token stays in .env only)
        env_owner = (os.environ.get('GITHUB_OWNER') or os.environ.get('GITHUB_REPO_OWNER') or '').strip()
        env_name = (os.environ.get('GITHUB_REPO') or os.environ.get('GITHUB_REPO_NAME') or '').strip()
        env_secret = os.environ.get('GITHUB_WEBHOOK_SECRET', '').strip()

        config = GitHubConfig.query.first()
        if not config:
            config = GitHubConfig(
                repo_owner=env_owner or "",
                repo_name=env_name or "",
                repo_url=f"https://github.com/{env_owner}/{env_name}" if (env_owner and env_name) else "",
                access_token="",
                webhook_secret=env_secret,
                auto_sync_enabled=True,
                sync_rule="RESOLVE_ON_FIX",
                is_connected=False,
                last_synced_at=None,
            )
            db.session.add(config)
            db.session.commit()
            print("   [OK] Initialized GitHubConfig from environment (PAT stays in backend/.env only).")
        else:
            # Scrub legacy hardcoded fake demo token or any copied env token from DB
            env_token = os.environ.get('GITHUB_TOKEN', '').strip()
            if config.access_token == FAKE_DEMO_TOKEN or (env_token and config.access_token == env_token):
                config.access_token = ""
                if config.access_token == FAKE_DEMO_TOKEN:
                    config.is_connected = False
            if config.webhook_secret == "bf_whsec_9876543210abcdef" and not env_secret:
                config.webhook_secret = ""
            if env_owner and config.repo_owner in ('', 'bugflow', 'bugflow-org'):
                config.repo_owner = env_owner
            if env_name and config.repo_name in ('', 'bugflow-platform'):
                config.repo_name = env_name
            if config.repo_owner and config.repo_name:
                config.repo_url = f"https://github.com/{config.repo_owner}/{config.repo_name}"
            if env_secret and not config.webhook_secret:
                config.webhook_secret = env_secret

        db.session.commit()
        print("-> Milestone 3/4 Database Migration Complete!\n")


if __name__ == '__main__':
    run_migration()
