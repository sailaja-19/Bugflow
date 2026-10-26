from flask import Blueprint, render_template, request, flash, redirect, url_for, abort
from flask_login import login_required, current_user
from extensions import db
from models.user import User
from models.issue import Issue
from utils.decorators import admin_required

users_bp = Blueprint('users', __name__)

@users_bp.route('/users')
@login_required
@admin_required
def index():
    search = request.args.get('search', '').strip()
    query = User.query

    if search:
        query = query.filter(
            (User.name.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%")) |
            (User.role.ilike(f"%{search}%"))
        )

    users = query.order_by(User.id.asc()).all()
    return render_template('users.html', users=users, search=search)

@users_bp.route('/users/create', methods=['GET', 'POST'])
@login_required
@admin_required
def create():
    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        email = request.form.get('email', '').strip().lower()
        role = request.form.get('role', 'DEVELOPER').upper()
        password = request.form.get('password', '')

        if not name or not email or not password:
            flash('All fields are required.', 'danger')
            return render_template('user_form.html', action='create', user=None, name=name, email=email, role=role)

        if len(password) < 6:
            flash('Password must be at least 6 characters.', 'danger')
            return render_template('user_form.html', action='create', user=None, name=name, email=email, role=role)

        existing = User.query.filter_by(email=email).first()
        if existing:
            flash(f"A user with email '{email}' already exists.", 'danger')
            return render_template('user_form.html', action='create', user=None, name=name, email=email, role=role)

        new_user = User(name=name, email=email, role=role)
        new_user.set_password(password)
        db.session.add(new_user)
        db.session.commit()

        flash(f"User '{new_user.name}' ({new_user.role}) created successfully!", 'success')
        return redirect(url_for('users.index'))

    return render_template('user_form.html', action='create', user=None)

@users_bp.route('/users/<int:user_id>/edit', methods=['GET', 'POST'])
@login_required
@admin_required
def edit(user_id):
    user = User.query.get_or_404(user_id)

    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        email = request.form.get('email', '').strip().lower()
        role = request.form.get('role', user.role).upper()
        password = request.form.get('password', '')

        if not name or not email:
            flash('Name and Email are required.', 'danger')
            return render_template('user_form.html', action='edit', user=user)

        duplicate = User.query.filter(User.email == email, User.id != user.id).first()
        if duplicate:
            flash(f"A user with email '{email}' already exists.", 'danger')
            return render_template('user_form.html', action='edit', user=user)

        user.name = name
        user.email = email
        user.role = role

        if password:
            if len(password) < 6:
                flash('Password must be at least 6 characters.', 'danger')
                return render_template('user_form.html', action='edit', user=user)
            user.set_password(password)

        db.session.commit()
        flash(f"User '{user.name}' updated successfully!", 'success')
        return redirect(url_for('users.index'))

    return render_template('user_form.html', action='edit', user=user)

@users_bp.route('/users/<int:user_id>/delete', methods=['POST'])
@login_required
@admin_required
def delete(user_id):
    if user_id == current_user.id:
        flash("You cannot delete your own logged-in account.", 'danger')
        return redirect(url_for('users.index'))

    user = User.query.get_or_404(user_id)
    name = user.name

    # Set assigned issues to NULL before deleting
    Issue.query.filter_by(assigned_to=user.id).update({'assigned_to': None})
    Issue.query.filter_by(created_by=user.id).update({'created_by': None})

    db.session.delete(user)
    db.session.commit()

    flash(f"User '{name}' has been deleted.", 'warning')
    return redirect(url_for('users.index'))
