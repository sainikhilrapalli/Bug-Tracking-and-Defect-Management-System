from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Bug, KnowledgeBase, User
from app.schemas.schemas import KnowledgeCreate, KnowledgeOut, KnowledgeUpdate

router = APIRouter(prefix="/api/knowledge", tags=["Knowledge Management"])


def _serialize_kb(entry: KnowledgeBase) -> KnowledgeOut:
    return KnowledgeOut(
        id=entry.id,
        bug_id=entry.bug_id,
        bug_code=entry.bug.bug_code if entry.bug else None,
        title=entry.title,
        problem_description=entry.problem_description,
        root_cause=entry.root_cause,
        solution=entry.solution,
        resolution_steps=entry.resolution_steps,
        developer_notes=entry.developer_notes,
        keywords=entry.keywords,
        created_by=entry.created_by,
        author_name=entry.author.name if entry.author else "System",
        created_at=entry.created_at,
    )


@router.get("", response_model=List[KnowledgeOut])
def list_knowledge(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = db.query(KnowledgeBase).order_by(KnowledgeBase.created_at.desc()).all()
    return [_serialize_kb(r) for r in rows]


@router.get("/search", response_model=List[KnowledgeOut])
def search_knowledge(
    q: str = Query(default="", min_length=0),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(KnowledgeBase)
    if q.strip():
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                KnowledgeBase.title.ilike(pattern),
                KnowledgeBase.problem_description.ilike(pattern),
                KnowledgeBase.root_cause.ilike(pattern),
                KnowledgeBase.solution.ilike(pattern),
                KnowledgeBase.resolution_steps.ilike(pattern),
                KnowledgeBase.developer_notes.ilike(pattern),
                KnowledgeBase.keywords.ilike(pattern),
            )
        )
    rows = query.order_by(KnowledgeBase.created_at.desc()).all()
    return [_serialize_kb(r) for r in rows]


@router.post("", response_model=KnowledgeOut, status_code=status.HTTP_201_CREATED)
def create_knowledge(
    payload: KnowledgeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.bug_id is not None:
        bug = db.query(Bug).filter(Bug.id == payload.bug_id).first()
        if not bug:
            raise HTTPException(status_code=404, detail="Referenced bug does not exist.")

    entry = KnowledgeBase(
        bug_id=payload.bug_id,
        title=payload.title.strip(),
        problem_description=payload.problem_description.strip(),
        root_cause=payload.root_cause.strip(),
        solution=payload.solution.strip(),
        resolution_steps=payload.resolution_steps.strip(),
        developer_notes=payload.developer_notes.strip(),
        keywords=payload.keywords.strip(),
        created_by=current_user.id,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return _serialize_kb(entry)


@router.put("/{entry_id}", response_model=KnowledgeOut)
def update_knowledge(
    entry_id: int,
    payload: KnowledgeUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    entry = db.query(KnowledgeBase).filter(KnowledgeBase.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Knowledge article not found.")
    for field in ("title", "problem_description", "root_cause", "solution", "resolution_steps", "developer_notes", "keywords"):
        val = getattr(payload, field)
        if val is not None:
            setattr(entry, field, val.strip())
    db.commit()
    db.refresh(entry)
    return _serialize_kb(entry)


@router.delete("/{entry_id}")
def delete_knowledge(
    entry_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    entry = db.query(KnowledgeBase).filter(KnowledgeBase.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Knowledge article not found.")
    db.delete(entry)
    db.commit()
    return {"status": "deleted", "entry_id": entry_id}
