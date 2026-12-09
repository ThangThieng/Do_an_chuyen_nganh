"""
Hồ sơ tương tác môn (V019, phương án duyệt 09/12/2026) – đọc fact_course_engagement / fact_course_assignment_funnel /
fact_course_weekly_active.

Sáu chỉ số (tỷ lệ tính ở đây từ tử số / mẫu số lưu trong bảng):
  reach     A1 Độ phủ            % SV có hoạt động trong khoảng                      cao là tốt
  days      A2 Độ đều đặn        trung vị số ngày vào môn mỗi tuần                   cao là tốt
  material  B1 Xem tài liệu      % SV đã mở >= 1 tài liệu trong khoảng                cao là tốt
  coverage  B2 Độ phủ nội dung   % tài liệu được >= 50% lớp mở (cộng dồn)             cao là tốt
  ontime    C1 Nộp đúng hạn      % cặp (SV, bài) có hạn trong khoảng nộp trước hạn    cao là tốt
  skip      C2 Bỏ qua bài tập    % cặp không mở bài và không nộp                      THẤP là tốt

Nhãn so với TRUNG VỊ KHOA (trung vị giá trị của các môn trong khoa, cùng học kỳ, cùng khoảng): chênh lệch >= ngưỡng
(10 điểm % với tỷ lệ, 0,5 ngày/tuần với A2) -> Cao / Thấp, còn lại Trung bình. Gộp theo bộ môn / khoa: tỷ lệ = tổng tử số
/ tổng mẫu số (không lấy trung bình của tỷ lệ); A2 = trung vị giá trị các môn.
"""
from __future__ import annotations

import statistics
from datetime import date

from sqlalchemy import Connection

from backend.app.core.cache import cached
from backend.app.core.db import fetch_all
from backend.app.repositories.admin import latest_courses_cte

WINDOWS = (7, 14, 30, 0)
SMALL_CLASS = 10                      # dưới 10 SV: gắn "ít sinh viên, chỉ tham khảo"
BAND = {"reach": 10, "material": 10, "coverage": 10, "ontime": 10, "skip": 10, "days": 0.5}
LOWER_IS_BETTER = {"skip"}
METRICS = ("reach", "days", "material", "coverage", "ontime", "skip")


def _pct(part, whole) -> float | None:
    if part is None or whole is None or int(whole) == 0:
        return None
    return round(100 * int(part) / int(whole), 1)


def _num(value) -> float | None:
    return None if value is None else round(float(value), 2)


def course_values(r: dict) -> dict:
    """Giá trị hiện tại và khoảng trước của 6 chỉ số, kèm tử số / mẫu số."""
    e = r["enrolled"]
    return {
        "reach": dict(value=_pct(r["active_students"], e), prev=_pct(r["active_prev"], e),
                      num=r["active_students"], den=e),
        "days": dict(value=_num(r["days_per_week"]), prev=_num(r["days_per_week_prev"]), num=None, den=None),
        "material": dict(value=_pct(r["material_students"], e), prev=_pct(r["material_prev"], e),
                         num=r["material_students"], den=e),
        "coverage": dict(value=_pct(r["content_covered"], r["content_modules"]),
                         prev=_pct(r["content_covered_prev"], r["content_modules_prev"]),
                         num=r["content_covered"], den=r["content_modules"]),
        "ontime": dict(value=_pct(r["ontime_pairs"], r["due_pairs"]),
                       prev=_pct(r["ontime_pairs_prev"], r["due_pairs_prev"]),
                       num=r["ontime_pairs"], den=r["due_pairs"], late=r["late_pairs"]),
        "skip": dict(value=_pct(r["skipped_pairs"], r["view_pairs"]),
                     prev=_pct(r["skipped_pairs_prev"], r["view_pairs_prev"]),
                     num=r["skipped_pairs"], den=r["view_pairs"]),
    }


def medians(values_by_course: list[dict]) -> dict:
    out = {}
    for m in METRICS:
        vals = [v[m]["value"] for v in values_by_course if v[m]["value"] is not None]
        out[m] = round(statistics.median(vals), 2) if vals else None
    return out


