"""
Đối chiếu ĐỘC LẬP hồ sơ tương tác môn (V019) với dữ liệu Moodle gốc bằng SQL thuần (không dùng code transform của job).

    python -m tools.doi_chieu_tuong_tac [--window 14]

Kiểm cho mọi môn và mọi khoảng 7/14/30/0: A1 số SV hoạt động, B1 số SV xem tài liệu, B2 số tài liệu / số tài liệu được
>= 50% lớp mở, C1 số cặp có hạn / đúng hạn / trễ, C2 số cặp biết được / bỏ qua, và số SV hoạt động mỗi tuần.
Chỉ đọc (default_transaction_read_only).
"""
from __future__ import annotations

import sys
from datetime import timedelta

import psycopg
from sqlalchemy import text

from backend.app.core.config import as_of
from backend.app.core.db import get_engine
from database.config import load_db_config
from etl.extract import load_sql

TZ = "Asia/Ho_Chi_Minh"
MATERIAL = "('resource', 'url', 'page', 'folder', 'book', 'lesson', 'scorm')"


def main() -> int:
    now = as_of()
    as_of_ts = int(now.timestamp())
    day = now.date()
    with get_engine().connect() as a:
        stored = {(r.course_id, r.window_days): r for r in a.execute(text(
            "SELECT * FROM analytics.fact_course_engagement WHERE stat_date = :d"), {"d": day})}
        weekly = {(r.course_id, r.week_start): r.active for r in a.execute(text(
            "SELECT * FROM analytics.fact_course_weekly_active WHERE stat_date = :d"), {"d": day})}
    course_ids = sorted({k[0] for k in stored})
    enrol_sql = load_sql("_student_enrol")
    assign_sql = load_sql("assignments")
    cfg = load_db_config("MOODLE_DB")
    bad = 0
    checked = 0
    with psycopg.connect(**cfg.conninfo(application_name="doi_chieu_tuong_tac")) as c:
        c.execute("SET default_transaction_read_only = on")
        p = {"as_of": as_of_ts, "ids": course_ids, "tz": TZ, "day_start": 0, "term_start": 0,
             "course_ids": course_ids}

        def q(sql, extra=None):
            s = sql.replace(":as_of", "%(as_of)s").replace("CAST(:course_ids AS bigint[])", "%(ids)s")
            return c.execute(s, {**p, **(extra or {})}).fetchall()

        log_start = q("SELECT MIN(timecreated) FROM mdl_logstore_standard_log WHERE timecreated <= :as_of")[0][0]
        se = f"student_enrol AS ({enrol_sql})"
        for w in (7, 14, 30, 0):
            # ranh giới khoảng theo ngày lịch giờ Việt Nam
            first = f"(CAST(%(d)s AS date) - {w - 1})" if w else "(to_timestamp(c.startdate) AT TIME ZONE %(tz)s)::date"
            start_ts = (f"EXTRACT(EPOCH FROM ((CAST(%(d)s AS date) - {w - 1})::timestamp AT TIME ZONE %(tz)s))::bigint"
                        if w else "c.startdate")
            x = {"d": day}
            act = dict(((r[0]), r[1:]) for r in q(f"""
                WITH {se},
                d AS (
                    SELECT l.courseid cid, l.userid uid, (to_timestamp(l.timecreated) AT TIME ZONE %(tz)s)::date dd,
                           (l.contextlevel = 70 AND m.name IN {MATERIAL}) mat
                    FROM mdl_logstore_standard_log l JOIN mdl_course c ON c.id = l.courseid
                    LEFT JOIN mdl_course_modules cm ON cm.id = l.contextinstanceid AND l.contextlevel = 70
                    LEFT JOIN mdl_modules m ON m.id = cm.module
                    WHERE l.courseid = ANY(%(ids)s) AND l.anonymous = 0 AND l.timecreated <= %(as_of)s
                      AND l.timecreated >= c.startdate
                    UNION ALL
                    SELECT a.course, s.userid, (to_timestamp(s.timemodified) AT TIME ZONE %(tz)s)::date, FALSE
                    FROM mdl_assign_submission s JOIN mdl_assign a ON a.id = s.assignment JOIN mdl_course c ON c.id = a.course
                    WHERE a.course = ANY(%(ids)s) AND s.userid > 0 AND s.status = 'submitted'
                      AND s.timemodified <= %(as_of)s AND s.timemodified >= c.startdate
                    UNION ALL
                    SELECT q.course, qa.userid, (to_timestamp(qa.timefinish) AT TIME ZONE %(tz)s)::date, FALSE
                    FROM mdl_quiz_attempts qa JOIN mdl_quiz q ON q.id = qa.quiz JOIN mdl_course c ON c.id = q.course
                    WHERE q.course = ANY(%(ids)s) AND qa.state = 'finished' AND qa.timefinish > 0
                      AND qa.timefinish <= %(as_of)s AND qa.timefinish >= c.startdate)
                SELECT se.course_id, COUNT(DISTINCT d.uid), COUNT(DISTINCT d.uid) FILTER (WHERE d.mat)
                FROM student_enrol se JOIN mdl_course c ON c.id = se.course_id
                JOIN d ON d.cid = se.course_id AND d.uid = se.user_id AND d.dd BETWEEN {first} AND CAST(%(d)s AS date)
                GROUP BY 1""", x))
            asg = dict((r[0], r[1:]) for r in q(f"""
                WITH a AS ({assign_sql.replace(":as_of", "%(as_of)s").replace("CAST(:course_ids AS bigint[])", "%(ids)s")}),
                cmap AS (SELECT cm.id cmid, CASE m.name WHEN 'assign' THEN cm.instance ELSE -cm.instance END aid
                         FROM mdl_course_modules cm JOIN mdl_modules m ON m.id = cm.module AND m.name IN ('assign', 'quiz')
                         WHERE cm.course = ANY(%(ids)s)),
                v AS (SELECT DISTINCT l.contextinstanceid cmid, l.userid uid FROM mdl_logstore_standard_log l
                      WHERE l.courseid = ANY(%(ids)s) AND l.contextlevel = 70 AND l.timecreated <= %(as_of)s),
                due AS (SELECT a.*, cmap.cmid FROM a JOIN mdl_course c ON c.id = a.course_id
                        LEFT JOIN cmap ON cmap.aid = a.assign_id
                        WHERE a.duedate > 0 AND a.duedate >= {start_ts} AND a.duedate <= %(as_of)s)
                SELECT course_id, COUNT(*),
                       COUNT(*) FILTER (WHERE submitted_ts <= duedate),
                       COUNT(*) FILTER (WHERE submitted_ts > duedate),
                       COUNT(*) FILTER (WHERE duedate >= %(ls)s AND cmid IS NOT NULL),
                       COUNT(*) FILTER (WHERE duedate >= %(ls)s AND cmid IS NOT NULL AND submitted_ts IS NULL
                                        AND NOT EXISTS (SELECT 1 FROM v WHERE v.cmid = due.cmid AND v.uid = due.user_id))
                FROM due GROUP BY 1""", {**x, "ls": log_start}))
            cov = dict((r[0], r[1:]) for r in q(f"""
                WITH {se},
                n AS (SELECT course_id, COUNT(*) n FROM student_enrol GROUP BY 1),
                mats AS (SELECT cm.id cmid, cm.course FROM mdl_course_modules cm JOIN mdl_modules m ON m.id = cm.module
                         WHERE cm.course = ANY(%(ids)s) AND m.name IN {MATERIAL} AND cm.visible = 1
                           AND cm.deletioninprogress = 0 AND cm.added <= %(as_of)s),
                o AS (SELECT mats.cmid, mats.course, COUNT(DISTINCT se.user_id) k FROM mats
                      JOIN student_enrol se ON se.course_id = mats.course
                      JOIN mdl_logstore_standard_log l ON l.contextinstanceid = mats.cmid AND l.contextlevel = 70
                           AND l.userid = se.user_id AND l.courseid = mats.course AND l.timecreated <= %(as_of)s
                      GROUP BY 1, 2)
                SELECT mats.course, COUNT(*), COUNT(*) FILTER (WHERE COALESCE(o.k, 0) * 2 >= n.n AND n.n > 0)
                FROM mats JOIN n ON n.course_id = mats.course LEFT JOIN o ON o.cmid = mats.cmid GROUP BY 1"""))
            for cid in course_ids:
                s = stored[(cid, w)]
                got = (s.active_students, s.material_students, s.content_modules, s.content_covered, s.due_pairs,
                       s.ontime_pairs, s.late_pairs, s.view_pairs, s.skipped_pairs)
                exp = (*act.get(cid, (0, 0)), *cov.get(cid, (0, 0)), *asg.get(cid, (0, 0, 0, 0, 0)))
                checked += 1
                if tuple(int(v) for v in got) != tuple(int(v) for v in exp):
                    bad += 1
                    print(f"LỆCH môn {cid} khoảng {w}: lưu {got} / tính lại {exp}")
        # Tuần: số SV có hoạt động trong mỗi tuần (thứ Hai – Chủ nhật, cắt theo ngày đầu nhật ký và AS_OF)
        for (cid, wk), active in weekly.items():
            lo = wk
            hi = min(wk + timedelta(days=6), day)
            n = q(f"""WITH {se}
                SELECT COUNT(DISTINCT l.userid) FROM mdl_logstore_standard_log l JOIN student_enrol s
                  ON s.course_id = l.courseid AND s.user_id = l.userid JOIN mdl_course c ON c.id = l.courseid
                WHERE l.courseid = %(cid)s AND l.anonymous = 0 AND l.timecreated <= %(as_of)s
                  AND l.timecreated >= c.startdate
                  AND (to_timestamp(l.timecreated) AT TIME ZONE %(tz)s)::date BETWEEN %(lo)s AND %(hi)s""",
                  {"cid": cid, "lo": lo, "hi": hi})[0][0]
            checked += 1
            if n > active:                      # bằng chứng bài nộp có thể làm số lưu LỚN hơn, không bao giờ nhỏ hơn
                bad += 1
                print(f"LỆCH tuần {cid} {wk}: lưu {active} < nhật ký {n}")
    print(f"Đã kiểm {checked} mục, lệch {bad}.")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
