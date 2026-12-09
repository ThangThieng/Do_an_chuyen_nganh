"""
Luật cảnh báo v2 (09/12/2026) – phương án hợp nhất, docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md.

Mỗi tiêu chí cho 0 / 1 / 2, hoặc None = KHÔNG ÁP DỤNG (không đủ căn cứ – khác với 0 = đã xét và không thấy dấu hiệu).

| Tiêu chí                    | Áp dụng khi                                    | 1                                 | 2                                         |
| C1 chuyên cần – theo buổi   | biết rõ >= 3 buổi và >= 80% số buổi            | vắng >= 10%                       | vắng >= 20% và >= 2 buổi (Đ.14.7 QĐ 600)  |
| C1 chuyên cần – sổ điểm     | môn điểm danh >= 3 ngày                        | điểm chuyên cần <= 80/100         | điểm chuyên cần <= 50/100                 |
| C2 không hoạt động          | lớp dùng Moodle đều, SV quan sát đủ 14 ngày     | > 7 ngày, hoặc số ngày hoạt động  | > 14 ngày, hoặc không hoạt động ở mọi môn |
|                             | (hoặc không hoạt động ở mọi môn)               | < 50% trung vị lớp                | (chỉ là ưu tiên trong Vàng)               |
| C3 thiếu bài                | có >= 1 bài được tính đã tới hạn + 24 giờ       | thiếu >= 1 bài và >= 20%          | thiếu >= 2 bài MẠNH trên >= 2 ngày hạn,   |
|                             |                                                |                                   | và >= 60% bài mạnh hoặc bỏ hết 3 ngày hạn |
|                             |                                                |                                   | gần nhất                                  |

Xếp mức (một thứ tự, không cộng điểm): RED nếu C1 = 2 hoặc C3 = 2 · YELLOW nếu còn tiêu chí >= 1 ·
GREEN nếu không có dấu hiệu VÀ có căn cứ (C1 được chấm hoặc >= 2 bài được tính) · GRAY (chưa đủ dữ liệu) còn lại.
C2 KHÔNG BAO GIỜ làm Đỏ.

risk_score là ĐIỂM ƯU TIÊN trong cùng mức: RED 70–100, YELLOW 30–69, GREEN 0–29, GRAY None. Vị trí trong dải theo
E = Σ w·x / Σ w trên các tiêu chí áp dụng, x1 = tỷ lệ vắng (hoặc 1 − điểm sổ điểm/100), x2 = min(ngày không hoạt động,
30)/30, x3 = tỷ lệ thiếu bài. Không phải xác suất; không so sánh giữa các mức.

Luật riêng của môn (etl/rules.py): ngưỡng và trọng số truyền qua tham số; luật bổ sung (extra_rules) chỉ NÂNG mức,
chạy trên danh mục bài đã làm sạch và không vượt rào chắn: "không truy cập" tối đa Vàng và chỉ khi C2 áp dụng;
"tỷ lệ vắng" theo sổ điểm tối đa Vàng; "bỏ liên tiếp" / "thiếu bài" nâng Đỏ chỉ đếm bài mạnh.

So sánh tỷ lệ với ngưỡng bằng phân số chính xác (Fraction) để các ca biên luôn đúng.
"""
from __future__ import annotations

from collections.abc import Mapping, Sequence
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

from common import attendance_text
from etl.config import (ATTENDANCE_MIN_KNOWN, ATTENDANCE_MIN_KNOWN_SHARE, RISK_LEVEL_RULES, RISK_SCORE_BANDS,
                        RISK_SCORE_INACTIVE_CAP_DAYS, RISK_THRESHOLDS, RISK_WEIGHTS)

ATTENDANCE_STATUS_BY_SCORE = {None: "OK", 0: "OK", 1: "WARN", 2: "CRITICAL"}
LEVELS = ("RED", "YELLOW", "GREEN", "GRAY")
# Thứ tự để luật bổ sung chỉ NÂNG mức: Xám và Xanh cùng bậc thấp nhất
LEVEL_ORDER = {"GRAY": 0, "GREEN": 0, "YELLOW": 1, "RED": 2}


def _exact(value: float) -> Fraction:
    return Fraction(str(value))


def _int(r: Mapping, key: str, default: int = 0) -> int:
    value = r.get(key)
    return default if value is None else int(value)


