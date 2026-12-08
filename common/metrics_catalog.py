"""
Danh mục chỉ số hiển thị trên Dashboard – NGUỒN DUY NHẤT cho ngăn "Nguồn & cách tính", trang Trợ giúp và tài liệu.

Mỗi chỉ số có hai lớp nội dung:
  - Cho người dùng (viết bằng lời thường, ai cũng đọc được): meaning (cho biết gì), how (tính thế nào, từng bước),
    why (vì sao tính như vậy), sources (bảng Moodle nào, trường nào, dùng để làm gì).
  - Cho người kỹ thuật (giữ để tương thích API cũ / tài liệu): description, formula, unit, moodle_tables,
    analytics_table, etl_job.
Ngưỡng / trọng số KHÔNG viết ở đây: giao diện ghép vào từ bộ luật đang áp dụng (etl/rules.py, bảng risk_rule_set),
để lời giải thích không bao giờ lệch với cách ETL thực sự tính.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass(frozen=True)
class Source:
    table: str
    fields: str          # các trường được đọc
    purpose: str         # dùng để làm gì, viết bằng lời thường


ENROL_SOURCES = (
    Source("mdl_user_enrolments", "userid, status, timestart, timeend",
           "Ai ghi danh vào môn, ghi danh còn hiệu lực không (không bị tạm dừng, chưa hết hạn)"),
    Source("mdl_enrol", "courseid, status", "Ghi danh thuộc môn nào và cách ghi danh đó có đang bật không"),
    Source("mdl_role_assignments, mdl_role, mdl_context", "userid, roleid, shortname, contextlevel, instanceid",
           "Người đó là Sinh viên trong môn (để không đếm giảng viên, trợ giảng)"),
    Source("mdl_user", "deleted, suspended, firstname, lastname, email",
           "Bỏ tài khoản đã xóa hoặc bị khóa; lấy họ tên, email để hiển thị"),
)
LOG_SOURCE = Source("mdl_logstore_standard_log", "userid, courseid, timecreated, crud",
                    "Nhật ký: mỗi dòng là một lần sinh viên thao tác trong môn (mở bài giảng, xem diễn đàn, nộp bài…) "
                    "kèm thời điểm. Hiện chỉ có từ 13/09/2026")
SUBMISSION_ACTIVITY = (
    Source("mdl_assign_submission", "userid, status, timemodified",
           "Lần nộp bài – cũng là một lần hoạt động, dùng khi nhật ký không ghi được"),
    Source("mdl_quiz_attempts", "userid, state, timefinish", "Lần làm xong bài kiểm tra – cũng là một lần hoạt động"),
)
ASSIGN_SOURCES = (
    Source("mdl_assign", "duedate, cutoffdate, gradingduedate, teamsubmission",
           "Hạn nộp của từng bài (không đặt hạn nộp thì dùng hạn khóa nộp, rồi hạn chấm); bài có nộp theo nhóm không"),
    Source("mdl_assign_submission", "userid, groupid, status, latest, timemodified",
           "Sinh viên (hoặc nhóm của sinh viên) đã nộp chưa, nộp lúc nào – chỉ tính bản nộp chính thức"),
    Source("mdl_quiz", "timeclose", "Hạn đóng của bài kiểm tra trắc nghiệm"),
    Source("mdl_quiz_attempts", "userid, state, timefinish, preview", "Sinh viên đã làm xong bài kiểm tra chưa"),
    Source("mdl_course_modules", "visible, availability",
           "Bỏ bài đang ẩn; biết bài chỉ giao cho một nhóm (Hạn chế truy cập theo nhóm)"),
    Source("mdl_groups_members", "groupid, userid", "Sinh viên thuộc nhóm nào – để tính bài nhóm và bài giao riêng nhóm"),
)
ATTENDANCE_SOURCES = (
    Source("mdl_grade_items, mdl_grade_grades", "itemmodule = attendance, grademin, grademax, userid, finalgrade",
           "Điểm chuyên cần trong sổ điểm (công cụ Điểm danh tự ghi vào), đổi ra phần trăm có mặt"),
    Source("mdl_logstore_standard_log", "component = mod_attendance, eventname, timecreated",
           "Đếm số ngày môn đã điểm danh – dưới 3 ngày thì chưa tính chuyên cần"),
    Source("mdl_attendance_sessions, mdl_attendance_log, mdl_attendance_statuses", "sessdate, studentid, acronym",
           "Từng buổi và trạng thái có mặt / muộn / có phép / vắng – dùng khi trường cung cấp (hiện chưa có)"),
)

ETL_JOBS = {
    "student_risk": "07:15–21:15, 2 giờ/lần; chốt ngày lúc 01:00",
    "course_progress": "phút 05 mỗi giờ",
    "traffic": "mỗi 5 phút",
}


def _tables(sources: tuple[Source, ...]) -> tuple[str, ...]:
    out: list[str] = []
    for s in sources:
        for t in s.table.split(", "):
            if t not in out:
                out.append(t)
    return tuple(out)


@dataclass(frozen=True)
class Metric:
    key: str
    name: str
    meaning: str
    how: tuple[str, ...]
    why: str
    sources: tuple[Source, ...]
    unit: str
    analytics_table: str
    etl_job: str
    formula: str = ""                          # dạng ngắn cho người kỹ thuật
    notes: tuple[str, ...] = field(default=())  # lưu ý riêng của dữ liệu hiện có

    def to_dict(self) -> dict:
        d = asdict(self)
        d["how"] = list(self.how)
        d["notes"] = list(self.notes)
        d["sources"] = [asdict(s) for s in self.sources]
        d["description"] = self.meaning
        d["moodle_tables"] = list(_tables(self.sources))
        d["schedule"] = ETL_JOBS.get(self.etl_job, "")
        return d


METRICS: tuple[Metric, ...] = (
    Metric(
        "enrolled", "Lượt ghi danh",
        "Số lượt sinh viên đang theo học các môn. Một sinh viên học 4 môn được tính 4 lượt.",
        ("Lấy danh sách ghi danh của từng môn đang diễn ra.",
         "Chỉ giữ người có vai trò Sinh viên trong môn, ghi danh còn hiệu lực và tài khoản không bị xóa hay khóa."),
        "Đây là mẫu số của hầu hết các tỷ lệ trên web, nên chỉ đếm người thật sự đang học để tỷ lệ không bị kéo lệch "
        "bởi giảng viên, trợ giảng hay người đã rút khỏi môn.",
        ENROL_SOURCES, "lượt", "fact_course_progress_daily", "course_progress",
        "ghi danh hiệu lực × vai trò student"),
    Metric(
        "unique_students", "Sinh viên (không trùng)",
        "Số sinh viên khác nhau. Một sinh viên học nhiều môn chỉ tính một lần.",
        ("Lấy tất cả lượt ghi danh trong phạm vi đang xem.", "Đếm mỗi sinh viên một lần."),
        "Cho biết quy mô thật về số người, bên cạnh số lượt ghi danh.",
        ENROL_SOURCES, "sinh viên", "fact_student_risk_summary", "student_risk", "COUNT(DISTINCT user_id)"),
    Metric(
        "active_rate", "Tỷ lệ tương tác",
        "Phần trăm sinh viên đã có hoạt động trong môn trên Moodle kể từ khi môn bắt đầu.",
        ("Một sinh viên được tính là có tương tác nếu có ít nhất một lần thao tác trong môn từ ngày môn bắt đầu, hoặc "
         "có bài nộp / bài kiểm tra (khi nhật ký không ghi được).",
         "Tỷ lệ = số sinh viên có tương tác ÷ số lượt ghi danh × 100."),
        "Sinh viên chưa hề vào môn là nhóm dễ bỏ học nhất. Chỉ số này chỉ còn trong báo cáo quy mô (Excel / PDF) để "
        "so với các kỳ trước; trên web đã thay bằng \"SV hoạt động trong 14 ngày qua\" vì gần như môn nào cũng gần "
        "100% (trung vị theo môn 99,1% ngày 12/11/2026), không phân biệt được môn nào.",
        (LOG_SOURCE,) + SUBMISSION_ACTIVITY, "%", "fact_course_progress_daily", "course_progress",
        "SV có hoạt động ÷ lượt ghi danh × 100"),
    Metric(
        "active_14d_rate", "SV hoạt động trong 14 ngày qua",
        "Phần trăm sinh viên có ít nhất một lần thao tác trong môn trên Moodle trong 14 ngày gần nhất.",
        ("Đếm số lần thao tác của từng sinh viên trong môn trong 14 ngày tính tới thời điểm của số liệu.",
         "Sinh viên có từ 1 lần trở lên được tính là đang hoạt động.",
         "Tỷ lệ = số sinh viên đang hoạt động ÷ số lượt ghi danh × 100."),
        "Hầu như sinh viên nào cũng từng vào môn ít nhất một lần, nên \"tỷ lệ tương tác từ đầu học kỳ\" gần như luôn "
        "gần 100% và không phân biệt được môn nào đang bị bỏ. Đếm trong 14 ngày gần nhất cho thấy lớp nào hiện còn ít "
        "người học. Cũng là số liệu mà tiêu chí \"không vào môn\" của cảnh báo đang dùng.",
        (LOG_SOURCE,), "%", "fact_student_risk_summary", "student_risk",
        "SV có lượt truy cập 14 ngày > 0 ÷ lượt ghi danh × 100"),
    Metric(
        "submission_rate", "Tỷ lệ nộp bài",
        "Trong các bài tập, bài kiểm tra đã hết hạn, lớp đã nộp được bao nhiêu phần trăm.",
        ("Lấy các bài đã quá hạn tính đến thời điểm của số liệu.",
         "Đếm bài đã nộp (bản nộp chính thức, nộp trước thời điểm số liệu). Bài nộp theo nhóm: một bạn nộp thì cả "
         "nhóm được tính đã nộp.",
         "Tỷ lệ = bài đã nộp ÷ bài đã tới hạn × 100."),
        "Chỉ tính bài đã đến hạn để không phạt sinh viên vì bài chưa tới hạn. Bài chỉ giao cho một nhóm thì không "
        "tính cho nhóm khác; mục đã tới hạn mà cả lớp không ai nộp (thường là tài liệu giảng viên đăng bằng hoạt động "
        "Bài tập) không tính.",
        ASSIGN_SOURCES, "%", "fact_course_progress_daily", "course_progress", "bài đã nộp ÷ bài đã tới hạn × 100"),
    Metric(
        "attendance_rate", "Chuyên cần",
        "Mức đi học của lớp.",
        ("Môn dùng công cụ Điểm danh của Moodle: số lượt có mặt (gồm đi muộn, có phép) ÷ số lượt điểm danh × 100.",
         "Môn chỉ có điểm chuyên cần trong sổ điểm: lấy điểm đó đổi ra phần trăm.",
         "Môn mới điểm danh dưới 3 buổi: chưa tính."),
        "Đi học đều là một trong những dấu hiệu sớm và dễ thấy nhất. Nhưng khi môn mới điểm danh 1–2 buổi thì chỉ "
        "một lần vắng đã thành 50–100%, nên phải đủ 3 buổi mới tính.",
        ATTENDANCE_SOURCES, "%", "fact_course_progress_daily", "course_progress",
        "lượt có mặt ÷ lượt điểm danh × 100 (hoặc điểm sổ điểm)",
        ("Trường chưa cung cấp dữ liệu từng buổi điểm danh, nên hiện chuyên cần lấy từ sổ điểm.",)),
    Metric(
        "c1_attendance", "Dấu hiệu 1 – Vắng học",
        "Sinh viên vắng học nhiều đến mức nào.",
        ("Tính tỷ lệ vắng của sinh viên (theo buổi điểm danh, hoặc theo điểm chuyên cần trong sổ điểm).",
         "So với hai ngưỡng của luật đang áp dụng để cho 0, 1 hoặc 2 điểm."),
        "Vắng học thường xuất hiện sớm, trước khi kết quả học tập đi xuống, nên giúp phát hiện sớm.",
        ATTENDANCE_SOURCES, "0–2 điểm", "fact_student_risk_summary", "student_risk", "tỷ lệ vắng so với 2 ngưỡng"),
    Metric(
        "c2_inactivity", "Dấu hiệu 2 – Không tương tác",
        "Sinh viên có còn vào học trên Moodle không, và vào nhiều hay ít so với bạn cùng lớp.",
        ("Tìm lần hoạt động gần nhất của sinh viên trong môn: lần thao tác cuối trong nhật ký, lần nộp bài cuối "
         "hoặc lần làm bài kiểm tra cuối – lấy lần muộn nhất.",
         "Đếm số ngày từ lần đó đến ngày của số liệu.",
         "Đếm số lần vào môn trong 14 ngày gần nhất và so với \"mức giữa\" của lớp (trung vị: một nửa lớp vào "
         "nhiều hơn, một nửa vào ít hơn)."),
        "So với chính lớp đó thay vì một con số cố định, vì môn lý thuyết và môn thực hành có nhịp vào Moodle rất "
        "khác nhau. Lấy cả bài nộp làm hoạt động vì nhật ký hiện chỉ có từ 13/09/2026.",
        (LOG_SOURCE,) + SUBMISSION_ACTIVITY, "0–2 điểm", "fact_student_risk_summary", "student_risk",
        "số ngày từ hoạt động cuối; lượt 14 ngày so với trung vị lớp"),
    Metric(
        "c3_assignment", "Dấu hiệu 3 – Thiếu bài",
        "Sinh viên bỏ bao nhiêu phần bài tập, bài kiểm tra đã đến hạn.",
        ("Lấy các bài tập và bài kiểm tra đã quá hạn (chỉ bài giao cho sinh viên đó).",
         "Tỷ lệ thiếu = số bài chưa nộp ÷ số bài đã tới hạn.",
         "So với hai ngưỡng của luật đang áp dụng để cho 0, 1 hoặc 2 điểm."),
        "Dùng tỷ lệ thay vì số bài để môn nhiều bài và môn ít bài so được với nhau.",
        ASSIGN_SOURCES, "0–2 điểm", "fact_student_risk_summary", "student_risk", "bài thiếu ÷ bài đã tới hạn"),
    Metric(
        "risk_score", "Điểm rủi ro",
        "Một con số từ 0 đến 100 tóm tắt cả ba dấu hiệu. Càng cao càng đáng lo; 100 là cả ba dấu hiệu đều ở mức nặng.",
        (),
        "Giúp xếp thứ tự các sinh viên trong cùng một mức, để biết nên liên hệ ai trước.",
        ATTENDANCE_SOURCES[:2] + (LOG_SOURCE,) + SUBMISSION_ACTIVITY + ASSIGN_SOURCES[:1],
        "0–100", "fact_student_risk_summary", "student_risk", "round(100 × Σ trọng số × điểm ÷ 2)"),
    Metric(
        "risk_level", "Mức rủi ro",
        "Đèn ba màu cho mỗi sinh viên trong môn: Nguy cơ cao (đỏ), Cần lưu ý (vàng), An toàn (xanh).",
        (),
        "Ba dấu hiệu vắng học, không tương tác và thiếu bài là những tín hiệu sớm thường gặp trước khi sinh viên "
        "học sút hoặc bỏ học, và đều đọc được từ Moodle mà không cần giảng viên nhập thêm gì.",
        ENROL_SOURCES[:1] + ATTENDANCE_SOURCES[:2] + (LOG_SOURCE,) + SUBMISSION_ACTIVITY + ASSIGN_SOURCES,
        "mức", "fact_student_risk_summary", "student_risk", "luật xếp mức theo 3 tiêu chí"),
    Metric(
        "risk_trend", "Diễn biến mức rủi ro",
        "Tỷ lệ sinh viên Đỏ / Vàng / Xanh của lớp qua từng tuần (hoặc từng ngày).",
        ("Mỗi tuần lấy số liệu của ngày cuối tuần; tuần hiện tại lấy số liệu mới nhất.",
         "Tỷ lệ mỗi mức = số sinh viên ở mức đó ÷ tổng số sinh viên × 100.",
         "Không vẽ những ngày nhật ký chưa đủ 7 ngày (trước 20/09/2026), vì khi đó gần như ai cũng bị coi là "
         "không hoạt động."),
        "Cho thấy lớp đang tốt lên hay xấu đi, ví dụ sau một đợt nhắc nhở. Vạch dọc đánh dấu ngày môn đổi luật cảnh "
        "báo, để không nhầm thay đổi do đổi luật với thay đổi thật của lớp.",
        (), "%", "fact_course_progress_daily", "course_progress", "số SV mỗi mức ÷ tổng × 100, ngày cuối mỗi tuần"),
    Metric(
        "max_consecutive_missing", "Bỏ nộp liên tiếp",
        "Số bài liên tiếp dài nhất mà sinh viên không nộp (dùng cho luật bổ sung của môn).",
        ("Xếp các bài đã tới hạn theo hạn nộp.", "Đếm chuỗi bài \"chưa nộp\" liền nhau dài nhất."),
        "Bỏ nhiều bài liền nhau đáng lo hơn bỏ rải rác cùng số bài.",
        ASSIGN_SOURCES, "bài", "fact_student_risk_summary", "student_risk", "chuỗi bài thiếu liên tiếp dài nhất"),
    Metric(
        "traffic", "Lưu lượng truy cập",
        "Mức độ sử dụng Moodle theo từng giờ: số lượt hoạt động và số người đang online.",
        ("Lượt hoạt động: đếm số dòng nhật ký của người dùng thật trong mỗi giờ (tính đến thời điểm của số liệu); "
         "bỏ dòng do hệ thống tự ghi (không gắn người dùng, tác vụ tự động, khôi phục khóa học).",
         "Người online: số người có thao tác trong mỗi khung 5 phút, lấy trung bình và cao nhất trong giờ.",
         "Giờ cao điểm: giờ có lượt hoạt động cao hơn 90% số giờ trong 28 ngày gần nhất."),
        "Dùng để biết giờ nào đông (cần theo dõi máy chủ) và giờ nào vắng (hợp để bảo trì).",
        (Source("mdl_logstore_standard_log", "userid, timecreated",
                "Mỗi dòng là một lần thao tác, đếm theo giờ và theo khung 5 phút"),
         Source("mdl_sessions", "userid, timemodified", "Phiên đăng nhập – dùng nếu có, hiện chỉ có tại một thời điểm")),
        "lượt/giờ", "fact_server_traffic_hourly", "traffic", "đếm sự kiện theo giờ; online = người có hoạt động / 5 phút",
        ("Nhật ký hiện có chỉ gồm hoạt động trong các môn học (không có đăng nhập, trang chủ, ứng dụng điện thoại), "
         "nên con số thấp hơn mức sử dụng thật của toàn hệ thống.",)),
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
