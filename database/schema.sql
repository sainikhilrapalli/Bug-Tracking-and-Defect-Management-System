-- PostgreSQL Database Schema for AI-Powered Intelligent Bug Tracking System
-- Includes 10 core normalized tables + project_members & system_settings

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(40) NOT NULL CHECK (role IN ('Admin', 'Developer', 'Tester', 'Project Manager')),
    expertise TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);

CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    project_name VARCHAR(180) NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    start_date DATE,
    end_date DATE,
    project_status VARCHAR(40) NOT NULL DEFAULT 'Active' CHECK (project_status IN ('Planning', 'Active', 'On Hold', 'Completed', 'Archived')),
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_members (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS bugs (
    id SERIAL PRIMARY KEY,
    bug_code VARCHAR(32) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'Functional',
    severity VARCHAR(30) NOT NULL DEFAULT 'Medium' CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
    priority VARCHAR(30) NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Urgent', 'High', 'Medium', 'Low')),
    status VARCHAR(40) NOT NULL DEFAULT 'New' CHECK (
        status IN (
            'New', 'Open', 'Assigned', 'In Progress', 'Fixed',
            'Pending Retest', 'Verified', 'Closed',
            'Reopened', 'Duplicate', 'Rejected', 'Deferred'
        )
    ),
    operating_system VARCHAR(100) DEFAULT '',
    browser VARCHAR(100) DEFAULT '',
    steps_to_reproduce TEXT DEFAULT '',
    expected_result TEXT DEFAULT '',
    actual_result TEXT DEFAULT '',
    screenshot_path VARCHAR(500) DEFAULT '',
    error_log TEXT DEFAULT '',
    reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    assigned_developer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bugs_status ON bugs(status);
CREATE INDEX IF NOT EXISTS idx_bugs_severity ON bugs(severity);
CREATE INDEX IF NOT EXISTS idx_bugs_category ON bugs(category);
CREATE INDEX IF NOT EXISTS idx_bugs_project_id ON bugs(project_id);
CREATE INDEX IF NOT EXISTS idx_bugs_assigned_dev ON bugs(assigned_developer_id);
CREATE INDEX IF NOT EXISTS idx_bugs_created_at ON bugs(created_at);

CREATE TABLE IF NOT EXISTS bug_comments (
    id SERIAL PRIMARY KEY,
    bug_id INTEGER NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bug_comments_bug_id ON bug_comments(bug_id);

CREATE TABLE IF NOT EXISTS bug_attachments (
    id SERIAL PRIMARY KEY,
    bug_id INTEGER NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bug_attachments_bug_id ON bug_attachments(bug_id);

CREATE TABLE IF NOT EXISTS bug_duplicates (
    id SERIAL PRIMARY KEY,
    original_bug_id INTEGER NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    duplicate_bug_id INTEGER NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    similarity_score NUMERIC(5, 4) NOT NULL CHECK (similarity_score >= 0 AND similarity_score <= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (original_bug_id, duplicate_bug_id),
    CHECK (original_bug_id <> duplicate_bug_id)
);

CREATE TABLE IF NOT EXISTS bug_predictions (
    id SERIAL PRIMARY KEY,
    bug_id INTEGER NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    predicted_category VARCHAR(80) NOT NULL,
    predicted_severity VARCHAR(30) NOT NULL,
    predicted_priority VARCHAR(30) NOT NULL,
    recommended_developer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    confidence_score NUMERIC(5, 4) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
    model_version VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bug_predictions_bug_id ON bug_predictions(bug_id);

CREATE TABLE IF NOT EXISTS knowledge_base (
    id SERIAL PRIMARY KEY,
    bug_id INTEGER REFERENCES bugs(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    problem_description TEXT NOT NULL,
    root_cause TEXT NOT NULL,
    solution TEXT NOT NULL,
    resolution_steps TEXT DEFAULT '',
    developer_notes TEXT DEFAULT '',
    keywords TEXT DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_base_bug_id ON knowledge_base(bug_id);

CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    notification_type VARCHAR(60) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS bug_history (
    id SERIAL PRIMARY KEY,
    bug_id INTEGER NOT NULL REFERENCES bugs(id) ON DELETE CASCADE,
    changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    old_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    change_description TEXT NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bug_history_bug_id ON bug_history(bug_id);

CREATE TABLE IF NOT EXISTS system_settings (
    id SERIAL PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT NOT NULL,
    description TEXT DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
