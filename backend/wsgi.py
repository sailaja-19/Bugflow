import os
import sys

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app import create_app
from config import Config

app = create_app(Config)

if __name__ == '__main__':
    from waitress import serve
    port = int(os.environ.get('PORT', 5000))
    print(f"Serving BugFlow production WSGI on http://0.0.0.0:{port}")
    serve(app, host='0.0.0.0', port=port, threads=8)
