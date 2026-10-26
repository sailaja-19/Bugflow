from flask import Blueprint, render_template, request, flash, redirect, url_for
from flask_login import login_required, current_user
from services.dashboard_service import DashboardService
from extensions import db
from datetime import datetime

dashboard_bp = Blueprint('dashboard', __name__)

@dashboard_bp.route('/')
@dashboard_bp.route('/dashboard')
@login_required
def index():
    metrics = DashboardService.get_metrics()
    db_health = DashboardService.get_database_health()
    current_date = datetime.now().strftime('%b %d, %Y')
    return render_template(
        'dashboard.html',
        metrics=metrics,
        db_health=db_health,
        current_date=current_date
    )

@dashboard_bp.route('/settings', methods=['GET', 'POST'])
@login_required
def settings():
    db_health = DashboardService.get_database_health()
    if request.method == 'POST':
        action = request.form.get('action')
        if action == 'update_profile':
            name = request.form.get('name', '').strip()
            if name:
                current_user.name = name
                db.session.commit()
                flash('Profile updated successfully!', 'success')
            else:
                flash('Name cannot be empty.', 'danger')
        elif action == 'change_password':
            old_password = request.form.get('old_password', '')
            new_password = request.form.get('new_password', '')
            confirm_password = request.form.get('confirm_password', '')

            if not current_user.check_password(old_password):
                flash('Current password is incorrect.', 'danger')
            elif len(new_password) < 6:
                flash('New password must be at least 6 characters.', 'danger')
            elif new_password != confirm_password:
                flash('New passwords do not match.', 'danger')
            else:
                current_user.set_password(new_password)
                db.session.commit()
                flash('Password changed successfully!', 'success')
        return redirect(url_for('dashboard.settings'))

    return render_template('settings.html', db_health=db_health)
