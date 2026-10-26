from flask import Blueprint, render_template, request, flash, redirect, url_for
from flask_login import login_required, current_user
from extensions import db
from models.user import User
from models.project import Project
from models.issue import Issue
from models.workflow_state import WorkflowState
from services.dashboard_service import DashboardService
from utils.decorators import admin_required, pm_or_admin_required

database_bp = Blueprint('database', __name__)

@database_bp.route('/database')
@login_required
def index():
    active_tab = request.args.get('tab', 'users').lower()
    search = request.args.get('search', '').strip()

    # Load data for all tabs from PostgreSQL
    users = User.query.order_by(User.id.asc()).all()
    projects = Project.query.order_by(Project.id.asc()).all()
    issues = Issue.query.order_by(Issue.id.asc()).all()
    workflow_states = WorkflowState.query.order_by(WorkflowState.id.asc()).all()

    # Real PostgreSQL connection verification
    db_health = DashboardService.get_database_health()

    return render_template(
        'database.html',
        active_tab=active_tab,
        users=users,
        projects=projects,
        issues=issues,
        workflow_states=workflow_states,
        db_health=db_health,
        search=search
    )

@database_bp.route('/database/connection')
@login_required
def connection():
    db_health = DashboardService.get_database_health()
    return render_template('database_connection.html', db_health=db_health)

@database_bp.route('/database/workflow-states/create', methods=['POST'])
@login_required
@admin_required
def create_state():
    state_name = request.form.get('state_name', '').strip()
    if not state_name:
        flash('Workflow state name is required.', 'danger')
        return redirect(url_for('database.index', tab='workflow_states'))

    existing = WorkflowState.query.filter_by(state_name=state_name).first()
    if existing:
        flash(f"Workflow state '{state_name}' already exists.", 'danger')
        return redirect(url_for('database.index', tab='workflow_states'))

    new_state = WorkflowState(state_name=state_name)
    db.session.add(new_state)
    db.session.commit()

    flash(f"Workflow state '{state_name}' added to database.", 'success')
    return redirect(url_for('database.index', tab='workflow_states'))

@database_bp.route('/database/workflow-states/<int:state_id>/edit', methods=['POST'])
@login_required
@admin_required
def edit_state(state_id):
    state = WorkflowState.query.get_or_404(state_id)
    new_name = request.form.get('state_name', '').strip()

    if not new_name:
        flash('Workflow state name cannot be empty.', 'danger')
        return redirect(url_for('database.index', tab='workflow_states'))

    duplicate = WorkflowState.query.filter(WorkflowState.state_name == new_name, WorkflowState.id != state.id).first()
    if duplicate:
        flash(f"Another state named '{new_name}' already exists.", 'danger')
        return redirect(url_for('database.index', tab='workflow_states'))

    old_name = state.state_name
    state.state_name = new_name
    db.session.commit()

    flash(f"Workflow state renamed from '{old_name}' to '{new_name}'.", 'success')
    return redirect(url_for('database.index', tab='workflow_states'))

@database_bp.route('/database/workflow-states/<int:state_id>/delete', methods=['POST'])
@login_required
@admin_required
def delete_state(state_id):
    state = WorkflowState.query.get_or_404(state_id)
    name = state.state_name
    db.session.delete(state)
    db.session.commit()

    flash(f"Workflow state '{name}' deleted from database.", 'warning')
    return redirect(url_for('database.index', tab='workflow_states'))
