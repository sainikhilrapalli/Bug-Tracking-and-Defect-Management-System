import math
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    Bug,
    BugAttachment,
    BugComment,
    BugDuplicate,
    BugHistory,
    BugPrediction,
    Project,
    User,
)
from app.schemas.schemas import (
    BugAssignUpdate,
    BugAttachmentOut,
    BugCommentCreate,
    BugCommentOut,
    BugCreate,
    BugDetailOut,
    BugHistoryOut,
    BugOut,
    BugStatusUpdate,
    BugUpdate,
    DuplicateMatchOut,
    MarkDuplicateRequest,
    PaginatedBugsOut,
)
from app.services.ai_pipeline import analyze_bug, detect_duplicates
from app.services.bug_helpers import (
    ALLOWED_TRANSITIONS,
    generate_bug_code,
    serialize_bug,
    serialize_bug_detail,
)
from app.services.notifications import create_notification, notify_roles

router = APIRouter(prefix="/api/bugs", tags=["Bugs"])

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".txt", ".log", ".json", ".pdf"}
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".gif", ".webp"}


def _save_upload_file(file: UploadFile, subdir: str = "screenshots") -> tuple[str, str, str]:
    orig_name = Path(file.filename or "upload.bin").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File extension '{ext}' is not allowed. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )
    safe_stem = re.sub(r"[^a-zA-Z0-9_-]", "_", Path(orig_name).stem)[:40] or "file"
    unique_name = f"{safe_stem}_{uuid.uuid4().hex[:10]}{ext}"
    dest_dir = settings.upload_path / subdir
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / unique_name

    content = file.file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    with open(dest_path, "wb") as f:
        f.write(content)

    public_path = f"/uploads/{subdir}/{unique_name}"
    return orig_name, public_path, file.content_type or "application/octet-stream"


