import os
from flask import Flask, render_template, send_from_directory
from flask_cors import CORS
from config import Config
from extensions import db, login_manager, csrf
from routes import register_blueprints

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Enable CORS for React frontend cross-origin requests
    CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)

    # Initialize extensions
    db.init_app(app)
    login_manager.init_app(app)
    csrf.init_app(app)


    # Register blueprints
    register_blueprints(app)

    # Serve favicon to prevent 404 noise in logs
    @app.route('/favicon.ico')
    def favicon():
        return send_from_directory(
            os.path.join(app.root_path, 'static'),
            'favicon.ico', mimetype='image/vnd.microsoft.icon'
        )

    # Error handlers
    @app.errorhandler(403)
    def forbidden(e):
        return render_template('errors/403.html'), 403

    @app.errorhandler(404)
    def page_not_found(e):
        return render_template('errors/404.html'), 404

    @app.errorhandler(500)
    def internal_server_error(e):
        return render_template('errors/500.html'), 500

    # CLI commands for easy database management
    @app.cli.command('init-db')
    def init_db():
        """Create database tables."""
        with app.app_context():
            db.create_all()
            print("PostgreSQL database tables created successfully.")

    @app.cli.command('seed-db')
    def seed_db():
        """Seed initial project data."""
        from database.seed_data import seed
        with app.app_context():
            seed()
            print("Sample data successfully verified/seeded in PostgreSQL.")

    return app

app = create_app()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'True').lower() in ('true', '1', 't')
    print(f"\n=======================================================")
    print(f" BugFlow Defect Tracking System running on:")
    print(f" -> http://127.0.0.1:{port}")
    print(f" -> http://localhost:{port}")
    print(f"=======================================================\n")
    app.run(host='0.0.0.0', port=port, debug=debug)
