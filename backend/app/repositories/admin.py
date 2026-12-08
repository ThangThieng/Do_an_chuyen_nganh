"""
Truy vấn cho Admin 1.1 (Khoa → Môn → Sinh viên) và thẻ KPI.

Số liệu một học kỳ lấy DÒNG MỚI NHẤT của từng môn (không muộn hơn hôm nay) trong fact_course_progress_daily,
nên môn đã kết thúc trước hôm nay vẫn có mặt với số liệu chốt cuối cùng.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta

from sqlalchemy import Connection

from backend.app.core.cache import cached
from backend.app.core.db import fetch_all, fetch_one, fetch_value
from backend.app.repositories._sql import USAGE_JOIN, IS_ACTIVE_IN_TERM, like_pattern, offset, order_by, where


def latest_courses_cte(*, faculty_id: int | None = None, course_id: int | None = None,
                       term: bool = True, teacher: bool = False) -> str:
    """CTE `latest`: dòng tiến độ mới nhất (<= :today) của mỗi môn. Tham số bind: :ay :sem :today [:faculty_id] ..."""
    conditions = ["stat_date <= :today"]
    if term:
        conditions += ["academic_year = :ay", "semester = :sem"]
    if faculty_id is not None:
        conditions.append("faculty_id = :faculty_id")
    if course_id is not None:
        conditions.append("course_id = :course_id")
    if teacher:
        conditions.append("teacher_ids @> ARRAY[CAST(:teacher_id AS integer)]")
    return f"""latest AS (
        SELECT DISTINCT ON (course_id) *
        FROM analytics.fact_course_progress_daily
        WHERE {where(conditions)}
        ORDER BY course_id, stat_date DESC)"""


ACTIVE_RATE = "ROUND(100.0 * total_active_students / NULLIF(total_enrolled_students, 0), 2)"

# B9 (đề xuất 4.2, kế hoạch E5.09): "% SV hoạt động trong 14 ngày qua" thay "tỷ lệ tương tác" (đã bão hòa, trung vị theo
# môn 99,1%). Số SV có ít nhất 1 lượt trong 14 ngày (access_count_14d > 0) ở snapshot rủi ro mới nhất (<= :today) của môn
# trong CTE `latest`. Số lượt 14 ngày là số ETL đã tính sẵn cho tiêu chí "không vào môn".
ACTIVE_14D_JOIN = """LEFT JOIN LATERAL (
            SELECT COUNT(*) FILTER (WHERE r.access_count_14d > 0) AS active_14d
            FROM analytics.fact_student_risk_summary r
            WHERE r.course_id = latest.course_id
              AND r.snapshot_date = (SELECT MAX(x.snapshot_date) FROM analytics.fact_student_risk_summary x
                                     WHERE x.course_id = latest.course_id AND x.snapshot_date <= :today)
        ) a14 ON TRUE"""


@cached
def overview_kpis(conn: Connection, academic_year: str, semester: int, faculty_id: int | None,
                  now: datetime) -> dict:
    """now: thời điểm tham chiếu (giờ địa phương, không kèm múi giờ) đã làm tròn tới phút."""
    today = now.date()
    params = {"ay": academic_year, "sem": semester, "today": today, "faculty_id": faculty_id}
    courses = fetch_one(conn, f"""
        WITH {latest_courses_cte(faculty_id=faculty_id)}
        SELECT COUNT(*)                                     AS total_courses,
               COALESCE(SUM(total_enrolled_students), 0)    AS total_enrolled,
               COALESCE(SUM(total_active_students), 0)      AS total_active,
               COALESCE(SUM(red_count), 0)                  AS red_students,
               COALESCE(SUM(yellow_count), 0)               AS yellow_students,
               COALESCE(SUM(green_count), 0)                AS green_students,
               COALESCE(SUM(a14.active_14d), 0)             AS active_14d,
               MAX(stat_date)                               AS stat_date
        FROM latest
        {ACTIVE_14D_JOIN}""", params)

    day_start = datetime.combine(today, datetime.min.time())
    current_hour = now.replace(minute=0, second=0, microsecond=0)
    peak = fetch_one(conn, """
        SELECT stat_hour, total_requests FROM analytics.fact_server_traffic_hourly
        WHERE stat_hour >= :day_start AND stat_hour <= :current_hour
        ORDER BY total_requests DESC, stat_hour
        LIMIT 1""", {"day_start": day_start, "current_hour": current_hour})
    online = fetch_one(conn, """
        SELECT slot_start, online_users, source FROM analytics.etl_online_snapshot
        WHERE slot_start <= :now ORDER BY slot_start DESC LIMIT 1""", {"now": now})
    avg_online = fetch_value(conn, """
        SELECT ROUND(AVG(online_users), 1) FROM analytics.etl_online_snapshot
        WHERE slot_start >= :day_start AND slot_start <= :now""", {"day_start": day_start, "now": now})

    prev = fetch_one(conn, f"""
        WITH {latest_courses_cte(faculty_id=faculty_id)}
        SELECT COALESCE(SUM(total_enrolled_students), 0) AS enrolled, COALESCE(SUM(red_count), 0) AS red
        FROM latest""", {**params, "today": today - timedelta(days=7)})
    unique = unique_students(conn, academic_year, semester, today, faculty_id)

    enrolled = int(courses["total_enrolled"])
    return dict(
        academic_year=academic_year, semester=semester, faculty_id=faculty_id, stat_date=courses["stat_date"],
        total_courses=int(courses["total_courses"]), total_enrolled=enrolled,
        total_active=int(courses["total_active"]),
        total_active_14d=int(courses["active_14d"]),
        active_14d_rate=round(100 * int(courses["active_14d"]) / enrolled, 2) if enrolled else 0.0,
        active_rate=round(100 * int(courses["total_active"]) / enrolled, 2) if enrolled else 0.0,
        red_students=int(courses["red_students"]), yellow_students=int(courses["yellow_students"]),
        green_students=int(courses["green_students"]),
        red_rate=round(100 * int(courses["red_students"]) / enrolled, 2) if enrolled else 0.0,
        peak_requests_today=(dict(hour=peak["stat_hour"].strftime("%H:%M"), stat_hour=peak["stat_hour"],
                                  value=int(peak["total_requests"])) if peak else None),
        avg_online_users_today=float(avg_online) if avg_online is not None else 0.0,
        current_online=int(online["online_users"]) if online else 0,
        current_online_at=online["slot_start"] if online else None,
        current_online_source=online["source"] if online else None,
        unique_students=unique,
        red_rate_prev_week=(round(100 * int(prev["red"]) / int(prev["enrolled"]), 2)
                            if prev and int(prev["enrolled"]) else None),
    )


@cached
def enrollment_by_faculty(conn: Connection, academic_year: str, semester: int, today: date) -> list[dict]:
    rows = fetch_all(conn, f"""
        WITH {latest_courses_cte()}
        SELECT faculty_id, faculty_name,
               COUNT(*)                        AS course_count,
               SUM(total_enrolled_students)    AS enrolled,
               SUM(total_active_students)      AS active,
               SUM(red_count)                  AS red_count,
               SUM(yellow_count)               AS yellow_count,
               SUM(green_count)                AS green_count
        FROM latest
        GROUP BY faculty_id, faculty_name
        ORDER BY enrolled DESC, faculty_name""", {"ay": academic_year, "sem": semester, "today": today})
    for r in rows:
        r["inactive"] = int(r["enrolled"]) - int(r["active"])
        r["active_rate"] = round(100 * int(r["active"]) / int(r["enrolled"]), 2) if r["enrolled"] else 0.0
    return rows


COURSE_SORTS = {
    "active_rate": f"COALESCE({ACTIVE_RATE}, 0)",
    "active_14d_rate": "active_14d_rate",
    "red_rate": "COALESCE(red_count::numeric / NULLIF(total_enrolled_students, 0), 0)",
    "enrolled": "total_enrolled_students",
    "active": "total_active_students",
    "red_count": "red_count",
    "shortname": "course_shortname",
    "fullname": "course_fullname",
}


@cached
def faculty_courses(conn: Connection, faculty_id: int, academic_year: str, semester: int, today: date,
                    sort: str, order: str) -> list[dict]:
    return fetch_all(conn, f"""
        WITH {latest_courses_cte(faculty_id=faculty_id)}
        SELECT course_id, course_shortname AS shortname, course_fullname AS fullname,
               category_id, category_name, stat_date,
               total_enrolled_students AS enrolled,
               total_active_students   AS active,
               total_enrolled_students - total_active_students AS inactive,
               COALESCE({ACTIVE_RATE}, 0) AS active_rate,
               red_count, yellow_count, green_count,
               ROUND(100.0 * red_count / NULLIF(total_enrolled_students, 0), 2)    AS red_rate,
               ROUND(100.0 * yellow_count / NULLIF(total_enrolled_students, 0), 2) AS yellow_rate,
               ROUND(100.0 * green_count / NULLIF(total_enrolled_students, 0), 2)  AS green_rate,
               avg_completion_rate, assignment_submission_rate, attendance_rate,
               rule_scope, rule_label,
               COALESCE(a14.active_14d, 0) AS active_14d,
               ROUND(100.0 * COALESCE(a14.active_14d, 0) / NULLIF(total_enrolled_students, 0), 2) AS active_14d_rate,
               cov.attendance_applicable, cov.attendance_days, cov.attendance_from_gradebook, cov.assignment_applicable,
               u.attendance_items, u.attendance_graded
        FROM latest
        LEFT JOIN {RULE_OF_ROW} USING (rule_set_id)
        {ACTIVE_14D_JOIN}
        -- Độ phủ tiêu chí của môn ở snapshot rủi ro mới nhất (đề xuất H9, kế hoạch E4.09)
        LEFT JOIN LATERAL (
            SELECT COALESCE(BOOL_OR(r.total_sessions > 0), FALSE)              AS attendance_applicable,
                   MAX(r.attendance_days)                                      AS attendance_days,
                   COALESCE(BOOL_OR(r.attendance_source = 'GRADEBOOK'), FALSE) AS attendance_from_gradebook,
                   COALESCE(BOOL_OR(r.total_assignments > 0), FALSE)           AS assignment_applicable
            FROM analytics.fact_student_risk_summary r
            WHERE r.course_id = latest.course_id
              AND r.snapshot_date = (SELECT MAX(x.snapshot_date) FROM analytics.fact_student_risk_summary x
                                     WHERE x.course_id = latest.course_id AND x.snapshot_date <= :today)
        ) cov ON TRUE
        {USAGE_JOIN.format(course="latest.course_id", day=":today")}
        ORDER BY {order_by(sort, order, COURSE_SORTS, "course_shortname, course_id")}""",
        {"ay": academic_year, "sem": semester, "today": today, "faculty_id": faculty_id})


def latest_risk_snapshot_date(conn: Connection, course_id: int, today: date) -> date | None:
    return fetch_value(conn, """
        SELECT MAX(snapshot_date) FROM analytics.fact_student_risk_summary
        WHERE course_id = :course_id AND snapshot_date <= :today""", {"course_id": course_id, "today": today})


def course_header(conn: Connection, course_id: int, today: date) -> dict | None:
    return fetch_one(conn, """
        SELECT course_id, course_shortname AS shortname, course_fullname AS fullname, faculty_id, faculty_name,
               category_id, category_name, academic_year, semester, teacher_ids, stat_date,
               total_enrolled_students AS enrolled, total_active_students AS active
        FROM analytics.fact_course_progress_daily
        WHERE course_id = :course_id AND stat_date <= :today
        ORDER BY stat_date DESC LIMIT 1""", {"course_id": course_id, "today": today})


def course_students(conn: Connection, course_id: int, snapshot_date: date, *, status: str | None,
                    search: str | None, page: int, page_size: int) -> tuple[list[dict], int]:
    """Cấp drill-down cuối của Admin 1.1: danh sách SV của môn, lọc SV có/không tương tác."""
    conditions = ["course_id = :course_id", "snapshot_date = :snapshot_date"]
    params: dict = {"course_id": course_id, "snapshot_date": snapshot_date}
    if status == "active":
        conditions.append(IS_ACTIVE_IN_TERM)
    elif status == "inactive":
        conditions.append(f"NOT {IS_ACTIVE_IN_TERM}")
    if search:
        conditions.append("(student_code ILIKE :q OR student_name ILIKE :q OR email ILIKE :q)")
        params["q"] = like_pattern(search)
    condition = where(conditions)
    total = int(fetch_value(conn, f"SELECT COUNT(*) FROM analytics.fact_student_risk_summary WHERE {condition}", params))
    items = fetch_all(conn, f"""
        SELECT user_id, student_code, student_name, email,
               {IS_ACTIVE_IN_TERM} AS is_active,
               total_access_count, access_count_7d, last_access_time, days_since_last_access,
               risk_level, risk_score
        FROM analytics.fact_student_risk_summary
        WHERE {condition}
        ORDER BY student_code NULLS LAST, user_id
        LIMIT :limit OFFSET :offset""", {**params, "limit": page_size, "offset": offset(page, page_size)})
    return items, total


def active_counts_by_course(conn: Connection, today: date) -> dict[int, int]:
    """Số SV có tương tác theo snapshot rủi ro mới nhất của mỗi môn (dùng để đối chiếu trong kiểm thử)."""
    rows = fetch_all(conn, f"""
        WITH {latest_risk_snapshots_cte(term=False)}
        SELECT f.course_id, COUNT(*) FILTER (WHERE {IS_ACTIVE_IN_TERM}) AS active
        FROM analytics.fact_student_risk_summary f JOIN snap ON snap.course_id = f.course_id AND f.snapshot_date = snap.d
        GROUP BY f.course_id""", {"today": today})
    return {int(r["course_id"]): int(r["active"]) for r in rows}


def latest_risk_snapshots_cte(term: bool = True, faculty: bool = False) -> str:
    """
    CTE "snap(course_id, d)": snapshot rủi ro mới nhất (<= :today) của TỪNG môn.
    Danh sách môn lấy từ fact_course_progress_daily (nhỏ: môn × ngày), ngày mới nhất tra theo chỉ mục
    ix_risk_course_date_level (course_id, snapshot_date DESC) – không quét toàn bảng fact_student_risk_summary
    (dữ liệu 5 khoa: 770 nghìn dòng; GROUP BY trên cả bảng mất 0,7–2 giây).
    """
    conditions = ["stat_date <= :today"]
    if term:
        conditions += ["academic_year = :ay", "semester = :sem"]
    if faculty:
        conditions.append("faculty_id = :faculty_id")
    return f"""snap AS (
            SELECT c.course_id, s.d
            FROM (SELECT DISTINCT course_id FROM analytics.fact_course_progress_daily WHERE {where(conditions)}) c
            CROSS JOIN LATERAL (SELECT MAX(r.snapshot_date) AS d FROM analytics.fact_student_risk_summary r
                                WHERE r.course_id = c.course_id AND r.snapshot_date <= :today) s
            WHERE s.d IS NOT NULL)"""


# Dòng snapshot của từng môn trong "snap", tra theo chỉ mục (course_id, snapshot_date) – mỗi môn vài trăm dòng.
# (JOIN thường khiến planner quét cả chỉ mục khóa chính 770 nghìn mục để nối băm.)
SNAP_ROWS = """CROSS JOIN LATERAL (SELECT x.user_id, x.faculty_id FROM analytics.fact_student_risk_summary x
                                  WHERE x.course_id = snap.course_id AND x.snapshot_date = snap.d) r"""


@cached
def unique_students(conn: Connection, academic_year: str, semester: int, today: date,
                    faculty_id: int | None = None) -> int:
    """Số sinh viên khác nhau trên snapshot rủi ro mới nhất của từng môn (một SV học nhiều môn tính một lần)."""
    return int(fetch_value(conn, f"""
        WITH {latest_risk_snapshots_cte(faculty=faculty_id is not None)}
        SELECT COUNT(DISTINCT r.user_id) FROM snap {SNAP_ROWS}""",
        {"ay": academic_year, "sem": semester, "today": today, "faculty_id": faculty_id}) or 0)


# Chỉ lấy 2 cột của bộ luật (risk_rule_set cũng có course_id… – JOIN nguyên bảng làm tên cột bị mơ hồ)
RULE_OF_ROW = "(SELECT rule_set_id, scope AS rule_scope, label AS rule_label FROM analytics.risk_rule_set) rs"

def _group_agg(by_department: bool) -> str:
    """Tổng hợp theo khoa, hoặc theo bộ môn / chuyên ngành (category) – dùng chung một câu SQL."""
    group = ("faculty_id, faculty_name, category_id AS group_id, category_name AS group_name" if by_department
             else "faculty_id, faculty_name, faculty_id AS group_id, faculty_name AS group_name")
    group_by = "faculty_id, faculty_name, category_id, category_name" if by_department else "faculty_id, faculty_name"
    return FACULTY_AGG.replace("SELECT faculty_id, faculty_name,", f"SELECT {group},", 1) \
                      .replace("GROUP BY faculty_id, faculty_name", f"GROUP BY {group_by}", 1)


FACULTY_AGG = f"""
        SELECT faculty_id, faculty_name,
               COUNT(*)                                     AS course_count,
               SUM(total_enrolled_students)                 AS enrolled,
               SUM(total_active_students)                   AS active,
               SUM(red_count)                               AS red,
               SUM(yellow_count)                            AS yellow,
               SUM(green_count)                             AS green,
               ROUND(SUM(assignment_submission_rate * total_enrolled_students)
                     / NULLIF(SUM(total_enrolled_students) FILTER (WHERE assignment_submission_rate IS NOT NULL), 0), 2)
                                                            AS avg_submission_rate,
               ROUND(SUM(attendance_rate * total_enrolled_students)
                     / NULLIF(SUM(total_enrolled_students) FILTER (WHERE attendance_rate IS NOT NULL), 0), 2)
                                                            AS avg_attendance_rate,
               COUNT(*) FILTER (WHERE rule_scope = 'COURSE') AS custom_rule_courses,
               COALESCE(SUM(a14.active_14d), 0)             AS active_14d
        FROM latest
        LEFT JOIN {RULE_OF_ROW} USING (rule_set_id)
        {ACTIVE_14D_JOIN}
        GROUP BY faculty_id, faculty_name"""


def _pct(part, whole) -> float | None:
    return round(100 * int(part) / int(whole), 2) if whole and int(whole) else None


@cached
def compare_faculties(conn: Connection, academic_year: str, semester: int, today: date,
                      group: str = "faculty") -> dict:
    """
    Khối "So sánh giữa các Khoa" (góp ý 1): quy mô, tỷ lệ tương tác, phân bố rủi ro, thay đổi so với tuần trước.
    group = "department": so sánh các bộ môn / chuyên ngành (dùng khi dữ liệu chỉ có một khoa); group_id/group_name
    là đơn vị được so sánh, faculty_id vẫn là khoa chứa nó.
    """
    by_department = group == "department"
    agg = _group_agg(by_department)
    params = {"ay": academic_year, "sem": semester, "today": today}
    rows = fetch_all(conn, f"WITH {latest_courses_cte()} {agg} ORDER BY enrolled DESC, group_name", params)
    prev = {r["group_id"]: r for r in fetch_all(
        conn, f"WITH {latest_courses_cte()} {agg}", {**params, "today": today - timedelta(days=7)})}
    group_col = "latest.category_id" if by_department else "latest.faculty_id"
    uniques = {int(r["group_id"]): int(r["n"]) for r in fetch_all(conn, f"""
        WITH {latest_courses_cte()}, {latest_risk_snapshots_cte()}
        SELECT {group_col} AS group_id, COUNT(DISTINCT r.user_id) AS n
        FROM snap {SNAP_ROWS} JOIN latest ON latest.course_id = snap.course_id
        GROUP BY 1""", params)}
    items = []
    for r in rows:
        enrolled = int(r["enrolled"])
        red_rate = _pct(r["red"], enrolled)
        p = prev.get(r["group_id"])
        prev_rate = _pct(p["red"], p["enrolled"]) if p else None
        items.append(dict(
            faculty_id=r["faculty_id"], faculty_name=r["faculty_name"],
            group_id=int(r["group_id"]), group_name=r["group_name"], course_count=int(r["course_count"]),
            enrolled=enrolled, unique_students=uniques.get(int(r["group_id"]), 0),
            active=int(r["active"]), inactive=enrolled - int(r["active"]), active_rate=_pct(r["active"], enrolled),
            avg_submission_rate=r["avg_submission_rate"], avg_attendance_rate=r["avg_attendance_rate"],
            red=int(r["red"]), yellow=int(r["yellow"]), green=int(r["green"]),
            red_rate=red_rate, yellow_rate=_pct(r["yellow"], enrolled), green_rate=_pct(r["green"], enrolled),
            red_rate_delta_week=(round(red_rate - prev_rate, 2)
                                 if red_rate is not None and prev_rate is not None else None),
            custom_rule_courses=int(r["custom_rule_courses"]),
            active_14d=int(r["active_14d"]), active_14d_rate=_pct(r["active_14d"], enrolled),
        ))
    total = sum(i["enrolled"] for i in items)
    school = dict(
        enrolled=total, unique_students=unique_students(conn, academic_year, semester, today),
        active=sum(i["active"] for i in items), course_count=sum(i["course_count"] for i in items),
        red=sum(i["red"] for i in items), yellow=sum(i["yellow"] for i in items), green=sum(i["green"] for i in items),
        active_14d=sum(i["active_14d"] for i in items),
    )
    school["active_14d_rate"] = _pct(school["active_14d"], total)
    school.update(active_rate=_pct(school["active"], total), red_rate=_pct(school["red"], total),
                  yellow_rate=_pct(school["yellow"], total), green_rate=_pct(school["green"], total))
    # Nộp bài / chuyên cần toàn trường: trung bình theo lượt ghi danh trên mọi môn có dữ liệu (cùng cách tính với khoa)
    school.update(fetch_one(conn, f"""
        WITH {latest_courses_cte()}
        SELECT ROUND(SUM(assignment_submission_rate * total_enrolled_students)
                     / NULLIF(SUM(total_enrolled_students) FILTER (WHERE assignment_submission_rate IS NOT NULL), 0), 2)
                   AS avg_submission_rate,
               ROUND(SUM(attendance_rate * total_enrolled_students)
                     / NULLIF(SUM(total_enrolled_students) FILTER (WHERE attendance_rate IS NOT NULL), 0), 2)
                   AS avg_attendance_rate
        FROM latest""", params) or dict(avg_submission_rate=None, avg_attendance_rate=None))
    return dict(school=school, items=items, group=group)


@cached
def faculty_summary(conn: Connection, faculty_id: int, academic_year: str, semester: int, today: date,
                    category_id: int | None = None) -> dict | None:
    """
    Số liệu tổng hợp của một khoa (KPI trang Khoa, đường trung bình khoa trên biểu đồ so sánh các môn).
    category_id: chỉ tính một bộ môn / chuyên ngành của khoa (trang Khoa đang lọc theo bộ môn); các cột school_*
    vẫn là toàn trường.
    """
    data = compare_faculties(conn, academic_year, semester, today)
    if category_id is None:
        item = next((i for i in data["items"] if int(i["faculty_id"]) == faculty_id), None)
    else:
        departments = compare_faculties(conn, academic_year, semester, today, "department")
        item = next((i for i in departments["items"]
                     if int(i["faculty_id"]) == faculty_id and int(i["group_id"]) == category_id), None)
    if item is None:
        return None
    return dict(faculty_id=faculty_id, faculty_name=item["faculty_name"], course_count=item["course_count"],
                category_id=category_id, category_name=item["group_name"] if category_id is not None else None,
                enrolled=item["enrolled"], unique_students=item["unique_students"], active=item["active"],
                avg_active_rate=item["active_rate"], avg_submission_rate=item["avg_submission_rate"],
                avg_attendance_rate=item["avg_attendance_rate"], red=item["red"], yellow=item["yellow"],
                green=item["green"], red_rate=item["red_rate"], red_rate_delta_week=item["red_rate_delta_week"],
                custom_rule_courses=item["custom_rule_courses"],
                active_14d=item["active_14d"], avg_active_14d_rate=item["active_14d_rate"],
                school_active_14d_rate=data["school"]["active_14d_rate"],
                school_enrolled=data["school"]["enrolled"],
                school_active_rate=data["school"]["active_rate"], school_red_rate=data["school"]["red_rate"],
                school_submission_rate=data["school"]["avg_submission_rate"],
                school_attendance_rate=data["school"]["avg_attendance_rate"])