def _validate(r: Mapping) -> None:
    if r["total_sessions"] < 0 or not 0 <= r["absent_sessions"] <= r["total_sessions"]:
        raise ValueError(f"Số buổi không hợp lệ: vắng {r['absent_sessions']}/{r['total_sessions']}")
    if _int(r, "excused_sessions") < 0 or _int(r, "unknown_sessions") < 0 or \
            r["absent_sessions"] + _int(r, "excused_sessions") + _int(r, "unknown_sessions") > r["total_sessions"]:
        raise ValueError("Số buổi vắng / có phép / không rõ vượt tổng số buổi")
    if r["total_assignments"] < 0 or not 0 <= r["missing_assignments_count"] <= r["total_assignments"]:
        raise ValueError(f"Số bài không hợp lệ: thiếu {r['missing_assignments_count']}/{r['total_assignments']}")
    strong_total = _int(r, "strong_total", r["total_assignments"])
    strong_missing = _int(r, "strong_missing", r["missing_assignments_count"])
    if not 0 <= strong_missing <= strong_total <= r["total_assignments"] or strong_missing > r["missing_assignments_count"]:
        raise ValueError(f"Số bài mạnh không hợp lệ: thiếu {strong_missing}/{strong_total}")
    days = r["days_since_last_access"]
    if days is not None and days < 0:
        raise ValueError(f"days_since_last_access âm: {days}")
    if r.get("active_days_14d") is not None and r["active_days_14d"] < 0:
        raise ValueError(f"active_days_14d âm: {r['active_days_14d']}")


def no_activity_reason(r: Mapping) -> str:
    """
    Lý do khi không có hoạt động nào (không log, không bài nộp, không lượt làm bài kiểm tra). Nhật ký chỉ có từ một
    ngày nhất định (r["log_start"], vd "13/09/2026") nên không khẳng định "chưa từng truy cập".
    """
    start = r.get("log_start")
    return f"Không có hoạt động nào trong môn từ {start} (ngày đầu của nhật ký)" if start \
        else "Không có hoạt động nào được ghi nhận trong môn"


def attendance_counts(r: Mapping) -> tuple[int, int]:
    """(số buổi biết rõ, số buổi vắng) theo buổi: bỏ buổi vắng có phép và buổi không có bản ghi."""
    total, absent = int(r["total_sessions"]), int(r["absent_sessions"])
    return total - _int(r, "excused_sessions") - _int(r, "unknown_sessions"), absent


def _score_attendance(r: Mapping, cfg: Mapping, lr: Mapping) -> tuple[int | None, float | None, str | None]:
    """C1 -> (điểm hoặc None, x1 cho điểm ưu tiên, lý do)."""
    total, absent = int(r["total_sessions"]), int(r["absent_sessions"])
    if total <= 0:
        return None, None, None
    if attendance_text.is_gradebook(r):
        # Sổ điểm chỉ có điểm chuyên cần cả kỳ (thang 100) – proxy, không phải số buổi vắng
        grade = total - absent
        c1 = 2 if grade <= lr["proxy_red_max"] else 1 if grade <= lr["proxy_yellow_max"] else 0
        return c1, absent / total, attendance_text.risk_reason(r) if c1 else None
    known, absent = attendance_counts(r)
    countable = total - _int(r, "excused_sessions")          # mẫu số gồm cả buổi không rõ
    if known < ATTENDANCE_MIN_KNOWN or Fraction(known, max(countable, 1)) < _exact(ATTENDANCE_MIN_KNOWN_SHARE):
        if absent:                                            # chưa đủ mẫu nhưng đã có buổi vắng thật: vàng tạm
            return 1, absent / max(known, 1), f"Vắng {absent} buổi (chưa đủ buổi điểm danh để tính tỷ lệ)"
        return None, None, None
    rate = Fraction(absent, known)
    if absent >= lr["c1_red_min_absent"] and rate >= _exact(cfg["absence_red"]):
        c1 = 2
    elif rate >= _exact(cfg["absence_yellow"]):
        c1 = 1
    else:
        c1 = 0
    return c1, float(rate), attendance_text.risk_reason(r) if c1 else None


