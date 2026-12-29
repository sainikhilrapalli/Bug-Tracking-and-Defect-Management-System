-- Demonstration SQL Seed Script for PostgreSQL
-- Default demo password for all accounts below is: Demo@123 (hashed via bcrypt on FastAPI startup if AUTO_SEED=true)
-- Note: For manual SQL seeding without AUTO_SEED, run `python -m app.services.seed_cli` inside backend/.

INSERT INTO system_settings (setting_key, setting_value, description)
VALUES
    ('duplicate_similarity_threshold', '0.65', 'Minimum TF-IDF cosine similarity threshold to flag duplicate bug warnings.'),
    ('auto_ai_triage_on_submit', 'true', 'Automatically run NLP & ML triage pipeline on every new bug submission.'),
    ('max_upload_size_mb', '10', 'Maximum attachment/screenshot upload file size in megabytes.'),
    ('require_retest_before_close', 'true', 'Enforce Pending Retest / Verified workflow steps prior to closing bugs.')
ON CONFLICT (setting_key) DO NOTHING;
