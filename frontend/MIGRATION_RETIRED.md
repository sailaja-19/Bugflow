# RETIRED: React Frontend

> **Notice:** The frontend has been completely migrated to server-rendered **HTML, CSS, and Jinja2** templates directly inside the root Python Flask application.
> 
> The active application runs directly from the root using:
> ```powershell
> python app.py
> # or double-click run.bat
> ```
> 
> All UI pages have been converted to Jinja2 templates:
> - `templates/base.html` (Responsive sidebar, header, flash alerts)
> - `templates/login.html` & `register.html` (Authentication)
> - `templates/dashboard.html` (Metrics, donut chart, defect breakdown, recent activity)
> - `templates/issues.html`, `issue_detail.html`, `issue_form.html` (Complete issue tracking & workflow)
> - `templates/projects.html`, `project_detail.html`, `project_form.html` (Project management)
> - `templates/users.html`, `user_form.html` (User administration)
> - `templates/database.html`, `database_connection.html` (Database viewer & live health checks)
> - `templates/reports.html` (Defect analytics and summary metrics)
> - `templates/settings.html` (Profile and password management)
> - `static/css/` (Deep navy sidebar, royal blue accents, modern responsive cards & tables)
> 
> This directory is kept for historical archival only. Do not launch with npm / Vite.