def _score_inactivity(r: Mapping, class_median_days: float, cfg: Mapping) -> tuple[int | None, float | None, str | None]:
    """C2 -> (điểm hoặc None, x2, lý do). Không bao giờ tự làm Đỏ (xem xếp mức)."""
    days = r["days_since_last_access"]
    everywhere = bool(r.get("inactive_all_courses"))
    applicable = bool(r.get("c2_applicable", True)) or everywhere
    if not applicable:
        return None, None, None
    active = r.get("active_days_14d")
    low = (active is not None and class_median_days > 0
           and Fraction(int(active)) < _exact(cfg["low_access_ratio"]) * _exact(class_median_days))
    if days is None or days > cfg["inactive_red_days"]:
        c2 = 2
    elif days > cfg["inactive_yellow_days"]:
        c2 = 1
    else:
        c2 = 1 if low else 0
    if everywhere:
        c2 = 2
    if days is None:
        reason = no_activity_reason(r)
    elif everywhere:
        reason = f"{days} ngày không hoạt động ở mọi môn đang học"
    elif days > cfg["inactive_yellow_days"]:
        reason = f"{days} ngày chưa truy cập"
    elif c2:
        reason = f"Chỉ {int(active)} ngày hoạt động trong 14 ngày (trung vị lớp {class_median_days:g})"
    else:
        reason = None
    cap = RISK_SCORE_INACTIVE_CAP_DAYS
    x2 = 1.0 if days is None else min(days, cap) / cap
    return c2, x2, reason


def _score_assignment(r: Mapping, cfg: Mapping, lr: Mapping) -> tuple[int | None, float | None, str | None]:
    """C3 -> (điểm hoặc None, x3, lý do). Đỏ chỉ từ bài mạnh, thiếu lặp lại trên nhiều ngày hạn."""
    total, missing = int(r["total_assignments"]), int(r["missing_assignments_count"])
    if total <= 0:
        return None, None, None
    strong_total = _int(r, "strong_total", total)
    strong_missing = _int(r, "strong_missing", missing)
    dates = _int(r, "strong_missing_dates", strong_missing)
    trailing = _int(r, "strong_trailing_missing_dates")
    many = strong_total > 0 and Fraction(strong_missing, strong_total) >= _exact(cfg["missing_red"])
    if (strong_missing >= lr["c3_red_min_items"] and dates >= lr["c3_red_min_dates"]
            and (many or trailing >= lr["c3_red_trailing_dates"])):
        reason = f"Thiếu {strong_missing}/{strong_total} bài phần lớn lớp đã nộp ({dates} ngày hạn khác nhau)"
        if not many:
            reason += f", bỏ liền {trailing} lần nộp gần nhất"
        return 2, missing / total, reason
    if missing >= 1 and Fraction(missing, total) >= _exact(cfg["missing_yellow"]):
        return 1, missing / total, f"Thiếu {missing}/{total} bài tập"
    return 0, missing / total, None


def _extra_rule_matches(rule: Mapping, r: Mapping, c2: int | None) -> tuple[str, str] | None:
    """(câu lý do, mức tối đa được nâng) nếu sinh viên khớp luật bổ sung, ngược lại None."""
    t, target = rule["type"], rule.get("level", "RED")
    if t == "consecutive_missing":
        key = "max_consecutive_missing_strong" if target == "RED" else "max_consecutive_missing"
        n = _int(r, key, _int(r, "max_consecutive_missing"))
        return (f"Bỏ nộp {n} bài liên tiếp", target) if n >= rule["count"] else None
    if t == "absent_sessions":
        if attendance_text.is_gradebook(r):            # sổ điểm chỉ có tỷ lệ, không có số buổi
            return None
        detail = r.get("attendance_detail") or []
        if rule.get("attendance_id"):
            chosen = [d for d in detail if int(d["attendance_id"]) == int(rule["attendance_id"])]
        elif rule.get("attendance_name"):
            key = str(rule["attendance_name"]).casefold()
            chosen = [d for d in detail if key in str(d["name"]).casefold()]
        else:
            chosen = detail
        absent = sum(int(d["absent"]) for d in chosen)
        if absent < rule["count"]:
            return None
        targeted = rule.get("attendance_id") or rule.get("attendance_name")
        scope = f" ({chosen[0]['name']})" if targeted and len(chosen) == 1 else ""
        return f"Vắng {absent} buổi{scope}", target
    if t == "absence_rate":
        total = int(r["total_sessions"])
        if not total:
            return None
        if attendance_text.is_gradebook(r):            # proxy: không nâng Đỏ
            absent = int(r["absent_sessions"])
            if Fraction(absent, total) >= Fraction(int(rule["percent"]), 100):
                return f"Điểm chuyên cần trong sổ điểm {total - absent}/100 (luật vắng từ {rule['percent']}%)", "YELLOW"
            return None
        known, absent = attendance_counts(r)
        if known and Fraction(absent, known) >= Fraction(int(rule["percent"]), 100):
            return f"Vắng {absent}/{known} buổi (từ {rule['percent']}%)", target
        return None
    if t == "inactive_days":
        if c2 is None:                                 # lớp không dùng Moodle đều: không xét
            return None
        days = r["days_since_last_access"]
        if days is None:
            return no_activity_reason(r), "YELLOW"
        return (f"{days} ngày chưa truy cập", "YELLOW") if days >= rule["days"] else None
    if t == "missing_count":
        key = "strong_missing" if target == "RED" else "missing_assignments_count"
        n = _int(r, key, int(r["missing_assignments_count"]))
        return (f"Thiếu {n} bài tập", target) if n >= rule["count"] else None
    raise ValueError(f"Loại luật bổ sung không hỗ trợ: {t}")


