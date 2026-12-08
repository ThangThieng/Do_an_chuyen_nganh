"""
Biến đổi cho job course_content (kế hoạch E7.02; đề xuất M4, M6, nguồn hạn M5): khung dữ liệu trích từ Moodle -> dòng
của 3 bảng V018. Hàm thuần (không truy cập CSDL) để kiểm thử bằng dữ liệu nhỏ.
"""
from __future__ import annotations

from datetime import date, datetime

import pandas as pd

from common.settings import APP_TIMEZONE

MODULE_ACCESS_COLUMNS = ["stat_date", "course_id", "cmid", "module", "name", "section_no", "section_name", "position",
                         "added_at", "enrolled", "students_opened", "etl_run_id"]
MODULE_ACCESS_KEYS = ["course_id", "stat_date", "cmid"]
USAGE_COLUMNS = ["stat_date", "course_id", "assignments", "quizzes", "resources", "urls", "forums", "other_modules",
                 "last_module_added", "teacher_active_days", "attendance_items", "attendance_graded", "etl_run_id"]
USAGE_KEYS = ["course_id", "stat_date"]
ASSIGNMENT_COLUMNS = ["assign_id", "course_id", "kind", "name", "duedate_general", "cutoffdate", "gradingduedate",
                      "due_source", "teamsubmission", "etl_run_id"]
ASSIGNMENT_KEYS = ["assign_id"]


def _ts(value) -> datetime | None:
    if value is None or pd.isna(value) or int(value) <= 0:
        return None
    return pd.Timestamp(int(value), unit="s", tz="UTC").tz_convert(APP_TIMEZONE).to_pydatetime()


def _int_or_none(value) -> int | None:
    return None if value is None or pd.isna(value) else int(value)


def module_access_rows(frame: pd.DataFrame, stat_date: date, run_id: int) -> list[dict]:
    rows = []
    for r in frame.itertuples(index=False):
        enrolled = int(r.enrolled)
        rows.append({
            "stat_date": stat_date, "course_id": int(r.course_id), "cmid": int(r.cmid), "module": str(r.module),
            "name": None if r.name is None or pd.isna(r.name) else str(r.name),
            "section_no": int(r.section_no), "section_name": str(r.section_name), "position": int(r.position),
            "added_at": _ts(r.added_ts), "enrolled": enrolled,
            "students_opened": min(int(r.students_opened), enrolled), "etl_run_id": run_id,
        })
    return rows


def usage_rows(frame: pd.DataFrame, stat_date: date, run_id: int) -> list[dict]:
    counts = ("assignments", "quizzes", "resources", "urls", "forums", "other_modules", "teacher_active_days",
              "attendance_items", "attendance_graded")
    return [{"stat_date": stat_date, "course_id": int(r["course_id"]), **{k: int(r[k]) for k in counts},
             "last_module_added": _ts(r["last_added_ts"]), "etl_run_id": run_id}
            for r in frame.to_dict("records")]


def assignment_rows(frame: pd.DataFrame, run_id: int) -> list[dict]:
    return [{"assign_id": int(r["assign_id"]), "course_id": int(r["course_id"]), "kind": str(r["kind"]),
             "name": str(r["name"]), "duedate_general": _int_or_none(r["duedate_general"]),
             "cutoffdate": _int_or_none(r["cutoffdate"]), "gradingduedate": _int_or_none(r["gradingduedate"]),
             "due_source": str(r["due_source"]), "teamsubmission": bool(r["teamsubmission"]), "etl_run_id": run_id}
            for r in frame.to_dict("records")]
