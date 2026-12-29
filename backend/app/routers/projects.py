from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import Bug, Project, ProjectMember, User
from app.schemas.schemas import ProjectCreate, ProjectMemberAdd, ProjectOut, ProjectUpdate, UserOut

router = APIRouter(prefix="/api/projects", tags=["Projects"])


def _serialize_project(project: Project) -> ProjectOut:
    bugs = project.bugs or []
    total = len(bugs)
    resolved = sum(1 for b in bugs if b.status in ("Fixed", "Verified", "Closed"))
    open_count = sum(1 for b in bugs if b.status not in ("Closed", "Verified", "Rejected", "Duplicate"))
    progress = round((resolved / total) * 100, 1) if total > 0 else 0.0
    members = [UserOut.model_validate(pm.user) for pm in project.members if pm.user is not None]

    return ProjectOut(
        id=project.id,
        project_name=project.project_name,
        description=project.description,
        start_date=project.start_date,
        end_date=project.end_date,
        project_status=project.project_status,
        created_by=project.created_by,
        created_at=project.created_at,
        total_bugs=total,
        open_bugs=open_count,
        resolved_bugs=resolved,
        progress_percent=progress,
        members=members,
    )


@router.get("", response_model=List[ProjectOut])
def list_projects(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    projects = db.query(Project).order_by(Project.id.asc()).all()
    return [_serialize_project(p) for p in projects]


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Project Manager")),
):
    existing = db.query(Project).filter(Project.project_name == payload.project_name.strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Project with this name already exists.")

    project = Project(
        project_name=payload.project_name.strip(),
        description=payload.description.strip(),
        start_date=payload.start_date,
        end_date=payload.end_date,
        project_status=payload.project_status,
        created_by=current_user.id,
    )
    db.add(project)
    db.flush()

    for uid in set(payload.member_ids):
        user = db.query(User).filter(User.id == uid).first()
        if user:
            db.add(ProjectMember(project_id=project.id, user_id=uid))

    db.commit()
    db.refresh(project)
    return _serialize_project(project)


@router.put("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin", "Project Manager")),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    if payload.project_name is not None:
        project.project_name = payload.project_name.strip()
    if payload.description is not None:
        project.description = payload.description.strip()
    if payload.start_date is not None:
        project.start_date = payload.start_date
    if payload.end_date is not None:
        project.end_date = payload.end_date
    if payload.project_status is not None:
        project.project_status = payload.project_status

    db.commit()
    db.refresh(project)
    return _serialize_project(project)


@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin", "Project Manager")),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    db.delete(project)
    db.commit()
    return {"status": "deleted", "project_id": project_id}


@router.post("/{project_id}/members", response_model=ProjectOut)
def add_project_member(
    project_id: int,
    payload: ProjectMemberAdd,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin", "Project Manager")),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    exists = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == project_id, ProjectMember.user_id == payload.user_id)
        .first()
    )
    if not exists:
        db.add(ProjectMember(project_id=project_id, user_id=payload.user_id))
        db.commit()
        db.refresh(project)
    return _serialize_project(project)


@router.delete("/{project_id}/members/{user_id}", response_model=ProjectOut)
def remove_project_member(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin", "Project Manager")),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    member = (
        db.query(ProjectMember)
        .filter(ProjectMember.project_id == project_id, ProjectMember.user_id == user_id)
        .first()
    )
    if member:
        db.delete(member)
        db.commit()
        db.refresh(project)
    return _serialize_project(project)


@router.get("/{project_id}/analytics")
def project_analytics(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    bugs = db.query(Bug).filter(Bug.project_id == project_id).all()

    by_severity = {}
    by_status = {}
    by_category = {}
    for b in bugs:
        by_severity[b.severity] = by_severity.get(b.severity, 0) + 1
        by_status[b.status] = by_status.get(b.status, 0) + 1
        by_category[b.category] = by_category.get(b.category, 0) + 1

    return {
        "project_id": project.id,
        "project_name": project.project_name,
        "total_bugs": len(bugs),
        "by_severity": [{"name": k, "value": v} for k, v in by_severity.items()],
        "by_status": [{"name": k, "value": v} for k, v in by_status.items()],
        "by_category": [{"name": k, "value": v} for k, v in by_category.items()],
    }
