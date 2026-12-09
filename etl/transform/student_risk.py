"""
Transform: chỉ số từng cặp (môn, sinh viên) + chấm điểm rủi ro -> dòng fact_student_risk_summary.
Thuần pandas/Python, không truy cập CSDL.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import datetime

import pandas as pd

from common.person_name import full_name
from etl.config import (C2_MIN_CLASS, C2_MIN_MEDIAN_DAYS, C2_WEEK_ACTIVE_SHARE, C2_WINDOW_DAYS,
                        ITEM_GRACE_SECONDS, ITEM_GROUP_REP_MAX_RATE, ITEM_MIN_PEERS, ITEM_MIN_RATE, ITEM_STALE_DAYS,
                        ITEM_STRONG_RATE, MIN_ATTENDANCE_DAYS, RISK_THRESHOLDS, TZ)
from etl.extract.course_data import CourseDataset
from etl.rules import default_params
from etl.transform.risk_rules import score_student
from etl.transform.semester import academic_term

DAY_SECONDS = 86_400
WEEK_SECONDS = 7 * DAY_SECONDS
ATTENDED_ACRONYMS = ("P", "L", "E")     # không vắng: có mặt, trễ, vắng có phép (tỷ lệ chuyên cần của môn)
PRESENT_ACRONYMS = ("P", "L")           # có mặt thật
EXCUSED_ACRONYM = "E"                   # vắng có phép: không tính vào mẫu số khi chấm C1
ABSENT_ACRONYM = "A"                    # vắng không phép. Buổi không có bản ghi / mã lạ = "không rõ", KHÔNG coi là vắng
GRADEBOOK_SCALE = 100                   # chuyên cần từ sổ điểm quy về thang 100 (= phần trăm)
KEYS = ["course_id", "user_id"]
COUNT_COLUMNS = ["total_sessions", "attended_sessions", "absent_sessions", "excused_sessions", "unknown_sessions",
                 "total_assignments", "submitted_assignments", "late_submissions", "strong_total", "strong_missing",
                 "strong_missing_dates", "strong_trailing_missing_dates", "tracked_activities", "completed_activities"]
# Tầng của bài trong danh mục (luật v2)
STRONG, WEAK, EXCLUDED, NOT_ASSIGNED = "STRONG", "WEAK", "EXCLUDED", "NOT_ASSIGNED"

RISK_KEYS = ("course_id", "user_id", "snapshot_date")
RISK_JSON_COLUMNS = ("risk_reasons", "weekly_activity", "assignment_detail", "attendance_detail", "risk_inputs")
# Đầu vào của luật lưu kèm snapshot (cột risk_inputs) để màn hình "Thiết lập cảnh báo" chấm lại đúng như ETL
RISK_INPUT_KEYS = ("excused_sessions", "unknown_sessions", "active_days_14d", "class_median_days", "c2_applicable",
                   "c2_note", "inactive_all_courses", "strong_total", "strong_missing", "strong_missing_dates",
                   "strong_trailing_missing_dates", "max_consecutive_missing_strong", "log_start")
DEFAULT_RULE = (1, None)      # (rule_set_id, params) – None = luật mặc định theo etl/config.py
RISK_COLUMNS = (
    "snapshot_date", "course_id", "user_id", "faculty_id", "faculty_name", "course_shortname", "course_fullname",
    "academic_year", "semester", "teacher_ids", "student_code", "student_name", "email",
    "total_access_count", "access_count_7d", "access_count_14d", "active_actions", "last_access_time",
    "days_since_last_access", "total_sessions", "attended_sessions", "absent_sessions", "absence_rate",
    "attendance_status", "total_assignments", "submitted_assignments", "missing_assignments_count",
    "late_submissions", "completion_rate", "score_attendance", "score_inactivity", "score_assignment",
    "risk_score", "risk_level", "risk_reasons", "weekly_activity", "assignment_detail", "class_avg_access",
    "rule_set_id", "max_consecutive_missing", "attendance_detail", "attendance_source", "attendance_days", "etl_run_id",
    "risk_inputs",
)


def percent(part: float, whole: float) -> float | None:
    """Tỷ lệ %, làm tròn 2 chữ số. Mẫu số 0 = chưa có dữ liệu -> None (lưu NULL, không phải 0% – migration V007)."""
    return round(100 * part / whole, 2) if whole else None


def _absence_rate(m) -> float | None:
    """
    Tỷ lệ vắng hiển thị = đúng tỷ lệ luật v2 dùng: buổi vắng (A) / buổi biết rõ trạng thái (bỏ buổi có phép E và buổi
    không có bản ghi). Sổ điểm: 100 − điểm chuyên cần. Có buổi nhưng chưa buổi nào rõ trạng thái -> 0% (chưa ghi
    nhận buổi vắng nào; ràng buộc CSDL: NULL chỉ khi không có buổi).
    """
    total = int(m.total_sessions)
    if not total:
        return None
    known = total - int(m.excused_sessions) - int(m.unknown_sessions)
    return percent(m.absent_sessions, known) if known > 0 else 0.0


def _present_percent(points: float, max_points: float) -> int:
    """Tỷ lệ có mặt theo sổ điểm, làm tròn half-up về số nguyên 0–100."""
    ratio = min(max(points / max_points, 0.0), 1.0) if max_points > 0 else 0.0
    return int(math.floor(ratio * GRADEBOOK_SCALE + 0.5))


def gradebook_attendance(ds: CourseDataset) -> pd.DataFrame:
    """(môn, SV) có điểm chuyên cần trong sổ điểm -> total/attended/absent theo thang 100 (gộp mọi mục điểm danh)."""
    grades = ds.attendance_grades
    columns = KEYS + ["total_sessions", "attended_sessions", "absent_sessions"]
    if grades.empty:
        return pd.DataFrame(columns=columns)
    total = grades.groupby(KEYS, as_index=False)[["points", "max_points"]].sum()
    present = [_present_percent(p, m) for p, m in zip(total["points"], total["max_points"])]
    return total[KEYS].assign(total_sessions=GRADEBOOK_SCALE, attended_sessions=present,
                              absent_sessions=[GRADEBOOK_SCALE - x for x in present])[columns]


def _local_date(epoch) -> "datetime.date":
    return datetime.fromtimestamp(int(epoch), TZ).date()


def item_catalog(ds: CourseDataset) -> pd.DataFrame:
    """
    Danh mục bài của từng lớp-môn (luật v2, tính lại mỗi lần chạy) – mỗi dòng là một cặp (bài, SV) kèm:
      counted_due : đã qua hạn + 24 giờ ân hạn (ITEM_GRACE_SECONDS) tại AS_OF
      peers, rate : số SV đã tới hạn và được giao bài; tỷ lệ trong số đó đã nộp
      tier        : STRONG  – >= 60% lớp nộp, >= 10 SV, hạn không chỉ là "hạn chấm bài" -> được dẫn tới Đỏ
                    WEAK    – còn lại (30–60% nộp, chỉ có hạn chấm, lớp nhỏ)              -> chỉ dẫn tới Vàng
                    EXCLUDED – hạn cũ (sớm hơn ngày bắt đầu môn > 7 ngày, do sao chép môn), bài nhóm một người nộp hộ
                               (tên có "nhóm", nộp cá nhân, < 70% lớp nộp), hoặc < 30% lớp nộp (tài liệu, bài tùy chọn)
                    NOT_ASSIGNED – SV ghi danh sau hạn của bài
                    None    – bài chưa tới hạn với ai
    Giữ quy tắc cũ: bài ĐÃ TỚI HẠN mà cả lớp không ai nộp thì bỏ hẳn (giáo trình, bài giảng đăng bằng hoạt động "Bài tập").
    """
    asg = ds.assignments
    columns = ["kind", "due_source", "teamsubmission", "enrol_start", "counted_due", "peers", "rate", "tier"]
    if asg.empty:
        return asg.assign(**{c: pd.Series(dtype=object) for c in columns})
    as_of = ds.as_of_ts
    due = asg["duedate"] < as_of
    submitted = asg["submitted_ts"].notna()
    anyone = asg.assign(sub=submitted).groupby(["course_id", "assign_id"])["sub"].transform("any")
    asg = asg[~due | anyone].copy()
    if asg.empty:
        return asg.assign(**{c: pd.Series(dtype=object) for c in columns})
    for column, default in (("kind", "assign"), ("due_source", "duedate"), ("teamsubmission", 0)):
        if column not in asg.columns:
            asg[column] = default
    enrol = ds.enrolments
    if "enrol_start" in enrol.columns:
        starts = {(int(c), int(u)): v for c, u, v in zip(enrol["course_id"], enrol["user_id"], enrol["enrol_start"])
                  if not pd.isna(v)}
        asg["enrol_start"] = [starts.get((int(c), int(u))) for c, u in zip(asg["course_id"], asg["user_id"])]
    else:
        asg["enrol_start"] = None
    course_start = {int(c.course_id): int(c.startdate) for c in ds.courses.itertuples(index=False)}

    duedate = asg["duedate"].astype("int64")
    enrol_start = pd.to_numeric(asg["enrol_start"], errors="coerce")
    sub = asg["submitted_ts"].notna()
    asg["counted_due"] = (duedate + ITEM_GRACE_SECONDS) <= as_of
    before_enrol = enrol_start.notna() & (duedate < enrol_start)
    eligible = asg["counted_due"] & ~before_enrol
    stats = (asg.assign(eligible=eligible, done=eligible & sub)
             .groupby(["course_id", "assign_id"])[["eligible", "done"]].sum())
    stats["rate"] = stats["done"] / stats["eligible"].where(stats["eligible"] > 0)
    asg = asg.join(stats[["eligible", "rate"]].rename(columns={"eligible": "peers"}), on=["course_id", "assign_id"])

    starts_ts = asg["course_id"].map(course_start).astype("int64")
    stale = duedate < starts_ts - ITEM_STALE_DAYS * DAY_SECONDS
    rate = asg["rate"]
    group_rep = (asg["assign_name"].astype(str).str.casefold().str.contains("nhóm")
                 & (asg["teamsubmission"].fillna(0).astype(int) == 0) & (rate < ITEM_GROUP_REP_MAX_RATE))
    low = rate < ITEM_MIN_RATE
    strong = (rate >= ITEM_STRONG_RATE) & (asg["peers"] >= ITEM_MIN_PEERS) & (asg["due_source"] != "gradingduedate")
    tier = pd.Series(None, index=asg.index, dtype=object)
    tier[rate.notna()] = WEAK
    tier[strong] = STRONG
    tier[group_rep | low] = EXCLUDED
    tier[stale] = EXCLUDED
    tier[before_enrol] = NOT_ASSIGNED
    asg["tier"] = tier
    return asg


def effective_assignments(ds: CourseDataset) -> pd.DataFrame:
    """
    Các cặp (bài, SV) ĐƯỢC TÍNH ở C3 và tỷ lệ nộp bài của môn: bỏ bài bị loại và bài có hạn trước ngày SV ghi danh.
    Cột counted_due cho biết bài đã qua hạn + 24 giờ (được đưa vào mẫu số); tier = STRONG / WEAK / None (chưa tới hạn).
    """
    cat = item_catalog(ds)
    if cat.empty:
        return cat
    return cat[~cat["tier"].isin([EXCLUDED, NOT_ASSIGNED])]


def _trailing_missing_dates(group: pd.DataFrame) -> int:
    """Số ngày hạn GẦN NHẤT liên tiếp mà mọi bài mạnh của ngày đó đều thiếu."""
    done_by_date = group.groupby("due_date")["sub"].any().sort_index(ascending=False)
    n = 0
    for done in done_by_date:
        if done:
            break
        n += 1
    return n


def _assignment_metrics(ds: CourseDataset) -> pd.DataFrame:
    asg = effective_assignments(ds)
    columns = KEYS + ["total_assignments", "submitted_assignments", "late_submissions", "strong_total", "strong_missing",
                      "strong_missing_dates", "strong_trailing_missing_dates"]
    if asg.empty:
        return pd.DataFrame(columns=columns)
    asg = asg[asg["counted_due"].astype(bool)].copy()
    if asg.empty:
        return pd.DataFrame(columns=columns)
    asg["sub"] = asg["submitted_ts"].notna()
    asg["late"] = asg["sub"] & (pd.to_numeric(asg["submitted_ts"], errors="coerce") > asg["duedate"])
    asg["strong"] = asg["tier"] == STRONG
    asg["strong_miss"] = asg["strong"] & ~asg["sub"]
    asg["due_date"] = [_local_date(d) for d in asg["duedate"]]
    out = (asg.groupby(KEYS, as_index=False)
           .agg(total_assignments=("sub", "size"), submitted_assignments=("sub", "sum"), late_submissions=("late", "sum"),
                strong_total=("strong", "sum"), strong_missing=("strong_miss", "sum")))
    strong = asg[asg["strong"]]
    if strong.empty:
        out["strong_missing_dates"] = 0
        out["strong_trailing_missing_dates"] = 0
        return out[columns]
    dates = strong[strong["strong_miss"]].groupby(KEYS)["due_date"].nunique().rename("strong_missing_dates")
    trailing = strong.groupby(KEYS)[["due_date", "sub"]].apply(_trailing_missing_dates).rename(
        "strong_trailing_missing_dates")
    out = out.join(dates, on=KEYS).join(trailing, on=KEYS)
    return out[columns]


def _activity_metrics(ds: CourseDataset, metrics: pd.DataFrame) -> pd.DataFrame:
    """
    C2 (luật v2): số ngày hoạt động 14 ngày, điều kiện lớp, cửa sổ quan sát của từng SV, cờ "không hoạt động ở mọi môn".
    Trả về theo thứ tự dòng của metrics: active_days_14d, class_median_days, c2_applicable, c2_note,
    inactive_all_courses, days_since.
    """
    as_of_date = ds.as_of.date()
    w2_start = as_of_date - pd.Timedelta(days=6)
    w1_start = as_of_date - pd.Timedelta(days=C2_WINDOW_DAYS - 1)
    days = ds.activity_days
    if days.empty:
        per = pd.DataFrame(columns=KEYS + ["active_days_14d", "w1", "w2"])
    else:
        d = days.assign(active_date=pd.to_datetime(days["active_date"]).dt.date)
        d = d[(d["active_date"] >= w1_start) & (d["active_date"] <= as_of_date)]
        per = (d.assign(w1=d["active_date"] < w2_start, w2=d["active_date"] >= w2_start)
               .groupby(KEYS, as_index=False).agg(active_days_14d=("active_date", "nunique"), w1=("w1", "any"),
                                                   w2=("w2", "any")))
    m = metrics[KEYS + ["last_access_ts"]].merge(per, on=KEYS, how="left")
    m["active_days_14d"] = pd.to_numeric(m["active_days_14d"], errors="coerce").fillna(0).astype(int)
    m["w1"] = m["w1"].eq(True)
    m["w2"] = m["w2"].eq(True)
    cls = m.groupby("course_id").agg(n=("user_id", "size"), p1=("w1", "mean"), p2=("w2", "mean"),
                                     med=("active_days_14d", "median"))
    cls["guard"] = ((cls["n"] >= C2_MIN_CLASS) & (cls["p1"] >= C2_WEEK_ACTIVE_SHARE)
                    & (cls["p2"] >= C2_WEEK_ACTIVE_SHARE) & (cls["med"] >= C2_MIN_MEDIAN_DAYS))
    m = m.join(cls[["med", "guard", "n"]], on="course_id")

    # Cửa sổ quan sát: muộn nhất trong (ngày bắt đầu môn, ngày ghi danh, ngày đầu nhật ký) cách AS_OF >= 14 ngày
    course_start = {int(c.course_id): _local_date(c.startdate) for c in ds.courses.itertuples(index=False)}
    enrol_start = {}
    if "enrol_start" in ds.enrolments.columns:
        enrol_start = {(int(c), int(u)): _local_date(v) for c, u, v in
                       zip(ds.enrolments["course_id"], ds.enrolments["user_id"], ds.enrolments["enrol_start"])
                       if not pd.isna(v)}
    log_start = _local_date(ds.log_start_ts) if getattr(ds, "log_start_ts", None) else None
    latest_ok = as_of_date - pd.Timedelta(days=C2_WINDOW_DAYS)
    observed = []
    for c, u in zip(m["course_id"], m["user_id"]):
        marks = [course_start[int(c)], enrol_start.get((int(c), int(u))), log_start]
        observed.append(max(x for x in marks if x is not None) <= latest_ok)
    m["observed"] = observed
    m["c2_applicable"] = m["guard"].astype(bool) & m["observed"]
    m["c2_note"] = [None if ok else ("Lớp chưa dùng Moodle đều" if not g else "Chưa quan sát đủ 14 ngày")
                    for ok, g in zip(m["c2_applicable"], m["guard"].astype(bool))]
    m["days_since"] = [None if pd.isna(t) else (as_of_date - _local_date(t)).days for t in m["last_access_ts"]]

    # Không hoạt động ở MỌI môn (>= 2 môn), và ít nhất một môn của SV là lớp dùng Moodle đều
    inactive = [pd.isna(d) or d > RISK_THRESHOLDS["inactive_red_days"] for d in m["days_since"]]
    by_user = m.assign(inactive=inactive).groupby("user_id").agg(courses=("course_id", "size"),
                                                                    all_inactive=("inactive", "all"),
                                                                    any_guard=("guard", "any"))
    flagged = set(by_user.index[(by_user["courses"] >= 2) & by_user["all_inactive"] & by_user["any_guard"]])
    m["inactive_all_courses"] = m["user_id"].isin(flagged)
    m["class_median_days"] = m["med"].astype(float)
    return m[["active_days_14d", "class_median_days", "c2_applicable", "c2_note", "inactive_all_courses", "days_since"]]


def student_metrics(ds: CourseDataset) -> pd.DataFrame:
    """Một dòng cho mỗi SV đang ghi danh, đủ chỉ số của 3 tiêu chí và tỷ lệ hoàn thành."""
    base = ds.enrolments[KEYS].merge(ds.interaction, on=KEYS, how="left", validate="one_to_one")

    att = ds.attendance
    acronym = att["acronym"]
    attendance = (att.assign(attended=acronym.isin(ATTENDED_ACRONYMS), absent=acronym == ABSENT_ACRONYM,
                             excused=acronym == EXCUSED_ACRONYM,
                             unknown=~acronym.isin(PRESENT_ACRONYMS + (EXCUSED_ACRONYM, ABSENT_ACRONYM)))
                  .groupby(KEYS, as_index=False)
                  .agg(total_sessions=("session_id", "count"), attended_sessions=("attended", "sum"),
                       absent_sessions=("absent", "sum"), excused_sessions=("excused", "sum"),
                       unknown_sessions=("unknown", "sum")))
    attendance["attendance_source"] = "SESSIONS"
    from_grades = gradebook_attendance(ds)
    if not from_grades.empty:                       # chỉ dùng cho SV không có dữ liệu theo buổi
        seen = set(zip(attendance["course_id"], attendance["user_id"]))
        keep = [key not in seen for key in zip(from_grades["course_id"], from_grades["user_id"])]
        attendance = pd.concat([attendance, from_grades[keep].assign(attendance_source="GRADEBOOK", excused_sessions=0,
                                                                     unknown_sessions=0)], ignore_index=True)
        counts = ["total_sessions", "attended_sessions", "absent_sessions", "excused_sessions", "unknown_sessions"]
        attendance[counts] = attendance[counts].astype("int64")

    assignments = _assignment_metrics(ds)
    completion = ds.completion.groupby(KEYS, as_index=False)[["tracked_activities", "completed_activities"]].sum()

    metrics = (base.merge(attendance, on=KEYS, how="left")
               .merge(assignments, on=KEYS, how="left")
               .merge(completion, on=KEYS, how="left"))
    metrics[COUNT_COLUMNS] = metrics[COUNT_COLUMNS].apply(pd.to_numeric, errors="coerce").fillna(0).astype("int64")
    metrics["attendance_source"] = metrics["attendance_source"].fillna("SESSIONS")
    # Số ngày môn có điểm danh; chuyên cần theo sổ điểm của môn điểm danh dưới MIN_ATTENDANCE_DAYS ngày: C1 không
    # áp dụng (đặt số buổi = 0 như môn không có điểm danh), vẫn ghi nguồn GRADEBOOK và số ngày để giao diện giải thích
    days = dict(zip(ds.attendance_days["course_id"].astype(int), ds.attendance_days["attendance_days"].astype(int)))
    metrics["attendance_days"] = [days.get(int(c), 0) for c in metrics["course_id"]]
    few = (metrics["attendance_source"] == "GRADEBOOK") & (metrics["attendance_days"] < MIN_ATTENDANCE_DAYS)
    metrics.loc[few, ["total_sessions", "attended_sessions", "absent_sessions"]] = 0
    metrics["missing_assignments_count"] = metrics["total_assignments"] - metrics["submitted_assignments"]
    if metrics.empty:
        for column in ("active_days_14d", "class_median_days", "c2_applicable", "c2_note", "inactive_all_courses",
                       "days_since"):
            metrics[column] = pd.Series(dtype=object)
        return metrics
    activity = _activity_metrics(ds, metrics)
    return pd.concat([metrics.reset_index(drop=True), activity.reset_index(drop=True)], axis=1)


def _course_weeks(course, as_of_ts: int) -> int:
    """Số tuần hiển thị trên biểu đồ hoạt động: từ tuần 1 tới tuần hiện tại (không vượt quá độ dài môn)."""
    current = max(1, (as_of_ts - int(course.startdate)) // WEEK_SECONDS + 1)
    if course.enddate and course.enddate > course.startdate:
        return int(min(current, math.ceil((course.enddate - course.startdate) / WEEK_SECONDS)))
    return int(current)


def _iso_local(epoch) -> str | None:
    if pd.isna(epoch):
        return None
    return datetime.fromtimestamp(int(epoch), TZ).isoformat()


def attendance_detail_by_student(ds: CourseDataset) -> dict[tuple[int, int], list[dict]]:
    """(môn, SV) -> [{attendance_id, name, sessions, absent}] theo từng hoạt động điểm danh (luật “vắng n buổi …”)."""
    out: dict[tuple[int, int], list[dict]] = defaultdict(list)
    for g in ds.attendance_grades.itertuples(index=False):      # sổ điểm: mỗi mục điểm danh một dòng, thang 100
        present = _present_percent(float(g.points), float(g.max_points))
        out[(int(g.course_id), int(g.user_id))].append(dict(
            attendance_id=int(g.attendance_id), name=str(g.attendance_name), sessions=GRADEBOOK_SCALE,
            absent=GRADEBOOK_SCALE - present, source="GRADEBOOK"))
    att = ds.attendance
    if att.empty:
        return out
    if "attendance_id" not in att.columns:          # dữ liệu cũ/kiểm thử: một hoạt động điểm danh mỗi môn
        att = att.assign(attendance_id=0, attendance_name="Điểm danh")
    grouped = (att.assign(absent=att["acronym"] == ABSENT_ACRONYM)
               .groupby(KEYS + ["attendance_id", "attendance_name"], as_index=False)
               .agg(sessions=("session_id", "count"), absent=("absent", "sum"))
               .sort_values(KEYS + ["attendance_id"]))
    for key in set(zip(grouped["course_id"].astype(int), grouped["user_id"].astype(int))):
        out.pop(key, None)                          # SV có dữ liệu theo buổi: bỏ chi tiết lấy từ sổ điểm
    for g in grouped.itertuples(index=False):
        out[(int(g.course_id), int(g.user_id))].append(dict(
            attendance_id=int(g.attendance_id), name=str(g.attendance_name), sessions=int(g.sessions),
            absent=int(g.absent)))
    return out


def max_consecutive_missing(details: list[dict]) -> int:
    """Số bài đã tới hạn bị thiếu liên tiếp dài nhất, xếp theo hạn nộp (assignment_detail đã xếp sẵn)."""
    best = run = 0
    for a in sorted(details, key=lambda x: (x["duedate"] or "", x["assign_id"])):
        if a["status"] == "missing":
            run += 1
            best = max(best, run)
        elif a["status"] == "submitted":
            run = 0
    return best


def build_risk_rows(ds: CourseDataset, metrics: pd.DataFrame, run_id: int,
                    rules: dict[int, tuple[int, dict]] | None = None,
                    default_rule: tuple[int, dict | None] = DEFAULT_RULE) -> list[dict]:
    """
    rules: course_id -> (rule_set_id, params) của môn có luật riêng; môn khác dùng default_rule (luật trường).
    params theo etl/rules.py: thresholds, weights, level_rules, extra_rules.
    """
    if metrics.empty:
        return []
    rules = rules or {}
    default_id, default_p = default_rule
    default_p = default_p or default_params()
    attendance_detail = attendance_detail_by_student(ds)
    as_of_ts, snapshot_date = ds.as_of_ts, ds.as_of.date()
    courses = {int(c.course_id): c for c in ds.courses.itertuples(index=False)}
    terms = {cid: academic_term(int(c.startdate)) for cid, c in courses.items()}
    people = {(int(p.course_id), int(p.user_id)): p for p in ds.enrolments.itertuples(index=False)}

    weekly: dict[tuple, dict[int, tuple[int, int]]] = defaultdict(dict)
    for w in ds.weekly_activity.itertuples(index=False):
        weekly[(int(w.course_id), int(w.user_id))][int(w.week)] = (int(w.views), int(w.actions))

    sessions_by_week: dict[tuple, dict[int, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    for a in ds.attendance.itertuples(index=False):
        week = (int(a.sessdate) - int(courses[int(a.course_id)].startdate)) // WEEK_SECONDS + 1
        cell = sessions_by_week[(int(a.course_id), int(a.user_id))][week]
        cell[0] += 1
        cell[1] += int(a.acronym in ATTENDED_ACRONYMS)

    # Chi tiết bài của từng SV: chỉ bài ĐƯỢC TÍNH (bỏ bài bị loại / có hạn trước ngày ghi danh). "missing" chỉ khi đã
    # qua hạn + 24 giờ; tier = STRONG (phần lớn lớp đã nộp, được dẫn tới Đỏ) / WEAK (chỉ dẫn tới Vàng) / None (chưa tính)
    assignments: dict[tuple, list[dict]] = defaultdict(list)
    for a in effective_assignments(ds).itertuples(index=False):
        is_submitted = not pd.isna(a.submitted_ts)
        counted = bool(a.counted_due)
        status = "submitted" if is_submitted else ("missing" if counted else "not_due")
        assignments[(int(a.course_id), int(a.user_id))].append(dict(
            assign_id=int(a.assign_id), name=a.assign_name, kind=getattr(a, "kind", "assign"),
            duedate=_iso_local(a.duedate), status=status,
            submitted_at=_iso_local(a.submitted_ts), late=bool(is_submitted and a.submitted_ts > a.duedate),
            tier=a.tier if counted else None))

    class_avg_access = metrics.groupby("course_id")["total_access_count"].mean().to_dict()

    log_start = (datetime.fromtimestamp(ds.log_start_ts, TZ).strftime("%d/%m/%Y")
                 if getattr(ds, "log_start_ts", None) else None)
    rows = []
    for m in metrics.itertuples(index=False):
        key = (int(m.course_id), int(m.user_id))
        course, person = courses[key[0]], people[key]
        academic_year, semester = terms[key[0]]

        if pd.isna(m.last_access_ts):
            last_access, days_since = None, None
        else:
            last_access = datetime.fromtimestamp(int(m.last_access_ts), TZ)
            days_since = (snapshot_date - last_access.date()).days

        rule_set_id, params = rules.get(key[0], (default_id, default_p))
        details = assignments.get(key, [])
        consecutive = max_consecutive_missing(details)
        att_detail = attendance_detail.get(key, [])
        inputs = dict(
            excused_sessions=int(m.excused_sessions), unknown_sessions=int(m.unknown_sessions),
            active_days_14d=int(m.active_days_14d), class_median_days=float(m.class_median_days),
            c2_applicable=bool(m.c2_applicable), c2_note=m.c2_note, inactive_all_courses=bool(m.inactive_all_courses),
            strong_total=int(m.strong_total), strong_missing=int(m.strong_missing),
            strong_missing_dates=int(m.strong_missing_dates),
            strong_trailing_missing_dates=int(m.strong_trailing_missing_dates),
            max_consecutive_missing_strong=max_consecutive_missing([d for d in details if d.get("tier") == STRONG]),
            log_start=log_start)
        result = score_student(dict(
            total_sessions=m.total_sessions, absent_sessions=m.absent_sessions,
            days_since_last_access=days_since, access_count_14d=m.access_count_14d,
            total_assignments=m.total_assignments, missing_assignments_count=m.missing_assignments_count,
            max_consecutive_missing=consecutive, attendance_detail=att_detail,
            attendance_source=m.attendance_source, attendance_days=int(m.attendance_days), **inputs,
        ), inputs["class_median_days"], thresholds=params["thresholds"], weights=params["weights"],
            level_rules=params["level_rules"], extra_rules=params.get("extra_rules", ()))

        attendance_weeks = sessions_by_week.get(key, {})
        weekly_activity = []
        for week in range(1, _course_weeks(course, as_of_ts) + 1):
            views, actions = weekly.get(key, {}).get(week, (0, 0))
            held, present = attendance_weeks.get(week, (0, 0))
            # Tuần kết thúc trước dòng log đầu tiên (môn mở trước khi có nhật ký): "chưa có nhật ký", không phải 0 lượt
            week_end = int(course.startdate) + week * WEEK_SECONDS
            no_log = bool(ds.log_start_ts) and week_end <= int(ds.log_start_ts)
            weekly_activity.append(dict(week=week, views=views, actions=actions, sessions=held, present=present,
                                        attended=(present == held) if held else None, no_log=no_log))

        rows.append(dict(
            snapshot_date=snapshot_date, course_id=key[0], user_id=key[1],
            faculty_id=int(course.faculty_id), faculty_name=course.faculty_name,
            course_shortname=course.course_shortname, course_fullname=course.course_fullname,
            academic_year=academic_year, semester=semester, teacher_ids=[int(t) for t in course.teacher_ids],
            student_code=person.student_code, student_name=full_name(person.lastname, person.firstname, key[1]),
            email=person.email,
            total_access_count=int(m.total_access_count), access_count_7d=int(m.access_count_7d),
            access_count_14d=int(m.access_count_14d), active_actions=int(m.active_actions),
            last_access_time=last_access, days_since_last_access=days_since,
            total_sessions=int(m.total_sessions), attended_sessions=int(m.attended_sessions),
            absent_sessions=int(m.absent_sessions), absence_rate=_absence_rate(m),
            attendance_status=result["attendance_status"],
            total_assignments=int(m.total_assignments), submitted_assignments=int(m.submitted_assignments),
            missing_assignments_count=int(m.missing_assignments_count), late_submissions=int(m.late_submissions),
            completion_rate=percent(m.completed_activities, m.tracked_activities),
            score_attendance=result["score_attendance"], score_inactivity=result["score_inactivity"],
            score_assignment=result["score_assignment"], risk_score=result["risk_score"],
            risk_level=result["risk_level"], risk_reasons=result["risk_reasons"],
            weekly_activity=weekly_activity, assignment_detail=details,
            class_avg_access=round(float(class_avg_access[key[0]]), 2),
            rule_set_id=int(rule_set_id), max_consecutive_missing=consecutive, attendance_detail=att_detail,
            attendance_source=m.attendance_source, attendance_days=int(m.attendance_days), etl_run_id=run_id,
            risk_inputs=inputs,
        ))
    return rows
