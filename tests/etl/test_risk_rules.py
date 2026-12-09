"""
Kiểm thử đơn vị luật cảnh báo v2 (docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md). Không cần CSDL.

Mặc định: lớp dùng Moodle đều (C2 áp dụng), trung vị lớp 6 ngày hoạt động / 14 ngày, mọi bài là bài mạnh.
"""
from __future__ import annotations

import pytest

from etl.transform.risk_rules import no_activity_reason, priority_score, score_student


def student(**overrides) -> dict:
    """SV mặc định ổn: đi học đủ 10 buổi, vào môn hôm qua, hoạt động 6/14 ngày, nộp đủ 5 bài mạnh."""
    row = dict(total_sessions=10, absent_sessions=0, days_since_last_access=1, access_count_14d=20,
               active_days_14d=6, c2_applicable=True, total_assignments=5, missing_assignments_count=0)
    row.update(overrides)
    return row


MEDIAN_DAYS = 6


def run(**overrides) -> dict:
    return score_student(student(**overrides), MEDIAN_DAYS)


# ----------------------------------------------------------------------------- C1 theo buổi (Đ.14.7 QĐ 600: 20%)
@pytest.mark.parametrize(
    ("absent", "total", "expected"),
    [
        (0, 10, 0),
        (1, 11, 0),       # 9,1% < 10%
        (1, 10, 1),       # đúng 10% -> vàng
        (2, 10, 2),       # đúng 20% và 2 buổi -> đỏ (ca biên quy chế)
        (1, 5, 1),        # 20% nhưng mới vắng 1 buổi -> chưa đỏ
        (3, 20, 1),       # 15%
        (5, 12, 2),
    ],
)
def test_attendance_sessions_boundaries(absent, total, expected):
    assert run(absent_sessions=absent, total_sessions=total)["score_attendance"] == expected


def test_excused_and_unknown_sessions_are_not_absences():
    # 10 buổi: 1 vắng có phép, 1 không có bản ghi -> biết rõ 8 buổi, vắng 1 -> 12,5% -> vàng (không phải 3/10)
    r = run(total_sessions=10, absent_sessions=1, excused_sessions=1, unknown_sessions=1)
    assert r["score_attendance"] == 1
    assert r["risk_reasons"] == ["Vắng 1/8 buổi (12%)"]


def test_too_few_known_sessions():
    # 2 buổi biết rõ (< 3): chưa đủ mẫu; không vắng -> không áp dụng; có vắng -> vàng tạm
    assert run(total_sessions=2, absent_sessions=0)["score_attendance"] is None
    r = run(total_sessions=2, absent_sessions=2)
    assert r["score_attendance"] == 1 and r["risk_level"] == "YELLOW"
    # 5 buổi nhưng chỉ 3 biết rõ (60% < 80%): chưa đủ mẫu
    assert run(total_sessions=5, absent_sessions=0, unknown_sessions=2)["score_attendance"] is None


def test_no_attendance_is_not_applicable():
    r = run(total_sessions=0, absent_sessions=0)
    assert r["score_attendance"] is None and r["attendance_status"] == "NO_DATA"
    assert r["risk_level"] == "GREEN"            # vẫn có 5 bài để xét


# ----------------------------------------------------------------------------- C1 theo sổ điểm (proxy)
@pytest.mark.parametrize(("grade", "expected"), [(100, 0), (81, 0), (80, 1), (51, 1), (50, 2), (0, 2)])
def test_gradebook_attendance_grade(grade, expected):
    r = run(attendance_source="GRADEBOOK", total_sessions=100, absent_sessions=100 - grade)
    assert r["score_attendance"] == expected
    if expected:
        assert f"Điểm chuyên cần trong sổ điểm {grade}/100" in r["risk_reasons"]


# ----------------------------------------------------------------------------- C2 không hoạt động
@pytest.mark.parametrize(
    ("days", "active", "expected"),
    [
        (0, 6, 0),
        (7, 6, 0),        # đúng 7 ngày vẫn ổn
        (8, 6, 1),        # > 7 ngày
        (14, 6, 1),
        (15, 6, 2),       # > 14 ngày
        (None, 0, 2),     # không có hoạt động từ đầu nhật ký
        (1, 2, 1),        # 2 ngày hoạt động < 50% × 6
        (1, 3, 0),        # đúng 50% trung vị -> không thấp
    ],
)
def test_inactivity_criterion(days, active, expected):
    assert run(days_since_last_access=days, active_days_14d=active)["score_inactivity"] == expected


