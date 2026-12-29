from datetime import date, datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import (
    Bug,
    BugComment,
    BugDuplicate,
    BugHistory,
    BugPrediction,
    KnowledgeBase,
    Notification,
    Project,
    ProjectMember,
    SystemSetting,
    User,
)


def seed_demo_data(db: Session) -> None:
    """Seed realistic demonstration records when the database has no users yet."""
    if db.query(User).count() > 0:
        return

    now = datetime.now(timezone.utc)
    demo_hash = hash_password("Demo@123")

    admin = User(
        name="Aarav Mehta",
        email="admin@bugsense.ai",
        password_hash=demo_hash,
        role="Admin",
        expertise="System Administration, Security, Governance",
        is_active=True,
    )
    pm = User(
        name="Priya Nair",
        email="pm@bugsense.ai",
        password_hash=demo_hash,
        role="Project Manager",
        expertise="Agile Delivery, Triage, Release Management",
        is_active=True,
    )
    tester = User(
        name="Rohan Kapoor",
        email="tester@bugsense.ai",
        password_hash=demo_hash,
        role="Tester",
        expertise="QA Automation, Regression, Security Testing",
        is_active=True,
    )
    dev1 = User(
        name="Elena Vance",
        email="elena.dev@bugsense.ai",
        password_hash=demo_hash,
        role="Developer",
        expertise="Python, FastAPI, Authentication, JWT, Security, RBAC, API",
        is_active=True,
    )
    dev2 = User(
        name="Marcus Chen",
        email="marcus.dev@bugsense.ai",
        password_hash=demo_hash,
        role="Developer",
        expertise="PostgreSQL, SQLAlchemy, Database, Performance, Query Optimization, Migrations",
        is_active=True,
    )
    dev3 = User(
        name="Sofia Rodriguez",
        email="sofia.dev@bugsense.ai",
        password_hash=demo_hash,
        role="Developer",
        expertise="React, Tailwind, UI/UX, Frontend, Charts, Responsive Layout",
        is_active=True,
    )

    db.add_all([admin, pm, tester, dev1, dev2, dev3])
    db.flush()

    p1 = Project(
        project_name="FinCore Banking Portal",
        description="Core digital banking web portal with JWT auth, ledger APIs, and real-time statements.",
        start_date=date.today() - timedelta(days=120),
        end_date=date.today() + timedelta(days=90),
        project_status="Active",
        created_by=admin.id,
    )
    p2 = Project(
        project_name="MedTrack Telemetry Suite",
        description="Cloud analytics dashboard and ingestion pipeline for clinical device telemetry.",
        start_date=date.today() - timedelta(days=80),
        end_date=date.today() + timedelta(days=140),
        project_status="Active",
        created_by=pm.id,
    )
    p3 = Project(
        project_name="RetailPulse Checkout Engine",
        description="High-throughput e-commerce cart, payment webhook, and inventory sync engine.",
        start_date=date.today() - timedelta(days=60),
        end_date=date.today() + timedelta(days=60),
        project_status="Active",
        created_by=pm.id,
    )
    db.add_all([p1, p2, p3])
    db.flush()

    for proj in (p1, p2, p3):
        for member in (pm, tester, dev1, dev2, dev3):
            db.add(ProjectMember(project_id=proj.id, user_id=member.id))

    sample_bugs = [
        {
            "bug_code": "BUG-1001",
            "title": "JWT refresh token fails with 401 unauthorized after idle timeout",
            "description": "Users logged into FinCore Banking Portal receive HTTP 401 unauthorized when refreshing expired JWT access tokens after 15 minutes of inactivity.",
            "category": "Authentication & Security",
            "severity": "Critical",
            "priority": "Urgent",
            "status": "Closed",
            "operating_system": "Windows 11",
            "browser": "Chrome 131",
            "steps_to_reproduce": "1. Login to FinCore portal.\n2. Wait 16 minutes.\n3. Trigger dashboard reload.",
            "expected_result": "Session refreshes seamlessly using valid refresh token.",
            "actual_result": "API returns 401 Unauthorized and forces logout.",
            "error_log": "jose.exceptions.ExpiredSignatureError: Signature has expired in /api/auth/refresh",
            "reporter_id": tester.id,
            "project_id": p1.id,
            "assigned_developer_id": dev1.id,
            "days_ago": 75,
            "resolved_hours": 14,
        },
        {
            "bug_code": "BUG-1002",
            "title": "PostgreSQL deadlock during concurrent ledger balance updates",
            "description": "Concurrent transfer API requests cause a PostgreSQL deadlock error on accounts table row locks under heavy load.",
            "category": "Database",
            "severity": "Critical",
            "priority": "Urgent",
            "status": "Verified",
            "operating_system": "Ubuntu 22.04",
            "browser": "N/A (API)",
            "steps_to_reproduce": "Run 50 parallel POST /api/transfers calls targeting overlapping account IDs.",
            "expected_result": "Transactions serialize cleanly without deadlock.",
            "actual_result": "psycopg.errors.DeadlockDetected raised on 12% of requests.",
            "error_log": "ERROR: deadlock detected DETAIL: Process 412 waits for ShareLock on transaction 88921",
            "reporter_id": tester.id,
            "project_id": p1.id,
            "assigned_developer_id": dev2.id,
            "days_ago": 68,
            "resolved_hours": 28,
        },
        {
            "bug_code": "BUG-1003",
            "title": "Sidebar navigation overlaps chart container on tablet viewport",
            "description": "At 768px width, the responsive sidebar drawer overlaps the severity pie chart and clips axis labels in dark mode.",
            "category": "UI/UX",
            "severity": "Medium",
            "priority": "Medium",
            "status": "Closed",
            "operating_system": "macOS 15",
            "browser": "Safari 18",
            "steps_to_reproduce": "Resize browser window to 768px and switch to dark mode on Main Dashboard.",
            "expected_result": "Sidebar collapses into drawer and charts reflow cleanly.",
            "actual_result": "Fixed sidebar covers left 240px of grid layout.",
            "error_log": "",
            "reporter_id": tester.id,
            "project_id": p2.id,
            "assigned_developer_id": dev3.id,
            "days_ago": 61,
            "resolved_hours": 9,
        },
        {
            "bug_code": "BUG-1004",
            "title": "Payment webhook handler returns 500 on malformed JSON payload",
            "description": "Stripe checkout webhook endpoint crashes with unhandled 500 internal server error when optional metadata object is null.",
            "category": "API & Backend",
            "severity": "High",
            "priority": "High",
            "status": "Fixed",
            "operating_system": "Linux Alpine",
            "browser": "N/A (Webhook)",
            "steps_to_reproduce": "POST webhook payload with metadata: null to /api/webhooks/stripe.",
            "expected_result": "Gracefully validate payload and return 400 or handle null metadata.",
            "actual_result": "AttributeError: 'NoneType' object has no attribute 'get' -> HTTP 500.",
            "error_log": "Traceback: File webhooks.py line 84, AttributeError NoneType has no attribute get",
            "reporter_id": tester.id,
            "project_id": p3.id,
            "assigned_developer_id": dev1.id,
            "days_ago": 52,
            "resolved_hours": 11,
        },
        {
            "bug_code": "BUG-1005",
            "title": "Slow query latency on telemetry aggregation endpoint over 90 days",
            "description": "Fetching monthly telemetry averages takes over 9 seconds due to sequential scan on unindexed created_at timestamp column.",
            "category": "Performance",
            "severity": "High",
            "priority": "High",
            "status": "Pending Retest",
            "operating_system": "Ubuntu 24.04",
            "browser": "Chrome 131",
            "steps_to_reproduce": "Select 90-day date filter on MedTrack analytics page.",
            "expected_result": "Response completes in under 400ms.",
            "actual_result": "API gateway times out or takes 9.4 seconds.",
            "error_log": "SQLAlchemy slow query warning: 9420ms SELECT avg(metric) FROM telemetry",
            "reporter_id": pm.id,
            "project_id": p2.id,
            "assigned_developer_id": dev2.id,
            "days_ago": 44,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1006",
            "title": "CSV export drops UTF-8 currency symbols in Excel",
            "description": "Exporting bug analytics CSV report omits BOM header causing Euro and Rupee symbols to render as garbled characters.",
            "category": "Integration",
            "severity": "Low",
            "priority": "Low",
            "status": "Closed",
            "operating_system": "Windows 11",
            "browser": "Edge 131",
            "steps_to_reproduce": "Click Download Report CSV and open in Microsoft Excel.",
            "expected_result": "Currency and unicode characters display accurately.",
            "actual_result": "Garbled UTF-8 bytes displayed.",
            "error_log": "",
            "reporter_id": pm.id,
            "project_id": p3.id,
            "assigned_developer_id": dev3.id,
            "days_ago": 39,
            "resolved_hours": 6,
        },
        {
            "bug_code": "BUG-1007",
            "title": "Role permission bypass allows Tester to view admin settings route",
            "description": "Direct navigation to /admin/settings renders page shell before API returns 403 forbidden error.",
            "category": "Authentication & Security",
            "severity": "High",
            "priority": "Urgent",
            "status": "In Progress",
            "operating_system": "Windows 11",
            "browser": "Firefox 133",
            "steps_to_reproduce": "Login as Tester and navigate directly to /admin/settings URL.",
            "expected_result": "Frontend route guard immediately redirects unauthorized roles.",
            "actual_result": "Settings form flashes briefly before 403 toast appears.",
            "error_log": "HTTP 403 Forbidden from GET /api/settings",
            "reporter_id": tester.id,
            "project_id": p1.id,
            "assigned_developer_id": dev1.id,
            "days_ago": 31,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1008",
            "title": "Cart discount calculation rounds tax incorrectly for split coupons",
            "description": "Applying two percentage coupons causes rounding mismatch of $0.02 between UI subtotal and backend order total.",
            "category": "Functional",
            "severity": "Medium",
            "priority": "High",
            "status": "Assigned",
            "operating_system": "macOS 15",
            "browser": "Chrome 131",
            "steps_to_reproduce": "Add 3 items totaling $49.99 and apply SAVE10 + VIP5 coupons.",
            "expected_result": "Frontend and backend totals match to the exact cent.",
            "actual_result": "UI shows $42.74 while checkout API charges $42.76.",
            "error_log": "PaymentValidationError: client_total 4274 != server_total 4276",
            "reporter_id": tester.id,
            "project_id": p3.id,
            "assigned_developer_id": dev1.id,
            "days_ago": 24,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1009",
            "title": "Dark mode contrast too low on disabled filter dropdowns",
            "description": "In dark theme, placeholder text inside disabled dropdown inputs uses #475569 on #1e293b background making labels hard to read.",
            "category": "UI/UX",
            "severity": "Low",
            "priority": "Low",
            "status": "Open",
            "operating_system": "Windows 11",
            "browser": "Chrome 131",
            "steps_to_reproduce": "Toggle dark mode and open Bug Management filters.",
            "expected_result": "WCAG AA contrast ratio >= 4.5:1.",
            "actual_result": "Contrast ratio measured at 2.3:1.",
            "error_log": "",
            "reporter_id": tester.id,
            "project_id": p2.id,
            "assigned_developer_id": dev3.id,
            "days_ago": 18,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1010",
            "title": "PostgreSQL connection pool exhausted under spike traffic",
            "description": "SQLAlchemy QueuePool limit of 5 connections exhausts during batch import causing 500 TimeoutError for new requests.",
            "category": "Database",
            "severity": "Critical",
            "priority": "Urgent",
            "status": "In Progress",
            "operating_system": "Ubuntu 22.04",
            "browser": "N/A",
            "steps_to_reproduce": "Trigger bulk device CSV import alongside 20 dashboard users.",
            "expected_result": "Pool handles concurrent bursts cleanly and releases sessions.",
            "actual_result": "sqlalchemy.exc.TimeoutError: QueuePool limit of size 5 overflow 10 reached.",
            "error_log": "sqlalchemy.exc.TimeoutError: QueuePool limit reached, connection timed out",
            "reporter_id": pm.id,
            "project_id": p2.id,
            "assigned_developer_id": dev2.id,
            "days_ago": 14,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1011",
            "title": "Session expires immediately with 401 unauthorized on token refresh",
            "description": "After sitting idle for 15 minutes in FinCore Banking Portal, refreshing the token fails with 401 unauthorized and logs the user out.",
            "category": "Authentication & Security",
            "severity": "Critical",
            "priority": "High",
            "status": "Duplicate",
            "operating_system": "Windows 11",
            "browser": "Edge 131",
            "steps_to_reproduce": "Leave FinCore portal idle 15 min and click Refresh Balance.",
            "expected_result": "Token refreshes silently.",
            "actual_result": "401 Unauthorized error thrown.",
            "error_log": "ExpiredSignatureError on /api/auth/refresh",
            "reporter_id": tester.id,
            "project_id": p1.id,
            "assigned_developer_id": dev1.id,
            "days_ago": 11,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1012",
            "title": "Memory leak in live WebSocket telemetry chart after 30 minutes",
            "description": "Browser tab memory grows from 180MB to 1.6GB when leaving the MedTrack live chart open due to uncleaned Recharts animation listeners.",
            "category": "Performance",
            "severity": "High",
            "priority": "High",
            "status": "Open",
            "operating_system": "macOS 15",
            "browser": "Chrome 131",
            "steps_to_reproduce": "Open MedTrack dashboard and leave tab active for 30 minutes.",
            "expected_result": "Memory usage stabilizes around 200MB.",
            "actual_result": "Tab freezes and consumes >1.5GB RAM.",
            "error_log": "Chrome DevTools Heap Snapshot: detached SVG nodes retaining listeners",
            "reporter_id": tester.id,
            "project_id": p2.id,
            "assigned_developer_id": dev3.id,
            "days_ago": 7,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1013",
            "title": "Screenshot upload rejects valid WebP files over 2MB",
            "description": "Uploading a 3MB WebP bug screenshot fails with generic 400 validation error despite 10MB configured limit.",
            "category": "Integration",
            "severity": "Medium",
            "priority": "Medium",
            "status": "New",
            "operating_system": "Windows 11",
            "browser": "Chrome 131",
            "steps_to_reproduce": "Attach a 3.2MB .webp screenshot in Bug Reporting form.",
            "expected_result": "File uploads and attaches to bug record.",
            "actual_result": "Upload fails with HTTP 400.",
            "error_log": "Nginx client_max_body_size exceeded 2M",
            "reporter_id": tester.id,
            "project_id": p1.id,
            "assigned_developer_id": None,
            "days_ago": 3,
            "resolved_hours": None,
        },
        {
            "bug_code": "BUG-1014",
            "title": "CORS preflight blocks PATCH status requests from staging domain",
            "description": "Staging frontend origin fails OPTIONS preflight on PATCH /api/bugs/{id}/status due to missing PATCH in allowed methods.",
            "category": "API & Backend",
            "severity": "High",
            "priority": "Urgent",
            "status": "Reopened",
            "operating_system": "Ubuntu 22.04",
            "browser": "Chrome 131",
            "steps_to_reproduce": "Change bug status from staging UI.",
            "expected_result": "PATCH request succeeds with 200 OK.",
            "actual_result": "Browser blocks request with CORS policy error.",
            "error_log": "Access to XMLHttpRequest blocked by CORS policy: Method PATCH is not allowed",
            "reporter_id": tester.id,
            "project_id": p3.id,
            "assigned_developer_id": dev1.id,
            "days_ago": 2,
            "resolved_hours": None,
        },
    ]

    created_bugs = []
    for item in sample_bugs:
        created_at = now - timedelta(days=item["days_ago"])
        resolved_at = (
            created_at + timedelta(hours=item["resolved_hours"])
            if item["resolved_hours"] is not None
            else None
        )
        bug = Bug(
            bug_code=item["bug_code"],
            title=item["title"],
            description=item["description"],
            category=item["category"],
            severity=item["severity"],
            priority=item["priority"],
            status=item["status"],
            operating_system=item["operating_system"],
            browser=item["browser"],
            steps_to_reproduce=item["steps_to_reproduce"],
            expected_result=item["expected_result"],
            actual_result=item["actual_result"],
            error_log=item["error_log"],
            reporter_id=item["reporter_id"],
            project_id=item["project_id"],
            assigned_developer_id=item["assigned_developer_id"],
            created_at=created_at,
            updated_at=resolved_at or created_at,
            resolved_at=resolved_at,
        )
        db.add(bug)
        created_bugs.append((bug, item))

    db.flush()

    # Add realistic history, comments, predictions, and duplicate link
    for bug, item in created_bugs:
        db.add(
            BugHistory(
                bug_id=bug.id,
                changed_by=bug.reporter_id,
                old_status=None,
                new_status="New",
                change_description=f"Initial bug report submitted for {bug.bug_code}.",
                changed_at=bug.created_at,
            )
        )
        if bug.status != "New":
            db.add(
                BugHistory(
                    bug_id=bug.id,
                    changed_by=pm.id,
                    old_status="New",
                    new_status=bug.status,
                    change_description=f"Triaged and moved to {bug.status}.",
                    changed_at=bug.updated_at,
                )
            )
        db.add(
            BugPrediction(
                bug_id=bug.id,
                predicted_category=bug.category,
                predicted_severity=bug.severity,
                predicted_priority=bug.priority,
                recommended_developer_id=bug.assigned_developer_id or dev1.id,
                confidence_score=0.84,
                model_version="tfidf-logreg-seed-baseline",
                created_at=bug.created_at,
            )
        )

    # Link BUG-1011 as duplicate of BUG-1001
    bug_1001 = next(b for b, _ in created_bugs if b.bug_code == "BUG-1001")
    bug_1011 = next(b for b, _ in created_bugs if b.bug_code == "BUG-1011")
    db.add(
        BugDuplicate(
            original_bug_id=bug_1001.id,
            duplicate_bug_id=bug_1011.id,
            similarity_score=0.8125,
        )
    )

    # Add sample comments
    bug_1002 = next(b for b, _ in created_bugs if b.bug_code == "BUG-1002")
    bug_1010 = next(b for b, _ in created_bugs if b.bug_code == "BUG-1010")
    db.add_all(
        [
            BugComment(
                bug_id=bug_1001.id,
                user_id=dev1.id,
                comment="Added sliding refresh token grace window of 5 minutes and rotated token secret validation.",
            ),
            BugComment(
                bug_id=bug_1002.id,
                user_id=dev2.id,
                comment="Enforced deterministic account ID lock ordering before SELECT ... FOR UPDATE.",
            ),
            BugComment(
                bug_id=bug_1010.id,
                user_id=dev2.id,
                comment="Increasing SQLAlchemy pool_size=20, max_overflow=30 and moving batch import to chunked async worker.",
            ),
        ]
    )

    # Knowledge base entries
    db.add_all(
        [
            KnowledgeBase(
                bug_id=bug_1001.id,
                title="Resolving 401 Unauthorized on JWT Token Refresh",
                problem_description="Clients experience unexpected 401 errors when calling /api/auth/refresh after short idle periods.",
                root_cause="Access token validation middleware was inspecting the expired access token instead of the refresh token payload.",
                solution="Separate refresh endpoint dependency to validate refresh_token claim and issue a new short-lived access token.",
                resolution_steps="1. Inspect auth middleware.\n2. Decode refresh token with dedicated scope check.\n3. Add integration test for expired access + valid refresh.",
                developer_notes="Ensure clock skew leeway of 30 seconds is configured for distributed pods.",
                keywords="jwt, 401, refresh token, authentication, expired signature",
                created_by=dev1.id,
            ),
            KnowledgeBase(
                bug_id=bug_1002.id,
                title="Preventing PostgreSQL Row Lock Deadlocks in Concurrent Updates",
                problem_description="Parallel transactions updating pairs of account rows deadlock intermittently under load.",
                root_cause="Transactions acquire row locks in arbitrary order (A->B vs B->A).",
                solution="Sort target primary keys ascending prior to executing SELECT ... FOR UPDATE.",
                resolution_steps="1. Sort entity IDs before locking.\n2. Keep transaction scope minimal.\n3. Retry serialization failures up to 3 times.",
                developer_notes="Verified under 100 concurrent locust workers with zero deadlocks.",
                keywords="postgresql, deadlock, lock ordering, sqlalchemy, concurrency",
                created_by=dev2.id,
            ),
            KnowledgeBase(
                bug_id=None,
                title="Diagnosing React Chart Memory Leaks in Real-Time Dashboards",
                problem_description="Long-running dashboard tabs gradually increase heap memory over time.",
                root_cause="Unbounded time-series arrays and uncleaned WebSocket / interval subscriptions on unmount.",
                solution="Cap rolling buffer to 120 points, disable continuous SVG re-animation, and clear timers in useEffect cleanup.",
                resolution_steps="1. Slice state buffer to fixed window.\n2. Set isAnimationActive={false} on live charts.\n3. Verify heap stability in DevTools.",
                developer_notes="Applies to both Recharts and Chart.js streaming views.",
                keywords="react, memory leak, recharts, websocket, performance",
                created_by=dev3.id,
            ),
        ]
    )

    # Sample notifications
    db.add_all(
        [
            Notification(
                user_id=admin.id,
                message="System initialized with demonstration dataset (14 bugs, 3 projects).",
                notification_type="system",
                is_read=False,
            ),
            Notification(
                user_id=dev1.id,
                message="BUG-1014 (CORS preflight blocks PATCH status requests) was reopened and assigned to you.",
                notification_type="status_updated",
                is_read=False,
            ),
            Notification(
                user_id=dev2.id,
                message="BUG-1010 (PostgreSQL connection pool exhausted) is marked Critical.",
                notification_type="bug_assigned",
                is_read=False,
            ),
            Notification(
                user_id=pm.id,
                message="BUG-1005 (Slow query latency) is Pending Retest.",
                notification_type="status_updated",
                is_read=False,
            ),
            Notification(
                user_id=tester.id,
                message="BUG-1004 has been marked Fixed by Elena Vance and is ready for verification.",
                notification_type="bug_resolved",
                is_read=False,
            ),
        ]
    )

    # System settings
    db.add_all(
        [
            SystemSetting(
                setting_key="duplicate_similarity_threshold",
                setting_value="0.65",
                description="Minimum TF-IDF cosine similarity threshold to flag duplicate bug warnings.",
            ),
            SystemSetting(
                setting_key="auto_ai_triage_on_submit",
                setting_value="true",
                description="Automatically run NLP & ML triage pipeline on every new bug submission.",
            ),
            SystemSetting(
                setting_key="max_upload_size_mb",
                setting_value="10",
                description="Maximum attachment/screenshot upload file size in megabytes.",
            ),
            SystemSetting(
                setting_key="require_retest_before_close",
                setting_value="true",
                description="Enforce Pending Retest / Verified workflow steps prior to closing bugs.",
            ),
        ]
    )

    db.commit()
