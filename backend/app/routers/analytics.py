import csv
import io
from collections import defaultdict
from datetime import date, datetime, time, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Bug, BugDuplicate, BugHistory, Project, User
from app.services.bug_helpers import serialize_bug

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

RESOLVED_STATUSES = {"Fixed", "Verified", "Closed"}
OPEN_STATUSES = {"New", "Open", "Assigned", "In Progress", "Pending Retest", "Reopened"}


def _filter_bugs(
    db: Session,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    project_id: Optional[int] = None,
):
    query = db.query(Bug)
    if start_date:
        start_dt = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
        query = query.filter(Bug.created_at >= start_dt)
    if end_date:
        end_dt = datetime.combine(end_date, time.max, tzinfo=timezone.utc)
        query = query.filter(Bug.created_at <= end_dt)
    if project_id:
        query = query.filter(Bug.project_id == project_id)
    return query.all()


@router.get("/dashboard")
def dashboard_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bugs = db.query(Bug).all()
    total_bugs = len(bugs)
    open_bugs = sum(1 for b in bugs if b.status in OPEN_STATUSES)
    closed_bugs = sum(1 for b in bugs if b.status == "Closed")
    critical_bugs = sum(1 for b in bugs if b.severity == "Critical")
    high_priority_bugs = sum(1 for b in bugs if b.priority in ("High", "Urgent"))
    pending_bugs = sum(1 for b in bugs if b.status in ("New", "Open", "Pending Retest", "Deferred"))
    assigned_bugs = sum(1 for b in bugs if b.assigned_developer_id is not None)
    resolved_bugs = sum(1 for b in bugs if b.status in RESOLVED_STATUSES)

    status_counts = defaultdict(int)
    for b in bugs:
        status_counts[b.status] += 1

    recent_bugs = (
        db.query(Bug).order_by(Bug.created_at.desc(), Bug.id.desc()).limit(6).all()
    )
    recent_history = (
        db.query(BugHistory).order_by(BugHistory.changed_at.desc(), BugHistory.id.desc()).limit(8).all()
    )

    return {
        "kpis": {
            "total_bugs": total_bugs,
            "open_bugs": open_bugs,
            "closed_bugs": closed_bugs,
            "critical_bugs": critical_bugs,
            "high_priority_bugs": high_priority_bugs,
            "pending_bugs": pending_bugs,
            "assigned_bugs": assigned_bugs,
            "resolved_bugs": resolved_bugs,
        },
        "status_distribution": [{"name": k, "value": v} for k, v in status_counts.items()],
        "recent_bugs": [serialize_bug(b).model_dump() for b in recent_bugs],
        "recent_activities": [
            {
                "id": h.id,
                "bug_id": h.bug_id,
                "bug_code": h.bug.bug_code if h.bug else f"BUG-{h.bug_id}",
                "actor_name": h.actor.name if h.actor else "System",
                "old_status": h.old_status,
                "new_status": h.new_status,
                "change_description": h.change_description,
                "changed_at": h.changed_at,
            }
            for h in recent_history
        ],
    }


@router.get("/severity")
def severity_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bugs = _filter_bugs(db, start_date, end_date, project_id)
    counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    for b in bugs:
        counts[b.severity] = counts.get(b.severity, 0) + 1
    return [{"name": k, "value": v} for k, v in counts.items()]


@router.get("/monthly")
def monthly_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bugs = _filter_bugs(db, start_date, end_date, project_id)
    monthly = defaultdict(lambda: {"reported": 0, "resolved": 0})
    for b in bugs:
        if b.created_at:
            key = b.created_at.strftime("%Y-%m")
            monthly[key]["reported"] += 1
        if b.resolved_at:
            r_key = b.resolved_at.strftime("%Y-%m")
            monthly[r_key]["resolved"] += 1

    return [
        {"month": m, "reported": monthly[m]["reported"], "resolved": monthly[m]["resolved"]}
        for m in sorted(monthly.keys())
    ]


@router.get("/developers")
def developer_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bugs = _filter_bugs(db, start_date, end_date, project_id)
    developers = db.query(User).filter(User.role == "Developer").order_by(User.name.asc()).all()
    results = []
    for dev in developers:
        dev_bugs = [b for b in bugs if b.assigned_developer_id == dev.id]
        resolved = [b for b in dev_bugs if b.status in RESOLVED_STATUSES]
        pending = [b for b in dev_bugs if b.status not in ("Closed", "Verified", "Rejected", "Duplicate")]
        durations = [
            (b.resolved_at - b.created_at).total_seconds() / 3600.0
            for b in resolved
            if b.resolved_at and b.created_at and b.resolved_at >= b.created_at
        ]
        results.append(
            {
                "developer_id": dev.id,
                "name": dev.name,
                "assigned": len(dev_bugs),
                "resolved": len(resolved),
                "pending": len(pending),
                "avg_resolution_hours": round(sum(durations) / len(durations), 2) if durations else 0.0,
            }
        )
    return results


@router.get("/overview")
def full_analytics_overview(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bugs = _filter_bugs(db, start_date, end_date, project_id)
    total = len(bugs)

    by_category = defaultdict(int)
    by_project = defaultdict(int)
    resolved_count = 0
    unresolved_count = 0
    duplicate_count = 0
    durations = []

    project_names = {p.id: p.project_name for p in db.query(Project).all()}
    dup_ids = {d.duplicate_bug_id for d in db.query(BugDuplicate).all()}

    for b in bugs:
        by_category[b.category] += 1
        by_project[project_names.get(b.project_id, f"Project {b.project_id}")] += 1
        if b.status in RESOLVED_STATUSES:
            resolved_count += 1
            if b.resolved_at and b.created_at and b.resolved_at >= b.created_at:
                durations.append((b.resolved_at - b.created_at).total_seconds() / 3600.0)
        else:
            unresolved_count += 1
        if b.status == "Duplicate" or b.id in dup_ids:
            duplicate_count += 1

    avg_res_hours = round(sum(durations) / len(durations), 2) if durations else 0.0
    duplicate_pct = round((duplicate_count / total) * 100, 1) if total > 0 else 0.0

    return {
        "total_bugs": total,
        "resolved_vs_unresolved": [
            {"name": "Resolved", "value": resolved_count},
            {"name": "Unresolved", "value": unresolved_count},
        ],
        "avg_resolution_hours": avg_res_hours,
        "duplicate_count": duplicate_count,
        "duplicate_percentage": duplicate_pct,
        "by_severity": severity_analytics(start_date, end_date, project_id, db, current_user),
        "by_category": [{"name": k, "value": v} for k, v in by_category.items()],
        "by_project": [{"name": k, "value": v} for k, v in by_project.items()],
        "monthly": monthly_analytics(start_date, end_date, project_id, db, current_user),
        "developers": developer_analytics(start_date, end_date, project_id, db, current_user),
    }


@router.get("/export")
def export_analytics_csv(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bugs = _filter_bugs(db, start_date, end_date, project_id)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Bug Code",
            "Title",
            "Project",
            "Category",
            "Severity",
            "Priority",
            "Status",
            "Reporter",
            "Assigned Developer",
            "Created At",
            "Resolved At",
        ]
    )
    for b in bugs:
        writer.writerow(
            [
                b.bug_code,
                b.title,
                b.project.project_name if b.project else "",
                b.category,
                b.severity,
                b.priority,
                b.status,
                b.reporter.name if b.reporter else "",
                b.assigned_developer.name if b.assigned_developer else "",
                b.created_at.isoformat() if b.created_at else "",
                b.resolved_at.isoformat() if b.resolved_at else "",
            ]
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=bug_analytics_report.csv"},
    )
