"""
Số liệu cho các biểu đồ mới cấp lớp (đề xuất mục 4.3; kế hoạch giai đoạn 6) – CHỈ ĐỌC bảng fact đã có:
  M2 assignment_matrix  bảng SV × bài tập   (assignment_detail của snapshot)
  M1 activity_matrix    bảng màu SV × tuần  (weekly_activity của snapshot)
  M3 quadrant           biểu đồ 4 ô         (access_count_14d, bài đã nộp / đã tới hạn)
teacher_id = None: quản trị viên xem (không lọc theo giảng viên).
"""
from __future__ import annotations

from datetime import date, timedelta
from statistics import median

from sqlalchemy import Connection

from backend.app.core.db import fetch_all, fetch_value
from backend.app.repositories.teacher import tf

LEVEL_RANK = {"RED": 0, "YELLOW": 1, "GREEN": 2}


def _rows(conn: Connection, course_id: int, teacher_id: int | None, snapshot_date: date, cols: str) -> list[dict]:
    return fetch_all(conn, f"""
        SELECT user_id, student_name, risk_level, {cols}
        FROM analytics.fact_student_risk_summary
        WHERE course_id = :course_id AND snapshot_date = :snapshot_date AND {tf(teacher_id)}""",
        {"course_id": course_id, "snapshot_date": snapshot_date, "teacher_id": teacher_id})


def _order(rows: list[dict]) -> list[dict]:
    return sorted(rows, key=lambda r: (LEVEL_RANK[r["risk_level"]], r["student_name"] or ""))


def assignment_matrix(conn: Connection, course_id: int, teacher_id: int | None, snapshot_date: date) -> dict:
    """
    M2: cột = bài (xếp theo hạn), ô = trạng thái của em với bài đó: submitted (đúng hạn) | late | missing | not_due;
    None = bài không giao cho em (giới hạn theo nhóm). Mỗi cột: số em thiếu / số em đã tới hạn.
    """
    rows = _rows(conn, course_id, teacher_id, snapshot_date, "assignment_detail")
    cols: dict[int, dict] = {}
    for r in rows:
        for a in r["assignment_detail"] or []:
            c = cols.setdefault(int(a["assign_id"]), {"assign_id": int(a["assign_id"]), "name": a["name"],
                                                     "kind": a.get("kind", "assign"), "duedate": a["duedate"],
                                                     "missing": 0, "late": 0, "due_total": 0})
            if a["status"] != "not_due":
                c["due_total"] += 1
            if a["status"] == "missing":
                c["missing"] += 1
            if a["status"] == "submitted" and a.get("late"):
                c["late"] += 1
    columns = sorted(cols.values(), key=lambda c: (c["duedate"] or "", c["assign_id"]))
    index = {c["assign_id"]: i for i, c in enumerate(columns)}
    out = []
    for r in _order(rows):
        cells = [None] * len(columns)
        for a in r["assignment_detail"] or []:
            st = a["status"]
            cells[index[int(a["assign_id"])]] = "late" if st == "submitted" and a.get("late") else (
                "submitted" if st == "submitted" else st)
        out.append({"user_id": r["user_id"], "name": r["student_name"], "level": r["risk_level"], "cells": cells})
    return {"columns": columns, "rows": out}


def activity_matrix(conn: Connection, course_id: int, teacher_id: int | None, snapshot_date: date) -> dict:
    """
    M1: ô = lượt xem + thao tác của em trong tuần học. Tuần kết thúc trước ngày đầu của nhật ký: no_log (ô xám);
    tuần chứa ngày đầu của nhật ký khi môn bắt đầu trước đó: partial_log (nhật ký chưa đủ tuần – B-16).
    Dòng tổng: số em có hoạt động mỗi tuần.
    """
    rows = _rows(conn, course_id, teacher_id, snapshot_date, "weekly_activity")
    start = fetch_value(conn, """SELECT course_start_date FROM analytics.fact_course_progress_daily
                                 WHERE course_id = :c AND stat_date <= :d AND course_start_date IS NOT NULL
                                 ORDER BY stat_date DESC LIMIT 1""", {"c": course_id, "d": snapshot_date})
    log_start = fetch_value(conn, """SELECT MIN(stat_hour)::date FROM analytics.fact_server_traffic_hourly
                                     WHERE total_requests > 0""")
    n_weeks = max((len(r["weekly_activity"] or []) for r in rows), default=0)
    weeks = []
    for w in range(1, n_weeks + 1):
        ws = start + timedelta(days=7 * (w - 1)) if start else None
        we = ws + timedelta(days=6) if ws else None
        no_log = bool(ws and log_start and we < log_start)
        partial = bool(ws and log_start and not no_log and ws < log_start)
        weeks.append({"week": w, "start": ws, "end": we, "no_log": no_log, "partial_log": partial, "active": 0})
    out = []
    for r in _order(rows):
        cells = [None] * n_weeks
        for x in r["weekly_activity"] or []:
            i = int(x["week"]) - 1
            if 0 <= i < n_weeks and not weeks[i]["no_log"]:
                cells[i] = int(x["views"]) + int(x["actions"])
                if cells[i] > 0:
                    weeks[i]["active"] += 1
        out.append({"user_id": r["user_id"], "name": r["student_name"], "level": r["risk_level"], "cells": cells})
    return {"weeks": weeks, "rows": out, "log_start": log_start}


