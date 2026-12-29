from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field

RoleType = Literal["Admin", "Developer", "Tester", "Project Manager"]
SeverityType = Literal["Critical", "High", "Medium", "Low"]
PriorityType = Literal["Urgent", "High", "Medium", "Low"]
StatusType = Literal[
    "New",
    "Open",
    "Assigned",
    "In Progress",
    "Fixed",
    "Pending Retest",
    "Verified",
    "Closed",
    "Reopened",
    "Duplicate",
    "Rejected",
    "Deferred",
]
ProjectStatusType = Literal["Planning", "Active", "On Hold", "Completed", "Archived"]


# ---------- Auth ----------
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: RoleType = "Tester"
    expertise: str = ""


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr
    new_password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: EmailStr
    role: str
    expertise: str
    created_at: datetime
    is_active: bool


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Users ----------
class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    role: RoleType
    expertise: str = ""
    is_active: bool = True


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[RoleType] = None
    expertise: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)


class DeveloperStatsOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    expertise: str
    is_active: bool
    assigned_bugs: int
    resolved_bugs: int
    pending_bugs: int
    avg_resolution_hours: Optional[float] = None


# ---------- Projects ----------
class ProjectCreate(BaseModel):
    project_name: str = Field(..., min_length=2, max_length=180)
    description: str = ""
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    project_status: ProjectStatusType = "Active"
    member_ids: List[int] = Field(default_factory=list)


class ProjectUpdate(BaseModel):
    project_name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    description: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    project_status: Optional[ProjectStatusType] = None


class ProjectMemberAdd(BaseModel):
    user_id: int


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_name: str
    description: str
    start_date: Optional[date]
    end_date: Optional[date]
    project_status: str
    created_by: Optional[int]
    created_at: datetime
    total_bugs: int = 0
    open_bugs: int = 0
    resolved_bugs: int = 0
    progress_percent: float = 0.0
    members: List[UserOut] = Field(default_factory=list)


# ---------- Bugs ----------
class BugCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    description: str = Field(..., min_length=5)
    project_id: int
    category: str = "Functional"
    severity: SeverityType = "Medium"
    priority: PriorityType = "Medium"
    operating_system: str = ""
    browser: str = ""
    steps_to_reproduce: str = ""
    expected_result: str = ""
    actual_result: str = ""
    error_log: str = ""
    reporter_name: Optional[str] = None
    assigned_developer_id: Optional[int] = None


class BugUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=255)
    description: Optional[str] = Field(default=None, min_length=5)
    project_id: Optional[int] = None
    category: Optional[str] = None
    severity: Optional[SeverityType] = None
    priority: Optional[PriorityType] = None
    operating_system: Optional[str] = None
    browser: Optional[str] = None
    steps_to_reproduce: Optional[str] = None
    expected_result: Optional[str] = None
    actual_result: Optional[str] = None
    error_log: Optional[str] = None


class BugStatusUpdate(BaseModel):
    status: StatusType
    change_description: Optional[str] = None
    resolution_notes: Optional[str] = None


class BugAssignUpdate(BaseModel):
    assigned_developer_id: Optional[int] = None
    reason: Optional[str] = None


class BugCommentCreate(BaseModel):
    comment: str = Field(..., min_length=1, max_length=5000)


class BugCommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bug_id: int
    user_id: Optional[int]
    author_name: Optional[str] = None
    author_role: Optional[str] = None
    comment: str
    created_at: datetime


class BugAttachmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bug_id: int
    file_name: str
    file_path: str
    file_type: str
    uploaded_at: datetime


class BugHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bug_id: int
    changed_by: Optional[int]
    actor_name: Optional[str] = None
    old_status: Optional[str]
    new_status: str
    change_description: str
    changed_at: datetime


class BugPredictionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bug_id: int
    predicted_category: str
    predicted_severity: str
    predicted_priority: str
    recommended_developer_id: Optional[int]
    recommended_developer_name: Optional[str] = None
    confidence_score: float
    model_version: str
    created_at: datetime


class DuplicateMatchOut(BaseModel):
    bug_id: int
    bug_code: str
    title: str
    status: str
    severity: str
    similarity_score: float
    similarity_percent: float


class MarkDuplicateRequest(BaseModel):
    original_bug_id: int
    similarity_score: Optional[float] = None


class BugOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bug_code: str
    title: str
    description: str
    category: str
    severity: str
    priority: str
    status: str
    operating_system: str
    browser: str
    steps_to_reproduce: str
    expected_result: str
    actual_result: str
    screenshot_path: str
    error_log: str
    reporter_id: Optional[int]
    reporter_name: Optional[str] = None
    project_id: int
    project_name: Optional[str] = None
    assigned_developer_id: Optional[int]
    assigned_developer_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime]
    latest_prediction: Optional[BugPredictionOut] = None


class BugDetailOut(BugOut):
    comments: List[BugCommentOut] = Field(default_factory=list)
    attachments: List[BugAttachmentOut] = Field(default_factory=list)
    history: List[BugHistoryOut] = Field(default_factory=list)
    duplicates: List[DuplicateMatchOut] = Field(default_factory=list)


class PaginatedBugsOut(BaseModel):
    items: List[BugOut]
    total: int
    page: int
    page_size: int
    total_pages: int


# ---------- AI ----------
class AIAnalyzeRequest(BaseModel):
    title: str = ""
    description: str = Field(..., min_length=3)
    error_log: str = ""
    steps_to_reproduce: str = ""
    exclude_bug_id: Optional[int] = None


class DeveloperRecommendationOut(BaseModel):
    developer_id: int
    name: str
    email: str
    expertise: str
    match_score: float
    active_workload: int
    resolved_count: int
    reason: str


class AIAnalysisOut(BaseModel):
    preprocessed_text: str
    keywords: List[str]
    predicted_category: str
    category_confidence: float
    predicted_severity: str
    severity_confidence: float
    predicted_priority: str
    overall_confidence: float
    model_mode: str
    model_version: str
    is_baseline_or_demo: bool
    mode_notice: str
    similar_bugs: List[DuplicateMatchOut]
    recommended_developers: List[DeveloperRecommendationOut]


# ---------- Knowledge Base ----------
class KnowledgeCreate(BaseModel):
    bug_id: Optional[int] = None
    title: str = Field(..., min_length=3, max_length=255)
    problem_description: str = Field(..., min_length=5)
    root_cause: str = Field(..., min_length=3)
    solution: str = Field(..., min_length=3)
    resolution_steps: str = ""
    developer_notes: str = ""
    keywords: str = ""


class KnowledgeUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=255)
    problem_description: Optional[str] = None
    root_cause: Optional[str] = None
    solution: Optional[str] = None
    resolution_steps: Optional[str] = None
    developer_notes: Optional[str] = None
    keywords: Optional[str] = None


class KnowledgeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bug_id: Optional[int]
    bug_code: Optional[str] = None
    title: str
    problem_description: str
    root_cause: str
    solution: str
    resolution_steps: str
    developer_notes: str
    keywords: str
    created_by: Optional[int]
    author_name: Optional[str] = None
    created_at: datetime


# ---------- Notifications ----------
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    message: str
    notification_type: str
    is_read: bool
    created_at: datetime


# ---------- Settings ----------
class SystemSettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    setting_key: str
    setting_value: str
    description: str
    updated_at: datetime


class SystemSettingUpdate(BaseModel):
    settings: Dict[str, Any]
