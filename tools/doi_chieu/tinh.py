"""
Phần tính toán thuần của bộ đối chiếu: luật mặc định v2 (docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md) viết lại độc lập
với etl/transform/risk_rules.py và etl/transform/student_risk.py – không import, không đọc etl/config.py.

Phạm vi đối chiếu: chuyên cần theo SỔ ĐIỂM (dữ liệu thật không có buổi của plugin Điểm danh), danh mục bài theo lớp,
C2 theo số ngày hoạt động có điều kiện lớp, thứ tự xếp mức v2 (không cộng điểm). Điểm ưu tiên không đối chiếu.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from fractions import Fraction
from statistics import median
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Ho_Chi_Minh")
NGAY_GIAY = 86_400

# ---- ngưỡng luật mặc định v2
NGUONG = dict(ngay_vang=7, ngay_do=14, ty_le_ngay_thap=Fraction(1, 2),
              thieu_vang=Fraction(20, 100), thieu_do=Fraction(60, 100))
DIEM_CC_VANG = 80               # điểm chuyên cần sổ điểm (thang 100) <= 80 -> C1 = 1
DIEM_CC_DO = 50                 # <= 50 -> C1 = 2
SO_NGAY_DIEM_DANH_TOI_THIEU = 3
# ---- danh mục bài
AN_HAN_GIAY = NGAY_GIAY         # bài chỉ được tính sau hạn + 24 giờ
HAN_CU_NGAY = 7                 # hạn sớm hơn ngày bắt đầu môn quá 7 ngày: hạn cũ do sao chép môn -> loại
TY_LE_NOP_TOI_THIEU = Fraction(30, 100)
TY_LE_BAI_MANH = Fraction(60, 100)
SO_SV_BAI_MANH = 10
TY_LE_BAI_NHOM_TOI_DA = Fraction(70, 100)
MANH, YEU, LOAI, CHUA_GIAO = "MANH", "YEU", "LOAI", "CHUA_GIAO"
# ---- C3 mức 2: >= 2 bài mạnh thiếu, trên >= 2 ngày hạn, và (>= 60% bài mạnh hoặc bỏ liền 3 ngày hạn gần nhất)
C3_DO_SO_BAI, C3_DO_SO_NGAY, C3_DO_LIEN_TIEP = 2, 2, 3
# ---- C2
CUA_SO_NGAY = 14
LOP_TOI_THIEU = 11
TY_LE_SV_HOAT_DONG_TUAN = Fraction(60, 100)
TRUNG_VI_TOI_THIEU = 2
# ---- Xanh cần bằng chứng: có C1, hoặc >= 2 bài được tính
SO_BAI_XANH = 2


@dataclass
class BaiCuaSv:
    loai: str
    bai_id: int
    han: int | None
    luc_nop: int | None
    ap_dung: bool
    ten: str = ""
    nguon_han: str = "duedate"   # extension / duedate / cutoffdate / gradingduedate / timeclose
    nop_nhom: int = 0            # mdl_assign.teamsubmission
    hang: str | None = None      # MANH / YEU / LOAI / CHUA_GIAO, None = chưa đủ 24 giờ sau hạn với cả lớp


@dataclass
class KetQuaSv:
    hop_le: bool
    luot_14_ngay: int = 0
    ngay_hoat_dong: int = 0
    hoat_dong_cuoi: datetime | None = None
    so_ngay_chua_vao: int | None = None
    bai_toi_han: int = 0
    bai_da_nop: int = 0
    bai_tre: int = 0
    bai_manh: int = 0
    thieu_manh: int = 0
    ty_le_vang: float | None = None
    c1: int | None = None
    c2: int | None = None
    c3: int | None = None
    muc: str = "GRAY"
    ghi_chu: list[str] = field(default_factory=list)


def ty_le_co_mat(diem: float, toi_da: float) -> int:
    """Phần trăm có mặt, làm tròn nửa lên về số nguyên 0–100."""
    r = min(max(diem / toi_da, 0.0), 1.0) if toi_da > 0 else 0.0
    return int(math.floor(r * 100 + 0.5))


def ngay_dia_phuong(ts: int) -> date:
    return datetime.fromtimestamp(int(ts), TZ).date()


def bai_hieu_luc(bai_lop: list[tuple[int, BaiCuaSv]], as_of: int) -> list[tuple[int, BaiCuaSv]]:
    """Bỏ bài không có hạn, bài không áp dụng cho SV, và bài ĐÃ TỚI HẠN mà cả lớp không ai nộp (mục đăng tài liệu)."""
    co_han = [(u, b) for u, b in bai_lop if b.han and b.ap_dung]
    co_nguoi_nop = {(b.loai, b.bai_id) for _, b in co_han if b.luc_nop is not None}
    return [(u, b) for u, b in co_han if not (b.han < as_of and (b.loai, b.bai_id) not in co_nguoi_nop)]


def da_tinh(b: BaiCuaSv, as_of: int) -> bool:
    """Bài đã qua hạn + 24 giờ ân hạn."""
    return b.han + AN_HAN_GIAY <= as_of


def phan_hang_bai(bai_lop: list[tuple[int, BaiCuaSv]], as_of: int, bat_dau_mon: int,
                  ghi_danh: dict[int, int | None]) -> list[tuple[int, BaiCuaSv]]:
    """
    Gán hạng cho từng (SV, bài) theo tỷ lệ nộp của chính lớp đó, trong số SV đã qua hạn + 24 giờ và được giao bài
    (ghi danh trước hạn): CHUA_GIAO (SV ghi danh sau hạn) > LOAI (hạn cũ) > chưa tính (None) > LOAI (bài nhóm một
    người nộp hộ, hoặc < 30% lớp nộp) > MANH (>= 60%, >= 10 SV, hạn không chỉ là hạn chấm) > YEU.
    """
    def truoc_ghi_danh(u: int, b: BaiCuaSv) -> bool:
        g = ghi_danh.get(u)
        return g is not None and b.han < g

    so_sv: dict[tuple, int] = {}
    da_nop: dict[tuple, int] = {}
    for u, b in bai_lop:
        if da_tinh(b, as_of) and not truoc_ghi_danh(u, b):
            k = (b.loai, b.bai_id)
            so_sv[k] = so_sv.get(k, 0) + 1
            da_nop[k] = da_nop.get(k, 0) + (b.luc_nop is not None)
    for u, b in bai_lop:
        k = (b.loai, b.bai_id)
        ty_le = Fraction(da_nop[k], so_sv[k]) if so_sv.get(k) else None
        if truoc_ghi_danh(u, b):
            b.hang = CHUA_GIAO
        elif b.han < bat_dau_mon - HAN_CU_NGAY * NGAY_GIAY:
            b.hang = LOAI
        elif ty_le is None:
            b.hang = None
        elif (("nhóm" in b.ten.casefold() and not b.nop_nhom and ty_le < TY_LE_BAI_NHOM_TOI_DA)
              or ty_le < TY_LE_NOP_TOI_THIEU):
            b.hang = LOAI
        elif ty_le >= TY_LE_BAI_MANH and so_sv[k] >= SO_SV_BAI_MANH and b.nguon_han != "gradingduedate":
            b.hang = MANH
        else:
            b.hang = YEU
    return bai_lop


def dieu_kien_lop(ngay_hd: dict[int, set[date]], lop: list[int], ngay_moc: date) -> tuple[bool, float]:
    """
    Lớp "dùng Moodle đều" để xét C2: >= 11 SV, mỗi tuần trong 2 tuần gần nhất >= 60% SV có ít nhất 1 ngày hoạt động,
    trung vị số ngày hoạt động 14 ngày >= 2. Trả (đạt, trung vị).
    """
    if not lop:
        return False, 0.0
    tuan2 = ngay_moc - timedelta(days=6)
    tuan1 = ngay_moc - timedelta(days=CUA_SO_NGAY - 1)
    so_ngay = [len(ngay_hd.get(u, set())) for u in lop]
    co_tuan1 = sum(any(tuan1 <= d < tuan2 for d in ngay_hd.get(u, ())) for u in lop)
    co_tuan2 = sum(any(tuan2 <= d <= ngay_moc for d in ngay_hd.get(u, ())) for u in lop)
    tv = float(median(so_ngay))
    dat = (len(lop) >= LOP_TOI_THIEU and Fraction(co_tuan1, len(lop)) >= TY_LE_SV_HOAT_DONG_TUAN
           and Fraction(co_tuan2, len(lop)) >= TY_LE_SV_HOAT_DONG_TUAN and tv >= TRUNG_VI_TOI_THIEU)
    return dat, tv


def quan_sat_du(ngay_moc: date, *moc: date | None) -> bool:
    """Đã quan sát được đủ 14 ngày: mốc muộn nhất (bắt đầu môn, ghi danh, đầu nhật ký) cách ngày mốc >= 14 ngày."""
    co = [m for m in moc if m is not None]
    return not co or max(co) <= ngay_moc - timedelta(days=CUA_SO_NGAY)


def _ngay_han_lien_tiep_bo(manh: list[BaiCuaSv]) -> int:
    """Số ngày hạn gần nhất liên tiếp mà mọi bài mạnh của ngày đó đều chưa nộp."""
    theo_ngay: dict[date, bool] = {}
    for b in manh:
        d = ngay_dia_phuong(b.han)
        theo_ngay[d] = theo_ngay.get(d, False) or b.luc_nop is not None
    n = 0
    for d in sorted(theo_ngay, reverse=True):
        if theo_ngay[d]:
            break
        n += 1
    return n


def cham(*, ngay_moc: date, as_of: int, ngay_hd: int, trung_vi_lop: float, xet_c2: bool, log_cuoi: int | None,
         bang_chung: int | None, bai: list[BaiCuaSv], chuyen_can: tuple[float, float] | None,
         so_ngay_diem_danh: int, khong_hd_moi_mon: bool = False, luot_14: int = 0) -> KetQuaSv:
    """bai: các bài của SV đã qua phan_hang_bai (chỉ bài MANH / YEU đã qua hạn + 24 giờ được tính)."""
    kq = KetQuaSv(hop_le=True, luot_14_ngay=luot_14, ngay_hoat_dong=ngay_hd)
    moc_cuoi = max([t for t in (log_cuoi, bang_chung) if t is not None], default=None)
    if moc_cuoi is not None:
        kq.hoat_dong_cuoi = datetime.fromtimestamp(moc_cuoi, TZ)
        kq.so_ngay_chua_vao = (ngay_moc - kq.hoat_dong_cuoi.date()).days

    # C1 – điểm chuyên cần trong sổ điểm (proxy cả kỳ), chỉ chấm khi môn đã điểm danh đủ số ngày tối thiểu
    if chuyen_can is not None:
        co_mat = ty_le_co_mat(*chuyen_can)
        if so_ngay_diem_danh >= SO_NGAY_DIEM_DANH_TOI_THIEU:
            kq.ty_le_vang = float(100 - co_mat)
            kq.c1 = 2 if co_mat <= DIEM_CC_DO else 1 if co_mat <= DIEM_CC_VANG else 0
        else:
            kq.ghi_chu.append(f"môn mới điểm danh {so_ngay_diem_danh} ngày: không chấm chuyên cần")

    # C2 – chỉ xét ở lớp dùng Moodle đều và SV đã quan sát đủ 14 ngày (hoặc SV không hoạt động ở mọi môn)
    if xet_c2 or khong_hd_moi_mon:
        d = kq.so_ngay_chua_vao
        thap = trung_vi_lop > 0 and Fraction(ngay_hd) < NGUONG["ty_le_ngay_thap"] * Fraction(str(trung_vi_lop))
        kq.c2 = 2 if d is None or d > NGUONG["ngay_do"] else 1 if d > NGUONG["ngay_vang"] or thap else 0
        if khong_hd_moi_mon:
            kq.c2 = 2

    # C3 – bài mạnh / yếu đã qua hạn + 24 giờ
    tinh = [b for b in bai if b.hang in (MANH, YEU) and da_tinh(b, as_of)]
    kq.bai_toi_han = len(tinh)
    kq.bai_da_nop = sum(b.luc_nop is not None for b in tinh)
    kq.bai_tre = sum(b.luc_nop is not None and b.luc_nop > b.han for b in tinh)
    manh = [b for b in tinh if b.hang == MANH]
    thieu_manh = [b for b in manh if b.luc_nop is None]
    kq.bai_manh, kq.thieu_manh = len(manh), len(thieu_manh)
    if tinh:
        thieu = kq.bai_toi_han - kq.bai_da_nop
        so_ngay_han = len({ngay_dia_phuong(b.han) for b in thieu_manh})
        nhieu = bool(manh) and Fraction(len(thieu_manh), len(manh)) >= NGUONG["thieu_do"]
        if (len(thieu_manh) >= C3_DO_SO_BAI and so_ngay_han >= C3_DO_SO_NGAY
                and (nhieu or _ngay_han_lien_tiep_bo(manh) >= C3_DO_LIEN_TIEP)):
            kq.c3 = 2
        elif thieu >= 1 and Fraction(thieu, kq.bai_toi_han) >= NGUONG["thieu_vang"]:
            kq.c3 = 1
        else:
            kq.c3 = 0

    # Xếp mức v2: Đỏ chỉ từ C1 = 2 hoặc C3 = 2; Vàng khi có dấu hiệu; Xanh cần bằng chứng; còn lại Chưa đủ dữ liệu
    tieu_chi = (kq.c1, kq.c2, kq.c3)
    if kq.c1 == 2 or kq.c3 == 2:
        kq.muc = "RED"
    elif any(c is not None and c >= 1 for c in tieu_chi):
        kq.muc = "YELLOW"
    elif kq.c1 is not None or kq.bai_toi_han >= SO_BAI_XANH:
        kq.muc = "GREEN"
    else:
        kq.muc = "GRAY"
    return kq


def trung_vi(gia_tri: list[int]) -> float:
    return float(median(gia_tri)) if gia_tri else 0.0
