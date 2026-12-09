"""E1.02 – phần tính thuần của bộ đối chiếu (luật mặc định v2 viết lại độc lập)."""
from __future__ import annotations

from datetime import date, datetime, timedelta

import pytest

from tools.doi_chieu.tinh import (CHUA_GIAO, LOAI, MANH, TZ, YEU, BaiCuaSv, bai_hieu_luc, cham, dieu_kien_lop,
                                  phan_hang_bai, quan_sat_du, ty_le_co_mat)

AS_OF = int(datetime(2026, 11, 12, 15, tzinfo=TZ).timestamp())
DAY = 86_400
NGAY = date(2026, 11, 12)
BAT_DAU = AS_OF - 60 * DAY


def _cham(**kw):
    base = dict(ngay_moc=NGAY, as_of=AS_OF, ngay_hd=6, trung_vi_lop=6, xet_c2=True, log_cuoi=AS_OF - DAY,
                bang_chung=None, bai=[], chuyen_can=None, so_ngay_diem_danh=0)
    base.update(kw)
    return cham(**base)


def _bai(i, han, nop, hang=MANH, ten="Bài"):
    return BaiCuaSv("assign", i, han, nop, True, ten, hang=hang)


def test_ty_le_co_mat_lam_tron_nua_len():
    assert ty_le_co_mat(1, 2) == 50
    assert ty_le_co_mat(0.995, 2) == 50     # 49,75 -> 50
    assert ty_le_co_mat(5, 0) == 0


# ----------------------------------------------------------------------------- C2
def test_khong_vao_mon_lau_chi_la_can_luu_y():
    kq = _cham(log_cuoi=AS_OF - 20 * DAY)
    assert (kq.c2, kq.muc) == (2, "YELLOW")          # luật v2: C2 không tự làm Đỏ


def test_chua_co_hoat_dong_nao_la_c2_bang_2():
    assert _cham(log_cuoi=None).c2 == 2


def test_it_ngay_hoat_dong_hon_nua_trung_vi():
    assert _cham(ngay_hd=2, trung_vi_lop=6).c2 == 1
    assert _cham(ngay_hd=3, trung_vi_lop=6).c2 == 0
    assert _cham(ngay_hd=0, trung_vi_lop=0).c2 == 0     # trung vị 0: không xét "ít"


def test_lop_khong_dung_moodle_deu_thi_khong_xet_c2():
    kq = _cham(log_cuoi=AS_OF - 20 * DAY, xet_c2=False)
    assert (kq.c2, kq.muc) == (None, "GRAY")
    assert _cham(log_cuoi=None, xet_c2=False, khong_hd_moi_mon=True).c2 == 2


def test_dieu_kien_lop():
    deu = {u: {NGAY - timedelta(days=k) for k in (1, 3, 9)} for u in range(11)}
    assert dieu_kien_lop(deu, list(range(11)), NGAY) == (True, 3.0)
    assert dieu_kien_lop(deu, list(range(10)), NGAY)[0] is False                       # < 11 SV
    chi_tuan_truoc = {u: {NGAY - timedelta(days=k) for k in (8, 9)} for u in range(11)}
    assert dieu_kien_lop(chi_tuan_truoc, list(range(11)), NGAY)[0] is False             # tuần gần nhất < 60%


def test_quan_sat_du_14_ngay():
    assert quan_sat_du(NGAY, NGAY - timedelta(days=14))
    assert not quan_sat_du(NGAY, NGAY - timedelta(days=60), NGAY - timedelta(days=13))
    assert quan_sat_du(NGAY, None, None)


# ----------------------------------------------------------------------------- C1 theo sổ điểm
def test_chuyen_can_chi_cham_khi_du_3_ngay():
    assert _cham(chuyen_can=(0, 10), so_ngay_diem_danh=2).c1 is None
    kq = _cham(chuyen_can=(5, 10), so_ngay_diem_danh=3)
    assert (kq.ty_le_vang, kq.c1, kq.muc) == (50.0, 2, "RED")


@pytest.mark.parametrize("diem, c1", [(81, 0), (80, 1), (51, 1), (50, 2)])
def test_diem_chuyen_can_80_50(diem, c1):
    assert _cham(chuyen_can=(diem, 100), so_ngay_diem_danh=5).c1 == c1


# ----------------------------------------------------------------------------- C3
def test_thieu_bai_manh_tren_nhieu_ngay_han_la_do():
    bai = [_bai(i, AS_OF - (10 - 3 * i) * DAY, None if i < 2 else AS_OF - 20 * DAY) for i in range(3)]
    kq = _cham(bai=bai)                                   # thiếu 2/3 bài mạnh, 2 ngày hạn khác nhau
    assert (kq.c3, kq.muc, kq.thieu_manh) == (2, "RED", 2)