def test_inactivity_never_makes_red():
    """Bạn An: nộp đủ bài nhưng 20 ngày không vào Moodle -> chỉ Vàng (lớp dùng Moodle đều)."""
    r = run(days_since_last_access=20, active_days_14d=0, total_sessions=0, absent_sessions=0)
    assert (r["score_inactivity"], r["risk_level"]) == (2, "YELLOW")
    assert r["risk_reasons"] == ["20 ngày chưa truy cập"]


def test_inactivity_not_applicable_when_class_does_not_use_moodle():
    """Bạn An ở lớp ít dùng Moodle: C2 không xét -> Xanh nhờ đã nộp đủ bài."""
    r = run(days_since_last_access=20, active_days_14d=0, c2_applicable=False)
    assert r["score_inactivity"] is None and r["risk_level"] == "GREEN"


def test_inactive_in_every_course_is_top_yellow_even_when_class_is_quiet():
    r = run(days_since_last_access=30, c2_applicable=False, inactive_all_courses=True)
    assert (r["score_inactivity"], r["risk_level"]) == (2, "YELLOW")
    assert r["risk_reasons"] == ["30 ngày không hoạt động ở mọi môn đang học"]


def test_no_activity_reason_names_log_start():
    assert no_activity_reason({"log_start": "13/09/2026"}) == \
        "Không có hoạt động nào trong môn từ 13/09/2026 (ngày đầu của nhật ký)"
    assert no_activity_reason({}) == "Không có hoạt động nào được ghi nhận trong môn"


# ----------------------------------------------------------------------------- C3 thiếu bài
@pytest.mark.parametrize(
    ("missing", "total", "expected"),
    [
        (0, 5, 0),
        (1, 6, 0),        # 16,7% < 20%
        (1, 5, 1),        # đúng 20%
        (2, 5, 1),        # 40%
        (3, 5, 2),        # đúng 60%, 3 ngày hạn khác nhau
        (5, 5, 2),
    ],
)
def test_assignment_criterion_all_strong(missing, total, expected):
    assert run(missing_assignments_count=missing, total_assignments=total)["score_assignment"] == expected


def test_no_due_assignment_is_not_applicable():
    r = run(total_assignments=0, missing_assignments_count=0)
    assert r["score_assignment"] is None


def test_red_needs_two_distinct_due_dates():
    """Bạn Chi: thiếu 3 quiz trong CÙNG một buổi (3/10) -> chỉ Vàng."""
    r = run(total_assignments=10, missing_assignments_count=3, strong_total=10, strong_missing=3,
            strong_missing_dates=1, strong_trailing_missing_dates=1)
    assert (r["score_assignment"], r["risk_level"]) == (1, "YELLOW")
    # Cùng tỷ lệ 6/10 nhưng chỉ 1 ngày hạn -> vẫn không đỏ
    r = run(total_assignments=10, missing_assignments_count=6, strong_total=10, strong_missing=6,
            strong_missing_dates=1)
    assert r["score_assignment"] == 1


def test_many_strong_items_missing_on_many_dates_is_red():
    """Bạn Bình: thiếu 5/8 bài thực hành mà 3/4 lớp đều nộp, trên 5 tuần."""
    r = run(total_assignments=8, missing_assignments_count=5, strong_total=8, strong_missing=5,
            strong_missing_dates=5, strong_trailing_missing_dates=1)
    assert (r["score_assignment"], r["risk_level"]) == (2, "RED")
    assert r["risk_reasons"] == ["Thiếu 5/8 bài phần lớn lớp đã nộp (5 ngày hạn khác nhau)"]


def test_dropping_last_three_due_dates_is_red():
    """Bạn Dũng: làm đều 5 bài đầu rồi bỏ liền 3 lần nộp gần nhất (3/8 = 37,5%)."""
    r = run(total_assignments=8, missing_assignments_count=3, strong_total=8, strong_missing=3,
            strong_missing_dates=3, strong_trailing_missing_dates=3)
    assert (r["score_assignment"], r["risk_level"]) == (2, "RED")
    assert r["risk_reasons"] == ["Thiếu 3/8 bài phần lớn lớp đã nộp (3 ngày hạn khác nhau), bỏ liền 3 lần nộp gần nhất"]
    # Bỏ 3 bài nhưng không phải 3 lần gần nhất -> chỉ Vàng
    r = run(total_assignments=8, missing_assignments_count=3, strong_total=8, strong_missing=3,
            strong_missing_dates=3, strong_trailing_missing_dates=1)
    assert (r["score_assignment"], r["risk_level"]) == (1, "YELLOW")


def test_weak_items_alone_never_make_red():
    """Bài yếu (ít người nộp / chỉ có hạn chấm): thiếu hết vẫn chỉ Vàng."""
    r = run(total_assignments=4, missing_assignments_count=4, strong_total=0, strong_missing=0,
            strong_missing_dates=0)
    assert (r["score_assignment"], r["risk_level"]) == (1, "YELLOW")


