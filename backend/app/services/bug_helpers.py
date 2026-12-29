from typing import Dict, List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.models import Bug, BugDuplicate, BugPrediction
from app.schemas.schemas import (
    BugAttachmentOut,
    BugCommentOut,
    BugDetailOut,
    BugHistoryOut,
    BugOut,
    BugPredictionOut,
    DuplicateMatchOut,
)

# Complete bug lifecycle from specification:
# New -> Open -> Assigned -> In Progress -> Fixed -> Pending Retest -> Verified -> Closed
# Additional statuses: Reopened, Duplicate, Rejected, Deferred
ALLOWED_TRANSITIONS: Dict[str, List[str]] = {
    "New": ["Open", "Assigned", "Duplicate", "Rejected", "Deferred"],
    "Open": ["Assigned", "In Progress", "Duplicate", "Rejected", "Deferred", "Closed"],
    "Assigned": ["In Progress", "Open", "Duplicate", "Rejected", "Deferred"],
    "In Progress": ["Fixed", "Assigned", "Deferred", "Duplicate", "Rejected"],
    "Fixed": ["Pending Retest", "Verified", "Reopened", "Closed"],
    "Pending Retest": ["Verified", "Reopened", "Closed"],
    "Verified": ["Closed", "Reopened"],
    "Closed": ["Reopened"],
    "Reopened": ["Open", "Assigned", "In Progress", "Duplicate", "Rejected", "Deferred"],
    "Duplicate": ["Reopened", "Closed"],
    "Rejected": ["Reopened", "Closed"],
    "Deferred": ["Open", "Assigned", "Reopened", "Closed"],
}

ALL_BUG_STATUSES = list(ALLOWED_TRANSITIONS.keys())


def generate_bug_code(db: Session) -> str:
    """Generate sequential unique bug code like BUG-1001."""
    max_id = db.query(func.max(Bug.id)).scalar() or 0
    candidate_num = 1001 + max_id
    while db.query(Bug).filter(Bug.bug_code == f"BUG-{candidate_num}").first() is not None:
        candidate_num += 1
    return f"BUG-{candidate_num}"


def serialize_prediction(pred: Optional[BugPrediction]) -> Optional[BugPredictionOut]:
    if pred is None:
        return None
    return BugPredictionOut(
        id=pred.id,
        bug_id=pred.bug_id,
        predicted_category=pred.predicted_category,
        predicted_severity=pred.predicted_severity,
        predicted_priority=pred.predicted_priority,
        recommended_developer_id=pred.recommended_developer_id,
        recommended_developer_name=pred.recommended_developer.name if pred.recommended_developer else None,
        confidence_score=pred.confidence_score,
        model_version=pred.model_version,
        created_at=pred.created_at,
    )


def serialize_bug(bug: Bug) -> BugOut:
    latest_pred = bug.predictions[-1] if bug.predictions else None
    return BugOut(
        id=bug.id,
        bug_code=bug.bug_code,
        title=bug.title,
        description=bug.description,
        category=bug.category,
        severity=bug.severity,
        priority=bug.priority,
        status=bug.status,
        operating_system=bug.operating_system,
        browser=bug.browser,
        steps_to_reproduce=bug.steps_to_reproduce,
        expected_result=bug.expected_result,
        actual_result=bug.actual_result,
        screenshot_path=bug.screenshot_path,
        error_log=bug.error_log,
        reporter_id=bug.reporter_id,
        reporter_name=bug.reporter.name if bug.reporter else None,
        project_id=bug.project_id,
        project_name=bug.project.project_name if bug.project else None,
        assigned_developer_id=bug.assigned_developer_id,
        assigned_developer_name=bug.assigned_developer.name if bug.assigned_developer else None,
        created_at=bug.created_at,
        updated_at=bug.updated_at,
        resolved_at=bug.resolved_at,
        latest_prediction=serialize_prediction(latest_pred),
    )


def serialize_bug_detail(bug: Bug, db: Session) -> BugDetailOut:
    base = serialize_bug(bug)
    comments = [
        BugCommentOut(
            id=c.id,
            bug_id=c.bug_id,
            user_id=c.user_id,
            author_name=c.author.name if c.author else "Unknown",
            author_role=c.author.role if c.author else None,
            comment=c.comment,
            created_at=c.created_at,
        )
        for c in sorted(bug.comments, key=lambda item: item.created_at, reverse=True)
    ]
    attachments = [BugAttachmentOut.model_validate(a) for a in bug.attachments]
    history = [
        BugHistoryOut(
            id=h.id,
            bug_id=h.bug_id,
            changed_by=h.changed_by,
            actor_name=h.actor.name if h.actor else "System",
            old_status=h.old_status,
            new_status=h.new_status,
            change_description=h.change_description,
            changed_at=h.changed_at,
        )
        for h in sorted(bug.history, key=lambda item: item.changed_at, reverse=True)
    ]

    dup_rows = (
        db.query(BugDuplicate)
        .filter((BugDuplicate.duplicate_bug_id == bug.id) | (BugDuplicate.original_bug_id == bug.id))
        .all()
    )
    duplicates: List[DuplicateMatchOut] = []
    for row in dup_rows:
        linked = row.original_bug if row.duplicate_bug_id == bug.id else row.duplicate_bug
        if linked:
            duplicates.append(
                DuplicateMatchOut(
                    bug_id=linked.id,
                    bug_code=linked.bug_code,
                    title=linked.title,
                    status=linked.status,
                    severity=linked.severity,
                    similarity_score=round(float(row.similarity_score), 4),
                    similarity_percent=round(float(row.similarity_score) * 100, 1),
                )
            )

    return BugDetailOut(
        **base.model_dump(),
        comments=comments,
        attachments=attachments,
        history=history,
        duplicates=duplicates,
    )
