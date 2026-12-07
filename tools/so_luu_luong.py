"""
E1.05 – số tóm tắt lưu lượng để ghi trước / sau khi sửa truy vấn (chỉ đọc).

    python -m tools.so_luu_luong
"""
from __future__ import annotations

import json
import sys

import psycopg

from database.config import load_db_config


def tom_tat() -> dict:
    cfg = load_db_config("ANALYTICS_DB")
    with psycopg.connect(**cfg.conninfo(application_name="lms-so-luu-luong")) as conn:
        conn.execute("SET default_transaction_read_only = on")
        tong, users, gio, peak = conn.execute("""
            SELECT SUM(total_requests), SUM(unique_users), COUNT(*), COUNT(*) FILTER (WHERE is_peak_hour)
            FROM analytics.fact_server_traffic_hourly""").fetchone()
        by_hour = conn.execute("""
            SELECT hour_of_day, AVG(total_requests)::float8 FROM analytics.fact_server_traffic_hourly
            WHERE stat_date < (SELECT MAX(stat_date) FROM analytics.fact_server_traffic_hourly)
            GROUP BY 1 ORDER BY 2 DESC""").fetchall()
        online = conn.execute("""
            SELECT SUM(online_users), MAX(online_users) FROM analytics.etl_online_snapshot""").fetchone()
    mean = sum(v for _, v in by_hour) / len(by_hour)
    return {
        "tong_luot": int(tong), "tong_nguoi_theo_gio": int(users), "so_gio": gio, "gio_cao_diem": peak,
        "gio_dong_nhat": by_hour[0][0], "tb_gio_dong_nhat": round(by_hour[0][1], 1),
        "he_so_gap": round(by_hour[0][1] / mean, 2),
        "gio_vang_nhat": [h for h, _ in by_hour[-3:]],
        "tong_mau_online": int(online[0]), "online_lon_nhat": int(online[1]),
    }


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(tom_tat(), ensure_ascii=False))
