from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import SystemSetting, User
from app.schemas.schemas import SystemSettingOut, SystemSettingUpdate

router = APIRouter(prefix="/api/settings", tags=["System Settings"])


@router.get("", response_model=List[SystemSettingOut])
def get_settings(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = db.query(SystemSetting).order_by(SystemSetting.setting_key.asc()).all()
    return [SystemSettingOut.model_validate(r) for r in rows]


@router.put("", response_model=List[SystemSettingOut])
def update_settings(
    payload: SystemSettingUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("Admin")),
):
    for key, val in payload.settings.items():
        row = db.query(SystemSetting).filter(SystemSetting.setting_key == key).first()
        if row:
            row.setting_value = str(val)
        else:
            db.add(SystemSetting(setting_key=key, setting_value=str(val), description="Admin setting"))
    db.commit()
    rows = db.query(SystemSetting).order_by(SystemSetting.setting_key.asc()).all()
    return [SystemSettingOut.model_validate(r) for r in rows]