def priority_score(level: str, parts: Sequence[tuple[float, float | None]]) -> int | None:
    """Điểm ưu tiên trong dải của mức; parts = [(trọng số, x hoặc None)]. GRAY -> None."""
    if level not in RISK_SCORE_BANDS:
        return None
    used = [(Decimal(str(w)), Decimal(str(min(max(x, 0.0), 1.0)))) for w, x in parts if x is not None]
    weight_sum = sum(w for w, _ in used)
    evidence = sum(w * x for w, x in used) / weight_sum if weight_sum else Decimal(0)
    low, width = RISK_SCORE_BANDS[level]
    return low + int((Decimal(width) * evidence).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def score_student(r: Mapping, class_median_days: float,
                  thresholds: Mapping[str, float] = RISK_THRESHOLDS,
                  weights: Mapping[str, float] = RISK_WEIGHTS,
                  level_rules: Mapping[str, int | bool] = RISK_LEVEL_RULES,
                  extra_rules: Sequence[Mapping] = ()) -> dict:
    """
    r cần: total_sessions, absent_sessions, days_since_last_access (None = không có hoạt động từ đầu nhật ký),
    total_assignments, missing_assignments_count. Tùy chọn (thiếu thì dùng mặc định an toàn):
      attendance_source ("GRADEBOOK": total = 100, absent = 100 − điểm chuyên cần), excused_sessions, unknown_sessions;
      active_days_14d, c2_applicable (mặc định True), inactive_all_courses;
      strong_total, strong_missing (mặc định = mọi bài), strong_missing_dates, strong_trailing_missing_dates;
      max_consecutive_missing, max_consecutive_missing_strong, attendance_detail, log_start.
    class_median_days: trung vị số ngày hoạt động 14 ngày của lớp.
    """
    _validate(r)
    if class_median_days < 0:
        raise ValueError(f"class_median_days âm: {class_median_days}")
    lr = {**RISK_LEVEL_RULES, **level_rules}

    c1, x1, why1 = _score_attendance(r, thresholds, lr)
    c2, x2, why2 = _score_inactivity(r, class_median_days, thresholds)
    c3, x3, why3 = _score_assignment(r, thresholds, lr)
    reasons = [w for w in (why1, why2, why3) if w]

    red = c1 == 2 or c3 == 2 or (bool(lr.get("c2_can_red")) and c2 == 2)
    flagged = any(c is not None and c >= 1 for c in (c1, c2, c3))
    evidence = c1 is not None or int(r["total_assignments"]) >= lr["green_min_items"]
    level = "RED" if red else "YELLOW" if flagged else "GREEN" if evidence else "GRAY"
    if level == "GRAY":
        reasons.append("Chưa đủ dữ liệu để đánh giá (môn chưa có bài tới hạn hay điểm danh để xét)")

    # ---- luật bổ sung của môn: chỉ nâng mức, trong giới hạn của từng loại
    matched: list[dict] = []
    for index, rule in enumerate(extra_rules):
        hit = _extra_rule_matches(rule, r, c2)
        if hit is None:
            continue
        reason, cap = hit
        target = rule.get("level", "RED")
        if LEVEL_ORDER[target] > LEVEL_ORDER[cap]:
            target = cap
        matched.append(dict(index=index, type=rule["type"], level=target, reason=reason))
        if LEVEL_ORDER[target] > LEVEL_ORDER[level]:
            if level == "GRAY":
                reasons.remove("Chưa đủ dữ liệu để đánh giá (môn chưa có bài tới hạn hay điểm danh để xét)")
            level = target
        text = f"{reason} (luật của môn)"
        if text not in reasons:
            reasons.append(text)

    score = priority_score(level, [(weights["attendance"], x1), (weights["inactivity"], x2),
                                   (weights["assignment"], x3)])
    return dict(
        score_attendance=c1, score_inactivity=c2, score_assignment=c3,
        risk_score=score, risk_level=level, risk_reasons=reasons, matched_rules=matched,
        attendance_status="NO_DATA" if int(r["total_sessions"]) == 0 else ATTENDANCE_STATUS_BY_SCORE[c1],
    )
