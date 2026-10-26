from functools import wraps
from flask import abort, flash, redirect, url_for
from flask_login import current_user

def role_required(allowed_roles):
    """
    Decorator to restrict access based on user role.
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
