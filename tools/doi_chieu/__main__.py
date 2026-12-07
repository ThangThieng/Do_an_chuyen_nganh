"""
Chạy bộ đối chiếu (E1.02):

    python -m tools.doi_chieu --course 13734 --course 13566 \
        --user 38001 --user 37889 --user 37864 --user 21623 --user 25122

Với mỗi SV (thuộc một trong các môn đã chọn) in và ghi bảng Markdown "Chỉ số · SQL · Web · Khớp" vào
var/doi_chieu/ket_qua_<ngày>.md (ngoài Git: chỉ dùng mã nội bộ, không ghi họ tên / MSSV).
Danh sách mục điểm danh (E1.03): python -m tools.doi_chieu.muc_diem_danh
"""
from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime
from pathlib import Path

import psycopg

from database.config import PROJECT_ROOT, load_db_config
from tools.doi_chieu.tinh import TZ, BaiCuaSv, bai_hieu_luc, cham, trung_vi

SQL_DIR = Path(__file__).parent / "sql"
OUT_DIR = Path(os.getenv("LMS_DOI_CHIEU_DIR") or PROJECT_ROOT / "var" / "doi_chieu")
AS_OF = datetime.fromisoformat(os.getenv("LMS_AS_OF") or "2026-11-12T15:00:00+07:00")
LEVEL_VI = {"RED": "Nguy cơ cao", "YELLOW": "Cần lưu ý", "GREEN": "An toàn"}


def sql(name: str) -> str:
    return (SQL_DIR / f"{name}.sql").read_text(encoding="utf-8")


def moodle_conn() -> psycopg.Connection:
    cfg = load_db_config("MOODLE_DB")
    conn = psycopg.connect(**cfg.conninfo(application_name="lms-doi-chieu"))
    conn.execute("SET default_transaction_read_only = on")
    conn.commit()
    return conn


def tinh_mon(conn: psycopg.Connection, course_id: int, as_of: int, ngay_moc: date) -> dict[int, object]:
    """Tính kết quả SQL cho MỌI SV hợp lệ của môn (cần cả lớp cho trung vị và bài "cả lớp không ai nộp")."""
    p = {"course_id": course_id, "as_of": as_of}
    lop = [r[0] for r in conn.execute(sql("lop_hop_le"), p).fetchall()]
    p["user_ids"] = lop
    truy_cap = {u: (n, last) for u, n, last in conn.execute(sql("truy_cap"), p).fetchall()}
    bang_chung = dict(conn.execute(sql("bang_chung"), p).fetchall())
    bai_lop = [(u, BaiCuaSv(loai, int(bid), int(han) if han else None, int(nop) if nop else None, bool(ad)))
               for u, loai, bid, _ten, han, nop, _gh, ad in conn.execute(sql("bai_tap"), p).fetchall()]
    chuyen_can = {u: (float(d), float(m)) for u, d, m, _n in conn.execute(sql("chuyen_can"), p).fetchall()}
    so_ngay = int(conn.execute(sql("so_ngay_diem_danh"), p).fetchone()[0])
    co_gioi_han_nhom = any(r[6] for r in conn.execute(sql("bai_tap"), p).fetchall())

    hieu_luc = bai_hieu_luc(bai_lop, as_of)
    tm = trung_vi([truy_cap.get(u, (0, None))[0] for u in lop])
    out = {}
    for u in lop:
        n, last = truy_cap.get(u, (0, None))
        kq = cham(ngay_moc=ngay_moc, as_of=as_of, luot_14=int(n), trung_vi_lop=tm, log_cuoi=last,
                  bang_chung=bang_chung.get(u), bai=[b for uu, b in hieu_luc if uu == u],
                  chuyen_can=chuyen_can.get(u), so_ngay_diem_danh=so_ngay)
        kq.so_ngay_diem_danh = so_ngay
        kq.trung_vi_lop = tm
        if co_gioi_han_nhom:
            kq.ghi_chu.append("môn có bài giới hạn theo nhóm")
        out[u] = kq
    return out


def web_detail(client, headers, course_id: int, user_id: int) -> dict | None:
    r = client.get(f"/api/v1/admin/courses/{course_id}/students/{user_id}", headers=headers)
    return r.json() if r.status_code == 200 else None


def _ngay(value) -> str:
    if value is None:
        return "–"
    if isinstance(value, str):
        value = datetime.fromisoformat(value)
    return value.astimezone(TZ).strftime("%d/%m/%Y")


