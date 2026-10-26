import time
from sqlalchemy import text
from extensions import db
from models.issue import Issue
from models.project import Project
from models.user import User

class DashboardService:
    @staticmethod
    def get_metrics():
        total_issues = Issue.query.count()
        
        # Open issues (OPEN)
        open_issues = Issue.query.filter(Issue.status.in_(['OPEN', 'Open'])).count()
        
        # In Progress issues (IN_PROGRESS)
        in_progress_issues = Issue.query.filter(Issue.status.in_(['IN_PROGRESS', 'In Progress'])).count()
        
        # Testing issues
        testing_issues = Issue.query.filter(Issue.status.in_(['TESTING', 'Testing'])).count()
        
        # Resolved issues (RESOLVED, CLOSED)
        resolved_issues = Issue.query.filter(Issue.status.in_(['RESOLVED', 'Resolved', 'CLOSED', 'Closed'])).count()

        total_projects = Project.query.count()
        total_users = User.query.count()

        # Status breakdown for Donut Chart
        status_counts = {
            'Open': open_issues,
            'In Progress': in_progress_issues,
            'Resolved': resolved_issues,
            'Testing': testing_issues
        }

        # Calculate percentages for CSS conic-gradient or SVG donut
        status_chart_data = []
        if total_issues > 0:
            accumulated_deg = 0
            colors = {
                'Open': '#ef4444',          # Red
                'In Progress': '#f59e0b',   # Amber
                'Resolved': '#10b981',      # Green
                'Testing': '#8b5cf6'        # Purple
            }
            for label, count in status_counts.items():
                pct = round((count / total_issues) * 100, 1)
                deg = (count / total_issues) * 360
                status_chart_data.append({
                    'label': label,
                    'count': count,
                    'percentage': pct,
                    'color': colors.get(label, '#64748b'),
                    'start_deg': accumulated_deg,
                    'end_deg': accumulated_deg + deg
                })
                accumulated_deg += deg
        else:
            status_chart_data = [
                {'label': 'No Data', 'count': 0, 'percentage': 100, 'color': '#e2e8f0', 'start_deg': 0, 'end_deg': 360}
            ]

        # Recent 5 issues for the table
        recent_issues = Issue.query.order_by(Issue.created_at.desc(), Issue.id.desc()).limit(5).all()

        return {
            'total_issues': total_issues,
            'open_issues': open_issues,
            'in_progress_issues': in_progress_issues,
            'testing_issues': testing_issues,
            'resolved_issues': resolved_issues,
            'total_projects': total_projects,
            'total_users': total_users,
            'status_chart_data': status_chart_data,
            'recent_issues': recent_issues
        }

    @staticmethod
    def get_database_health():
        start_time = time.time()
        try:
            result = db.session.execute(text("SELECT version(), current_database(), inet_server_port(), inet_server_addr()")).fetchone()
            latency_ms = round((time.time() - start_time) * 1000, 2)
            
            db_name = result[1] if result else 'bugflow_db'
            pg_version = result[0].split()[1] if result and result[0] else '16.x'
            port = result[2] if result and result[2] else 5432
            host = 'localhost'

            # Table counts
            user_count = User.query.count()
            project_count = Project.query.count()
            issue_count = Issue.query.count()

            return {
                'status': 'Connected',
                'connected': True,
                'db_type': 'PostgreSQL',
                'db_name': db_name,
                'version': pg_version,
                'host': host,
                'port': port,
                'latency_ms': latency_ms,
                'user_count': user_count,
                'project_count': project_count,
                'issue_count': issue_count,
                'message': f"PostgreSQL database '{db_name}' is connected and ready."
            }
        except Exception as e:
            return {
                'status': 'Disconnected',
                'connected': False,
                'db_type': 'PostgreSQL',
                'db_name': 'bugflow_db',
                'version': 'Unknown',
                'host': 'localhost',
                'port': 5432,
                'latency_ms': 0,
                'user_count': 0,
                'project_count': 0,
                'issue_count': 0,
                'message': f"Connection failed: {str(e)}"
            }
