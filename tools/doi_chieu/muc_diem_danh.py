"""
E1.03 – danh sách mục điểm danh của các môn đang thống kê (phụ lục báo cáo, đề xuất mục 5).

    python -m tools.doi_chieu.muc_diem_danh          # ghi var/doi_chieu/muc_diem_danh.md

Danh sách môn lấy từ snapshot rủi ro mới nhất trong CSDL phân tích; mọi kết nối chỉ đọc.
Nhóm của môn: "được chấm" (có điểm, đủ 3 ngày điểm danh), "dưới 3 ngày", "có mục chưa có điểm"; môn không có mục ghi riêng.
"""
from __future__ import annotations

import sys
from collections import defaultdict

import psycopg

from database.config import load_db_config
from tools.doi_chieu.__main__ import AS_OF, OUT_DIR, moodle_conn, sql

MIN_DAYS = 3


def course_ids() -> list[int]:
    cfg = load_db_config("ANALYTICS_DB")
    with psycopg.connect(**cfg.conninfo(application_name="lms-doi-chieu")) as conn:
        conn.execute("SET default_transaction_read_only = on")
        return [r[0] for r in conn.execute("""
            SELECT DISTINCT course_id FROM analytics.fact_student_risk_summary
            WHERE snapshot_date = (SELECT MAX(snapshot_date) FROM analytics.fact_student_risk_summary)
            ORDER BY 1""").fetchall()]


def nhom(so_diem_mon: int, so_ngay: int) -> str:
    if so_diem_mon == 0:
        return "có mục chưa có điểm"
    return "được chấm" if so_ngay >= MIN_DAYS else f"dưới {MIN_DAYS} ngày"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ids = course_ids()
    with moodle_conn() as conn:
        rows = conn.execute(sql("muc_diem_danh"), {"course_ids": ids, "as_of": int(AS_OF.timestamp())}).fetchall()
    by_course = defaultdict(list)
    for r in rows:
        by_course[r[0]].append(r)
    lines = [f"# Mục điểm danh trong sổ điểm – {len(ids)} môn đang thống kê", "",
             "| Môn | Mục điểm danh | Số điểm đã nhập | Số ngày đã điểm danh | Nhóm của môn |", "|---|---|---|---|---|"]
    dem = defaultdict(int)
    for cid, items in by_course.items():
        g = nhom(sum(i[4] for i in items), items[0][5])
        dem[g] += 1
        for i in items:
            lines.append(f"| {i[1]} | {i[3]} | {i[4]} | {i[5]} | {g} |")
    khong_co = len(ids) - len(by_course)
    lines += ["", f"**{len(rows)} mục ở {len(by_course)} môn.** Theo nhóm: "
              + ", ".join(f"{k} {v} môn" for k, v in sorted(dem.items()))
              + f"; không có mục điểm danh: {khong_co} môn.", ""]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / "muc_diem_danh.md"
    out.write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines[-2:]))
    print(f"Đã ghi {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
