"""
E1.04 – lượt hoạt động / người online chỉ tính người dùng thật: bỏ userid = 0, origin 'cli', 'restore'.

Chạy đúng câu SQL của ETL trên một bảng nhật ký TẠM (CREATE TEMP TABLE, chỉ tồn tại trong phiên) của CSDL kiểm thử
lms_analytics_test; không đụng bảng nào có sẵn. Không có CSDL kiểm thử thì bỏ qua.
"""
from __future__ import annotations

import pytest
from sqlalchemy import create_engine, text

from database.config import load_db_config
from etl.extract import load_sql

BASE = 1_789_257_600          # 2026-09-13 00:00 UTC (07:00 giờ Việt Nam)


@pytest.fixture()
def conn():
    cfg = load_db_config("ANALYTICS_DB")
    if not cfg.dbname.endswith("_test"):
        pytest.skip("chỉ chạy trên CSDL kiểm thử")
    try:
        engine = create_engine(f"postgresql+psycopg://{cfg.user}:{cfg.password}@{cfg.host}:{cfg.port}/{cfg.dbname}")
        connection = engine.connect()
    except Exception as exc:  # noqa: BLE001
        pytest.skip(f"không kết nối được CSDL kiểm thử: {exc}")
    connection.execute(text("""
        CREATE TEMP TABLE mdl_logstore_standard_log (
            id bigserial, eventname text, userid bigint, origin text, timecreated bigint)"""))
    rows = [("\\core\\event\\course_viewed", 5, "web", BASE + 60),
            ("\\core\\event\\course_viewed", 6, "web", BASE + 120),
            ("\\core\\event\\course_viewed", 0, "web", BASE + 180),          # không gắn người dùng
            ("\\core\\event\\course_updated", 2, "cli", BASE + 200),         # tác vụ tự động
            ("\\core\\event\\course_restored", 7, "restore", BASE + 240),    # khôi phục khóa học
            ("\\core\\event\\user_login_failed", 0, "web", BASE + 300)]      # đăng nhập lỗi: vẫn đếm
    for e, u, o, t in rows:
        connection.execute(text("INSERT INTO mdl_logstore_standard_log (eventname, userid, origin, timecreated) "
                                "VALUES (:e, :u, :o, :t)"), {"e": e, "u": u, "o": o, "t": t})
    yield connection
    connection.close()
    engine.dispose()


def test_hourly_counts_only_real_users(conn):
    row = conn.execute(text(load_sql("traffic_hourly")), {
        "from_ts": BASE, "to_ts": BASE + 3600, "tz": "Asia/Ho_Chi_Minh",
        "login_event": "\\core\\event\\user_loggedin",
        "failed_login_event": "\\core\\event\\user_login_failed"}).mappings().one()
    assert row["total_requests"] == 2
    assert row["unique_users"] == 2
    assert row["failed_login_count"] == 1


def test_online_excludes_cli_and_restore(conn):
    rows = conn.execute(text(load_sql("online_logstore")), {
        "from_ts": BASE, "to_ts": BASE + 3600, "slot": 300, "tz": "Asia/Ho_Chi_Minh"}).mappings().all()
    assert sum(r["online_users"] for r in rows) == 2
