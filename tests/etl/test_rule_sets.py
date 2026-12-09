"""Luật cảnh báo theo môn: luật bổ sung, mẫu luật, giới hạn an toàn (etl/rules.py, etl/transform/risk_rules.py)."""
from __future__ import annotations

import pytest

from etl.rules import PRESETS, RuleValidationError, default_params, describe_extra, diff_from, validate_params
from etl.transform.risk_rules import score_student
from etl.transform.student_risk import max_consecutive_missing

GOOD = dict(total_sessions=10, absent_sessions=0, days_since_last_access=1, access_count_14d=20,
            total_assignments=5, missing_assignments_count=0, max_consecutive_missing=0,
            attendance_detail=[dict(attendance_id=1, name="Điểm danh lý thuyết", sessions=5, absent=0),
                               dict(attendance_id=2, name="Điểm danh thực hành", sessions=5, absent=0)])


def score(extra_rules, **changes):
    p = default_params()
    return score_student({**GOOD, **changes}, 20, p["thresholds"], p["weights"], p["level_rules"], extra_rules)


# ----------------------------------------------------------------------------- luật bổ sung
def test_consecutive_missing_rule_raises_level_only_at_threshold():
    rule = [dict(type="consecutive_missing", count=2, level="RED")]
    assert score(rule, missing_assignments_count=1, max_consecutive_missing=1)["risk_level"] == "YELLOW"  # 1/5 = 20%
    r = score(rule, missing_assignments_count=2, max_consecutive_missing=2)
    assert r["risk_level"] == "RED"
    assert "Bỏ nộp 2 bài liên tiếp (luật của môn)" in r["risk_reasons"]
    assert r["matched_rules"] == [dict(index=0, type="consecutive_missing", level="RED", reason="Bỏ nộp 2 bài liên tiếp")]


def test_absent_sessions_rule_targets_one_attendance_activity():
    detail = [dict(attendance_id=1, name="Điểm danh lý thuyết", sessions=5, absent=2),
              dict(attendance_id=2, name="Điểm danh thực hành", sessions=5, absent=1)]
    by_id = [dict(type="absent_sessions", count=2, attendance_id=2, level="RED")]
    by_name = [dict(type="absent_sessions", count=2, attendance_name="thực hành", level="RED")]
    any_activity = [dict(type="absent_sessions", count=3, level="RED")]
    kw = dict(absent_sessions=3, total_sessions=40, attendance_detail=detail)     # 3/40 = 7,5%: C1 chưa có dấu hiệu
    assert score(by_id, **kw)["risk_level"] != "RED"            # chỉ vắng 1 buổi thực hành
    assert score(by_name, **kw)["risk_level"] != "RED"
    assert score(any_activity, **kw)["risk_level"] == "RED"     # tổng 3 buổi
    detail[1]["absent"] = 2
    r = score(by_id, **kw)
    assert r["risk_level"] == "RED"
    assert "Vắng 2 buổi (Điểm danh thực hành) (luật của môn)" in r["risk_reasons"]


@pytest.mark.parametrize("absent, expected", [(2, False), (3, True)])
def test_absence_rate_rule_uses_exact_fraction(absent, expected):
    # 20 buổi: vắng 2 = 10%, vắng 3 = 15% (C1 chỉ = 1) -> chỉ luật "vắng từ 15%" mới nâng Đỏ
    r = score([dict(type="absence_rate", percent=15, level="RED")], total_sessions=20, absent_sessions=absent)
    assert r["score_attendance"] == 1
    assert (r["risk_level"] == "RED") is expected        # 3/20 = 15% đúng ngưỡng


def test_extra_rule_never_lowers_level_and_score_follows_level():
    base = score([], missing_assignments_count=5)
    assert base["risk_level"] == "RED"
    lowered = score([dict(type="missing_count", count=1, level="YELLOW")], missing_assignments_count=5)
    assert lowered["risk_level"] == "RED" and lowered["risk_score"] == base["risk_score"]
    yellow_rule = score([dict(type="inactive_days", days=5, level="YELLOW")], days_since_last_access=6)
    assert yellow_rule["risk_level"] == "YELLOW"
    assert 30 <= yellow_rule["risk_score"] <= 69          # điểm ưu tiên luôn nằm trong dải của mức


