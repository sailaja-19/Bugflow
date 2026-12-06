import os
import sys
import time
import socket
import subprocess

# Ensure backend directory is in sys.path
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Load environment variables
from dotenv import load_dotenv
env_path = os.path.join(backend_dir, '.env')
if not os.path.exists(env_path):
    env_path = os.path.join(os.path.dirname(backend_dir), '.env')
if os.path.exists(env_path):
    load_dotenv(env_path)

def is_port_open(host='127.0.0.1', port=5432, timeout=1.0):
    """Check if PostgreSQL port is actively listening."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(timeout)
        try:
            return s.connect_ex((host, port)) == 0
        except Exception:
            return False

def ensure_postgres():
    """Ensure PostgreSQL is running on port 5432."""
    if is_port_open():
        print("[OK] PostgreSQL is active on port 5432.")
        return True

    # Look for portable PostgreSQL in ../tools/pgsql or tools/pgsql
    candidate_paths = [
        os.path.abspath(os.path.join(backend_dir, '..', 'tools', 'pgsql')),
        os.path.abspath(os.path.join(backend_dir, 'tools', 'pgsql')),
    ]

    pgsql_root = None
    for p in candidate_paths:
        if os.path.exists(os.path.join(p, 'pgsql', 'bin', 'postgres.exe')):
            pgsql_root = p
            break

    if not pgsql_root:
        print("[INFO] Portable PostgreSQL not found; relying on system PostgreSQL service.")
        return False

    print(f"[INFO] Starting portable PostgreSQL from {pgsql_root}...")
    pg_bin = os.path.join(pgsql_root, 'pgsql', 'bin')
    pg_data = os.path.join(pgsql_root, 'data')
    pid_file = os.path.join(pg_data, 'postmaster.pid')

    if os.path.exists(pid_file):
        try:
            os.remove(pid_file)
        except Exception:
            pass

    pg_ctl_exe = os.path.join(pg_bin, 'pg_ctl.exe')
    postgres_exe = os.path.join(pg_bin, 'postgres.exe')
    pg_log = os.path.join(pgsql_root, 'pgsql.log')

    started = False
    if os.path.exists(pg_ctl_exe):
        try:
            subprocess.run([pg_ctl_exe, '-D', pg_data, '-l', pg_log, 'start'], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            started = True
        except Exception:
            pass

    if not started and os.path.exists(postgres_exe):
        flags = 0
        if sys.platform == 'win32':
            flags = subprocess.CREATE_NEW_PROCESS_GROUP | 0x00000008  # DETACHED_PROCESS
        subprocess.Popen([postgres_exe, '-D', pg_data, '-p', '5432'], creationflags=flags, close_fds=True)

    # Wait up to 10 seconds for PostgreSQL to listen
    for _ in range(10):
        time.sleep(1)
        if is_port_open():
            print("[OK] PostgreSQL started successfully on port 5432.")
            return True

    print("[WARNING] PostgreSQL port 5432 did not respond in time.")
    return False

def ensure_database_and_admin():
    """Ensure database tables and admin account are seeded."""
    try:
        from app import app
        from database.seed_data import seed
        with app.app_context():
            seed()
            try:
                from database.migrate_ms3 import run_migration
                run_migration()
            except Exception as em:
                print(f"[INFO] MS3 migration check: {em}")
            admin_email = os.environ.get('ADMIN_EMAIL', 'admin@.in')
            print(f"[OK] Database seeded and admin credentials verified ({admin_email}).")
    except Exception as e:
        print(f"[WARNING] Could not auto-sync seed data on startup: {e}")

if __name__ == '__main__':
    # Auto-detect virtual environment in backend/.venv and re-exec if not already running in it
    venv_python = os.path.join(backend_dir, '.venv', 'Scripts', 'python.exe')
    if os.path.exists(venv_python) and os.path.abspath(sys.executable).lower() != os.path.abspath(venv_python).lower():
        if '--in-venv' not in sys.argv:
            clean_args = [a for a in sys.argv[1:] if a != '--in-venv']
            cmd = [venv_python, os.path.abspath(__file__), '--in-venv'] + clean_args
            sys.exit(subprocess.call(cmd))

    ensure_postgres()
    ensure_database_and_admin()

    from app import app
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'False').lower() in ('true', '1', 't')

    admin_email = os.environ.get('ADMIN_EMAIL', 'admin@.in')
    print("\n=======================================================")
    print(" BugFlow Defect Tracking Backend API")
    print(f" -> http://127.0.0.1:{port}")
    print(f" -> Admin Login: {admin_email}")
    print("    (password set via ADMIN_PASSWORD env var)")
    print("=======================================================\n", flush=True)

    app.run(host='0.0.0.0', port=port, debug=debug, use_reloader=False)