def label(metric: str, value, median) -> dict | None:
    """level: HIGH | MID | LOW so với trung vị khoa; tone: good | neutral | bad (đã xét chiều tốt của chỉ số)."""
    if value is None or median is None:
        return None
    diff = float(value) - float(median)
    level = "HIGH" if diff >= BAND[metric] else "LOW" if diff <= -BAND[metric] else "MID"
    good = "LOW" if metric in LOWER_IS_BETTER else "HIGH"
    tone = "neutral" if level == "MID" else "good" if level == good else "bad"
    return {"level": level, "tone": tone}


def decorate(values: dict, med: dict) -> dict:
    out = {}
    for m, v in values.items():
        delta = (round(v["value"] - v["prev"], 2) if v["value"] is not None and v["prev"] is not None else None)
        out[m] = {**v, "delta": delta, "median": med.get(m), "label": label(m, v["value"], med.get(m))}
    return out


def quadrant(values: dict, med: dict) -> str | None:
    """Biểu đồ 4 ô: trục ngang A1 Độ phủ, trục dọc C1 Nộp đúng hạn, cắt tại trung vị khoa."""
    x, y = values["reach"]["value"], values["ontime"]["value"]
    if x is None or y is None or med["reach"] is None or med["ontime"] is None:
        return None
    hi_x, hi_y = x >= med["reach"], y >= med["ontime"]
    return {(True, True): "ACTIVE", (True, False): "VISIT_NO_WORK",
            (False, True): "WORK_NO_VISIT", (False, False): "ATTENTION"}[(hi_x, hi_y)]


def _rows(conn: Connection, academic_year: str, semester: int, today: date, window: int,
          faculty_id: int | None, course_id: int | None = None) -> list[dict]:
    params = {"ay": academic_year, "sem": semester, "today": today, "window": window}
    if faculty_id is not None:
        params["faculty_id"] = faculty_id
    if course_id is not None:
        params["course_id"] = course_id
    return fetch_all(conn, f"""
        WITH {latest_courses_cte(faculty_id=faculty_id, course_id=course_id)},
        eng AS (
            SELECT DISTINCT ON (course_id) *
            FROM analytics.fact_course_engagement
            WHERE stat_date <= :today AND window_days = :window
            ORDER BY course_id, stat_date DESC)
        SELECT l.course_id, l.course_shortname, l.course_fullname, l.faculty_id, l.faculty_name,
               l.category_id, l.category_name, e.stat_date, e.window_start, e.enrolled,
               e.active_students, e.active_prev, e.days_per_week, e.days_per_week_prev,
               e.material_students, e.material_prev, e.content_modules, e.content_covered,
               e.content_modules_prev, e.content_covered_prev, e.due_pairs, e.ontime_pairs, e.late_pairs,
               e.due_pairs_prev, e.ontime_pairs_prev, e.view_pairs, e.skipped_pairs, e.view_pairs_prev,
               e.skipped_pairs_prev
        FROM latest l
        JOIN eng e ON e.course_id = l.course_id
        ORDER BY l.course_shortname, l.course_id""", params)


def _course_item(r: dict, med: dict) -> dict:
    values = course_values(r)
    return dict(course_id=r["course_id"], shortname=r["course_shortname"], fullname=r["course_fullname"],
                faculty_id=r["faculty_id"], category_id=r["category_id"], category_name=r["category_name"],
                enrolled=r["enrolled"], small=r["enrolled"] < SMALL_CLASS, window_start=r["window_start"],
                stat_date=r["stat_date"], metrics=decorate(values, med), quadrant=quadrant(values, med))


@cached
def courses(conn: Connection, academic_year: str, semester: int, today: date, window: int,
            faculty_id: int | None = None, category_id: int | None = None) -> dict:
    """Hồ sơ tương tác từng môn; trung vị tính trên MỌI môn của khoa (hoặc toàn bộ nếu không chọn khoa) để bộ môn
    được so với mặt bằng chung của khoa."""
    rows = _rows(conn, academic_year, semester, today, window, faculty_id)
    med = medians([course_values(r) for r in rows])
    items = [_course_item(r, med) for r in rows if category_id is None or r["category_id"] == category_id]
    return dict(window=window, medians=med, items=items,
                stat_date=max((r["stat_date"] for r in rows), default=None),
                window_start=min((r["window_start"] for r in rows), default=None) if window else None)


