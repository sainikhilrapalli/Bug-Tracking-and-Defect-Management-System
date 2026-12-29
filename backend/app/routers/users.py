from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, hash_password, require_roles
from app.models.models import Bug, User
from app.schemas.schemas import DeveloperStatsOut, UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/api/users", tags=["Users & Developers"])


@router.get("", response_model=List[UserOut])
def list_users(
    role: Optional[str] = Query(default=None),
    active_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if active_only:
        query = query.filter(User.is_active.is_(True))
    return [UserOut.model_validate(u) for u in query.order_by(User.id.asc()).all()]


@router.get("/developers", response_model=List[DeveloperStatsOut])
def list_developer_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    developers = (
        db.query(User)
        .filter(User.role == "Developer")
        .order_by(User.name.asc())
        .all()
    )
    all_bugs = db.query(Bug).all()
    stats: List[DeveloperStatsOut] = []

    for dev in developers:
        dev_bugs = [b for b in all_bugs if b.assigned_developer_id == dev.id]
        resolved = [b for b in dev_bugs if b.status in ("Fixed", "Verified", "Closed")]
        pending = [b for b in dev_bugs if b.status not in ("Closed", "Verified", "Rejected", "Duplicate")]
        durations = []
        for b in resolved:
            if b.resolved_at and b.created_at:
                delta_hours = (b.resolved_at - b.created_at).total_seconds() / 3600.0
                if delta_hours >= 0:
                    durations.append(delta_hours)
        avg_hours = round(sum(durations) / len(durations), 2) if durations else None

        stats.append(
            DeveloperStatsOut(
                id=dev.id,
                name=dev.name,
                email=dev.email,
                expertise=dev.expertise,
                is_active=dev.is_active,
                assigned_bugs=len(dev_bugs),
                resolved_bugs=len(resolved),
                pending_bugs=len(pending),
                avg_resolution_hours=avg_hours,
            )
        )
    return stats


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin")),
):
    existing = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email is already registered.")
    user = User(
        name=payload.name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        expertise=payload.expertise.strip(),
        is_active=payload.is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.role is not None:
        user.role = payload.role
    if payload.expertise is not None:
        user.expertise = payload.expertise.strip()
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.password:
        user.password_hash = hash_password(payload.password)

    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.delete("/{user_id}")
def deactivate_or_delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles("Admin")),
):
    if user_id == current_admin.id:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate their own account.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.is_active = False
    db.commit()
    return {"status": "deactivated", "user_id": user_id}
