-- BugFlow Database Seed Data
-- Database: bugflow_db

-- Workflow States
INSERT INTO workflow_states (state_name) VALUES
    ('Open'),
    ('In Progress'),
    ('Testing'),
    ('Resolved'),
    ('Closed')
ON CONFLICT (state_name) DO NOTHING;

-- Users (BCrypt hash for password: 'password123' and 'admin123')
-- Default password: password123 ($2a$10$O0FzF1xSgh7Kz4qFsh4c1.W/v0s3f6cW8r4wQ2fC.7kXy0y0m9g6K or $2a$10$wE0v2XQ2hQ7gC9hV0/L7m.UqT8Q4Zz9aL7x2b1c3d4e5f6g7h8i9j)
INSERT INTO users (name, email, password, role, created_at) VALUES
    ('Admin User', 'admin@bugflow.com', '$2a$10$Ssl9gTgAy9bsxr9GMao/XeV/Kl2Ep0XJvaaCTOI3Wv9EO.K/CQv/a', 'ADMIN', '2025-04-25 10:00:00'),
    ('Ravi Kumar', 'ravi@bugflow.com', '$2a$10$Ssl9gTgAy9bsxr9GMao/XeV/Kl2Ep0XJvaaCTOI3Wv9EO.K/CQv/a', 'DEVELOPER', '2025-04-27 10:30:00'),
    ('Priya Sharma', 'priya@bugflow.com', '$2a$10$Ssl9gTgAy9bsxr9GMao/XeV/Kl2Ep0XJvaaCTOI3Wv9EO.K/CQv/a', 'TESTER', '2025-04-27 11:15:00'),
    ('Arun S', 'arun@bugflow.com', '$2a$10$Ssl9gTgAy9bsxr9GMao/XeV/Kl2Ep0XJvaaCTOI3Wv9EO.K/CQv/a', 'PROJECT_MANAGER', '2025-04-27 12:00:00'),
    ('Sneha R', 'sneha@bugflow.com', '$2a$10$Ssl9gTgAy9bsxr9GMao/XeV/Kl2Ep0XJvaaCTOI3Wv9EO.K/CQv/a', 'ADMIN', '2025-04-27 12:45:00')
ON CONFLICT (email) DO NOTHING;

-- Projects
INSERT INTO projects (name, description, created_date, created_by) VALUES
    ('Online Shopping', 'E-commerce web application for digital retail and transactions', '2025-04-26', (SELECT id FROM users WHERE email = 'arun@bugflow.com' LIMIT 1)),
    ('Hospital Management', 'Patient care system and electronic health records platform', '2025-04-26', (SELECT id FROM users WHERE email = 'sneha@bugflow.com' LIMIT 1))
ON CONFLICT DO NOTHING;

-- Issues
INSERT INTO issues (issue_key, title, description, issue_type, severity, priority, status, project_id, created_by, assigned_to, created_at, updated_at) VALUES
    ('BUG-001', 'Login button not working', 'Clicking the login submit button on checkout page does not trigger authentication.', 'BUG', 'HIGH', 'HIGH', 'OPEN',
     (SELECT id FROM projects WHERE name = 'Online Shopping' LIMIT 1),
     (SELECT id FROM users WHERE email = 'priya@bugflow.com' LIMIT 1),
     (SELECT id FROM users WHERE email = 'ravi@bugflow.com' LIMIT 1),
     '2025-04-27 09:15:00', '2025-04-27 09:15:00'),

    ('BUG-002', 'Payment failure', 'Gateway timeout occurs when customers process credit card payments.', 'BUG', 'HIGH', 'HIGH', 'IN_PROGRESS',
     (SELECT id FROM projects WHERE name = 'Online Shopping' LIMIT 1),
     (SELECT id FROM users WHERE email = 'priya@bugflow.com' LIMIT 1),
     (SELECT id FROM users WHERE email = 'priya@bugflow.com' LIMIT 1),
     '2025-04-27 10:20:00', '2025-04-27 11:00:00'),

    ('FEAT-001', 'Add dark mode', 'Implement theme switcher toggle with dark navy and slate color palette.', 'FEATURE_REQUEST', 'MEDIUM', 'MEDIUM', 'OPEN',
     (SELECT id FROM projects WHERE name = 'Hospital Management' LIMIT 1),
     (SELECT id FROM users WHERE email = 'sneha@bugflow.com' LIMIT 1),
     (SELECT id FROM users WHERE email = 'arun@bugflow.com' LIMIT 1),
     '2025-04-26 14:00:00', '2025-04-26 14:00:00'),

    ('BUG-003', 'Wrong total in dashboard', 'Patient discharge total calculation omits pharmacy bill line items.', 'BUG', 'LOW', 'LOW', 'RESOLVED',
     (SELECT id FROM projects WHERE name = 'Hospital Management' LIMIT 1),
     (SELECT id FROM users WHERE email = 'priya@bugflow.com' LIMIT 1),
     (SELECT id FROM users WHERE email = 'sneha@bugflow.com' LIMIT 1),
     '2025-04-26 16:30:00', '2025-04-27 08:45:00'),

    ('BUG-004', 'Application crash', 'Unhandled null pointer exception occurs when loading patient history with empty notes.', 'BUG', 'CRITICAL', 'CRITICAL', 'IN_PROGRESS',
     (SELECT id FROM projects WHERE name = 'Online Shopping' LIMIT 1),
     (SELECT id FROM users WHERE email = 'priya@bugflow.com' LIMIT 1),
     (SELECT id FROM users WHERE email = 'ravi@bugflow.com' LIMIT 1),
     '2025-04-26 18:00:00', '2025-04-27 10:10:00')
ON CONFLICT (issue_key) DO NOTHING;
