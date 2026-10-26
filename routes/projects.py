from flask import Blueprint, render_template, request, flash, redirect, url_for, abort
from flask_login import login_required, current_user
from extensions import db
from models.project import Project
from models.issue import Issue
from utils.decorators import role_required, pm_or_admin_required
from datetime import date

projects_bp = Blueprint('projects', __name__)

@projects_bp.route('/projects')
@login_required
def index():
    search = request.args.get('search', '').strip()
    query = Project.query

    if search:
        query = query.filter(
            (Project.name.ilike(f"%{search}%")) |
            (Project.description.ilike(f"%{search}%"))
        )

    projects = query.order_by(Project.created_date.desc(), Project.id.desc()).all()
    return render_template('projects.html', projects=projects, search=search)

@projects_bp.route('/projects/<int:project_id>')
@login_required
def detail(project_id):
    project = Project.query.get_or_404(project_id)
    project_issues = Issue.query.filter_by(project_id=project.id).order_by(Issue.created_at.desc()).all()
    return render_template('project_detail.html', project=project, issues=project_issues)

@projects_bp.route('/projects/create', methods=['GET', 'POST'])
@login_required
@pm_or_admin_required
def create():
    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        description = request.form.get('description', '').strip()

        if not name:
            flash('Project name is required.', 'danger')
            return render_template('project_form.html', action='create', project=None, name=name, description=description)

        existing = Project.query.filter_by(name=name).first()
        if existing:
            flash(f"A project named '{name}' already exists.", 'danger')
            return render_template('project_form.html', action='create', project=None, name=name, description=description)

        new_project = Project(
            name=name,
            description=description if description else None,
            created_date=date.today(),
            created_by=current_user.id
        )
        db.session.add(new_project)
        db.session.commit()

        flash(f"Project '{new_project.name}' created successfully!", 'success')
        return redirect(url_for('projects.index'))

    return render_template('project_form.html', action='create', project=None)

@projects_bp.route('/projects/<int:project_id>/edit', methods=['GET', 'POST'])
@login_required
@pm_or_admin_required
def edit(project_id):
    project = Project.query.get_or_404(project_id)

    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        description = request.form.get('description', '').strip()

        if not name:
            flash('Project name is required.', 'danger')
            return render_template('project_form.html', action='edit', project=project)

        duplicate = Project.query.filter(Project.name == name, Project.id != project.id).first()
        if duplicate:
            flash(f"Another project with the name '{name}' already exists.", 'danger')
            return render_template('project_form.html', action='edit', project=project)

        project.name = name
        project.description = description if description else None
        db.session.commit()

        flash(f"Project '{project.name}' updated successfully!", 'success')
        return redirect(url_for('projects.index'))

    return render_template('project_form.html', action='edit', project=project)

@projects_bp.route('/projects/<int:project_id>/delete', methods=['POST'])
@login_required
@pm_or_admin_required
def delete(project_id):
    project = Project.query.get_or_404(project_id)
    name = project.name
    
    # Check if project has issues
    issues_count = len(project.issues)
    db.session.delete(project)
    db.session.commit()

    flash(f"Project '{name}' and its {issues_count} associated issues were deleted.", 'warning')
    return redirect(url_for('projects.index'))
