"""E1.02 – phần tính thuần của bộ đối chiếu (luật mặc định viết lại độc lập)."""
from __future__ import annotations

from datetime import date, datetime

from tools.doi_chieu.tinh import TZ, BaiCuaSv, bai_hieu_luc, cham, ty_le_co_mat

AS_OF = int(datetime(2026, 11, 12, 15, tzinfo=TZ).timestamp())
DAY = 86_400
NGAY = date(2026, 11, 12)


def _cham(**kw):
    base = dict(ngay_moc=NGAY, as_of=AS_OF, luot_14=10, trung_vi_lop=10, log_cuoi=AS_OF - DAY, bang_chung=None,
                bai=[], chuyen_can=None, so_ngay_diem_danh=0)
    base.update(kw)
    return cham(**base)


def test_ty_le_co_mat_lam_tron_nua_len():
    assert ty_le_co_mat(1, 2) == 50
    assert ty_le_co_mat(0.995, 2) == 50     # 49,75 -> 50
    assert ty_le_co_mat(5, 0) == 0


def test_chi_khong_vao_mon_la_nguy_co_cao():
    kq = _cham(log_cuoi=AS_OF - 20 * DAY)
    assert (kq.c2, kq.muc) == (2, "RED")


def test_chua_co_hoat_dong_nao_la_c2_bang_2():
    assert _cham(log_cuoi=None).c2 == 2


def test_tuong_tac_thap_hon_nua_trung_vi():
    assert _cham(luot_14=4, trung_vi_lop=10).c2 == 1
    assert _cham(luot_14=5, trung_vi_lop=10).c2 == 0
    assert _cham(luot_14=0, trung_vi_lop=0).c2 == 0     # trung vị 0: không xét "thấp"


def test_chuyen_can_chi_cham_khi_du_3_ngay():
    assert _cham(chuyen_can=(0, 10), so_ngay_diem_danh=2).c1 == 0
    kq = _cham(chuyen_can=(5, 10), so_ngay_diem_danh=3)
    assert (kq.ty_le_vang, kq.c1) == (50.0, 2)


def test_vang_dung_30_phan_tram_la_do():
    assert _cham(chuyen_can=(7, 10), so_ngay_diem_danh=5).c1 == 2


def test_nguong_tong_co_gian_theo_so_tieu_chi():
    bai = [BaiCuaSv("assign", i, AS_OF - DAY, None if i < 3 else AS_OF - 2 * DAY, True) for i in range(10)]
    # C2 = 1 (9 ngày), C3 = 1 (thiếu 30%): 2 tiêu chí áp dụng -> ngưỡng tổng 3 -> chưa đỏ
    kq = _cham(log_cuoi=AS_OF - 9 * DAY, bai=bai)
    assert (kq.c2, kq.c3, kq.muc) == (1, 1, "YELLOW")
    # thêm C1 = 2 (đủ 3 tiêu chí, tổng 4) -> đỏ
    kq = _cham(log_cuoi=AS_OF - 9 * DAY, bai=bai, chuyen_can=(5, 10), so_ngay_diem_danh=5)
    assert kq.muc == "RED"


def test_bo_bai_da_toi_han_ma_ca_lop_khong_ai_nop():
    tai_lieu = BaiCuaSv("assign", 1, AS_OF - DAY, None, True)
    bai_that = BaiCuaSv("assign", 2, AS_OF - DAY, AS_OF - 2 * DAY, True)
    chua_toi_han = BaiCuaSv("assign", 3, AS_OF + DAY, None, True)
    khong_ap_dung = BaiCuaSv("assign", 4, AS_OF - DAY, AS_OF - DAY, False)
    giu = bai_hieu_luc([(1, tai_lieu), (1, bai_that), (1, chua_toi_han), (1, khong_ap_dung)], AS_OF)
    assert [b.bai_id for _, b in giu] == [2, 3]
