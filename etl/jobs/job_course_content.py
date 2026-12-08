"""
Job course_content (kế hoạch E7.02; đề xuất M4, M6, nguồn hạn của M5; B-17): nội dung môn và mức dùng Moodle tại
ngày của AS_OF -> 3 bảng V018 (fact_course_module_access, fact_course_usage, dim_assignment).

    python -m etl.jobs.job_course_content [--as-of ...]

Chỉ SELECT trên mdl_* (một transaction REPEATABLE READ); chỉ ghi 3 bảng mới. KHÔNG gọi student_risk, course_progress,
backfill – không đổi mức rủi ro hay tiến độ.
"""
from __future__ import annotations

import argparse
import sys
from datetime import datetime

from common.settings import APP_TIMEZONE
from etl.config import EXCLUDED_COURSE_IDS
from etl.db import read_frame
from etl.extract import load_sql
from etl.extract.course_data import start_of_day, warn_term_mismatch
from etl.jobs.runner import JobContext, JobStats, as_of_argument, cli_exit_code, configure_logging, run_job
from etl.load.upsert import upsert
from etl.transform.course_content import (ASSIGNMENT_COLUMNS, ASSIGNMENT_KEYS, MODULE_ACCESS_COLUMNS,
                                          MODULE_ACCESS_KEYS, USAGE_COLUMNS, USAGE_KEYS, assignment_rows,
                                          module_access_rows, usage_rows)
from etl.transform.semester import term_start

JOB_NAME = "course_content"


def compute(ctx: JobContext) -> JobStats:
    as_of = ctx.as_of
    params = {"as_of": int(as_of.timestamp()), "day_start": int(start_of_day(as_of).timestamp()),
              "term_start": int(term_start(as_of).timestamp()), "tz": APP_TIMEZONE,
              "excluded_course_ids": list(EXCLUDED_COURSE_IDS)}
    with ctx.moodle.connect().execution_options(isolation_level="REPEATABLE READ") as conn:
        courses = read_frame(conn, load_sql("courses"), params)
        warn_term_mismatch(courses)
        params["course_ids"] = [int(x) for x in courses["course_id"]]
        access = read_frame(conn, load_sql("module_access"), params)
        usage = read_frame(conn, load_sql("course_usage"), params)
        assigns = read_frame(conn, load_sql("assignment_dim"), params)
    day = as_of.date()
    with ctx.analytics.begin() as conn:
        loaded = upsert(conn, "fact_course_module_access", MODULE_ACCESS_COLUMNS,
                        module_access_rows(access, day, ctx.run_id), MODULE_ACCESS_KEYS)
        loaded += upsert(conn, "fact_course_usage", USAGE_COLUMNS, usage_rows(usage, day, ctx.run_id), USAGE_KEYS)
        loaded += upsert(conn, "dim_assignment", ASSIGNMENT_COLUMNS, assignment_rows(assigns, ctx.run_id),
                         ASSIGNMENT_KEYS)
    return JobStats(rows_extracted=len(courses) + len(access) + len(usage) + len(assigns), rows_loaded=loaded)


def run(as_of: datetime | None = None) -> JobStats | None:
    return run_job(JOB_NAME, compute, locks=[JOB_NAME], as_of=as_of)


def main(argv: list[str] | None = None) -> int:
    configure_logging()
    parser = argparse.ArgumentParser(description="Nội dung môn và mức dùng Moodle (bảng V018)")
    as_of_argument(parser)
    return cli_exit_code(run(parser.parse_args(argv).as_of))


if __name__ == "__main__":
    sys.exit(main())
