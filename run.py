import os
import sys

# Forward to backend/run.py
backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'backend')
if os.path.exists(backend_dir):
    os.chdir(backend_dir)
    sys.path.insert(0, backend_dir)
    import run  # executes backend/run.py
else:
    from app import app
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port)
