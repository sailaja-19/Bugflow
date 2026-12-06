import os
from datetime import datetime
from extensions import db

class GitHubConfig(db.Model):
    __tablename__ = 'github_configs'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    repo_owner = db.Column(db.String(100), nullable=False, default='')
    repo_name = db.Column(db.String(100), nullable=False, default='')
    repo_url = db.Column(db.String(255), nullable=True)
    access_token = db.Column(db.String(255), nullable=True)
    webhook_secret = db.Column(db.String(255), nullable=True)
    auto_sync_enabled = db.Column(db.Boolean, default=True)
    sync_rule = db.Column(db.String(50), default='RESOLVE_ON_FIX')  # RESOLVE_ON_FIX, COMMENT_ONLY, MANUAL
    is_connected = db.Column(db.Boolean, default=False)
    last_synced_at = db.Column(db.DateTime, nullable=True)
    updated_at = db.Column(db.DateTime, default=datetime.now, onupdate=datetime.now)

    def to_dict(self, include_secrets=False):
        env_token = os.environ.get('GITHUB_TOKEN', '').strip()
        env_secret = os.environ.get('GITHUB_WEBHOOK_SECRET', '').strip()
        api_url = os.environ.get('GITHUB_API_URL', 'https://api.github.com').rstrip('/')

        # Prefer explicit DB token override if present, otherwise resolve strictly from backend .env
        db_token = (self.access_token or '').strip()
        effective_token = db_token or env_token
        effective_secret = (self.webhook_secret or '').strip() or env_secret

        masked_token = None
        if effective_token:
            if len(effective_token) > 8:
                masked_token = f"{effective_token[:4]}****{effective_token[-4:]}"
            else:
                masked_token = "********"

        computed_url = self.repo_url or (
            f"https://github.com/{self.repo_owner}/{self.repo_name}"
            if (self.repo_owner and self.repo_name) else ''
        )
        auto_sync_active = bool(self.is_connected and self.auto_sync_enabled and effective_secret)

        res = {
            'id': self.id,
            'repoOwner': self.repo_owner,
            'repo_owner': self.repo_owner,
            'repoName': self.repo_name,
            'repo_name': self.repo_name,
            'repoUrl': computed_url,
            'repo_url': computed_url,
            'apiUrl': api_url,
            'hasToken': bool(effective_token),
            'has_token': bool(effective_token),
            'tokenSource': 'database' if db_token else ('backend .env' if env_token else None),
            'maskedToken': masked_token,
            'hasWebhookSecret': bool(effective_secret),
            'webhookConfigured': bool(effective_secret),
            'autoSyncEnabled': bool(self.auto_sync_enabled),
            'auto_sync_enabled': bool(self.auto_sync_enabled),
            'autoSyncActive': auto_sync_active,
            'syncRule': self.sync_rule,
            'sync_rule': self.sync_rule,
            'isConnected': bool(self.is_connected),
            'is_connected': bool(self.is_connected),
            'lastSyncedAt': self.last_synced_at.isoformat() if self.last_synced_at else None,
            'updatedAt': self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_secrets:
            res['access_token'] = effective_token
            res['webhook_secret'] = effective_secret
        return res


class GitHubCommit(db.Model):
    __tablename__ = 'github_commits'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    issue_id = db.Column(db.BigInteger, db.ForeignKey('issues.id', ondelete='CASCADE'), nullable=False, index=True)
    commit_sha = db.Column(db.String(64), nullable=False)
    commit_message = db.Column(db.Text, nullable=False)
    commit_author = db.Column(db.String(100), nullable=True)
    commit_date = db.Column(db.DateTime, default=datetime.now)
    commit_url = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.now)

    issue = db.relationship('Issue', backref=db.backref('github_commits', cascade='all, delete-orphan', lazy=True))

    def to_dict(self):
        return {
            'id': self.id,
            'issueId': self.issue_id,
            'issue_id': self.issue_id,
            'commitSha': self.commit_sha,
            'commit_sha': self.commit_sha,
            'shortSha': self.commit_sha[:7] if self.commit_sha else '',
            'commitMessage': self.commit_message,
            'commit_message': self.commit_message,
            'commitAuthor': self.commit_author or 'GitHub Developer',
            'commit_author': self.commit_author or 'GitHub Developer',
            'commitDate': self.commit_date.isoformat() if self.commit_date else None,
            'commit_date': self.commit_date.isoformat() if self.commit_date else None,
            'commitUrl': self.commit_url or f"https://github.com/commit/{self.commit_sha}",
            'commit_url': self.commit_url or f"https://github.com/commit/{self.commit_sha}",
            'createdAt': self.created_at.isoformat() if self.created_at else None,
        }


class GitHubSyncEvent(db.Model):
    __tablename__ = 'github_sync_events'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    event_type = db.Column(db.String(50), nullable=False, default='push')
    delivery_id = db.Column(db.String(100), nullable=True, index=True)
    commit_sha = db.Column(db.String(64), nullable=True)
    commit_message = db.Column(db.Text, nullable=True)
    matched_issues = db.Column(db.String(255), nullable=True)
    action_taken = db.Column(db.String(255), nullable=True)
    status = db.Column(db.String(50), default='SUCCESS')  # SUCCESS, IGNORED, FAILED
    details = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.now)

    def to_dict(self):
        return {
            'id': self.id,
            'eventType': self.event_type,
            'event_type': self.event_type,
            'deliveryId': self.delivery_id,
            'delivery_id': self.delivery_id,
            'commitSha': self.commit_sha,
            'commit_sha': self.commit_sha,
            'shortSha': self.commit_sha[:7] if self.commit_sha else None,
            'commitMessage': self.commit_message,
            'commit_message': self.commit_message,
            'matchedIssues': self.matched_issues,
            'matched_issues': self.matched_issues,
            'actionTaken': self.action_taken,
            'action_taken': self.action_taken,
            'status': self.status,
            'details': self.details,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

