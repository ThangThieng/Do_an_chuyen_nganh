"""
Danh mục chỉ số hiển thị trên Dashboard – NGUỒN DUY NHẤT cho ngăn "Nguồn & cách tính", trang Trợ giúp và tài liệu.

Mỗi chỉ số ghi: ý nghĩa, công thức, đơn vị, bảng Moodle nguồn (lược đồ Moodle 3.9), bảng phân tích và job ETL.
Ngưỡng/trọng số KHÔNG viết ở đây: API ghép vào từ bộ luật đang áp dụng (etl/rules.py, bảng risk_rule_set),
để giao diện không bao giờ lệch với cách ETL thực sự tính.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

ENROL_TABLES = ("mdl_user_enrolments", "mdl_enrol", "mdl_role_assignments", "mdl_role", "mdl_context", "mdl_user")
ATTENDANCE_TABLES = ("mdl_attendance", "mdl_attendance_sessions", "mdl_attendance_log", "mdl_attendance_statuses")
ASSIGN_TABLES = ("mdl_assign", "mdl_assign_submission", "mdl_groups_members", "mdl_course_modules", "mdl_quiz",
                 "mdl_quiz_attempts")

ETL_JOBS = {
    "student_risk": "07:15–21:15, 2 giờ/lần; chốt ngày lúc 01:00",
    "course_progress": "phút 05 mỗi giờ",
    "traffic": "mỗi 5 phút",
}


@dataclass(frozen=True)
class Metric:
    key: str
    name: str
    description: str
    formula: str
    unit: str
    moodle_tables: tuple[str, ...]
    analytics_table: str
    etl_job: str

    def to_dict(self) -> dict:
        d = asdict(self)
        d["moodle_tables"] = list(self.moodle_tables)
        d["schedule"] = ETL_JOBS.get(self.etl_job, "")
        return d


METRICS: tuple[Metric, ...] = (
    Metric("enrolled", "Lượt ghi danh",
           "Số cặp (sinh viên, môn) có ghi danh còn hiệu lực",
           "Ghi danh status = 0, phương thức đang bật, vai trò student, tài khoản không bị xóa/khóa, trong thời hạn",
           "lượt", ENROL_TABLES, "fact_course_progress_daily", "course_progress"),
    Metric("unique_students", "Sinh viên duy nhất",
           "Số sinh viên khác nhau (một sinh viên học nhiều môn chỉ tính một lần)",
           "COUNT(DISTINCT user_id) trên snapshot rủi ro mới nhất của phạm vi",
           "sinh viên", ENROL_TABLES, "fact_student_risk_summary", "student_risk"),
    Metric("active_rate", "Tỷ lệ tương tác",
           "Phần trăm lượt ghi danh có ít nhất một hoạt động trong môn từ đầu học kỳ",
           "Số sinh viên có sự kiện trong môn ÷ lượt ghi danh × 100",
           "%", ("mdl_logstore_standard_log",), "fact_course_progress_daily", "course_progress"),
    Metric("submission_rate", "Tỷ lệ nộp bài",
           "Phần trăm bài đã nộp trên số bài đã tới hạn",
           "Bài nộp hợp lệ (status = submitted, bản mới nhất) ÷ bài đã tới hạn × 100; bài nộp nhóm tính cho cả nhóm",
           "%", ASSIGN_TABLES, "fact_course_progress_daily", "course_progress"),
    Metric("attendance_rate", "Chuyên cần",
           "Phần trăm lượt có mặt trên số lượt điểm danh đã diễn ra",
           "Lượt có mặt (P, L, E) ÷ lượt điểm danh đã diễn ra × 100; môn chưa có buổi điểm danh = Chưa có dữ liệu",
           "%", ATTENDANCE_TABLES, "fact_course_progress_daily", "course_progress"),
    Metric("c1_attendance", "C1 – Vắng học",
           "Mức vắng học của sinh viên trong môn",
           "Theo buổi: tỷ lệ vắng = buổi vắng ÷ buổi biết rõ (vắng có phép không tính); 2 điểm khi từ ngưỡng cao và ít nhất "
           "2 buổi vắng, 1 điểm khi từ ngưỡng thấp. Theo sổ điểm (proxy): điểm chuyên cần ≤ 50/100 → 2, ≤ 80/100 → 1. "
           "Môn chưa có điểm danh: không áp dụng",
           "điểm 0–2", ATTENDANCE_TABLES, "fact_student_risk_summary", "student_risk"),
    Metric("c2_inactivity", "C2 – Không tương tác",
           "Mức không tương tác với môn học trên Moodle",
           "Số ngày tính từ hoạt động cuối = lần muộn nhất trong nhật ký, lần nộp bài và lần làm bài kiểm tra. "
           "2 điểm (ưu tiên cao, không làm Nguy cơ cao): không có hoạt động nào hoặc quá ngưỡng ngày cao; 1 điểm: quá ngưỡng "
           "ngày thấp hoặc số ngày hoạt động 14 ngày dưới tỷ lệ so với trung vị lớp; còn lại 0 điểm. Chỉ chấm khi lớp dùng "
           "Moodle đều (≥ 11 SV, ≥ 60% lớp hoạt động mỗi tuần, trung vị ≥ 2 ngày) và SV được theo dõi đủ 14 ngày",
           "điểm 0–2", ("mdl_logstore_standard_log", "mdl_assign_submission", "mdl_quiz_attempts"),
           "fact_student_risk_summary", "student_risk"),
    Metric("c3_assignment", "C3 – Thiếu bài tập",
           "Mức thiếu bài tập đã tới hạn",
           "1 điểm: thiếu ≥ 1 bài và từ ngưỡng thấp số bài được tính đã tới hạn (sau 24 giờ ân hạn). 2 điểm: thiếu ≥ 2 bài "
           "mạnh (≥ 60% lớp đã nộp) ở ≥ 2 ngày hạn khác nhau, và từ ngưỡng cao số bài mạnh hoặc bỏ 3 lần nộp gần nhất. "
           "Bỏ bài < 30% lớp nộp, bài hạn cũ, bài nhóm nộp hộ, bài có hạn trước ngày SV vào lớp. "
           "Bài / bài kiểm tra chỉ giao cho một nhóm thì chỉ tính cho SV trong nhóm; mục đã tới hạn mà cả lớp không ai "
           "nộp (vd tài liệu đăng bằng hoạt động Bài tập) không tính",
           "điểm 0–2", ASSIGN_TABLES, "fact_student_risk_summary", "student_risk"),
    Metric("risk_score", "Điểm rủi ro",
           "Điểm ưu tiên 0–100 để xếp thứ tự sinh viên TRONG cùng một mức (không quyết định mức)",
           "Đầu dải của mức + round(độ rộng dải × E); dải: Nguy cơ cao 70–100, Cần lưu ý 30–69, An toàn 0–29, Chưa đủ dữ "
           "liệu không có điểm. E = (wC1·x1 + wC2·x2 + wC3·x3) ÷ tổng trọng số của tiêu chí được áp dụng; x1 = tỷ lệ vắng, "
           "x2 = min(số ngày không hoạt động, 30) ÷ 30, x3 = bài thiếu ÷ bài được tính",
           "điểm 0–100", ATTENDANCE_TABLES + ("mdl_logstore_standard_log",) + ASSIGN_TABLES,
           "fact_student_risk_summary", "student_risk"),
    Metric("risk_level", "Mức rủi ro",
           "Nguy cơ cao / Cần lưu ý / An toàn / Chưa đủ dữ liệu",
           "Xét theo thứ tự, không cộng điểm: Nguy cơ cao khi C1 = 2 hoặc C3 = 2 (hoặc khớp luật bổ sung mức đỏ của môn); "
           "Cần lưu ý khi còn tiêu chí ≥ 1 (kể cả C2 = 2) hoặc khớp luật bổ sung mức vàng; An toàn khi không có dấu hiệu "
           "và có căn cứ (có điểm danh hoặc ≥ 2 bài tới hạn); còn lại Chưa đủ dữ liệu",
           "mức", ATTENDANCE_TABLES + ("mdl_logstore_standard_log",) + ASSIGN_TABLES,
           "fact_student_risk_summary", "student_risk"),
    Metric("risk_trend", "Xu hướng mức rủi ro",
           "Tỷ lệ Đỏ/Vàng/Xanh/Xám của phạm vi theo thời gian",
           "Tại ngày cuối mỗi tuần (tuần hiện tại: hôm nay): số lượt ghi danh mỗi mức ÷ tổng lượt ghi danh × 100",
           "%", (), "fact_course_progress_daily", "course_progress"),
    Metric("max_consecutive_missing", "Bỏ nộp liên tiếp",
           "Số bài đã tới hạn bị bỏ nộp liên tiếp dài nhất (dùng cho luật bổ sung của môn)",
           "Xếp các bài đã tới hạn theo hạn nộp, đếm chuỗi “thiếu” dài nhất",
           "bài", ASSIGN_TABLES, "fact_student_risk_summary", "student_risk"),
    Metric("traffic", "Lưu lượng truy cập",
           "Lượt hoạt động (sự kiện trong nhật ký) theo giờ và số người dùng online",
           "Đếm sự kiện logstore theo giờ địa phương (tính tới mốc dữ liệu); online = người có hoạt động trong khung 5 phút "
           "(từ phiên đăng nhập nếu có, không thì ước tính từ nhật ký); giờ cao điểm vượt P90 28 ngày. Nhật ký hiện có chỉ "
           "gồm hoạt động trong các môn (không có đăng nhập, trang chủ, ứng dụng điện thoại) nên thấp hơn tải thật của hệ thống",
           "sự kiện/giờ", ("mdl_logstore_standard_log", "mdl_sessions"), "fact_server_traffic_hourly", "traffic"),
)
BY_KEY = {m.key: m for m in METRICS}

PIPELINE = (
    "Moodle (các bảng nguồn – chỉ đọc)",
    "Job ETL trích xuất – biến đổi – nạp",
    "CSDL phân tích lms_analytics",
    "API LMS Analytics",
    "Biểu đồ / bảng trên Dashboard",
)


def catalog(keys: list[str] | None = None) -> list[dict]:
    items = METRICS if not keys else tuple(BY_KEY[k] for k in keys if k in BY_KEY)
    return [m.to_dict() for m in items]
