"""Phần tính toán thuần của bộ đối chiếu: luật mặc định viết lại độc lập với etl/transform/risk_rules.py."""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date, datetime
from fractions import Fraction
from statistics import median
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Ho_Chi_Minh")

# Luật mặc định của trường (TONG_HOP_WEB.md mục 8; risk_rule_set GLOBAL v1). Không đọc từ etl/config.py để độc lập.
NGUONG = dict(vang_vang=Fraction(15, 100), vang_do=Fraction(30, 100),
              ngay_vang=7, ngay_do=14, ty_le_tuong_tac_thap=Fraction(1, 2),
              thieu_vang=Fraction(20, 100), thieu_do=Fraction(60, 100))
TONG_DO = 4                 # tổng điểm >= 4 (co theo số tiêu chí áp dụng) -> Nguy cơ cao
SO_TIEU_CHI_DO = 2          # >= 2 tiêu chí ở mức 2 -> Nguy cơ cao
SO_NGAY_DIEM_DANH_TOI_THIEU = 3


@dataclass
class BaiCuaSv:
    loai: str
    bai_id: int
    han: int | None
    luc_nop: int | None
    ap_dung: bool


@dataclass
class KetQuaSv:
    hop_le: bool
    luot_14_ngay: int = 0
    hoat_dong_cuoi: datetime | None = None
    so_ngay_chua_vao: int | None = None
    bai_toi_han: int = 0
    bai_da_nop: int = 0
    bai_tre: int = 0
    ty_le_vang: float | None = None
    c1: int = 0
    c2: int = 0
    c3: int = 0
    muc: str = "GREEN"
    ghi_chu: list[str] = field(default_factory=list)


def ty_le_co_mat(diem: float, toi_da: float) -> int:
    """Phần trăm có mặt, làm tròn nửa lên về số nguyên 0–100."""
    r = min(max(diem / toi_da, 0.0), 1.0) if toi_da > 0 else 0.0
    return int(math.floor(r * 100 + 0.5))


def bai_hieu_luc(bai_lop: list[tuple[int, BaiCuaSv]], as_of: int) -> list[tuple[int, BaiCuaSv]]:
    """Bỏ bài không có hạn, bài không áp dụng cho SV, và bài ĐÃ TỚI HẠN mà cả lớp không ai nộp (mục đăng tài liệu)."""
    co_han = [(u, b) for u, b in bai_lop if b.han and b.ap_dung]
    co_nguoi_nop = {(b.loai, b.bai_id) for _, b in co_han if b.luc_nop is not None}
    return [(u, b) for u, b in co_han if not (b.han < as_of and (b.loai, b.bai_id) not in co_nguoi_nop)]


def muc_tieu_chi(tu: int, mau: int, vang: Fraction, do: Fraction) -> int:
    ty_le = Fraction(tu, mau)
    return 2 if ty_le >= do else 1 if ty_le >= vang else 0


def cham(*, ngay_moc: date, as_of: int, luot_14: int, trung_vi_lop: float, log_cuoi: int | None,
         bang_chung: int | None, bai: list[BaiCuaSv], chuyen_can: tuple[float, float] | None,
         so_ngay_diem_danh: int) -> KetQuaSv:
    kq = KetQuaSv(hop_le=True, luot_14_ngay=luot_14)
    moc_cuoi = max([t for t in (log_cuoi, bang_chung) if t is not None], default=None)
    if moc_cuoi is not None:
        kq.hoat_dong_cuoi = datetime.fromtimestamp(moc_cuoi, TZ)
        kq.so_ngay_chua_vao = (ngay_moc - kq.hoat_dong_cuoi.date()).days

    # C1 – chuyên cần theo sổ điểm, chỉ chấm khi môn đã điểm danh đủ số ngày tối thiểu
    tong_buoi = vang = 0
    if chuyen_can is not None:
        co_mat = ty_le_co_mat(*chuyen_can)
        if so_ngay_diem_danh >= SO_NGAY_DIEM_DANH_TOI_THIEU:
            tong_buoi, vang = 100, 100 - co_mat
        else:
            kq.ghi_chu.append(f"môn mới điểm danh {so_ngay_diem_danh} ngày: không chấm chuyên cần")
    if tong_buoi:
        kq.ty_le_vang = round(100 * vang / tong_buoi, 2)
        kq.c1 = muc_tieu_chi(vang, tong_buoi, NGUONG["vang_vang"], NGUONG["vang_do"])

    # C2 – không tương tác
    d = kq.so_ngay_chua_vao
    thap = trung_vi_lop > 0 and Fraction(luot_14) < NGUONG["ty_le_tuong_tac_thap"] * Fraction(str(trung_vi_lop))
    kq.c2 = 2 if d is None or d > NGUONG["ngay_do"] else 1 if d > NGUONG["ngay_vang"] or thap else 0

    # C3 – thiếu bài
    toi_han = [b for b in bai if b.han < as_of]
    kq.bai_toi_han = len(toi_han)
    kq.bai_da_nop = sum(b.luc_nop is not None for b in toi_han)
    kq.bai_tre = sum(b.luc_nop is not None and b.luc_nop > b.han for b in toi_han)
    if kq.bai_toi_han:
        kq.c3 = muc_tieu_chi(kq.bai_toi_han - kq.bai_da_nop, kq.bai_toi_han, NGUONG["thieu_vang"], NGUONG["thieu_do"])

    so_tieu_chi = 1 + (tong_buoi > 0) + (kq.bai_toi_han > 0)
    tong = kq.c1 + kq.c2 + kq.c3
    nguong_tong = -(-TONG_DO * so_tieu_chi // 3)
    do = kq.c2 == 2 or sum(x == 2 for x in (kq.c1, kq.c2, kq.c3)) >= SO_TIEU_CHI_DO or tong >= nguong_tong
    kq.muc = "RED" if do else "YELLOW" if tong >= 1 else "GREEN"
    return kq


def trung_vi(gia_tri: list[int]) -> float:
    return float(median(gia_tri)) if gia_tri else 0.0
