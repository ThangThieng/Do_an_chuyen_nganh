"""
Job course_engagement (V019 – hồ sơ tương tác môn, phương án duyệt 09/12/2026): 6 chỉ số tương tác theo khoảng
7 / 14 / 30 ngày / từ đầu kỳ, phễu từng bài và số SV hoạt động theo tuần tại ngày của AS_OF.

    python -m etl.jobs.job_course_engagement [--as-of ...]

Chỉ SELECT trên mdl_* (một transaction REPEATABLE READ); chỉ ghi 3 bảng V019. KHÔNG gọi student_risk, course_progress,
backfill – không đổi mức rủi ro hay tiến độ.
"""
from __future__ import annotations

import argparse
import sys
from datetime import datetime, timezone

from common.settings import APP_TIMEZONE
from etl.config import EXCLUDED_COURSE_IDS
from etl.db import read_frame
from etl.extract import load_sql
from etl.extract.course_data import start_of_day, warn_term_mismatch
from etl.jobs.runner import JobContext, JobStats, as_of_argument, cli_exit_code, configure_logging, run_job
from etl.load.upsert import upsert
from etl.transform.course_engagement import (ENGAGEMENT_COLUMNS, ENGAGEMENT_KEYS, FUNNEL_COLUMNS, FUNNEL_KEYS,
                                             WEEKLY_COLUMNS, WEEKLY_KEYS, build_courses, engagement_rows,
                                             funnel_rows, weekly_rows)
from etl.transform.semester import term_start

JOB_NAME = "course_engagement"


def compute(ctx: JobContext) -> JobStats:
    as_of = ctx.as_of
    params = {"as_of": int(as_of.timestamp()), "day_start": int(start_of_day(as_of).timestamp()),
              "term_start": int(term_start(as_of).timestamp()), "tz": APP_TIMEZONE,
              "excluded_course_ids": list(EXCLUDED_COURSE_IDS)}
    with ctx.moodle.connect().execution_options(isolation_level="REPEATABLE READ") as conn:
        courses = read_frame(conn, load_sql("courses"), params)
        warn_term_mismatch(courses)
        params["course_ids"] = [int(x) for x in courses["course_id"]]
        enrolments = read_frame(conn, load_sql("enrolments"), params)
        activity = read_frame(conn, load_sql("engagement_activity"), params)
        modules = read_frame(conn, load_sql("engagement_modules"), params)
        views = read_frame(conn, load_sql("engagement_views"), params)
        assignments = read_frame(conn, load_sql("assignments"), params)
        # Ngày đầu của nhật ký: trước mốc này không biết SV có mở bài / tài liệu hay không
        log_start_ts = read_frame(conn, "SELECT MIN(timecreated) AS ts FROM mdl_logstore_standard_log "
                                        "WHERE timecreated <= :as_of", params)["ts"].iloc[0]
    log_start = datetime.fromtimestamp(int(log_start_ts), tz=timezone.utc)
    built = build_courses(courses, enrolments, activity, modules, views, assignments)
    with ctx.analytics.begin() as conn:
        loaded = upsert(conn, "fact_course_engagement", ENGAGEMENT_COLUMNS,
                        engagement_rows(built, as_of, log_start, ctx.run_id), ENGAGEMENT_KEYS)
        loaded += upsert(conn, "fact_course_assignment_funnel", FUNNEL_COLUMNS,
                         funnel_rows(built, as_of, log_start, ctx.run_id), FUNNEL_KEYS)
        loaded += upsert(conn, "fact_course_weekly_active", WEEKLY_COLUMNS,
                         weekly_rows(built, as_of, log_start, ctx.run_id), WEEKLY_KEYS)
    extracted = len(courses) + len(enrolments) + len(activity) + len(modules) + len(views) + len(assignments)
    return JobStats(rows_extracted=extracted, rows_loaded=loaded)


def run(as_of: datetime | None = None) -> JobStats | None:
    return run_job(JOB_NAME, compute, locks=[JOB_NAME], as_of=as_of)


def main(argv: list[str] | None = None) -> int:
    configure_logging()
    parser = argparse.ArgumentParser(description="Hồ sơ tương tác môn (bảng V019)")
    as_of_argument(parser)
    return cli_exit_code(run(parser.parse_args(argv).as_of))


if __name__ == "__main__":
    sys.exit(main())
