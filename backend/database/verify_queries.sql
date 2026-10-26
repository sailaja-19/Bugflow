-- BugFlow Database Verification Queries
-- Run against database: bugflow_db

-- 1. Verify all users
SELECT id, name, email, role, created_at FROM users ORDER BY id;

-- 2. Verify all projects
SELECT id, name, description, created_date, created_by FROM projects ORDER BY id;

-- 3. Verify all workflow states
SELECT id, state_name FROM workflow_states ORDER BY id;

-- 4. Verify all issues
SELECT id, issue_key, title, issue_type, severity, priority, status, project_id, assigned_to, created_at FROM issues ORDER BY id;

-- 5. Verify issues with project names and assigned developer names
SELECT
    i.issue_key,
    i.title,
    i.issue_type,
    i.priority,
    i.status,
    p.name AS project_name,
    u.name AS assigned_developer,
    i.created_at
FROM issues i
LEFT JOIN projects p ON i.project_id = p.id
LEFT JOIN users u ON i.assigned_to = u.id
ORDER BY i.id;

-- 6. Verify issue counts grouped by status (Dashboard aggregation)
SELECT
    status,
    COUNT(*) AS total_count
FROM issues
GROUP BY status;

-- 7. Verify issue counts by priority
SELECT
    priority,
    COUNT(*) AS total_count
FROM issues
GROUP BY priority;
