"""
Kiểm thử đơn vị Transform (student_risk, course_progress) trên bộ dữ liệu nhỏ dựng tay – không cần CSDL.

Kịch bản: môn 10 bắt đầu 07/09/2026, AS_OF = 30/09/2026 10:00 (tuần 4).
  SV 101: chăm chỉ – đi học đủ 3/3 buổi, nộp bài đúng hạn, vào môn 2 ngày trước.
  SV 102: chưa từng truy cập – 3 buổi: 1 buổi không có bản ghi, 1 buổi 'A', 1 buổi 'L' (luật v2: chỉ 'A' là vắng,
          buổi không có bản ghi là "không rõ"), không nộp bài.
Lớp chỉ 2 SV nên C2 không áp dụng (điều kiện lớp >= 11 SV) và mọi bài là bài "yếu" (< 10 SV) – chỉ dẫn tới Vàng.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta

import pandas as pd
import pytest

from common.settings import TZ
from etl.extract.course_data import CourseDataset
from etl.transform.course_progress import build_progress_rows
from etl.transform.student_risk import build_risk_rows, student_metrics

START = datetime(2026, 9, 7, tzinfo=TZ)
AS_OF = datetime(2026, 9, 30, 10, 0, tzinfo=TZ)
S = int(START.timestamp())
DAY, WEEK = 86_400, 7 * 86_400
A1_DUE = S + 13 * DAY + 23 * 3600 + 59 * 60        # Chủ nhật tuần 2 – đã tới hạn
A2_DUE = S + 27 * DAY + 23 * 3600 + 59 * 60        # Chủ nhật tuần 4 – chưa tới hạn


def dataset(*, submitted_101=(A1_DUE - 3600, int(AS_OF.timestamp()) - 3600), last_access_101=int(AS_OF.timestamp()) - 2 * DAY):
    courses = pd.DataFrame([dict(course_id=10, course_shortname="IT004", course_fullname="Cơ sở dữ liệu",
                                 startdate=S, enddate=S + 15 * WEEK, category_id=3, category_name="Bộ môn HTTT",
                                 faculty_id=1, faculty_name="Khoa CNTT", teacher_ids=[5, 7])])
    enrolments = pd.DataFrame([
        dict(course_id=10, user_id=101, student_code="2212001", lastname="Nguyễn Văn", firstname="An", email="a@x.vn"),
        dict(course_id=10, user_id=102, student_code="2212002", lastname="Trần Thị", firstname="Bình", email=None),
    ])
    # Cột có thể NULL được tạo ở dạng object/None giống pandas đọc từ CSDL khi mọi giá trị NULL
    interaction = pd.DataFrame({
        "course_id": [10, 10], "user_id": [101, 102],
        "last_access_ts": pd.Series([last_access_101, None], dtype=object),
        "total_access_count": [40, 0], "access_count_7d": [10, 0], "access_count_14d": [20, 0], "active_actions": [3, 0],
        "term_access_count": [40, 0], "access_count_day": [0, 0], "views_day": [0, 0], "actions_day": [0, 0],
    })
    weekly = pd.DataFrame([dict(course_id=10, user_id=101, week=1, views=10, actions=1),
                           dict(course_id=10, user_id=101, week=3, views=5, actions=0)])
    sessions = [(1, S + DAY + 7 * 3600), (2, S + 8 * DAY + 7 * 3600), (3, S + 15 * DAY + 7 * 3600)]
    attendance = pd.DataFrame(
        [dict(course_id=10, user_id=101, session_id=sid, sessdate=t, acronym="P") for sid, t in sessions]
        + [dict(course_id=10, user_id=102, session_id=sid, sessdate=t, acronym=acr)
           for (sid, t), acr in zip(sessions, [None, "A", "L"])])
    assignments = pd.DataFrame({
        "course_id": [10] * 4, "user_id": [101, 101, 102, 102], "assign_id": [1, 2, 1, 2],
        "assign_name": ["Bài tập 1", "Bài tập 2"] * 2, "duedate": [A1_DUE, A2_DUE] * 2,
        "submitted_ts": pd.Series([submitted_101[0], submitted_101[1], None, None], dtype=object),
    })
    completion = pd.DataFrame([
        dict(course_id=10, user_id=101, section_no=1, section_name="Tuần 1", tracked_activities=2, completed_activities=2),
        dict(course_id=10, user_id=101, section_no=2, section_name="Tuần 2", tracked_activities=2, completed_activities=1),
        dict(course_id=10, user_id=102, section_no=1, section_name="Tuần 1", tracked_activities=2, completed_activities=0),
        dict(course_id=10, user_id=102, section_no=2, section_name="Tuần 2", tracked_activities=2, completed_activities=0),
    ])
    return CourseDataset(as_of=AS_OF, day_start=AS_OF.replace(hour=0), courses=courses, enrolments=enrolments,
                         interaction=interaction, weekly_activity=weekly, attendance=attendance,
                         assignments=assignments, completion=completion,
                         submissions_day=pd.DataFrame(columns=["course_id", "submissions_day"]))


def rows_by_user(ds):
    return {r["user_id"]: r for r in build_risk_rows(ds, student_metrics(ds), run_id=1)}


def test_risk_rows_for_diligent_student():
    r = rows_by_user(dataset())[101]
    assert (r["risk_level"], r["risk_score"], r["attendance_status"]) == ("GREEN", 0, "OK")
    assert (r["total_sessions"], r["attended_sessions"], r["absent_sessions"], r["absence_rate"]) == (3, 3, 0, 0.0)
    assert (r["total_assignments"], r["submitted_assignments"], r["missing_assignments_count"], r["late_submissions"]) == (1, 1, 0, 0)
    assert r["days_since_last_access"] == 2
    assert r["completion_rate"] == 75.0
    assert r["student_name"] == "Nguyễn Văn An"
    assert (r["academic_year"], r["semester"], r["teacher_ids"]) == ("2026-2027", 1, [5, 7])
    assert r["weekly_activity"] == [
        dict(week=1, views=10, actions=1, sessions=1, present=1, attended=True, no_log=False),
        dict(week=2, views=0, actions=0, sessions=1, present=1, attended=True, no_log=False),
        dict(week=3, views=5, actions=0, sessions=1, present=1, attended=True, no_log=False),
        dict(week=4, views=0, actions=0, sessions=0, present=0, attended=None, no_log=False),
    ]
    assert [(a["name"], a["status"], a["late"]) for a in r["assignment_detail"]] == \
        [("Bài tập 1", "submitted", False), ("Bài tập 2", "submitted", False)]


def test_risk_rows_for_never_accessed_student():
    r = rows_by_user(dataset())[102]
    # Mới 2 buổi rõ trạng thái (< 3): vắng 1 buổi thật chỉ là dấu hiệu tạm (C1 = 1); thiếu 1/1 bài yếu (C3 = 1);
    # lớp 2 SV: C2 không áp dụng -> Vàng. Điểm ưu tiên 30 + 39 × (0,35 × 1/2 + 0,35 × 1) / 0,70 = 59,25 -> 59
    assert (r["risk_level"], r["risk_score"], r["attendance_status"]) == ("YELLOW", 59, "WARN")
    assert (r["score_attendance"], r["score_inactivity"], r["score_assignment"]) == (1, None, 1)
    assert (r["total_sessions"], r["attended_sessions"], r["absent_sessions"]) == (3, 1, 1)
    assert r["absence_rate"] == 50.0                       # 1 buổi A / 2 buổi rõ trạng thái
    assert r["last_access_time"] is None and r["days_since_last_access"] is None
    assert r["risk_reasons"] == ["Vắng 1 buổi (chưa đủ buổi điểm danh để tính tỷ lệ)", "Thiếu 1/1 bài tập"]
    assert [(a["status"], a["tier"]) for a in r["assignment_detail"]] == [("missing", "WEAK"), ("not_due", None)]
    assert (r["risk_inputs"]["unknown_sessions"], r["risk_inputs"]["c2_applicable"],
            r["risk_inputs"]["c2_note"]) == (1, False, "Lớp chưa dùng Moodle đều")
    assert r["class_avg_access"] == 20.0
    assert r["email"] is None


def test_all_null_epoch_columns_are_supported():
    """Hồi quy: đầu học kỳ chưa có bài nộp / chưa ai truy cập -> cột toàn NULL (kiểu object) không được làm hỏng Transform."""
    rows = rows_by_user(dataset(submitted_101=(None, None), last_access_101=None))
    assert rows[101]["days_since_last_access"] is None
    # Bài 1 đã tới hạn nhưng cả lớp không ai nộp -> không tính (effective_assignments); bài 2 chưa tới hạn
    assert rows[101]["missing_assignments_count"] == 0
    assert [a["status"] for a in rows[101]["assignment_detail"]] == ["not_due"]


def test_due_item_nobody_submitted_is_not_counted():
    """Hoạt động "Bài tập" dùng để đăng tài liệu: đã tới hạn, cả lớp không ai nộp -> không phải bài thiếu."""
    from etl.transform.student_risk import effective_assignments
    ds = dataset(submitted_101=(None, None))
    assert set(effective_assignments(ds)["assign_id"]) == set(ds.assignments["assign_id"]) - {
        a for a, d in zip(ds.assignments["assign_id"], ds.assignments["duedate"]) if d < ds.as_of_ts}
    ds = dataset()                                   # có SV nộp bài 1 -> bài 1 vẫn tính cho cả lớp
    assert set(effective_assignments(ds)["assign_id"]) == set(ds.assignments["assign_id"])


def test_late_submission_is_counted():
    rows = rows_by_user(dataset(submitted_101=(A1_DUE + 3600, None)))
    assert (rows[101]["submitted_assignments"], rows[101]["late_submissions"]) == (1, 1)
    assert rows[101]["assignment_detail"][0]["late"] is True


def test_progress_row():
    ds = dataset()
    [row] = build_progress_rows(ds, student_metrics(ds), {10: (1, 0, 1)}, run_id=1)
    assert row["stat_date"] == AS_OF.date()
    assert (row["total_enrolled_students"], row["active_students_day"], row["active_students_7d"],
            row["total_active_students"]) == (2, 0, 1, 1)
    assert (row["total_assignments"], row["assignment_submission_rate"]) == (1, 50.0)
    assert row["attendance_rate"] == 66.67
    assert row["avg_completion_rate"] == 37.5
    assert row["avg_access_per_student"] == 20.0
    assert (row["red_count"], row["yellow_count"], row["green_count"]) == (1, 0, 1)
    assert row["section_progress"] == [dict(section=1, name="Tuần 1", completion_rate=50.0),
                                       dict(section=2, name="Tuần 2", completion_rate=25.0)]
    assert (row["category_name"], row["faculty_name"]) == ("Bộ môn HTTT", "Khoa CNTT")


def test_progress_for_course_without_students():
    ds = dataset()
    ds.enrolments = ds.enrolments.iloc[0:0]
    ds.interaction = ds.interaction.iloc[0:0]
    ds.attendance = ds.attendance.iloc[0:0]
    ds.assignments = ds.assignments.iloc[0:0]
    ds.completion = ds.completion.iloc[0:0]
    ds.weekly_activity = ds.weekly_activity.iloc[0:0]
    metrics = student_metrics(ds)
    assert build_risk_rows(ds, metrics, run_id=1) == []
    [row] = build_progress_rows(ds, metrics, {}, run_id=1)
    assert (row["total_enrolled_students"], row["avg_access_per_student"]) == (0, 0.0)
    assert (row["attendance_rate"], row["assignment_submission_rate"], row["avg_completion_rate"]) == (None, None, None)
    assert row["section_progress"] == []


def test_rates_without_data_are_none_not_zero():
    """Chưa có buổi điểm danh / bài tới hạn / hoạt động tới hạn -> tỷ lệ None ("chưa có dữ liệu"), không phải 0%."""
    ds = dataset()
    ds.attendance = ds.attendance.iloc[0:0]
    ds.completion = ds.completion.iloc[0:0]
    ds.assignments = ds.assignments[ds.assignments["duedate"] == A2_DUE]      # chỉ còn bài chưa tới hạn
    risk = rows_by_user(ds)
    for r in risk.values():
        assert (r["total_sessions"], r["absence_rate"], r["attendance_status"]) == (0, None, "NO_DATA")
        assert (r["total_assignments"], r["completion_rate"], r["score_assignment"]) == (0, None, None)
        # Không điểm danh, không bài tới hạn, lớp không đủ điều kiện xét C2 -> "Chưa đủ dữ liệu", không điểm ưu tiên
        assert (r["risk_level"], r["risk_score"]) == ("GRAY", None)
    [row] = build_progress_rows(ds, student_metrics(ds), {}, run_id=1)
    assert (row["attendance_rate"], row["assignment_submission_rate"], row["avg_completion_rate"]) == (None, None, None)


def _gradebook_dataset(attendance_days: int):
    """Môn không có buổi của plugin, chuyên cần lấy từ sổ điểm: SV 101 được 0/10 điểm danh (vắng 100%)."""
    ds = dataset()
    ds.attendance = ds.attendance.iloc[0:0]
    ds.attendance_grades = pd.DataFrame([dict(course_id=10, user_id=101, attendance_id=1, attendance_name="Điểm danh",
                                              points=0.0, max_points=10.0)])
    ds.attendance_days = pd.DataFrame([dict(course_id=10, attendance_days=attendance_days)])
    return ds


def test_gradebook_attendance_with_too_few_days_is_not_scored():
    """Môn mới điểm danh 1 ngày: vắng đúng buổi đó không bị chấm C1 (quyết định 17/11/2026, MIN_ATTENDANCE_DAYS = 3)."""
    r = rows_by_user(_gradebook_dataset(1))[101]
    assert (r["attendance_source"], r["total_sessions"], r["score_attendance"], r["attendance_days"]) == ("GRADEBOOK", 0, None, 1)
    assert not any("chuyên cần" in x.casefold() for x in r["risk_reasons"])
    [row] = build_progress_rows(_gradebook_dataset(1), student_metrics(_gradebook_dataset(1)), {10: (0, 1, 1)}, run_id=1)
    assert row["attendance_rate"] is None and row["attendance_days"] == 1


def test_gradebook_attendance_with_enough_days_is_scored():
    r = rows_by_user(_gradebook_dataset(3))[101]
    assert (r["total_sessions"], r["absent_sessions"], r["score_attendance"]) == (100, 100, 2)
    assert "Điểm chuyên cần trong sổ điểm 0/100" in r["risk_reasons"]
    assert (r["absence_rate"], r["risk_level"]) == (100.0, "RED")


def test_progress_row_counts_gray():
    ds = dataset()
    [row] = build_progress_rows(ds, student_metrics(ds), {10: (0, 1, 0, 1)}, run_id=1)
    assert (row["red_count"], row["yellow_count"], row["green_count"], row["gray_count"]) == (0, 1, 0, 1)
    [row] = build_progress_rows(ds, student_metrics(ds), {10: (1, 0, 1)}, run_id=1)     # bộ đếm cũ: không có xám
    assert row["gray_count"] == 0


# ----------------------------------------------------------------------------- luật v2: điểm danh theo buổi
def _with_sessions(acronyms_102):
    """SV 102 có len(acronyms_102) buổi theo tuần, SV 101 có mặt đủ."""
    ds = dataset()
    sessions = [(i + 1, S + (i * 4 + 1) * DAY + 7 * 3600) for i in range(len(acronyms_102))]
    ds.attendance = pd.DataFrame(
        [dict(course_id=10, user_id=101, session_id=sid, sessdate=t, acronym="P") for sid, t in sessions]
        + [dict(course_id=10, user_id=102, session_id=sid, sessdate=t, acronym=a)
           for (sid, t), a in zip(sessions, acronyms_102)])
    return ds


def test_excused_session_is_not_absence_and_leaves_the_denominator():
    r = rows_by_user(_with_sessions(["P", "E", "A", "P", "P"]))[102]
    assert (r["absent_sessions"], r["absence_rate"], r["score_attendance"]) == (1, 25.0, 1)   # 1/4, chưa đủ 2 buổi vắng
    assert r["risk_reasons"][0] == "Vắng 1/4 buổi (25%)"
    r = rows_by_user(_with_sessions(["A", "E", "A", "P", "P"]))[102]
    assert (r["absent_sessions"], r["absence_rate"], r["score_attendance"], r["risk_level"]) == (2, 50.0, 2, "RED")


def test_too_many_unknown_sessions_only_gives_a_tentative_signal():
    r = rows_by_user(_with_sessions(["A", None, None, "P", "P"]))[102]          # 3/5 rõ = 60% < 80%
    assert (r["score_attendance"], r["risk_level"]) == (1, "YELLOW")
    r = rows_by_user(_with_sessions(["P", None, None, "P", "P"]))[102]          # không có buổi A: không chấm
    assert r["score_attendance"] is None


# ----------------------------------------------------------------------------- luật v2: danh mục bài
def test_item_is_counted_only_after_24h_grace():
    ds = dataset(submitted_101=(A1_DUE - 3600, None), last_access_101=A1_DUE - DAY)
    ds.as_of = datetime.fromtimestamp(A1_DUE + 3600, TZ)                       # 1 giờ sau hạn bài 1
    ds.day_start = ds.as_of.replace(hour=0, minute=0)
    r = rows_by_user(ds)[102]
    assert (r["total_assignments"], r["missing_assignments_count"]) == (0, 0)
    assert r["assignment_detail"][0]["status"] == "not_due"


def test_item_due_before_enrolment_is_not_assigned():
    ds = dataset()
    ds.enrolments = ds.enrolments.assign(enrol_start=[None, A1_DUE + DAY])     # SV 102 ghi danh sau hạn bài 1
    r = rows_by_user(ds)[102]
    assert (r["total_assignments"], r["missing_assignments_count"]) == (0, 0)
    assert "Bài tập 1" not in [a["name"] for a in r["assignment_detail"] if a["status"] == "missing"]


# ----------------------------------------------------------------------------- luật v2: C2 có điều kiện lớp
def _class_dataset(n_students: int, quiet_days: int = 10):
    """Lớp n SV đều vào Moodle (6 ngày / 14 ngày, cả 2 tuần); SV cuối cùng chỉ hoạt động 1 ngày, cách AS_OF quiet_days."""
    ds = dataset()
    users = list(range(101, 101 + n_students))
    as_ts, today = int(AS_OF.timestamp()), AS_OF.date()
    ds.enrolments = pd.DataFrame([dict(course_id=10, user_id=u, student_code=str(u), lastname="SV", firstname=str(u),
                                       email=None) for u in users])
    last = {u: as_ts - DAY for u in users} | {users[-1]: as_ts - quiet_days * DAY}
    ds.interaction = pd.DataFrame({
        "course_id": 10, "user_id": users, "last_access_ts": pd.Series([last[u] for u in users], dtype=object),
        "total_access_count": 30, "access_count_7d": 10, "access_count_14d": 20, "active_actions": 2,
        "term_access_count": 30, "access_count_day": 0, "views_day": 0, "actions_day": 0})
    ds.activity_days = pd.DataFrame(
        [dict(course_id=10, user_id=u, active_date=today - timedelta(days=k)) for u in users[:-1] for k in (1, 3, 5, 8, 10, 12)]
        + [dict(course_id=10, user_id=users[-1], active_date=today - timedelta(days=quiet_days))])
    ds.attendance = ds.attendance.iloc[0:0]
    ds.assignments = ds.assignments.iloc[0:0]
    ds.completion = ds.completion.iloc[0:0]
    ds.weekly_activity = ds.weekly_activity.iloc[0:0]
    return ds, users


def test_inactivity_is_scored_when_class_uses_moodle_regularly():
    ds, users = _class_dataset(12)
    rows = rows_by_user(ds)
    quiet, busy = rows[users[-1]], rows[users[0]]
    assert (busy["score_inactivity"], busy["risk_inputs"]["active_days_14d"]) == (0, 6)
    assert busy["risk_inputs"]["class_median_days"] == 6.0
    assert (quiet["score_inactivity"], quiet["risk_level"]) == (1, "YELLOW")
    assert quiet["risk_reasons"] == ["10 ngày chưa truy cập"]
    # C2 không bao giờ tự làm Đỏ, kể cả khi quá 14 ngày
    ds, users = _class_dataset(12, quiet_days=13)
    rows = rows_by_user(ds)
    assert (rows[users[-1]]["score_inactivity"], rows[users[-1]]["risk_level"]) == (1, "YELLOW")


def test_inactivity_is_not_scored_in_small_class():
    ds, users = _class_dataset(10)
    quiet = rows_by_user(ds)[users[-1]]
    assert quiet["score_inactivity"] is None
    assert quiet["risk_inputs"]["c2_note"] == "Lớp chưa dùng Moodle đều"
    assert quiet["risk_level"] == "GRAY"                      # không điểm danh, không bài: chưa đủ dữ liệu


@pytest.mark.parametrize("course_start_days_ago, note", [(20, None), (10, "Chưa quan sát đủ 14 ngày")])
def test_inactivity_needs_14_days_of_observation(course_start_days_ago, note):
    ds, users = _class_dataset(12)
    ds.courses = ds.courses.assign(startdate=int(AS_OF.timestamp()) - course_start_days_ago * DAY)
    quiet = rows_by_user(ds)[users[-1]]
    assert quiet["risk_inputs"]["c2_note"] == note
    assert (quiet["score_inactivity"] is None) is (note is not None)
