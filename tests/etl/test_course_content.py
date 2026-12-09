"""
E7.02 – job course_content (đề xuất M4, M6, nguồn hạn M5): hàm biến đổi với dữ liệu nhỏ + chạy job trên cặp CSDL
kiểm thử (moodle_src_test -> lms_analytics_test, tests/conftest.py đã trỏ tên CSDL). Job chỉ ghi 3 bảng V018.
"""
from __future__ import annotations

from datetime import date

import pandas as pd
import pytest
from sqlalchemy import text

from database.config import load_db_config
from etl.transform.course_content import assignment_rows, module_access_rows, usage_rows

DAY = date(2026, 11, 12)


def test_module_access_rows():
    frame = pd.DataFrame([
        {"course_id": 1, "cmid": 10, "module": "resource", "name": None, "section_no": 1, "section_name": "Chương 1",
         "position": 1, "added_ts": 1_789_257_600, "enrolled": 40, "students_opened": 12},
        {"course_id": 1, "cmid": 11, "module": "assign", "name": "Lab 1", "section_no": 1, "section_name": "Chương 1",
         "position": 2, "added_ts": 0, "enrolled": 40, "students_opened": 41},
    ])
    rows = module_access_rows(frame, DAY, run_id=7)
    assert rows[0]["name"] is None and rows[0]["added_at"].isoformat() == "2026-09-13T07:00:00+07:00"
    assert rows[1]["added_at"] is None
    assert rows[1]["students_opened"] == 40          # không vượt sĩ số (ràng buộc CHECK)
    assert all(r["etl_run_id"] == 7 and r["stat_date"] == DAY for r in rows)


def test_usage_and_assignment_rows():
    usage = pd.DataFrame([{"course_id": 1, "assignments": 3, "quizzes": 0, "resources": 5, "urls": 1, "forums": 1,
                           "other_modules": 2, "last_added_ts": None, "teacher_active_days": 9,
                           "attendance_items": 1, "attendance_graded": 0}])
    u = usage_rows(usage, DAY, 1)[0]
    assert u["last_module_added"] is None and u["attendance_items"] == 1
    assigns = pd.DataFrame([
        {"assign_id": 5, "course_id": 1, "kind": "assign", "name": "Bài 1", "duedate_general": None,
         "cutoffdate": 1_800_000_000, "gradingduedate": None, "due_source": "cutoffdate", "teamsubmission": False},
        {"assign_id": -3, "course_id": 1, "kind": "quiz", "name": "KT", "duedate_general": 1_800_000_000,
         "cutoffdate": None, "gradingduedate": None, "due_source": "timeclose", "teamsubmission": False},
    ])
    rows = assignment_rows(assigns, 1)
    assert [r["due_source"] for r in rows] == ["cutoffdate", "timeclose"]
    assert rows[0]["duedate_general"] is None and rows[1]["assign_id"] == -3


@pytest.fixture(scope="module")
def job_result():
    cfg = load_db_config("ANALYTICS_DB")
    if not cfg.dbname.endswith("_test"):
        pytest.skip("chỉ chạy trên CSDL kiểm thử")
    from common.settings import resolve_as_of
    from etl.db import analytics_engine
    from etl.jobs.job_course_content import run
    stats = run(resolve_as_of(None))
    assert stats is not None
    with analytics_engine().connect() as conn:
        yield conn, resolve_as_of(None).date()


def test_job_on_test_db(job_result):
    conn, day = job_result
    q = lambda sql: conn.execute(text(sql), {"d": day}).fetchone()  # noqa: E731
    n, no_work, items, with_items, no_grades, no_items = q("""
        SELECT COUNT(*), COUNT(*) FILTER (WHERE assignments + quizzes = 0), SUM(attendance_items),
               COUNT(*) FILTER (WHERE attendance_items > 0), COUNT(*) FILTER (WHERE attendance_items > 0 AND attendance_graded = 0),
               COUNT(*) FILTER (WHERE attendance_items = 0)
        FROM analytics.fact_course_usage WHERE stat_date = :d""")
    assert (n, no_work, items, with_items, no_grades, no_items) == (37, 3, 25, 22, 8, 15)   # B-25: 3/37 (bài ẩn không tính); môn cao học 13982 đã loại (ETL_EXCLUDED_COURSE_IDS)
    resources, unnamed = q("""SELECT COUNT(*), COUNT(*) FILTER (WHERE name IS NULL) FROM analytics.fact_course_module_access
                              WHERE stat_date = :d AND module = 'resource'""")
    assert resources == unnamed == 431      # 440 trừ 9 tài liệu của môn cao học 13982 đã loại

