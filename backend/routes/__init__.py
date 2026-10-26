from routes.auth import auth_bp
from routes.dashboard import dashboard_bp
from routes.projects import projects_bp
from routes.issues import issues_bp
from routes.users import users_bp
from routes.database import database_bp
from routes.reports import reports_bp
from routes.api import api_bp
from routes.ml_api import ml_bp
from extensions import csrf

def register_blueprints(app):
    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(projects_bp)
    app.register_blueprint(issues_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(database_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(api_bp)
    app.register_blueprint(ml_bp)
    csrf.exempt(api_bp)
    csrf.exempt(ml_bp)

