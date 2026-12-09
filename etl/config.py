"""
Cấu hình ETL (SPEC Phần 4.1): timezone, quy tắc học kỳ, ngưỡng rủi ro, lịch job, giới hạn an toàn cho Moodle.
Mọi ngưỡng nghiệp vụ đặt ở đây để tinh chỉnh khi họp với giảng viên, không rải trong mã nguồn.
"""
from __future__ import annotations

import os

from common.settings import APP_TIMEZONE, TZ  # noqa: F401  (tái xuất cho các module ETL)

# ----------------------------------------------------------------------------- môn loại khỏi thống kê
# id môn (mdl_course.id) KHÔNG đưa vào ETL dù đang diễn ra, đọc từ .env: ETL_EXCLUDED_COURSE_IDS=13982,...
# Dữ liệu thật 12/11/2026: 13982 = môn cao học [CTK34CHA_U] (quyết định 08/12/2026: chỉ thống kê bậc đại học).
EXCLUDED_COURSE_IDS: tuple[int, ...] = tuple(
    int(x) for x in os.getenv("ETL_EXCLUDED_COURSE_IDS", "").replace(" ", "").split(",") if x)

# ----------------------------------------------------------------------------- học kỳ (SPEC 1.1)
# Tháng bắt đầu môn học -> học kỳ. HK1: 8–12 (năm học Y–Y+1); HK2: 1–5 và HK3 (hè): 6–7 (năm học Y-1–Y)
SEMESTER_BY_MONTH: dict[int, int] = {8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 3, 7: 3}

# ----------------------------------------------------------------------------- luật rủi ro v2 (09/12/2026)
# Phương án hợp nhất – docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md. Bốn mức: RED / YELLOW / GREEN / GRAY (chưa đủ dữ liệu).
# Mỗi tiêu chí có thể "không áp dụng" (None) khi không đủ căn cứ, thay vì bị coi là 0.
RISK_THRESHOLDS: dict[str, float] = dict(
    absence_yellow=0.10,        # C1 theo buổi: vắng >= 10% -> 1
    absence_red=0.20,           # C1 theo buổi: vắng >= 20% (và >= 2 buổi) -> 2 – Đ.14.7 QĐ 600/QĐ-ĐHĐL
    inactive_yellow_days=7,     # C2: > 7 ngày không hoạt động -> 1
    inactive_red_days=14,       # C2: > 14 ngày không hoạt động -> 2 (ưu tiên cao, KHÔNG làm Đỏ)
    low_access_ratio=0.5,       # C2: số NGÀY hoạt động 14 ngày < 50% trung vị lớp -> 1
    missing_yellow=0.20,        # C3: thiếu >= 20% số bài được tính (và >= 1 bài) -> 1
    missing_red=0.60,           # C3: thiếu >= 60% số bài MẠNH (kèm điều kiện ngày hạn) -> 2
)
# Xếp mức – một thứ tự duy nhất, không cộng điểm các tiêu chí:
#   RED    : C1 = 2 hoặc C3 = 2            (C2 không bao giờ làm Đỏ)
#   YELLOW : còn lại, có tiêu chí >= 1
#   GREEN  : không tiêu chí nào >= 1 VÀ có căn cứ (C1 được chấm hoặc >= green_min_items bài được tính)
#   GRAY   : còn lại – chưa đủ dữ liệu để đánh giá
RISK_LEVEL_RULES: dict[str, int | bool] = dict(
    c2_can_red=False,
    c3_red_min_items=2,         # C3 = 2 cần thiếu >= 2 bài mạnh ...
    c3_red_min_dates=2,         # ... thuộc >= 2 ngày hạn khác nhau ...
    c3_red_trailing_dates=3,    # ... và (>= missing_red số bài mạnh HOẶC bỏ hết 3 ngày hạn gần nhất có bài mạnh)
    c1_red_min_absent=2,        # C1 theo buổi = 2 cần ít nhất 2 buổi vắng
    proxy_yellow_max=80,        # C1 theo sổ điểm (thang 100): <= 80 -> 1
    proxy_red_max=50,           # C1 theo sổ điểm: <= 50 -> 2
    green_min_items=2,
)
# C1 lấy từ sổ điểm chỉ được chấm khi môn đã điểm danh ít nhất từng này ngày (đếm từ nhật ký mod_attendance).
# Dữ liệu thật: 5 môn cả học kỳ chỉ điểm danh 1 ngày -> vắng đúng buổi đó bị chấm "vắng 100%" (quyết định 17/11/2026).
MIN_ATTENDANCE_DAYS = 3
# C1 theo buổi: buổi không có bản ghi = "không rõ"; chỉ chấm khi số buổi biết rõ >= 3 và chiếm >= 80% số buổi
ATTENDANCE_MIN_KNOWN = 3
ATTENDANCE_MIN_KNOWN_SHARE = 0.80

