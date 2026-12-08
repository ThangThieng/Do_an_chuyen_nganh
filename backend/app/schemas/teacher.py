"""Schema các endpoint Giảng viên 2.1, 2.2."""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from backend.app.schemas.common import Page, RiskLevel, Stamped

ActionType = Literal["MESSAGE", "EMAIL", "NOTE", "MEETING"]


class TeacherCourse(BaseModel):
    course_id: int
    shortname: str
    fullname: str
    faculty_name: str
    category_name: str
    academic_year: str
    semester: int
    stat_date: date
    enrolled: int
    active: int
    red: int
    yellow: int
    green: int
    avg_completion_rate: float | None          # None = chưa có dữ liệu (migration V007)
    assignment_submission_rate: float | None
    attendance_rate: float | None


class TeacherCoursesOut(Stamped):
    items: list[TeacherCourse]


class Criteria(BaseModel):
    attendance: int
    inactivity: int
    assignment: int


class RiskSummaryOut(Stamped):
    course_id: int
    snapshot_date: date
    total: int
    red: int
    yellow: int
    green: int
    by_criterion: Criteria          # số SV có điểm tiêu chí > 0
    by_criterion_red: Criteria      # số SV có điểm tiêu chí = 2
    attendance_no_data: int
    prev_week: dict | None = None   # {snapshot_date, red, yellow, green, total} của 7 ngày trước
    rule: dict | None = None        # luật đang áp dụng cho môn: {rule_set_id, scope, label, preset, thresholds, ...}
    reason_combos: list[dict] = []  # B5: [{a, i, s, level, n}] em Đỏ / Vàng theo tổ hợp lý do
    criteria: dict | None = None    # độ phủ tiêu chí: {applicable: 1..3, attendance: {...}, assignment: {...}} (E3.04)


class RiskStudent(BaseModel):
    user_id: int
    student_code: str | None
    student_name: str
    email: str | None
    risk_level: RiskLevel
    risk_score: int
    risk_reasons: list[str]
    score_attendance: int
    score_inactivity: int
    score_assignment: int
    total_sessions: int
    attended_sessions: int
    absent_sessions: int
    absence_rate: float | None                 # None = chưa có buổi điểm danh
    attendance_status: str
    attendance_source: str = "SESSIONS"         # GRADEBOOK = tỷ lệ quy đổi từ sổ điểm (thang 100), không phải số buổi
    attendance_days: int | None = None         # số ngày môn có điểm danh; GRADEBOOK + total_sessions = 0 = quá ít, chưa chấm C1
    total_assignments: int
    submitted_assignments: int
    missing_assignments_count: int
    missing_assignments: str        # "4/5" = thiếu / đã tới hạn
    late_submissions: int
    completion_rate: float | None              # None = chưa có hoạt động theo dõi tới hạn
    total_access_count: int
    access_count_7d: int
    access_count_14d: int
    last_access_time: datetime | None
    days_since_last_access: int | None
    max_consecutive_missing: int = 0
    rule_set_id: int = 1


class RiskStudentsOut(Page[RiskStudent]):
    course_id: int
    snapshot_date: date


class WeekActivity(BaseModel):
    week: int
    views: int
    actions: int
    sessions: int = 0
    present: int = 0
    attended: bool | None = None
    no_log: bool = False                       # tuần nằm trước ngày đầu của nhật ký: không có số liệu, không phải 0


class AssignmentItem(BaseModel):
    assign_id: int | None = None
    name: str
    kind: str = "assign"            # assign = bài tập; quiz = bài kiểm tra trắc nghiệm (assign_id âm = -quiz.id)
    duedate: datetime | None = None
    status: str
    submitted_at: datetime | None = None
    late: bool = False
    # Nguồn hạn chung (dim_assignment, E7.06): duedate | cutoffdate | gradingduedate | timeclose | none; None = chưa chạy job
    due_source: str | None = None


class HistoryPoint(BaseModel):
    date: date
    risk_level: RiskLevel
    risk_score: int
    score_attendance: int
    score_inactivity: int
    score_assignment: int


class InterventionOut(BaseModel):
    id: int
    action_type: str
    content: str | None
    risk_level_at_time: str | None
    created_at: datetime
    teacher_id: int
    teacher_name: str | None
    origin: str = "MANUAL"
    outbound_id: int | None = None


class StudentDetailOut(RiskStudent, Stamped):
    class_weekly: list[dict] = []          # B8: [{week, avg_total}] trung bình lớp theo tuần
    snapshot_date: date
    course_id: int
    course_shortname: str
    course_fullname: str
    active_actions: int
    weekly_activity: list[WeekActivity]
    assignment_detail: list[AssignmentItem]
    class_avg_access: float | None
    attendance_detail: list[dict] = []
    risk_history: list[HistoryPoint]
    interventions: list[InterventionOut]


class InterventionIn(BaseModel):
    action_type: ActionType
    content: str | None = Field(default=None, max_length=2000)

    @field_validator("content")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        value = value.strip() if value is not None else None
        return value or None


class InterventionCreated(BaseModel):
    id: int
    created_at: datetime


class ProgressPoint(BaseModel):
    period: str
    period_start: date
    period_end: date
    enrolled: int
    active_students_day: int
    active_students_7d: int
    total_active_students: int
    total_views_day: int
    total_actions_day: int
    submissions_day: int
    total_assignments: int
    avg_completion_rate: float | None
    assignment_submission_rate: float | None
    attendance_rate: float | None
    avg_access_per_student: float
    red_count: int
    yellow_count: int
    green_count: int


class SectionProgress(BaseModel):
    section: int
    name: str
    completion_rate: float | None = None    # % hoàn thành hoạt động của chương (môn có theo dõi hoàn thành)
    access_rate: float | None = None        # % SV đã mở ít nhất một nội dung của chương (khi không có dữ liệu hoàn thành)


class ProgressSummary(BaseModel):
    stat_date: date
    enrolled: int
    active_students_7d: int
    total_active_students: int
    total_assignments: int
    avg_completion_rate: float | None
    submission_rate: float | None
    attendance_rate: float | None
    attendance_days: int | None = None         # số ngày môn có điểm danh (chuyên cần sổ điểm dưới 3 ngày: chưa tính)
    avg_access_per_student: float
    red: int
    yellow: int
    green: int


class ProgressOut(Stamped):
    course_id: int
    granularity: Literal["day", "week"]
    summary: ProgressSummary
    series: list[ProgressPoint]
    sections: list[SectionProgress]
    # Chuyên cần lấy từ sổ điểm: chỉ có giá trị hiện tại (sổ điểm không lưu lịch sử) -> không vẽ theo thời gian
    attendance_from_gradebook: bool = False
    hidden_before: date | None = None          # không vẽ ngày / tuần kết thúc trước mốc này (chưa đủ 7 ngày nhật ký)


class CompareMetric(BaseModel):
    key: str
    label: str
    unit: str
    student: float | None       # None = chưa có dữ liệu (vd 0 bài tới hạn)
    class_avg: float | None


class CompareOut(Stamped):
    activity_group: dict | None = None     # B6: {group: zero|low|mid|high, zero_count, n, value}
    course_id: int
    user_id: int
    snapshot_date: date
    metrics: list[CompareMetric]
