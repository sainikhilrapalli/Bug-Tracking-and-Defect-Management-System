import os
import tempfile

# Use isolated temporary SQLite DB for fast automated API tests without mutating production PostgreSQL
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["AUTO_SEED"] = "true"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-pytest-suite"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def _auth_header(client: TestClient, email: str, password: str = "Demo@123"):
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_full_end_to_end_workflows():
    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "healthy"

        # 2. Seeded accounts login & RBAC checks
        admin_hdr = _auth_header(client, "admin@bugsense.ai")
        tester_hdr = _auth_header(client, "tester@bugsense.ai")
        dev_hdr = _auth_header(client, "elena.dev@bugsense.ai")

        # Tester cannot access admin-only user creation
        forbidden = client.post(
            "/api/users",
            headers=tester_hdr,
            json={
                "name": "Blocked User",
                "email": "blocked@bugsense.ai",
                "password": "Password123",
                "role": "Developer",
            },
        )
        assert forbidden.status_code == 403

        # 3. Register a new tester account
        reg = client.post(
            "/api/auth/register",
            json={
                "name": "QA Newcomer",
                "email": "qa.new@bugsense.ai",
                "password": "Password123",
                "role": "Tester",
                "expertise": "E2E testing",
            },
        )
        assert reg.status_code == 201
        assert reg.json()["user"]["role"] == "Tester"

        # 4. Create project as Admin
        proj = client.post(
            "/api/projects",
            headers=admin_hdr,
            json={
                "project_name": "AI Verification Sandbox",
                "description": "Project for automated test verification",
                "project_status": "Active",
            },
        )
        assert proj.status_code == 201
        project_id = proj.json()["id"]

        # 5. Create bug as Tester -> verifies PostgreSQL persistence + AI analysis
        bug_res = client.post(
            "/api/bugs",
            headers=tester_hdr,
            json={
                "title": "Database deadlock occurs during concurrent account transfer",
                "description": "Concurrent transfer API calls trigger psycopg deadlock error on accounts table.",
                "project_id": project_id,
                "category": "Database",
                "severity": "Critical",
                "priority": "Urgent",
                "operating_system": "Windows 11",
                "browser": "Chrome",
                "steps_to_reproduce": "Send parallel POST requests",
                "expected_result": "Clean transaction commit",
                "actual_result": "DeadlockDetected HTTP 500",
                "error_log": "psycopg.errors.DeadlockDetected",
            },
        )
        assert bug_res.status_code == 201, bug_res.text
        created = bug_res.json()
        bug_id = created["bug"]["id"]
        assert created["bug"]["bug_code"].startswith("BUG-")
        assert len(created["analysis"]["keywords"]) > 0
        assert len(created["analysis"]["similar_bugs"]) > 0

        # 6. Lifecycle status transition + audit history verification
        st_open = client.patch(
            f"/api/bugs/{bug_id}/status",
            headers=dev_hdr,
            json={"status": "Open"},
        )
        assert st_open.status_code == 200
        st_prog = client.patch(
            f"/api/bugs/{bug_id}/status",
            headers=dev_hdr,
            json={"status": "In Progress"},
        )
        assert st_prog.status_code == 200
        st_fixed = client.patch(
            f"/api/bugs/{bug_id}/status",
            headers=dev_hdr,
            json={"status": "Fixed", "resolution_notes": "Sorted account lock order."},
        )
        assert st_fixed.status_code == 200
        detail = st_fixed.json()
        assert detail["status"] == "Fixed"
        assert detail["resolved_at"] is not None
        assert len(detail["history"]) >= 4

        # Invalid transition rejected
        bad_trans = client.patch(
            f"/api/bugs/{bug_id}/status",
            headers=dev_hdr,
            json={"status": "New"},
        )
        assert bad_trans.status_code == 400

        # 7. Knowledge base CRUD & search
        kb_create = client.post(
            "/api/knowledge",
            headers=dev_hdr,
            json={
                "bug_id": bug_id,
                "title": "Fix Lock Ordering Deadlock",
                "problem_description": "Concurrent lock acquisition deadlock",
                "root_cause": "Unsorted row locks",
                "solution": "Sort IDs ascending before locking",
                "keywords": "deadlock, postgresql",
            },
        )
        assert kb_create.status_code == 201
        kb_search = client.get("/api/knowledge/search?q=deadlock", headers=tester_hdr)
        assert kb_search.status_code == 200
        assert len(kb_search.json()) >= 1

        # 8. AI endpoints & evaluation
        eval_res = client.get("/api/ai/evaluate?target=category", headers=admin_hdr)
        assert eval_res.status_code == 200
        assert len(eval_res.json()["models"]) >= 1

        # 9. Analytics endpoints & CSV export
        dash = client.get("/api/analytics/dashboard", headers=admin_hdr)
        assert dash.status_code == 200
        assert dash.json()["kpis"]["total_bugs"] >= 15

        csv_res = client.get("/api/analytics/export", headers=admin_hdr)
        assert csv_res.status_code == 200
        assert "Bug Code" in csv_res.text

        # 10. Notifications
        notifs = client.get("/api/notifications", headers=admin_hdr)
        assert notifs.status_code == 200
        assert len(notifs.json()) >= 1