# Danh mục bài hợp lệ (tính lại mỗi lần chạy, riêng từng lớp-môn)
ITEM_GRACE_SECONDS = 24 * 3600   # bài chỉ tính "đã tới hạn" sau hạn + 24 giờ
ITEM_STALE_DAYS = 7              # hạn sớm hơn ngày bắt đầu môn quá 7 ngày = hạn cũ (sao chép môn) -> loại
ITEM_MIN_RATE = 0.30             # < 30% lớp nộp -> loại (tài liệu, bài tùy chọn)
ITEM_STRONG_RATE = 0.60          # >= 60% lớp nộp -> bài MẠNH (được dẫn tới Đỏ)
ITEM_MIN_PEERS = 10              # bài mạnh cần >= 10 SV đã tới hạn để so
ITEM_GROUP_REP_MAX_RATE = 0.70   # tên có "nhóm", nộp cá nhân, < 70% lớp nộp = một người nộp hộ nhóm -> loại

# C2 – chỉ chấm khi lớp thật sự dùng Moodle đều và SV đã được quan sát đủ cửa sổ
C2_WINDOW_DAYS = 14
C2_MIN_CLASS = 11                # >= 10 bạn cùng lớp
C2_WEEK_ACTIVE_SHARE = 0.60      # >= 60% lớp có hoạt động trong TỪNG tuần của cửa sổ
C2_MIN_MEDIAN_DAYS = 2           # trung vị số ngày hoạt động 14 ngày >= 2

# Điểm ưu tiên 0–100 (cột risk_score): dải theo mức, vị trí trong dải theo mức độ bằng chứng E (0–1)
RISK_SCORE_BANDS: dict[str, tuple[int, int]] = dict(RED=(70, 30), YELLOW=(30, 39), GREEN=(0, 29))
RISK_SCORE_INACTIVE_CAP_DAYS = 30   # x2 = min(số ngày không hoạt động, 30) / 30

# Trọng số dùng cho điểm ưu tiên trong cùng mức (không dùng để xếp mức)
RISK_WEIGHTS: dict[str, float] = dict(attendance=0.35, inactivity=0.30, assignment=0.35)

# Giới hạn an toàn cho luật riêng của môn (kế hoạch v1.2 Mục 4.5) – nhà trường điều chỉnh tại đây.
# (min, max) theo đơn vị lưu trữ: tỷ lệ 0–1 hoặc số ngày. Backend là chốt chặn cuối, giao diện đọc cùng giá trị qua API.
RISK_RULE_BOUNDS: dict[str, tuple[float, float]] = {
    "absence_yellow": (0.05, 0.60), "absence_red": (0.05, 0.90),
    "missing_yellow": (0.05, 0.60), "missing_red": (0.05, 0.90),
    "inactive_yellow_days": (3, 21), "inactive_red_days": (3, 42),
    "low_access_ratio": (0.20, 0.80),
    "weight": (0.10, 0.60),
}
RISK_MAX_EXTRA_RULES = 5
# Luật bổ sung: tham số chính và khoảng cho phép
RISK_EXTRA_RULE_LIMITS: dict[str, tuple[str, int, int]] = {
    "consecutive_missing": ("count", 1, 10),
    "absent_sessions": ("count", 1, 20),
    "absence_rate": ("percent", 5, 80),
    "inactive_days": ("days", 3, 42),
    "missing_count": ("count", 1, 20),
}

# ----------------------------------------------------------------------------- trích xuất Moodle (SPEC 4.1, 4.2)
MOODLE_STATEMENT_TIMEOUT_MS = 60_000     # an toàn cho CSDL Moodle
ANALYTICS_STATEMENT_TIMEOUT_MS = 300_000
TRAFFIC_CHUNK_DAYS = 1                   # tổng hợp log theo lô 1 ngày khi nạp khoảng dài
ONLINE_SLOT_SECONDS = 300                # "online" = hoạt động trong 5 phút
PEAK_PERCENTILE = 0.90                   # is_peak_hour: requests > P90 ...
PEAK_WINDOW_DAYS = 28                    # ... của 28 ngày gần nhất

# ----------------------------------------------------------------------------- vận hành job (SPEC 4.2)
JOB_LOCK_KEYS: dict[str, int] = {        # khóa advisory trên CSDL analytics, chống chạy chồng
    "traffic": 7_424_101,
    "course_progress": 7_424_102,
    "student_risk": 7_424_103,
    "auto_prompt": 7_424_104,
    "message_dispatch": 7_424_105,
    "course_content": 7_424_106,       # nội dung môn (V018, kế hoạch E7.02)
    "course_engagement": 7_424_107,    # hồ sơ tương tác môn (V019, 09/12/2026)
}
RETRY_DELAYS_SECONDS = (60, 300, 900)    # thử lại 3 lần: 1 – 5 – 15 phút (chỉ khi chạy bằng scheduler)
RISK_SNAPSHOT_RETENTION_DAYS = 180       # bảo trì: giữ snapshot cuối mỗi tuần với dữ liệu cũ hơn
