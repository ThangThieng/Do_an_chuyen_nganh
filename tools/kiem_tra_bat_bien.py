"""
Kiểm tra bất biến (kế hoạch E1.01, Phần F1): việc sửa giao diện / API / ETL mới KHÔNG được làm đổi
  - mức rủi ro, điểm, điểm tiêu chí, bộ luật của mọi dòng fact_student_risk_summary (mọi ngày),
  - số Đỏ / Vàng / Xanh / Chưa đủ dữ liệu của fact_course_progress_daily,
  - bảng luật risk_rule_set,
  - dữ liệu gốc moodle_src (số dòng + checksum từng bảng mdl_*).

    python -m tools.kiem_tra_bat_bien moc --ten gd0        # chụp mốc vào var/bat_bien/
    python -m tools.kiem_tra_bat_bien so  --moc gd0        # so hiện trạng với mốc; mã thoát 0 = đạt, 1 = có khác

Chỉ đọc CSDL: mọi kết nối mở ở chế độ read-only. Kết quả ghi vào var/bat_bien/ (ngoài Git).
CSDL dùng theo .env (ANALYTICS_DB_*, MOODLE_DB_*); kiểm thử trỏ sang bản sao *_test qua tests/conftest.py.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import json
import os
import sys
from datetime import date
from pathlib import Path

import psycopg

from database.config import PROJECT_ROOT, load_db_config

OUT_DIR = Path(os.getenv("LMS_BAT_BIEN_DIR") or PROJECT_ROOT / "var" / "bat_bien")
EXPECTED_LEVELS_DAY = date(2026, 11, 12)
RISK_SQL = """
    SELECT snapshot_date, course_id, user_id, risk_level, risk_score, score_attendance, score_inactivity,
           score_assignment, rule_set_id
    FROM analytics.fact_student_risk_summary
    ORDER BY snapshot_date, course_id, user_id"""
PROGRESS_SQL = """
    SELECT stat_date, course_id, red_count, yellow_count, green_count, gray_count
    FROM analytics.fact_course_progress_daily
    ORDER BY stat_date, course_id"""
RULES_SQL = """
    SELECT rule_set_id, scope, course_id, version_no, label, preset, params, is_active
    FROM analytics.risk_rule_set ORDER BY rule_set_id"""
LEVELS_SQL = """
    SELECT risk_level, COUNT(*) FROM analytics.fact_student_risk_summary
    WHERE snapshot_date = %s GROUP BY 1 ORDER BY 1"""


def _connect(prefix: str) -> psycopg.Connection:
    cfg = load_db_config(prefix)
    conn = psycopg.connect(**cfg.conninfo(application_name="lms-kiem-tra-bat-bien"))
    conn.execute("SET default_transaction_read_only = on")
    conn.execute("SET statement_timeout = '600s'")
    conn.commit()
    return conn


def _rows(conn: psycopg.Connection, query: str, params=None) -> list[list[str]]:
    return [["" if v is None else str(v) for v in row] for row in conn.execute(query, params).fetchall()]


def moodle_checksums(conn: psycopg.Connection, skip_log_checksum: bool = False) -> dict[str, dict]:
    """Số dòng + md5 của từng bảng mdl_* (md5 từng dòng rồi gộp theo thứ tự id, hoặc theo nội dung nếu không có id)."""
    tables = [r[0] for r in conn.execute("""
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name LIKE 'mdl\\_%' ORDER BY 1""").fetchall()]
    result = {}
    for table in tables:
        has_id = conn.execute("""SELECT 1 FROM information_schema.columns
                                 WHERE table_schema = 'public' AND table_name = %s AND column_name = 'id'""",
                              (table,)).fetchone() is not None
        if skip_log_checksum and table == "mdl_logstore_standard_log":
            count, max_id = conn.execute(f"SELECT COUNT(*), MAX(id) FROM {table}").fetchone()
            result[table] = {"rows": count, "checksum": f"max_id={max_id}"}
            continue
        order = "t.id" if has_id else "md5(t::text)"
        count, checksum = conn.execute(
            f"SELECT COUNT(*), md5(COALESCE(string_agg(md5(t::text), '' ORDER BY {order}), '')) FROM {table} t").fetchone()
        result[table] = {"rows": count, "checksum": checksum}
    return result


def capture(skip_log_checksum: bool = False) -> dict:
    with _connect("ANALYTICS_DB") as a:
        snapshot = {
            "risk": _rows(a, RISK_SQL),
            "progress": _rows(a, PROGRESS_SQL),
            "rules": _rows(a, RULES_SQL),
            "levels": dict((lv, int(n)) for lv, n in a.execute(LEVELS_SQL, (EXPECTED_LEVELS_DAY,)).fetchall()),
        }
    with _connect("MOODLE_DB") as m:
        snapshot["moodle"] = moodle_checksums(m, skip_log_checksum)
    return snapshot


def _write_csv(path: Path, rows: list[list[str]]) -> None:
    with gzip.open(path, "wt", encoding="utf-8", newline="") as fh:
        csv.writer(fh).writerows(rows)


def _read_csv(path: Path) -> list[list[str]]:
    with gzip.open(path, "rt", encoding="utf-8", newline="") as fh:
        return [row for row in csv.reader(fh)]


def save(name: str, snapshot: dict, out_dir: Path = OUT_DIR) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    _write_csv(out_dir / f"{name}_risk.csv.gz", snapshot["risk"])
    _write_csv(out_dir / f"{name}_progress.csv.gz", snapshot["progress"])
    (out_dir / f"{name}_meta.json").write_text(json.dumps(
        {"rules": snapshot["rules"], "levels": snapshot["levels"], "moodle": snapshot["moodle"]},
        ensure_ascii=False, indent=1), encoding="utf-8")


def load(name: str, out_dir: Path = OUT_DIR) -> dict:
    meta = json.loads((out_dir / f"{name}_meta.json").read_text(encoding="utf-8"))
    return {"risk": _read_csv(out_dir / f"{name}_risk.csv.gz"),
            "progress": _read_csv(out_dir / f"{name}_progress.csv.gz"), **meta}


def _diff_keyed(old: list[list[str]], new: list[list[str]], key_len: int) -> tuple[int, list[str]]:
    before = {tuple(r[:key_len]): r[key_len:] for r in old}
    after = {tuple(r[:key_len]): r[key_len:] for r in new}
    changed = [k for k in before.keys() | after.keys() if before.get(k) != after.get(k)]
    samples = [f"{k}: {before.get(k)} -> {after.get(k)}" for k in sorted(changed)[:5]]
    return len(changed), samples


def compare(baseline: dict, current: dict) -> list[str]:
    """Trả danh sách vi phạm (rỗng = đạt)."""
    problems = []
    if current["levels"] != baseline["levels"]:
        problems.append(f"Số lượt theo mức ngày {EXPECTED_LEVELS_DAY}: mốc {baseline['levels']}, nay {current['levels']}")
    for label, key_len in (("risk", 3), ("progress", 2)):
        n, samples = _diff_keyed(baseline[label], current[label], key_len)
        if n:
            problems.append(f"{label}: {n} dòng khác mốc. Ví dụ: " + " | ".join(samples))
    if [list(map(str, r)) for r in current["rules"]] != [list(map(str, r)) for r in baseline["rules"]]:
        problems.append("risk_rule_set khác mốc")
    for table in sorted(baseline["moodle"].keys() | current["moodle"].keys()):
        old, new = baseline["moodle"].get(table), current["moodle"].get(table)
        if old != new:
            problems.append(f"moodle {table}: mốc {old}, nay {new}")
    return problems


def env_problems() -> list[str]:
    problems = []
    if (os.getenv("LMS_AS_OF") or "").strip() != "2026-11-12T15:00:00+07:00":
        problems.append(f"LMS_AS_OF = {os.getenv('LMS_AS_OF')!r} (phải là 2026-11-12T15:00:00+07:00)")
    if (os.getenv("MESSAGING_ALLOW_LIVE") or "").strip().lower() in ("1", "true", "yes"):
        problems.append("MESSAGING_ALLOW_LIVE đang bật")
    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Chụp mốc / so bất biến dữ liệu (chỉ đọc)")
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_moc = sub.add_parser("moc", help="chụp mốc")
    p_moc.add_argument("--ten", required=True)
    p_so = sub.add_parser("so", help="so với mốc")
    p_so.add_argument("--moc", required=True)
    for p in (p_moc, p_so):
        p.add_argument("--bo-qua-checksum-log", action="store_true",
                       help="bảng nhật ký chỉ so số dòng + MAX(id) (nhanh hơn)")
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8")

    current = capture(args.bo_qua_checksum_log)
    if args.cmd == "moc":
        save(args.ten, current)
        print(f"Đã chụp mốc '{args.ten}' vào {OUT_DIR}: {len(current['risk'])} dòng rủi ro, "
              f"{len(current['progress'])} dòng tiến độ, {len(current['moodle'])} bảng mdl_*, mức ngày "
              f"{EXPECTED_LEVELS_DAY}: {current['levels']}")
        return 0

    problems = compare(load(args.moc), current) + env_problems()
    print(f"Mức ngày {EXPECTED_LEVELS_DAY}: {current['levels']} | rủi ro {len(current['risk'])} dòng | "
          f"tiến độ {len(current['progress'])} dòng | {len(current['moodle'])} bảng mdl_*")
    if problems:
        print("KHÔNG ĐẠT:")
        for p in problems:
            print("  -", p)
        return 1
    print(f"ĐẠT: không có khác biệt nào so với mốc '{args.moc}'.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
