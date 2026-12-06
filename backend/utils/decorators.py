from functools import wraps
import jwt
from flask import abort, current_app, flash, g, jsonify, redirect, request, url_for
from flask_login import current_user
from extensions import db
from models.user import User


def role_required(allowed_roles):
    """
    Decorator to restrict access based on user role for Jinja web routes.
    allowed_roles: list or tuple of role strings, e.g. ['ADMIN', 'PROJECT_MANAGER']
    """
    if isinstance(allowed_roles, str):
        allowed_roles = [allowed_roles]

    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            if not current_user.is_authenticated:
                flash('Please log in to access this page.', 'warning')
                return redirect(url_for('auth.login'))
            if current_user.role not in allowed_roles:
                flash('You do not have permission to perform this action.', 'danger')
                abort(403)
            return f(*args, **kwargs)
        return decorated_function
    return decorator


def admin_required(f):
    return role_required(['ADMIN'])(f)


def pm_or_admin_required(f):
    return role_required(['ADMIN', 'PROJECT_MANAGER'])(f)


def resolve_api_auth():
    """
    Extract and verify authenticated user from JWT Bearer header, ?token query parameter,
    or active Flask-Login session. Returns (user, error_message, error_code).
    """
    auth_header = request.headers.get('Authorization', '')
    token = None
    if auth_header.startswith('Bearer '):
        token = auth_header.split(' ', 1)[1].strip()
    elif request.args.get('token'):
        token = request.args.get('token').strip()

    if token:
        try:
            secret = current_app.config.get('SECRET_KEY', 'default-bugflow-secret-key')
            payload = jwt.decode(token, secret, algorithms=['HS256'])
            user_id = payload.get('sub')
            if not user_id:
                return None, 'Invalid authentication token.', 'INVALID_TOKEN'
            user = db.session.get(User, int(user_id))
            if not user:
                return None, 'Authenticated user no longer exists.', 'UNAUTHORIZED'
            return user, None, None
        except jwt.ExpiredSignatureError:
            return None, 'Authentication token has expired. Please log in again.', 'TOKEN_EXPIRED'
        except jwt.InvalidTokenError:
            return None, 'Invalid authentication token.', 'INVALID_TOKEN'
        except Exception:
            return None, 'Authentication verification failed.', 'UNAUTHORIZED'

    if current_user and current_user.is_authenticated:
        return current_user, None, None

    return None, 'Authentication required. Please provide a valid Bearer token.', 'UNAUTHORIZED'


def api_auth_required(f):
    """Require valid JWT Bearer token (or authenticated session) on REST API routes."""
    @wraps(f)
    def decorated(*args, **kwargs):
        user, err_msg, err_code = resolve_api_auth()
        if not user:
            return jsonify({'message': err_msg, 'code': err_code}), 401
        g.api_user = user
        return f(*args, **kwargs)
    return decorated


def api_role_required(*allowed_roles):
    """Require valid authentication AND one of the permitted roles on REST API routes."""
    if len(allowed_roles) == 1 and isinstance(allowed_roles[0], (list, tuple, set)):
        roles = tuple(allowed_roles[0])
    else:
        roles = tuple(allowed_roles)

    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            user, err_msg, err_code = resolve_api_auth()
            if not user:
                return jsonify({'message': err_msg, 'code': err_code}), 401
            if user.role not in roles:
                return jsonify({
                    'message': f"Access denied for role '{user.role}'. Permitted roles: {', '.join(roles)}",
                    'code': 'FORBIDDEN',
                }), 403
            g.api_user = user
            return f(*args, **kwargs)
        return decorated
    return decorator
