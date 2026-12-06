import os
import time
from flask import Flask, g, jsonify, render_template, request, send_from_directory
from flask_cors import CORS
from config import Config
from extensions import db, login_manager, csrf
from routes import register_blueprints


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Enable CORS for React frontend origins
    cors_origins = app.config.get('CORS_ORIGINS', ['http://localhost:5173', 'http://localhost:5174'])
    CORS(
        app,
        resources={r"/api/*": {"origins": cors_origins}},
        supports_credentials=True,
        expose_headers=['X-Response-Time-Ms', 'X-Total-Count', 'X-Page', 'X-Limit', 'X-Total-Pages'],
    )

    # Initialize extensions
    db.init_app(app)
    login_manager.init_app(app)
    csrf.init_app(app)

    # Request timing & security headers
    @app.before_request
    def _start_timer():
        g._req_start = time.perf_counter()

    @app.after_request
    def _apply_headers(response):
        start = getattr(g, '_req_start', None)
        if start is not None:
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            response.headers['X-Response-Time-Ms'] = f"{elapsed_ms:.2f}"
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
        response.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        response.headers.setdefault('X-XSS-Protection', '1; mode=block')
        if request.path.startswith('/api/auth/') or request.path.startswith('/api/github/config'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    # Register blueprints
    register_blueprints(app)

    # Serve favicon to prevent 404 noise in logs
    @app.route('/favicon.ico')
    def favicon():
        return send_from_directory(
            os.path.join(app.root_path, 'static'),
            'favicon.ico', mimetype='image/vnd.microsoft.icon'
        )

    # Error handlers (JSON for /api/*, HTML templates for web pages)
    @app.errorhandler(403)
    def forbidden(e):
        if request.path.startswith('/api/'):
            return jsonify({'message': 'Forbidden: insufficient permissions'}), 403
        return render_template('errors/403.html'), 403

    @app.errorhandler(404)
    def page_not_found(e):
        if request.path.startswith('/api/'):
            return jsonify({'message': 'API endpoint not found'}), 404
        return render_template('errors/404.html'), 404

    @app.errorhandler(413)
    def request_entity_too_large(e):
        if request.path.startswith('/api/'):
            return jsonify({'message': 'Uploaded file exceeds the 25MB limit'}), 413
        return "Payload Too Large", 413

    @app.errorhandler(500)
    def internal_server_error(e):
        if request.path.startswith('/api/'):
            return jsonify({'message': 'Internal server error'}), 500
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
    try:
        from run import ensure_postgres, ensure_database_and_admin
        ensure_postgres()
        ensure_database_and_admin()
    except Exception:
        pass

    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'True').lower() in ('true', '1', 't')
    print(f"\n=======================================================")
    print(f" BugFlow Defect Tracking System running on:")
    print(f" -> http://127.0.0.1:{port}")
    print(f" -> http://localhost:{port}")
    print(f"=======================================================\n")
    app.run(host='0.0.0.0', port=port, debug=debug)