def quadrant(conn: Connection, course_id: int, teacher_id: int | None, snapshot_date: date, thresholds: dict) -> dict:
    """
    M3: x = lượt truy cập 14 ngày, y = % bài đã nộp trên bài đã tới hạn. Đường chia theo ĐÚNG ngưỡng của luật đang áp dụng
    (mục 2.5): x tại low_access_ratio × trung vị lớp (tối thiểu 1 lượt – 9/38 môn có trung vị 0), y tại (1 − missing_yellow).
    Em chưa có bài tới hạn không vẽ được – trả số em này.
    """
    rows = _rows(conn, course_id, teacher_id, snapshot_date,
                 "access_count_14d, submitted_assignments, total_assignments")
    med = float(median([r["access_count_14d"] for r in rows])) if rows else 0.0
    x_split = max(float(thresholds["low_access_ratio"]) * med, 1.0)
    y_split = round(100 * (1 - float(thresholds["missing_yellow"])), 2)
    points, excluded = [], 0
    for r in _order(rows):
        if not r["total_assignments"]:
            excluded += 1
            continue
        points.append({"user_id": r["user_id"], "name": r["student_name"], "level": r["risk_level"],
                       "x": int(r["access_count_14d"]),
                       "y": round(100 * r["submitted_assignments"] / r["total_assignments"], 1)})
    return {"points": points, "excluded": excluded, "class_median_14d": med, "x_split": x_split, "y_split": y_split,
            "n": len(rows)}


MODULE_LABEL = {"resource": "Tệp", "url": "Liên kết", "assign": "Bài tập", "quiz": "Bài kiểm tra", "forum": "Diễn đàn",
                "attendance": "Điểm danh", "folder": "Thư mục", "page": "Trang", "googlemeet": "Google Meet",
                "lesson": "Bài học", "choice": "Bình chọn", "videotime": "Video", "h5pactivity": "H5P",
                "feedback": "Phản hồi", "scorm": "SCORM"}


def module_access(conn: Connection, course_id: int, stat_date: date) -> dict:
    """
    M4: % SV đã mở từng nội dung (bảng V018, job course_content). Nội dung không có tên (resource, url ... – B-10, B-25)
    ghi "loại + chương + vị trí". Ngày dùng: ngày mới nhất ≤ stat_date có số liệu.
    """
    day = fetch_value(conn, """SELECT MAX(stat_date) FROM analytics.fact_course_module_access
                               WHERE course_id = :c AND stat_date <= :d""", {"c": course_id, "d": stat_date})
    if day is None:
        return {"stat_date": None, "items": []}
    rows = fetch_all(conn, """
        SELECT cmid, module, name, section_no, section_name, position, enrolled, students_opened
        FROM analytics.fact_course_module_access WHERE course_id = :c AND stat_date = :d
        ORDER BY section_no, position""", {"c": course_id, "d": day})
    items, ordinal = [], {}
    for r in rows:
        kind = MODULE_LABEL.get(r["module"], r["module"])
        # Thứ tự trong CÙNG LOẠI ở chương ("Tệp 2 – Chủ đề 4" = tệp thứ 2 của chương), không phải vị trí lẫn loại khác
        key = (r["section_no"], r["module"])
        ordinal[key] = ordinal.get(key, 0) + 1
        label = r["name"] or f"{kind} {ordinal[key]} – {r['section_name']}"
        rate = round(100 * r["students_opened"] / r["enrolled"], 1) if r["enrolled"] else None
        items.append({**r, "kind_label": kind, "label": label, "named": r["name"] is not None, "rate": rate})
    return {"stat_date": day, "items": items}