def dong_so_sanh(kq, web: dict | None) -> list[tuple[str, object, object]]:
    if web is None:
        return [("Ghi danh hợp lệ", "có" if kq else "không", "không có trong lớp")]
    pairs = [
        ("Ghi danh hợp lệ", "có", "có"),
        ("Lượt truy cập 14 ngày", kq.luot_14_ngay, web["access_count_14d"]),
        ("Ngày hoạt động cuối", _ngay(kq.hoat_dong_cuoi), _ngay(web["last_access_time"])),
        ("Số ngày chưa vào môn", kq.so_ngay_chua_vao, web["days_since_last_access"]),
        ("Bài đã tới hạn", kq.bai_toi_han, web["total_assignments"]),
        ("Bài đã nộp", kq.bai_da_nop, web["submitted_assignments"]),
        ("Bài nộp trễ", kq.bai_tre, web["late_submissions"]),
        ("Số ngày môn đã điểm danh", kq.so_ngay_diem_danh, web.get("attendance_days")),
        ("Tỷ lệ vắng (%)", kq.ty_le_vang, None if web["absence_rate"] is None else float(web["absence_rate"])),
        ("C1 vắng học", kq.c1, web["score_attendance"]),
        ("C2 không tương tác", kq.c2, web["score_inactivity"]),
        ("C3 thiếu bài", kq.c3, web["score_assignment"]),
        ("Mức", LEVEL_VI[kq.muc], LEVEL_VI[web["risk_level"]]),
    ]
    return pairs


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Đối chiếu số liệu web với SQL trên mdl_* (chỉ đọc)")
    parser.add_argument("--course", type=int, action="append", required=True)
    parser.add_argument("--user", type=int, action="append", required=True)
    parser.add_argument("--admin-id", type=int, default=2, help="user_id tài khoản quản trị dùng để gọi API (GET)")
    parser.add_argument("--ca-lop", action="store_true", help="đối chiếu thêm mọi SV của các môn đã chọn")
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8")

    from fastapi.testclient import TestClient

    from backend.app.core.security import create_access_token
    from backend.app.main import app

    as_of = int(AS_OF.timestamp())
    ngay_moc = AS_OF.astimezone(TZ).date()
    token, _ = create_access_token(args.admin_id, "ADMIN")
    headers = {"Authorization": f"Bearer {token}"}

    lines = [f"# Kết quả đối chiếu số liệu – mốc {AS_OF.isoformat()}", "",
             "Cột SQL: truy vấn độc lập trên `mdl_*` (`tools/doi_chieu/sql/`). Cột Web: "
             "`GET /api/v1/admin/courses/{môn}/students/{SV}`. Mã SV là mã nội bộ Moodle.", ""]
    khop = tong = 0
    with moodle_conn() as conn, TestClient(app) as client:
        for course_id in args.course:
            ket_qua = tinh_mon(conn, course_id, as_of, ngay_moc)
            users = [u for u in args.user if u in ket_qua or web_detail(client, headers, course_id, u)]
            if not users:
                continue
            some = next(iter(ket_qua.values()))
            lines += [f"## Môn {course_id}", "",
                      f"Lớp hợp lệ: {len(ket_qua)} SV · trung vị lượt 14 ngày của lớp: {some.trung_vi_lop:g} · "
                      f"số ngày đã điểm danh: {some.so_ngay_diem_danh}", ""]
            for u in users:
                kq = ket_qua.get(u)
                web = web_detail(client, headers, course_id, u)
                lines += [f"### SV {u}", "", "| Chỉ số | SQL | Web | Khớp |", "|---|---|---|---|"]
                for ten, a, b in dong_so_sanh(kq, web):
                    ok = a == b
                    khop += ok
                    tong += 1
                    lines.append(f"| {ten} | {'–' if a is None else a} | {'–' if b is None else b} | "
                                 f"{'có' if ok else '**KHÔNG**'} |")
                if kq and kq.ghi_chu:
                    lines += ["", "Ghi chú: " + "; ".join(dict.fromkeys(kq.ghi_chu)) + "."]
                lines.append("")
        if args.ca_lop:
            lines += ["## Đối chiếu cả lớp", "", "| Môn | Số SV | Số ô so sánh | Khớp | Chỉ số lệch |", "|---|---|---|---|---|"]
            for course_id in args.course:
                ket_qua = tinh_mon(conn, course_id, as_of, ngay_moc)
                o = k = 0
                lech: dict[str, int] = {}
                for u, kq in ket_qua.items():
                    for ten, a, b in dong_so_sanh(kq, web_detail(client, headers, course_id, u)):
                        o += 1
                        k += a == b
                        if a != b:
                            lech[ten] = lech.get(ten, 0) + 1
                khop += k
                tong += o
                lines.append(f"| {course_id} | {len(ket_qua)} | {o} | {k} | "
                             f"{', '.join(f'{t} ({n})' for t, n in lech.items()) or '–'} |")
            lines.append("")
    lines += [f"**Tổng: khớp {khop}/{tong} dòng.**", ""]
    text = "\n".join(lines)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f"ket_qua_{date.today():%Y%m%d}.md"
    out.write_text(text, encoding="utf-8")
    print(text)
    print(f"Đã ghi {out}")
    return 0 if khop == tong else 1


if __name__ == "__main__":
    sys.exit(main())