def _aggregate(rows: list[dict]) -> dict:
    def total(key):
        vals = [r[key] for r in rows]
        return None if any(v is None for v in vals) else sum(int(v) for v in vals)
    days = [float(r["days_per_week"]) for r in rows]
    days_prev = [float(r["days_per_week_prev"]) for r in rows if r["days_per_week_prev"] is not None]
    enrolled = sum(int(r["enrolled"]) for r in rows)
    return {
        "reach": dict(value=_pct(total("active_students"), enrolled), prev=_pct(total("active_prev"), enrolled),
                      num=total("active_students"), den=enrolled),
        "days": dict(value=round(statistics.median(days), 2) if days else None,
                     prev=round(statistics.median(days_prev), 2) if len(days_prev) == len(rows) and rows else None,
                     num=None, den=None),
        "material": dict(value=_pct(total("material_students"), enrolled), prev=_pct(total("material_prev"), enrolled),
                         num=total("material_students"), den=enrolled),
        "coverage": dict(value=_pct(total("content_covered"), total("content_modules")),
                         prev=_pct(total("content_covered_prev"), total("content_modules_prev")),
                         num=total("content_covered"), den=total("content_modules")),
        "ontime": dict(value=_pct(total("ontime_pairs"), total("due_pairs")),
                       prev=_pct(total("ontime_pairs_prev"), total("due_pairs_prev")),
                       num=total("ontime_pairs"), den=total("due_pairs"), late=total("late_pairs")),
        "skip": dict(value=_pct(total("skipped_pairs"), total("view_pairs")),
                     prev=_pct(total("skipped_pairs_prev"), total("view_pairs_prev")),
                     num=total("skipped_pairs"), den=total("view_pairs")),
    }


@cached
def groups(conn: Connection, academic_year: str, semester: int, today: date, window: int,
           faculty_id: int | None = None, group: str = "department") -> dict:
    """Gộp theo bộ môn (group = department) hoặc khoa (group = faculty) và toàn phạm vi (scope)."""
    rows = _rows(conn, academic_year, semester, today, window, faculty_id)
    key = "category_id" if group == "department" else "faculty_id"
    name = "category_name" if group == "department" else "faculty_name"
    by: dict[int, list[dict]] = {}
    for r in rows:
        by.setdefault(int(r[key]), []).append(r)
    scope = _aggregate(rows)
    items = []
    for gid, rs in sorted(by.items(), key=lambda kv: -sum(int(r["enrolled"]) for r in kv[1])):
        agg = _aggregate(rs)
        for m, v in agg.items():
            v["delta"] = (round(v["value"] - v["prev"], 2)
                          if v["value"] is not None and v["prev"] is not None else None)
        items.append(dict(group_id=gid, group_name=rs[0][name], course_count=len(rs),
                          enrolled=sum(int(r["enrolled"]) for r in rs), metrics=agg))
    for v in scope.values():
        v["delta"] = round(v["value"] - v["prev"], 2) if v["value"] is not None and v["prev"] is not None else None
    return dict(window=window, group=group, scope=dict(course_count=len(rows),
                enrolled=sum(int(r["enrolled"]) for r in rows), metrics=scope), items=items,
                stat_date=max((r["stat_date"] for r in rows), default=None))


@cached
def course_detail(conn: Connection, course_id: int, academic_year: str, semester: int, faculty_id: int,
                  today: date, window: int) -> dict | None:
    """Hồ sơ tương tác một môn (so với trung vị khoa), phễu từng bài và số SV hoạt động theo tuần."""
    rows = _rows(conn, academic_year, semester, today, window, faculty_id)
    med = medians([course_values(r) for r in rows])
    row = next((r for r in rows if r["course_id"] == course_id), None)
    if row is None:
        return None
    item = _course_item(row, med)
    params = {"course_id": course_id, "stat_date": row["stat_date"]}
    funnel = fetch_all(conn, """
        SELECT assign_id, kind, name, duedate, assigned, opened, submitted, ontime, views_known
        FROM analytics.fact_course_assignment_funnel
        WHERE course_id = :course_id AND stat_date = :stat_date
        ORDER BY duedate NULLS LAST, name, assign_id""", params)
    weekly = fetch_all(conn, """
        SELECT week_start, enrolled, active, days_in_week
        FROM analytics.fact_course_weekly_active
        WHERE course_id = :course_id AND stat_date = :stat_date
        ORDER BY week_start""", params)
    return dict(window=window, medians=med, course=item, funnel=funnel, weekly=weekly)
