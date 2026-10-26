import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app import create_app
from extensions import db
from models.issue import Issue
from models.project import Project
from models.user import User

app = create_app()
with app.app_context():
    print(f"Users: {User.query.count()}")
    print(f"Projects: {Project.query.count()}")
    print(f"Issues: {Issue.query.count()}")
