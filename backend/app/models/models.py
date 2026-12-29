from datetime import date, datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), nullable=False, index=True)
    expertise = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False, index=True)

    reported_bugs = relationship("Bug", foreign_keys="Bug.reporter_id", back_populates="reporter")
    assigned_bugs = relationship("Bug", foreign_keys="Bug.assigned_developer_id", back_populates="assigned_developer")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(180), nullable=False, unique=True)
    description = Column(Text, default="", nullable=False)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    project_status = Column(String(40), default="Active", nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    creator = relationship("User", foreign_keys=[created_by])
    bugs = relationship("Bug", back_populates="project", cascade="all, delete-orphan")
    members = relationship("ProjectMember", back_populates="project", cascade="all, delete-orphan")


class ProjectMember(Base):
    __tablename__ = "project_members"
    __table_args__ = (UniqueConstraint("project_id", "user_id", name="uq_project_member"),)

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    project = relationship("Project", back_populates="members")
    user = relationship("User")


class Bug(Base):
    __tablename__ = "bugs"
    __table_args__ = (
        Index("idx_bugs_status_severity", "status", "severity"),
    )

    id = Column(Integer, primary_key=True, index=True)
    bug_code = Column(String(32), nullable=False, unique=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(80), default="Functional", nullable=False, index=True)
    severity = Column(String(30), default="Medium", nullable=False, index=True)
    priority = Column(String(30), default="Medium", nullable=False)
    status = Column(String(40), default="New", nullable=False, index=True)
    operating_system = Column(String(100), default="", nullable=False)
    browser = Column(String(100), default="", nullable=False)
    steps_to_reproduce = Column(Text, default="", nullable=False)
    expected_result = Column(Text, default="", nullable=False)
    actual_result = Column(Text, default="", nullable=False)
    screenshot_path = Column(String(500), default="", nullable=False)
    error_log = Column(Text, default="", nullable=False)
    reporter_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_developer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    reporter = relationship("User", foreign_keys=[reporter_id], back_populates="reported_bugs")
    assigned_developer = relationship("User", foreign_keys=[assigned_developer_id], back_populates="assigned_bugs")
    project = relationship("Project", back_populates="bugs")
    comments = relationship("BugComment", back_populates="bug", cascade="all, delete-orphan")
    attachments = relationship("BugAttachment", back_populates="bug", cascade="all, delete-orphan")
    predictions = relationship("BugPrediction", back_populates="bug", cascade="all, delete-orphan")
    history = relationship("BugHistory", back_populates="bug", cascade="all, delete-orphan")


class BugComment(Base):
    __tablename__ = "bug_comments"

    id = Column(Integer, primary_key=True, index=True)
    bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    bug = relationship("Bug", back_populates="comments")
    author = relationship("User")


class BugAttachment(Base):
    __tablename__ = "bug_attachments"

    id = Column(Integer, primary_key=True, index=True)
    bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="CASCADE"), nullable=False, index=True)
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_type = Column(String(100), nullable=False)
    uploaded_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    bug = relationship("Bug", back_populates="attachments")


class BugDuplicate(Base):
    __tablename__ = "bug_duplicates"
    __table_args__ = (
        UniqueConstraint("original_bug_id", "duplicate_bug_id", name="uq_bug_duplicate_pair"),
        CheckConstraint("original_bug_id <> duplicate_bug_id", name="chk_diff_bug_ids"),
    )

    id = Column(Integer, primary_key=True, index=True)
    original_bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="CASCADE"), nullable=False, index=True)
    duplicate_bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="CASCADE"), nullable=False, index=True)
    similarity_score = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    original_bug = relationship("Bug", foreign_keys=[original_bug_id])
    duplicate_bug = relationship("Bug", foreign_keys=[duplicate_bug_id])


class BugPrediction(Base):
    __tablename__ = "bug_predictions"

    id = Column(Integer, primary_key=True, index=True)
    bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="CASCADE"), nullable=False, index=True)
    predicted_category = Column(String(80), nullable=False)
    predicted_severity = Column(String(30), nullable=False)
    predicted_priority = Column(String(30), nullable=False)
    recommended_developer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    confidence_score = Column(Float, nullable=False)
    model_version = Column(String(120), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    bug = relationship("Bug", back_populates="predictions")
    recommended_developer = relationship("User", foreign_keys=[recommended_developer_id])


class KnowledgeBase(Base):
    __tablename__ = "knowledge_base"

    id = Column(Integer, primary_key=True, index=True)
    bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    problem_description = Column(Text, nullable=False)
    root_cause = Column(Text, nullable=False)
    solution = Column(Text, nullable=False)
    resolution_steps = Column(Text, default="", nullable=False)
    developer_notes = Column(Text, default="", nullable=False)
    keywords = Column(Text, default="", nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    bug = relationship("Bug")
    author = relationship("User", foreign_keys=[created_by])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    message = Column(Text, nullable=False)
    notification_type = Column(String(60), nullable=False)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="notifications")


class BugHistory(Base):
    __tablename__ = "bug_history"

    id = Column(Integer, primary_key=True, index=True)
    bug_id = Column(Integer, ForeignKey("bugs.id", ondelete="CASCADE"), nullable=False, index=True)
    changed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    old_status = Column(String(40), nullable=True)
    new_status = Column(String(40), nullable=False)
    change_description = Column(Text, nullable=False)
    changed_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    bug = relationship("Bug", back_populates="history")
    actor = relationship("User", foreign_keys=[changed_by])


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, index=True)
    setting_key = Column(String(100), nullable=False, unique=True)
    setting_value = Column(Text, nullable=False)
    description = Column(Text, default="", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)
