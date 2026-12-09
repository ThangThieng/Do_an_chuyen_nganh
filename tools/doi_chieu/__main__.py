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
from datetime import date, datetime, time, timedelta
from pathlib import Path

import psycopg

from database.config import PROJECT_ROOT, load_db_config
from tools.doi_chieu.tinh import (CUA_SO_NGAY, NGUONG, TZ, BaiCuaSv, bai_hieu_luc, cham, dieu_kien_lop, ngay_dia_phuong,
                                  phan_hang_bai, quan_sat_du)

SQL_DIR = Path(__file__).parent / "sql"
OUT_DIR = Path(os.getenv("LMS_DOI_CHIEU_DIR") or PROJECT_ROOT / "var" / "doi_chieu")
AS_OF = datetime.fromisoformat(os.getenv("LMS_AS_OF") or "2026-11-12T15:00:00+07:00")
LEVEL_VI = {"RED": "Nguy cơ cao", "YELLOW": "Cần lưu ý", "GREEN": "An toàn", "GRAY": "Chưa đủ dữ liệu"}


def sql(name: str) -> str:
    return (SQL_DIR / f"{name}.sql").read_text(encoding="utf-8")


def moodle_conn() -> psycopg.Connection:
    cfg = load_db_config("MOODLE_DB")
    conn = psycopg.connect(**cfg.conninfo(application_name="lms-doi-chieu"))
    conn.execute("SET default_transaction_read_only = on")
    conn.commit()
    return conn


def pham_vi(conn: psycopg.Connection, as_of: int) -> dict[int, int]:
    """{môn: ngày bắt đầu} của các môn đang thống kê. Đầu học kỳ và danh sách môn loại là CẤU HÌNH (không phải luật)."""
    from etl.config import EXCLUDED_COURSE_IDS
    from etl.transform.semester import term_start

    moc = datetime.fromtimestamp(as_of, TZ)
    p = {"as_of": as_of, "dau_ngay": int(datetime.combine(moc.date(), time(0), TZ).timestamp()),
         "dau_hoc_ky": int(term_start(moc).timestamp()), "loai_tru": list(EXCLUDED_COURSE_IDS)}
    return {int(c): int(s) for c, s in conn.execute(sql("pham_vi"), p).fetchall()}


def du_lieu_lop(conn: psycopg.Connection, course_id: int, startdate: int, as_of: int, ngay_moc: date) -> dict:
    """Phần dữ liệu cấp lớp dùng cho C2: lớp hợp lệ, ngày ghi danh, truy cập, ngày hoạt động 14 ngày, điều kiện lớp."""
    p = {"course_id": course_id, "as_of": as_of}
    rows = conn.execute(sql("lop_hop_le"), p).fetchall()
    lop = [int(u) for u, _ in rows]
    p["user_ids"] = lop
    p["dau_cua_so"] = int(datetime.combine(ngay_moc - timedelta(days=CUA_SO_NGAY - 1), time(0), TZ).timestamp())
    truy_cap = {u: (n, last) for u, n, last in conn.execute(sql("truy_cap"), p).fetchall()}
    bang_chung = dict(conn.execute(sql("bang_chung"), p).fetchall())
    ngay_hd: dict[int, set[date]] = {}
    for u, d in conn.execute(sql("ngay_hoat_dong"), p).fetchall():
        ngay_hd.setdefault(u, set()).add(d)
    dat, tv = dieu_kien_lop(ngay_hd, lop, ngay_moc)
    so_ngay = {}
    for u in lop:
        moc = max([t for t in (truy_cap.get(u, (0, None))[1], bang_chung.get(u)) if t is not None], default=None)
        so_ngay[u] = None if moc is None else (ngay_moc - ngay_dia_phuong(moc)).days
    return dict(course_id=course_id, startdate=startdate, lop=lop, ghi_danh={int(u): g for u, g in rows},
                truy_cap=truy_cap, bang_chung=bang_chung, ngay_hd=ngay_hd, dat=dat, trung_vi=tv, so_ngay=so_ngay)


def khong_hd_moi_mon(cac_lop: list[dict]) -> set[int]:
    """SV học >= 2 môn trong phạm vi, môn nào cũng không hoạt động quá 14 ngày, và ít nhất một môn là lớp dùng Moodle đều."""
    theo_sv: dict[int, list[tuple[bool, bool]]] = {}
    for m in cac_lop:
        for u in m["lop"]:
            d = m["so_ngay"][u]
            theo_sv.setdefault(u, []).append((d is None or d > NGUONG["ngay_do"], m["dat"]))
    return {u for u, ds in theo_sv.items() if len(ds) >= 2 and all(i for i, _ in ds) and any(g for _, g in ds)}


