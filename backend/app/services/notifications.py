from typing import Iterable, Optional
from sqlalchemy.orm import Session

from app.models.models import Notification, User


def create_notification(
    db: Session,
    user_id: int,
    message: str,
    notification_type: str,
) -> Notification:
    """Persist a single notification for a target user."""
    notif = Notification(
        user_id=user_id,
        message=message,
        notification_type=notification_type,
        is_read=False,
    )
    db.add(notif)
    return notif


def notify_roles(
    db: Session,
    roles: Iterable[str],
    message: str,
    notification_type: str,
    exclude_user_id: Optional[int] = None,
) -> None:
    """Broadcast a notification to all active users matching the specified roles."""
    users = (
        db.query(User)
        .filter(User.role.in_(list(roles)), User.is_active.is_(True))
        .all()
    )
    for user in users:
        if exclude_user_id is not None and user.id == exclude_user_id:
            continue
        create_notification(db, user.id, message, notification_type)