def test_active_student_skipping_work_is_still_red():
    """Bạn Em: vào Moodle mỗi ngày nhưng bỏ hơn nửa số bài -> Đỏ (truy cập nhiều không che được)."""
    r = run(days_since_last_access=0, active_days_14d=14, total_assignments=6, missing_assignments_count=4,
            strong_total=6, strong_missing=4, strong_missing_dates=4)
    assert (r["score_inactivity"], r["risk_level"]) == (0, "RED")


# ----------------------------------------------------------------------------- xếp mức & Xám
def test_gray_when_nothing_to_evaluate():
    """Môn chỉ có tài liệu: không điểm danh, không bài tới hạn -> Xám, không có điểm."""
    r = run(total_sessions=0, absent_sessions=0, total_assignments=0, missing_assignments_count=0,
            c2_applicable=False)
    assert (r["risk_level"], r["risk_score"]) == ("GRAY", None)
    assert r["risk_reasons"] == ["Chưa đủ dữ liệu để đánh giá (môn chưa có bài tới hạn hay điểm danh để xét)"]


def test_green_needs_evidence():
    # Chỉ 1 bài đã tới hạn, không điểm danh, lớp ít dùng Moodle -> chưa đủ căn cứ để nói "ổn"
    assert run(total_sessions=0, absent_sessions=0, total_assignments=1, c2_applicable=False)["risk_level"] == "GRAY"
    assert run(total_sessions=0, absent_sessions=0, total_assignments=2, c2_applicable=False)["risk_level"] == "GREEN"
    # Chỉ có C2 = 0 (vào Moodle đều) cũng chưa đủ căn cứ
    assert run(total_sessions=0, absent_sessions=0, total_assignments=0)["risk_level"] == "GRAY"


def test_signal_wins_over_gray():
    # Không bài, không điểm danh, nhưng 20 ngày không vào lớp dùng Moodle đều -> Vàng (không bị che bởi Xám)
    r = run(total_sessions=0, absent_sessions=0, total_assignments=0, days_since_last_access=20)
    assert r["risk_level"] == "YELLOW"


def test_no_additive_red():
    # C1 = 1, C2 = 2, C3 = 1: luật cũ là Đỏ (tổng 4), luật mới chỉ Vàng (không cộng điểm)
    r = run(absent_sessions=1, days_since_last_access=20, total_assignments=10, missing_assignments_count=3)
    assert (r["score_attendance"], r["score_inactivity"], r["score_assignment"]) == (1, 2, 1)
    assert r["risk_level"] == "YELLOW"


# ----------------------------------------------------------------------------- điểm ưu tiên khớp mức
def test_priority_score_bands():
    assert run()["risk_score"] == 0
    r = run(absent_sessions=1, days_since_last_access=20, total_assignments=10, missing_assignments_count=3)
    assert 30 <= r["risk_score"] <= 69
    r = run(total_assignments=5, missing_assignments_count=5)
    assert 70 <= r["risk_score"] <= 100
    # E = (0,35·0 + 0,30·(1/30) + 0,35·1) / 1 = 0,36 -> 70 + 30 × 0,36 = 80,8 -> 81
    assert r["risk_score"] == 81
    assert priority_score("GRAY", [(1.0, 1.0)]) is None
    assert priority_score("RED", []) == 70


def test_green_with_small_gaps_scores_above_zero():
    r = run(total_assignments=10, missing_assignments_count=1)       # 10% < 20% -> Xanh
    assert r["risk_level"] == "GREEN" and 0 < r["risk_score"] < 30


def test_custom_thresholds_are_respected():
    thresholds = dict(absence_yellow=0.05, absence_red=0.50, inactive_yellow_days=3, inactive_red_days=30,
                      low_access_ratio=0.5, missing_yellow=0.20, missing_red=0.60)
    r = score_student(student(absent_sessions=1, days_since_last_access=20), MEDIAN_DAYS, thresholds=thresholds)
    assert (r["score_attendance"], r["score_inactivity"]) == (1, 1)


# ----------------------------------------------------------------------------- dữ liệu đầu vào sai -> báo lỗi
@pytest.mark.parametrize(
    "overrides",
    [
        {"absent_sessions": 11},
        {"absent_sessions": -1},
        {"missing_assignments_count": 6},
        {"days_since_last_access": -2},
        {"active_days_14d": -1},
        {"excused_sessions": 6, "unknown_sessions": 5},
        {"strong_total": 6},
        {"strong_missing": 1},
    ],
)
def test_invalid_input_raises(overrides):
    with pytest.raises(ValueError):
        run(**overrides)


def test_negative_median_raises():
    with pytest.raises(ValueError):
        score_student(student(), -1)