def test_thieu_bai_manh_cung_mot_ngay_han_chi_vang():
    bai = [_bai(i, AS_OF - 5 * DAY, None if i < 2 else AS_OF - 6 * DAY) for i in range(3)]
    assert (_cham(bai=bai).c3, _cham(bai=bai).muc) == (1, "YELLOW")


def test_bai_yeu_khong_dan_toi_do():
    bai = [_bai(i, AS_OF - (10 - 3 * i) * DAY, None, hang=YEU) for i in range(3)]
    assert (_cham(bai=bai).c3, _cham(bai=bai).muc) == (1, "YELLOW")


def test_bai_chua_qua_24_gio_va_bai_bi_loai_khong_tinh():
    bai = [_bai(1, AS_OF - 3600, None), _bai(2, AS_OF - 5 * DAY, None, hang=LOAI),
           _bai(3, AS_OF - 5 * DAY, None, hang=CHUA_GIAO)]
    kq = _cham(bai=bai)
    assert (kq.bai_toi_han, kq.c3, kq.muc) == (0, None, "GRAY")       # C2 = 0 chưa phải bằng chứng để xếp Xanh


def test_xanh_can_bang_chung():
    assert _cham().muc == "GRAY"                                       # không điểm danh, không bài: chưa đủ dữ liệu
    hai_bai = [_bai(i, AS_OF - 5 * DAY, AS_OF - 6 * DAY) for i in range(2)]
    assert _cham(bai=hai_bai).muc == "GREEN"
    assert _cham(bai=hai_bai[:1]).muc == "GRAY"
    assert _cham(chuyen_can=(9, 10), so_ngay_diem_danh=5).muc == "GREEN"


# ----------------------------------------------------------------------------- danh mục bài
def _lop(n_nop: int, n: int = 12, *, han=AS_OF - 5 * DAY, ten="Bài tập 1", nguon="duedate", nop_nhom=0):
    return [(u, BaiCuaSv("assign", 1, han, (han - 3600) if u < n_nop else None, True, ten, nguon, nop_nhom))
            for u in range(n)]


@pytest.mark.parametrize("n_nop, n, hang", [(8, 12, MANH), (7, 12, YEU), (3, 12, LOAI), (9, 9, YEU)])
def test_hang_bai_theo_ty_le_nop_cua_lop(n_nop, n, hang):
    lop = phan_hang_bai(_lop(n_nop, n), AS_OF, BAT_DAU, {})
    assert {b.hang for _, b in lop} == {hang}


def test_hang_bai_chi_co_han_cham_la_yeu_va_bai_nhom_nop_ho_bi_loai():
    assert {b.hang for _, b in phan_hang_bai(_lop(12, nguon="gradingduedate"), AS_OF, BAT_DAU, {})} == {YEU}
    assert {b.hang for _, b in phan_hang_bai(_lop(6, ten="Bài tập nhóm 2"), AS_OF, BAT_DAU, {})} == {LOAI}
    assert {b.hang for _, b in phan_hang_bai(_lop(6, ten="Bài tập nhóm 2", nop_nhom=1), AS_OF, BAT_DAU, {})} == {YEU}


def test_hang_bai_han_cu_chua_tinh_va_chua_giao():
    assert {b.hang for _, b in phan_hang_bai(_lop(12, han=BAT_DAU - 8 * DAY), AS_OF, BAT_DAU, {})} == {LOAI}
    assert {b.hang for _, b in phan_hang_bai(_lop(12, han=AS_OF - 3600), AS_OF, BAT_DAU, {})} == {None}
    lop = phan_hang_bai(_lop(12), AS_OF, BAT_DAU, {11: AS_OF - DAY})          # SV 11 ghi danh sau hạn
    assert [b.hang for _, b in lop][-2:] == [MANH, CHUA_GIAO]


def test_bo_bai_da_toi_han_ma_ca_lop_khong_ai_nop():
    tai_lieu = BaiCuaSv("assign", 1, AS_OF - DAY, None, True)
    bai_that = BaiCuaSv("assign", 2, AS_OF - DAY, AS_OF - 2 * DAY, True)
    chua_toi_han = BaiCuaSv("assign", 3, AS_OF + DAY, None, True)
    khong_ap_dung = BaiCuaSv("assign", 4, AS_OF - DAY, AS_OF - DAY, False)
    giu = bai_hieu_luc([(1, tai_lieu), (1, bai_that), (1, chua_toi_han), (1, khong_ap_dung)], AS_OF)
    assert [b.bai_id for _, b in giu] == [2, 3]