def tinh_mon(conn: psycopg.Connection, m: dict, moi_mon: set[int], as_of: int, ngay_moc: date,
             dau_nhat_ky: date | None) -> dict[int, object]:
    """Tính kết quả SQL cho MỌI SV hợp lệ của môn (cần cả lớp cho tỷ lệ nộp của từng bài và điều kiện lớp)."""
    p = {"course_id": m["course_id"], "as_of": as_of, "user_ids": m["lop"]}
    rows = conn.execute(sql("bai_tap"), p).fetchall()
    bai_lop = [(u, BaiCuaSv(loai, int(bid), int(han) if han else None, int(nop) if nop else None, bool(ad),
                            ten or "", nguon or "duedate", int(nhom or 0)))
               for u, loai, bid, ten, han, nguon, nhom, nop, _gh, ad in rows]
    co_gioi_han_nhom = any(r[8] for r in rows)
    chuyen_can = {u: (float(d), float(t)) for u, d, t, _n in conn.execute(sql("chuyen_can"), p).fetchall()}
    so_ngay_dd = int(conn.execute(sql("so_ngay_diem_danh"), p).fetchone()[0])

    hieu_luc = phan_hang_bai(bai_hieu_luc(bai_lop, as_of), as_of, m["startdate"], m["ghi_danh"])
    out = {}
    for u in m["lop"]:
        n, last = m["truy_cap"].get(u, (0, None))
        g = m["ghi_danh"].get(u)
        quan_sat = quan_sat_du(ngay_moc, ngay_dia_phuong(m["startdate"]), ngay_dia_phuong(g) if g else None,
                               dau_nhat_ky)
        kq = cham(ngay_moc=ngay_moc, as_of=as_of, ngay_hd=len(m["ngay_hd"].get(u, ())), trung_vi_lop=m["trung_vi"],
                  xet_c2=m["dat"] and quan_sat, log_cuoi=last, bang_chung=m["bang_chung"].get(u),
                  bai=[b for uu, b in hieu_luc if uu == u], chuyen_can=chuyen_can.get(u), so_ngay_diem_danh=so_ngay_dd,
                  khong_hd_moi_mon=u in moi_mon, luot_14=int(n))
        kq.so_ngay_diem_danh = so_ngay_dd
        kq.trung_vi_lop = m["trung_vi"]
        if u in moi_mon:
            kq.ghi_chu.append("không hoạt động ở mọi môn đang học: C2 = 2")
        elif not m["dat"]:
            kq.ghi_chu.append("lớp chưa dùng Moodle đều: không xét C2")
        elif not quan_sat:
            kq.ghi_chu.append("chưa quan sát đủ 14 ngày: không xét C2")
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
        ("Bài được tính (qua hạn 24 giờ)", kq.bai_toi_han, web["total_assignments"]),
        ("Bài đã nộp", kq.bai_da_nop, web["submitted_assignments"]),
        ("Bài nộp trễ", kq.bai_tre, web["late_submissions"]),
        ("Số ngày môn đã điểm danh", kq.so_ngay_diem_danh, web.get("attendance_days")),
        ("Tỷ lệ vắng (%)", kq.ty_le_vang, None if web["absence_rate"] is None else float(web["absence_rate"])),
        ("C1 vắng học", kq.c1, web["score_attendance"]),
        ("C2 không tương tác", kq.c2, web["score_inactivity"]),
        ("C3 thiếu bài", kq.c3, web["score_assignment"]),
        ("Mức", LEVEL_VI[kq.muc], LEVEL_VI[web["risk_level"]]),
    ]
    inputs = web.get("risk_inputs")
    if inputs:                                  # API trả đầu vào luật v2 thì so thêm
        pairs += [("Số ngày hoạt động 14 ngày", kq.ngay_hoat_dong, inputs.get("active_days_14d")),
                  ("Bài mạnh / thiếu bài mạnh", (kq.bai_manh, kq.thieu_manh),
                   (inputs.get("strong_total"), inputs.get("strong_missing")))]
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

    lines = [f"# Kết quả đối chiếu số liệu (luật v2) – mốc {AS_OF.isoformat()}", "",
             "Cột SQL: truy vấn độc lập trên `mdl_*` (`tools/doi_chieu/sql/`). Cột Web: "
             "`GET /api/v1/admin/courses/{môn}/students/{SV}`. Mã SV là mã nội bộ Moodle.", ""]
    khop = tong = 0
    with moodle_conn() as conn, TestClient(app) as client:
        # C2 cần cờ "không hoạt động ở mọi môn": tính phần cấp lớp cho mọi môn trong phạm vi thống kê
        dau = conn.execute(sql("dau_nhat_ky")).fetchone()[0]
        dau_nhat_ky = ngay_dia_phuong(dau) if dau else None
        cac_lop = {cid: du_lieu_lop(conn, cid, start, as_of, ngay_moc) for cid, start in pham_vi(conn, as_of).items()}
        moi_mon = khong_hd_moi_mon(list(cac_lop.values()))
        ket_qua_mon = {}
        for course_id in args.course:
            if course_id not in cac_lop:
                lines += [f"## Môn {course_id}", "", "Môn không thuộc phạm vi thống kê tại mốc này.", ""]
                continue
            ket_qua_mon[course_id] = tinh_mon(conn, cac_lop[course_id], moi_mon, as_of, ngay_moc, dau_nhat_ky)
        for course_id, ket_qua in ket_qua_mon.items():
            users = [u for u in args.user if u in ket_qua or web_detail(client, headers, course_id, u)]
            if not users:
                continue
            some = next(iter(ket_qua.values()))
            lines += [f"## Môn {course_id}", "",
                      f"Lớp hợp lệ: {len(ket_qua)} SV · trung vị số ngày hoạt động 14 ngày: {some.trung_vi_lop:g} · "
                      f"lớp dùng Moodle đều: {'có' if cac_lop[course_id]['dat'] else 'không'} · "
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
            for course_id, ket_qua in ket_qua_mon.items():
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