# ----------------------------------------------------------------------------- rào chắn của luật v2
def test_inactive_days_rule_is_capped_at_yellow():
    r = score([dict(type="inactive_days", days=10, level="RED")], days_since_last_access=20)
    assert r["risk_level"] == "YELLOW"
    assert r["matched_rules"] == [dict(index=0, type="inactive_days", level="YELLOW", reason="20 ngày chưa truy cập")]


def test_inactive_days_rule_ignored_when_class_does_not_use_moodle():
    r = score([dict(type="inactive_days", days=10, level="YELLOW")], days_since_last_access=20, c2_applicable=False)
    assert r["matched_rules"] == [] and r["risk_level"] == "GREEN"


def test_absence_rate_rule_from_gradebook_is_capped_at_yellow():
    r = score([dict(type="absence_rate", percent=10, level="RED")], attendance_source="GRADEBOOK",
              total_sessions=100, absent_sessions=15)                     # điểm chuyên cần 85/100: C1 = 0
    assert r["score_attendance"] == 0 and r["risk_level"] == "YELLOW"


def test_red_extra_rules_count_strong_items_only():
    weak = dict(missing_assignments_count=2, strong_total=3, strong_missing=0, strong_missing_dates=0,
                max_consecutive_missing=2, max_consecutive_missing_strong=0)
    assert score([dict(type="consecutive_missing", count=2, level="RED")], **weak)["risk_level"] == "YELLOW"
    assert score([dict(type="missing_count", count=2, level="RED")], **weak)["risk_level"] == "YELLOW"
    assert score([dict(type="consecutive_missing", count=2, level="YELLOW")], **weak)["matched_rules"]


def test_course_weights_change_priority_score():
    p = PRESETS["PROJECT"]["params"]
    r = score_student({**GOOD, "missing_assignments_count": 5}, 20, p["thresholds"], p["weights"], p["level_rules"])
    assert (r["score_assignment"], r["risk_level"]) == (2, "RED")
    # E = (0,30·0 + 0,20·1/30 + 0,50·1) / 1 = 0,507 -> 70 + 30 × 0,507 = 85,2 -> 85 (trọng số mặc định cho 81)
    assert r["risk_score"] == 85
    assert score([], missing_assignments_count=5)["risk_score"] == 81


def test_max_consecutive_missing_follows_due_dates():
    details = [dict(assign_id=i, duedate=f"2026-09-{d:02d}T23:59:00+07:00", status=s)
               for i, (d, s) in enumerate([(13, "missing"), (20, "submitted"), (27, "missing"), (6, "missing")])]
    # theo hạn nộp: 06 thiếu, 13 thiếu, 20 nộp, 27 thiếu -> chuỗi dài nhất = 2
    assert max_consecutive_missing(details) == 2
    assert max_consecutive_missing([dict(assign_id=1, duedate=None, status="not_due")]) == 0


# ----------------------------------------------------------------------------- mẫu luật & giới hạn
@pytest.mark.parametrize("preset", list(PRESETS))
def test_every_preset_is_valid(preset):
    validate_params(PRESETS[preset]["params"])


def test_validation_reports_every_error_in_vietnamese():
    p = default_params()
    p["thresholds"].update(absence_yellow=0.70, missing_red=0.10, inactive_red_days=5)
    p["weights"] = dict(attendance=0.05, inactivity=0.30, assignment=0.30)
    p["extra_rules"] = [dict(type="consecutive_missing", count=50), dict(type="unknown")]
    with pytest.raises(RuleValidationError) as exc:
        validate_params(p)
    fields = {f for f, _ in exc.value.errors}
    assert {"absence_yellow", "missing_red", "inactive_red_days", "attendance", "weights",
            "extra_rules[0]", "extra_rules[1]"} <= fields
    assert any("Tổng trọng số phải bằng 100%" in m for _, m in exc.value.errors)


def test_level_rules_cannot_be_changed_by_teacher():
    p = default_params()
    p["level_rules"] = dict(c2_can_red=True, c3_red_min_dates=1, proxy_red_max=90)
    assert validate_params(p)["level_rules"] == default_params()["level_rules"]
    assert default_params()["level_rules"]["c2_can_red"] is False


def test_diff_and_description_are_readable():
    p = PRESETS["PRACTICE"]["params"]
    lines = diff_from(p, default_params())
    assert "Ngưỡng thiếu bài (nguy cơ cao): 40% (mặc định 60%)" in lines
    assert describe_extra(p["extra_rules"][0]) == "vắng từ 2 buổi của hoạt động “thực hành” → nguy cơ cao"