@router.get("", response_model=PaginatedBugsOut)
def list_bugs(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    severity: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    project_id: Optional[int] = Query(default=None),
    assigned_developer_id: Optional[int] = Query(default=None),
    reporter_id: Optional[int] = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_order: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Bug)

    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Bug.bug_code.ilike(pattern),
                Bug.title.ilike(pattern),
                Bug.description.ilike(pattern),
                Bug.category.ilike(pattern),
                Bug.error_log.ilike(pattern),
            )
        )
    if status_filter:
        query = query.filter(Bug.status == status_filter)
    if severity:
        query = query.filter(Bug.severity == severity)
    if priority:
        query = query.filter(Bug.priority == priority)
    if category:
        query = query.filter(Bug.category == category)
    if project_id is not None:
        query = query.filter(Bug.project_id == project_id)
    if assigned_developer_id is not None:
        query = query.filter(Bug.assigned_developer_id == assigned_developer_id)
    if reporter_id is not None:
        query = query.filter(Bug.reporter_id == reporter_id)

    sort_col_map = {
        "created_at": Bug.created_at,
        "updated_at": Bug.updated_at,
        "bug_code": Bug.bug_code,
        "title": Bug.title,
        "severity": Bug.severity,
        "priority": Bug.priority,
        "status": Bug.status,
        "category": Bug.category,
    }
    sort_col = sort_col_map.get(sort_by, Bug.created_at)
    order_fn = asc if sort_order.lower() == "asc" else desc
    query = query.order_by(order_fn(sort_col), desc(Bug.id))

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    offset = (page - 1) * page_size
    rows = query.offset(offset).limit(page_size).all()

    return PaginatedBugsOut(
        items=[serialize_bug(b) for b in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_bug(
    payload: BugCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Selected project does not exist.")

    initial_status = "New"
    if payload.assigned_developer_id:
        dev = db.query(User).filter(User.id == payload.assigned_developer_id, User.role == "Developer").first()
        if not dev:
            raise HTTPException(status_code=404, detail="Assigned developer not found.")
        initial_status = "Assigned"

    bug_code = generate_bug_code(db)
    bug = Bug(
        bug_code=bug_code,
        title=payload.title.strip(),
        description=payload.description.strip(),
        project_id=payload.project_id,
        category=payload.category.strip() or "Functional",
        severity=payload.severity,
        priority=payload.priority,
        status=initial_status,
        operating_system=payload.operating_system.strip(),
        browser=payload.browser.strip(),
        steps_to_reproduce=payload.steps_to_reproduce.strip(),
        expected_result=payload.expected_result.strip(),
        actual_result=payload.actual_result.strip(),
        error_log=payload.error_log.strip(),
        reporter_id=current_user.id,
        assigned_developer_id=payload.assigned_developer_id,
    )
    db.add(bug)
    db.flush()

    # Record initial lifecycle history
    db.add(
        BugHistory(
            bug_id=bug.id,
            changed_by=current_user.id,
            old_status=None,
            new_status=initial_status,
            change_description=f"Bug reported by {payload.reporter_name or current_user.name} ({current_user.role}).",
        )
    )

    # Run AI pipeline while keeping AI predictions separate from user-confirmed fields
    analysis = analyze_bug(
        title=bug.title,
        description=bug.description,
        error_log=bug.error_log,
        steps_to_reproduce=bug.steps_to_reproduce,
        db=db,
        exclude_bug_id=bug.id,
    )
    top_dev = analysis["recommended_developers"][0]["developer_id"] if analysis["recommended_developers"] else None
    prediction = BugPrediction(
        bug_id=bug.id,
        predicted_category=analysis["predicted_category"],
        predicted_severity=analysis["predicted_severity"],
        predicted_priority=analysis["predicted_priority"],
        recommended_developer_id=top_dev,
        confidence_score=analysis["overall_confidence"],
        model_version=analysis["model_version"],
    )
    db.add(prediction)

    # Notify Admins, Project Managers, and assigned developer
    notify_roles(
        db,
        roles=("Admin", "Project Manager"),
        message=f"New bug {bug.bug_code} ({bug.severity}): {bug.title}",
        notification_type="bug_submitted",
        exclude_user_id=current_user.id,
    )
    if bug.assigned_developer_id:
        create_notification(
            db,
            bug.assigned_developer_id,
            f"You were assigned to {bug.bug_code}: {bug.title}",
            "bug_assigned",
        )

    db.commit()
    db.refresh(bug)

    return {
        "bug": serialize_bug(bug).model_dump(),
        "analysis": analysis,
    }


@router.get("/{bug_id}", response_model=BugDetailOut)
def get_bug(
    bug_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")
    return serialize_bug_detail(bug, db)


@router.put("/{bug_id}", response_model=BugOut)
def update_bug(
    bug_id: int,
    payload: BugUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")

    if current_user.role == "Tester" and bug.reporter_id != current_user.id:
        raise HTTPException(status_code=403, detail="Testers can only edit bugs they reported.")

    old_severity = bug.severity
    if payload.title is not None:
        bug.title = payload.title.strip()
    if payload.description is not None:
        bug.description = payload.description.strip()
    if payload.project_id is not None:
        proj = db.query(Project).filter(Project.id == payload.project_id).first()
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found.")
        bug.project_id = payload.project_id
    if payload.category is not None:
        bug.category = payload.category.strip()
    if payload.severity is not None:
        bug.severity = payload.severity
    if payload.priority is not None:
        bug.priority = payload.priority
    if payload.operating_system is not None:
        bug.operating_system = payload.operating_system.strip()
    if payload.browser is not None:
        bug.browser = payload.browser.strip()
    if payload.steps_to_reproduce is not None:
        bug.steps_to_reproduce = payload.steps_to_reproduce.strip()
    if payload.expected_result is not None:
        bug.expected_result = payload.expected_result.strip()
    if payload.actual_result is not None:
        bug.actual_result = payload.actual_result.strip()
    if payload.error_log is not None:
        bug.error_log = payload.error_log.strip()

    if payload.severity is not None and payload.severity != old_severity:
        db.add(
            BugHistory(
                bug_id=bug.id,
                changed_by=current_user.id,
                old_status=bug.status,
                new_status=bug.status,
                change_description=f"Severity changed from {old_severity} to {payload.severity}.",
            )
        )
        if bug.assigned_developer_id:
            create_notification(
                db,
                bug.assigned_developer_id,
                f"Severity of {bug.bug_code} updated from {old_severity} to {payload.severity}.",
                "severity_changed",
            )

    bug.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(bug)
    return serialize_bug(bug)


@router.delete("/{bug_id}")
def delete_bug(
    bug_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Project Manager", "Tester")),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")
    if current_user.role == "Tester" and bug.reporter_id != current_user.id:
        raise HTTPException(status_code=403, detail="Testers can only delete their own reports.")
    db.delete(bug)
    db.commit()
    return {"status": "deleted", "bug_id": bug_id}


@router.patch("/{bug_id}/status", response_model=BugDetailOut)
def update_bug_status(
    bug_id: int,
    payload: BugStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")

    old_status = bug.status
    new_status = payload.status
    if old_status == new_status:
        return serialize_bug_detail(bug, db)

    allowed = ALLOWED_TRANSITIONS.get(old_status, [])
    if new_status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid lifecycle transition from '{old_status}' to '{new_status}'. Allowed next statuses: {', '.join(allowed)}",
        )

    bug.status = new_status
    bug.updated_at = datetime.now(timezone.utc)
    if new_status in ("Fixed", "Verified", "Closed"):
        if bug.resolved_at is None:
            bug.resolved_at = datetime.now(timezone.utc)
    elif new_status == "Reopened":
        bug.resolved_at = None

    desc_text = payload.change_description or f"Status transitioned from {old_status} to {new_status}."
    if payload.resolution_notes:
        desc_text = f"{desc_text} Resolution: {payload.resolution_notes.strip()}"
        db.add(
            BugComment(
                bug_id=bug.id,
                user_id=current_user.id,
                comment=f"[Resolution Notes] {payload.resolution_notes.strip()}",
            )
        )

    db.add(
        BugHistory(
            bug_id=bug.id,
            changed_by=current_user.id,
            old_status=old_status,
            new_status=new_status,
            change_description=desc_text,
        )
    )

    notif_type = "bug_resolved" if new_status in ("Fixed", "Verified", "Closed") else "status_updated"
    if bug.reporter_id and bug.reporter_id != current_user.id:
        create_notification(
            db,
            bug.reporter_id,
            f"{bug.bug_code} status changed from {old_status} to {new_status}.",
            notif_type,
        )
    if bug.assigned_developer_id and bug.assigned_developer_id != current_user.id:
        create_notification(
            db,
            bug.assigned_developer_id,
            f"{bug.bug_code} status changed from {old_status} to {new_status}.",
            notif_type,
        )

    db.commit()
    db.refresh(bug)
    return serialize_bug_detail(bug, db)


@router.patch("/{bug_id}/assign", response_model=BugDetailOut)
def assign_bug(
    bug_id: int,
    payload: BugAssignUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Project Manager", "Developer")),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")

    old_status = bug.status
    if payload.assigned_developer_id is not None:
        dev = db.query(User).filter(User.id == payload.assigned_developer_id, User.role == "Developer").first()
        if not dev:
            raise HTTPException(status_code=404, detail="Target developer not found.")
        bug.assigned_developer_id = dev.id
        if bug.status in ("New", "Open", "Reopened"):
            bug.status = "Assigned"
        desc_text = payload.reason or f"Assigned to developer {dev.name}."
        create_notification(
            db,
            dev.id,
            f"You have been assigned to {bug.bug_code}: {bug.title}",
            "bug_assigned",
        )
    else:
        bug.assigned_developer_id = None
        desc_text = payload.reason or "Developer assignment cleared."

    bug.updated_at = datetime.now(timezone.utc)
    db.add(
        BugHistory(
            bug_id=bug.id,
            changed_by=current_user.id,
            old_status=old_status,
            new_status=bug.status,
            change_description=desc_text,
        )
    )
    db.commit()
    db.refresh(bug)
    return serialize_bug_detail(bug, db)


@router.post("/{bug_id}/screenshot", response_model=BugAttachmentOut)
def upload_bug_screenshot(
    bug_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Screenshot must be PNG, JPG, GIF, or WEBP.")

    orig_name, public_path, content_type = _save_upload_file(file, subdir="screenshots")
    bug.screenshot_path = public_path
    attachment = BugAttachment(
        bug_id=bug.id,
        file_name=orig_name,
        file_path=public_path,
        file_type=content_type,
    )
    db.add(attachment)
    db.add(
        BugHistory(
            bug_id=bug.id,
            changed_by=current_user.id,
            old_status=bug.status,
            new_status=bug.status,
            change_description=f"Screenshot '{orig_name}' uploaded.",
        )
    )
    db.commit()
    db.refresh(attachment)
    return BugAttachmentOut.model_validate(attachment)


@router.post("/{bug_id}/attachments", response_model=BugAttachmentOut)
def upload_bug_attachment(
    bug_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")

    orig_name, public_path, content_type = _save_upload_file(file, subdir="attachments")
    attachment = BugAttachment(
        bug_id=bug.id,
        file_name=orig_name,
        file_path=public_path,
        file_type=content_type,
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)
    return BugAttachmentOut.model_validate(attachment)


@router.get("/{bug_id}/comments", response_model=List[BugCommentOut])
def list_bug_comments(
    bug_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")
    return serialize_bug_detail(bug, db).comments


@router.post("/{bug_id}/comments", response_model=BugCommentOut, status_code=status.HTTP_201_CREATED)
def add_bug_comment(
    bug_id: int,
    payload: BugCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")

    comment = BugComment(
        bug_id=bug.id,
        user_id=current_user.id,
        comment=payload.comment.strip(),
    )
    db.add(comment)
    if bug.reporter_id and bug.reporter_id != current_user.id:
        create_notification(
            db,
            bug.reporter_id,
            f"New comment on {bug.bug_code} by {current_user.name}.",
            "new_comment",
        )
    if bug.assigned_developer_id and bug.assigned_developer_id != current_user.id:
        create_notification(
            db,
            bug.assigned_developer_id,
            f"New comment on {bug.bug_code} by {current_user.name}.",
            "new_comment",
        )
    db.commit()
    db.refresh(comment)
    return BugCommentOut(
        id=comment.id,
        bug_id=comment.bug_id,
        user_id=comment.user_id,
        author_name=current_user.name,
        author_role=current_user.role,
        comment=comment.comment,
        created_at=comment.created_at,
    )


@router.get("/{bug_id}/history", response_model=List[BugHistoryOut])
def get_bug_history(
    bug_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    bug = db.query(Bug).filter(Bug.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found.")
    return serialize_bug_detail(bug, db).history


@router.post("/{bug_id}/duplicate", response_model=DuplicateMatchOut)
def mark_bug_duplicate(
    bug_id: int,
    payload: MarkDuplicateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dup_bug = db.query(Bug).filter(Bug.id == bug_id).first()
    orig_bug = db.query(Bug).filter(Bug.id == payload.original_bug_id).first()
    if not dup_bug or not orig_bug:
        raise HTTPException(status_code=404, detail="Bug or original bug not found.")
    if dup_bug.id == orig_bug.id:
        raise HTTPException(status_code=400, detail="A bug cannot be a duplicate of itself.")

    score = payload.similarity_score
    if score is None:
        matches = detect_duplicates(
            f"{dup_bug.title} {dup_bug.description} {dup_bug.error_log}",
            db,
            exclude_bug_id=dup_bug.id,
            top_k=50,
            min_score=0.0,
        )
        matched = next((m for m in matches if m["bug_id"] == orig_bug.id), None)
        score = matched["similarity_score"] if matched else 0.75

    existing = (
        db.query(BugDuplicate)
        .filter(
            BugDuplicate.original_bug_id == orig_bug.id,
            BugDuplicate.duplicate_bug_id == dup_bug.id,
        )
        .first()
    )
    if not existing:
        db.add(
            BugDuplicate(
                original_bug_id=orig_bug.id,
                duplicate_bug_id=dup_bug.id,
                similarity_score=float(score),
            )
        )

    old_status = dup_bug.status
    dup_bug.status = "Duplicate"
    dup_bug.updated_at = datetime.now(timezone.utc)
    db.add(
        BugHistory(
            bug_id=dup_bug.id,
            changed_by=current_user.id,
            old_status=old_status,
            new_status="Duplicate",
            change_description=f"Marked as duplicate of {orig_bug.bug_code} (similarity {round(float(score) * 100, 1)}%).",
        )
    )
    db.commit()

    return DuplicateMatchOut(
        bug_id=orig_bug.id,
        bug_code=orig_bug.bug_code,
        title=orig_bug.title,
        status=orig_bug.status,
        severity=orig_bug.severity,
        similarity_score=round(float(score), 4),
        similarity_percent=round(float(score) * 100, 1),
    )
