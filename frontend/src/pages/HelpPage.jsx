/**
 * Trợ giúp: hướng dẫn sử dụng theo vai trò, cách hệ thống xếp mức rủi ro, giới thiệu hệ thống.
 * Ngưỡng, trọng số, luật xếp mức ĐỌC TỪ API (/meta/risk-rule) – cùng luật mà ETL dùng (etl/transform/risk_rules.py);
 * với giảng viên hiện luật của môn đang chọn (có thể là luật riêng của môn).
 * Nội dung hướng dẫn viết theo giao diện hiện tại; các con số về nguồn dữ liệu đã đối chiếu với moodle_src_real (09/12/2026).
 */
import { Collapse, Skeleton, Tooltip } from "antd";
import { useMatch } from "react-router-dom";
import { useFilters, useRiskRule, useRiskSummary } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { RISK } from "../theme/tokens.js";
import { fmtDateTime } from "../utils/format.js";
import "./HelpPage.css";

const APP_VERSION = "1.2.0";

// Bảng Moodle hệ thống đọc VÀ có dữ liệu trong bản xuất của khoa (đếm trực tiếp trên moodle_src_real).
// Các bảng ETL có đọc nhưng bản xuất trống: mdl_attendance*, mdl_course_modules_completion, mdl_forum,
// mdl_user_lastaccess, mdl_assign_overrides, mdl_assign_user_flags.
const MOODLE_TABLES = [
  "mdl_user", "mdl_user_enrolments", "mdl_enrol", "mdl_role", "mdl_role_assignments", "mdl_context",
  "mdl_course", "mdl_course_categories", "mdl_course_sections", "mdl_course_modules", "mdl_modules",
  "mdl_groups", "mdl_groups_members", "mdl_assign", "mdl_assign_submission", "mdl_quiz", "mdl_quiz_attempts",
  "mdl_grade_items", "mdl_grade_grades", "mdl_logstore_standard_log", "mdl_sessions",
];

const ADMIN_GUIDE = [
  {
    key: "overview", label: "Tổng quan – từ toàn khoa xuống bộ môn, môn học, sinh viên",
    children: (
      <ol>
        <li>Trang <b>Tổng quan</b> gồm 4 khối: <b>Tóm tắt số liệu</b> (tổng môn học, SV đăng ký, SV tương tác từ đầu kỳ, giờ
          nhiều hoạt động nhất, SV nguy cơ cao); <b>Mức độ rủi ro hiện tại</b> (biểu đồ tròn Đỏ/Vàng/Xanh và xu
          hướng theo tuần); <b>So sánh giữa các chuyên ngành</b> (quy mô, độ phủ, phân bố rủi ro và bảng có thêm Nộp đúng
          hạn, Bỏ qua bài); <b>Tổng quan lưu lượng truy cập</b> theo giờ của ngày tham chiếu.</li>
        <li>Ô <b>Khoảng thời gian</b> ở phần so sánh (7 ngày, 14 ngày – mặc định, 30 ngày, Từ đầu kỳ) chỉ đổi số liệu tương tác của phần này; số liệu tóm tắt và rủi ro luôn là số tổng quan của cả học kỳ.
          Mũi tên ▲▼ so với khoảng dài bằng nhau liền trước (ví dụ 14 ngày này so với 14 ngày trước đó).</li>
        <li>Dữ liệu hiện có một khoa (Khoa CNTT) nên phần so sánh tính theo <b>bộ môn / chuyên ngành</b>: Cơ sở ngành,
          Kỹ thuật phần mềm, Mạng và Truyền thông. Chọn bộ môn trên thanh lọc để phần tóm tắt chỉ tính các môn của bộ môn đó.</li>
        <li>"SV đăng ký" là <b>lượt ghi danh</b>: một sinh viên học nhiều môn được tính nhiều lần; số sinh viên khác nhau ghi ngay
          bên dưới. Độ phủ và tỷ lệ nguy cơ cao đều tính trên lượt ghi danh.</li>
        <li>Nhấn một cột hoặc một dòng bộ môn để mở <b>trang Bộ môn</b>: phân bố rủi ro, so sánh các môn và bảng môn học
          (sắp xếp được theo từng cột).</li>
        <li>Nhấn <b>Xem SV →</b> ở một môn để mở <b>trang Môn học</b>: thẻ Tổng SV / Đỏ / Vàng / Xanh (kèm thay đổi so với tuần
          trước), hồ sơ tương tác (6 thẻ chỉ số, từng bài tập đã mở / đã nộp / đúng hạn, tỷ lệ sinh viên vào môn theo tuần), bảng cảnh báo và danh sách toàn bộ sinh viên. Nhấn một sinh viên để xem chi tiết: lý do cảnh báo, bảng tính
          điểm rủi ro, so sánh với lớp, hoạt động theo tuần, bài tập.</li>
        <li>Đường dẫn ở đầu trang (Toàn trường › Khoa › Bộ môn › Môn) cho biết đang xem cấp nào; nút Back của trình duyệt và
          F5 giữ đúng cấp, bộ môn và học kỳ.</li>
        <li>Biểu tượng <b>ⓘ</b> và liên kết <b>Nguồn &amp; cách tính</b> cho biết số liệu lấy từ bảng Moodle nào và tính như thế nào.</li>
      </ol>
    ),
  },
  {
    key: "engagement", label: "Tương tác môn – 6 chỉ số đánh giá môn học",
    children: (
      <>
        <p>Thay cho một con số "tỷ lệ tương tác" duy nhất, mỗi môn được nhìn theo 3 nhóm việc của sinh viên: vào môn, xem tài
          liệu, làm bài. Mọi chỉ số tính trong khoảng thời gian đã chọn, từ nhật ký Moodle, bài nộp và lượt làm bài kiểm tra.</p>
        <div className="help-table-wrap">
          <table className="help-rule-table help-metric-table">
            <thead><tr><th>Chỉ số</th><th>Cách tính</th></tr></thead>
            <tbody>
              <tr><td>A1 – Độ phủ</td><td>% sinh viên có ít nhất một hoạt động trong môn (vào môn, nộp bài, làm bài kiểm tra)</td></tr>
              <tr><td>A2 – Ngày vào / tuần</td><td>Trung vị số ngày có vào môn mỗi tuần, tính cả sinh viên không vào (0 ngày)</td></tr>
              <tr><td>B1 – Xem tài liệu</td><td>% sinh viên mở ít nhất một tài liệu (tệp, đường dẫn, trang, thư mục, sách, bài giảng, SCORM)</td></tr>
              <tr><td>B2 – Phủ nội dung</td><td>% tài liệu của môn đã được ít nhất một nửa lớp mở (cộng dồn tới cuối khoảng)</td></tr>
              <tr><td>C1 – Nộp đúng hạn</td><td>Trong các bài có hạn nộp rơi vào khoảng: số lượt (sinh viên, bài) nộp trước hạn ÷ số lượt phải nộp</td></tr>
              <tr><td>C2 – Bỏ qua bài</td><td>% lượt (sinh viên, bài) đã quá hạn mà sinh viên không mở bài, cũng không nộp – càng thấp càng tốt;
                chỉ tính bài có hạn từ 13/09/2026 vì trước đó không có nhật ký</td></tr>
            </tbody>
          </table>
        </div>
        <ol>
          <li>Màu ô và nhãn <b>Cao / Trung bình / Thấp</b> so với <b>trung vị các môn trong khoa</b>: lệch từ 10 điểm % trở lên
            (0,5 ngày với A2) mới là Cao hoặc Thấp. Xanh là tốt hơn, đỏ là kém hơn (với C2 thì thấp là tốt).</li>
          <li>Trang Bộ môn có <b>biểu đồ 4 ô</b>: trục ngang là Độ phủ, trục dọc là Nộp đúng hạn, cắt nhau ở trung vị khoa –
            Lớp tích cực, Vào nhưng ít làm bài, Làm bài nhưng ít vào, Cần chú ý. Môn chưa có bài tới hạn trong khoảng được ghi
            riêng là "Chưa xếp ô". Nhấn một chấm để mở trang môn.</li>
          <li>Bảng hồ sơ tương tác chỉ ghi tên môn, <b>không ghi tên giảng viên</b>: số liệu dùng để nhận ra môn cần hỗ trợ, không
            dùng để xếp hạng giảng viên. Môn dưới 10 sinh viên được gắn "ít SV" vì tỷ lệ dễ dao động.</li>
          <li>Ô "–" là chưa đủ dữ liệu để tính (ví dụ môn chưa có bài tới hạn, môn chưa đăng tài liệu), khác với 0%.</li>
        </ol>
      </>
    ),
  },
  {
    key: "traffic", label: "Lưu lượng – theo dõi tải hệ thống",
    children: (
      <ol>
        <li>Chọn khoảng thời gian (hôm nay, 7, 30 hoặc 90 ngày gần nhất, hoặc tự chọn – tối đa 92 ngày) để xem lượt hoạt động
          và số người online theo giờ, kèm bảng <b>Top 10 giờ đông người nhất</b>.</li>
        <li>Thẻ <b>Online hiện tại</b> tự làm mới mỗi 60 giây. Biểu đồ <b>Giờ đông / giờ vắng</b> tô màu theo số người online
          trung bình của từng giờ trong tuần (màu càng đậm càng đông), chọn 1–12 tuần gần nhất.</li>
        <li><b>Lượt hoạt động</b> là số sự kiện trong nhật ký các môn học, không phải số lần đăng nhập. Số người online được
          ước tính từ nhật ký này.</li>
        <li>Nhật ký trong bản xuất của khoa chỉ có từ <b>13/09/2026 đến 12/11/2026</b>; ngoài khoảng này biểu đồ để trống.</li>
      </ol>
    ),
  },
  {
    key: "reports", label: "Báo cáo – xem trước và xuất Excel/PDF",
    children: (
      <ol>
        <li>Có 3 loại báo cáo: <b>Quy mô đào tạo &amp; tương tác môn học</b> (mỗi môn một dòng), <b>Cảnh báo sinh viên nguy cơ</b>
          (mỗi lượt ghi danh một dòng, lọc được theo mức rủi ro) và <b>Lưu lượng truy cập theo giờ</b>.</li>
        <li>Báo cáo quy mô có 6 cột tương tác (Độ phủ, Ngày vào / tuần, Xem tài liệu, Phủ nội dung, Nộp đúng hạn, Bỏ qua bài);
          chọn khoảng tính ở ô <b>Tương tác</b> (mặc định 14 ngày gần nhất). File xuất ghi rõ khoảng đã chọn.</li>
        <li>Đổi loại báo cáo hoặc bộ lọc (năm học, học kỳ, bộ môn, môn, ngày số liệu) thì bảng xem trước tự cập nhật; nút
          <b> Làm mới</b> để tải lại.</li>
        <li><b>Xuất Excel</b> tối đa 200.000 dòng, <b>Xuất PDF</b> tối đa 5.000 dòng. Ô "–" là chưa có dữ liệu để tính (khác 0%).</li>
      </ol>
    ),
  },
  {
    key: "catalog", label: "Danh mục – môn học và giảng viên phụ trách",
    children: (
      <ol>
        <li>Tra cứu môn học theo học kỳ và bộ môn: mã môn, tên môn, giảng viên phụ trách (trợ giảng ghi kèm), sĩ số, ngày số liệu.</li>
        <li>Cột <b>Luật cảnh báo</b>: "Mặc định (v1.1)" là môn dùng luật chung của trường; thẻ cam "Riêng (riêng vN)" là môn giảng
          viên đã đặt luật riêng – rê chuột để xem ngày cập nhật. Nhấn biểu tượng phễu ở đầu cột để lọc.</li>
        <li>Danh mục khoa, môn và phân công giảng dạy được quản lý trong Moodle và nạp sang qua ETL, nên chỉ tra cứu, không sửa tại đây.</li>
      </ol>
    ),
  },
  {
    key: "users", label: "Người dùng – tài khoản giảng viên và quản trị viên",
    children: (
      <ol>
        <li>Tìm theo tên đăng nhập, họ tên, email; lọc theo vai trò. Bảng cho biết số môn phụ trách, lần đăng nhập và lần đổi
          mật khẩu gần nhất.</li>
        <li><b>Khóa / mở khóa</b> tài khoản và <b>đặt lại mật khẩu</b>; mật khẩu tạm chỉ hiện một lần, người dùng nên đổi ngay
          sau khi đăng nhập.</li>
        <li>Tài khoản được tạo từ Moodle bằng lệnh <code>python -m backend.app.cli sync-users</code>; người có vai trò giảng dạy
          trong ít nhất một môn là Giảng viên. Không tạo tài khoản tùy ý vì mã tài khoản phải trùng mã người dùng Moodle để
          phân quyền theo môn.</li>
      </ol>
    ),
  },
];

const TEACHER_GUIDE = [
  {
    key: "risk", short: "Cảnh báo", label: "Cảnh báo – tìm sinh viên cần hỗ trợ",
    children: (
      <ol>
        <li>Chọn môn ở ô chọn môn trên thanh tiêu đề.</li>
        <li>Bốn thẻ đầu trang cho biết sĩ số và số sinh viên từng mức (kèm thay đổi so với tuần trước). Chọn thẻ mức rủi ro để lọc bảng hoặc chọn Tổng sĩ số để xem lại danh sách.</li>
        <li>Thẻ <b>Tiêu chí rủi ro</b>: mỗi thanh chia số sinh viên bị 2 điểm (xanh dương) và 1 điểm (cam) ở tiêu chí đó; rê chuột
          xem ngưỡng, nhấn để lọc bảng theo tiêu chí. Môn chưa đủ dữ liệu điểm danh ghi "Chưa có dữ liệu".</li>
        <li>Nhấn một lát cắt hoặc dòng chú thích của biểu đồ tròn để lọc; biểu đồ <b>Diễn biến mức rủi ro</b> cho biết lớp đang tốt
          lên hay xấu đi theo tuần hoặc theo ngày.</li>
        <li>Bảng sắp sẵn Đỏ → Vàng → Xanh, trong cùng mức điểm cao đứng trước; rê chuột vào lý do để xem câu đầy đủ.
          <b> Xuất danh sách</b> ra Excel/PDF.</li>
        <li>Nhấn một sinh viên để xem chi tiết điểm, so sánh với lớp và bài tập; dùng <b>Gửi tin</b> hoặc <b>Ghi chú</b> để theo dõi hỗ trợ.</li>
      </ol>
    ),
  },
  {
    key: "progress", short: "Tiến độ lớp", label: "Tiến độ lớp – lớp đang đi tới đâu",
    children: (
      <ol>
        <li>Ba thẻ đầu trang: SV đang học, SV hoạt động 7 ngày qua, số bài tập / kiểm tra đã tới hạn.</li>
        <li><b>Tiến độ lớp</b>: tỷ lệ nộp bài và chuyên cần (chuyên cần lấy từ sổ điểm khi môn không dùng điểm danh của Moodle);
          thanh "hoàn thành hoạt động" chỉ hiện khi môn có theo dõi hoàn thành.</li>
        <li>Môn không theo dõi hoàn thành: khối theo chương hiện <b>mức tiếp cận nội dung</b> – tỷ lệ sinh viên đã mở ít nhất
          một nội dung của chương. Nhật ký chỉ có từ 13/09/2026 nên với môn mở sớm hơn, các chương đầu có thể thấp hơn thực tế.</li>
        <li>Biểu đồ <b>Sinh viên hoạt động</b> và <b>Tỷ lệ tiến độ theo thời gian</b> xem theo ngày hoặc tuần; theo tuần thì lấy số
          liệu tại ngày cuối mỗi tuần, tuần hiện tại tính tới hôm nay.</li>
      </ol>
    ),
  },
  {
    key: "rules", short: "Thiết lập cảnh báo", label: "Thiết lập cảnh báo – luật riêng cho môn",
    children: (
      <ol>
        <li>Chỉ giảng viên chính của môn được sửa; trợ giảng chỉ xem.</li>
        <li>Chọn mẫu phù hợp loại môn (Lý thuyết, Thực hành, Đồ án) rồi tinh chỉnh ngưỡng, trọng số (tổng phải bằng 100%) và
          luật bổ sung (vd "bỏ nộp 2 bài liên tiếp → nguy cơ cao"). Luật bổ sung chỉ nâng mức, không hạ, và không đổi điểm 0–100.</li>
        <li>Khối <b>Tác động nếu áp dụng</b> cho biết bao nhiêu sinh viên đổi mức trước khi lưu.</li>
        <li><b>Lưu và áp dụng</b> tạo phiên bản mới ("riêng v1", "riêng v2"…), áp dụng ngay cho số liệu hôm nay; các ngày trước
          giữ luật cũ. <b>Khôi phục mặc định</b> quay về luật của trường.</li>
      </ol>
    ),
  },
  {
    key: "interventions", short: "Can thiệp", label: "Can thiệp – liên hệ và nhắc sinh viên",
    children: (
      <ol>
        <li><b>Cần liên hệ</b> (số trong ngoặc là số sinh viên đang hiện): sinh viên Đỏ/Vàng chưa được liên hệ trong khoảng đã chọn.
          Tick chọn rồi nhấn <b>Soạn tin (n)</b>.</li>
        <li>Trình soạn tin: chọn kênh (Moodle, Email) và mẫu; nội dung tự điền theo số liệu từng sinh viên (lý do, bài chưa nộp kèm
          hạn), sửa được trước khi gửi. <b>Hạn liên hệ sau n ngày</b> là ngày ghi trong câu "liên hệ Thầy/Cô trước ngày …".</li>
        <li>Nhãn <b>Chế độ kiểm thử</b> nghĩa là tin chưa tới sinh viên thật (email ghi thành file, tin Moodle gửi tới Moodle mô
          phỏng); rê chuột để xem từng kênh.</li>
        <li><b>Đã gửi</b>: trạng thái và mã xác nhận từng tin; duyệt tin chờ duyệt, gửi lại tin lỗi. <b>Nhắc tự động</b>: quy tắc
          tự tạo tin sau mỗi lần cập nhật cảnh báo (07:15–21:15, 2 giờ/lần), không gửi trong khung 22:00–06:00.
          <b> Mẫu tin nhắn</b>: tạo và sửa mẫu.</li>
      </ol>
    ),
  },
];

const COMMON_GUIDE = [
  {
    key: "account", short: "Tài khoản", label: "Tài khoản – đổi mật khẩu, đăng xuất",
    children: (
      <p>
        Mở menu tên người dùng ở góc phải thanh tiêu đề, chọn <b>Tài khoản &amp; đổi mật khẩu</b>. Mật khẩu mới cần ít nhất 8 ký
        tự, có cả chữ và số; sau khi đổi, các phiên đăng nhập khác của tài khoản bị đăng xuất. Họ tên, email và vai trò đồng bộ
        từ Moodle; muốn thay đổi, liên hệ quản trị viên.
      </p>
    ),
  },
];

function lastCourse() {
  try {
    return sessionStorage.getItem("lms.lastCourse") ?? undefined;
  } catch {
    return undefined;
  }
}

const pct = (v) => `${String(Math.round(Number(v) * 1000) / 10).replace(".", ",")}%`;

/** Bảng ngưỡng 3 tiêu chí – câu chữ theo đúng phép so sánh trong etl/transform/risk_rules.py (>= ngưỡng; số ngày: > ngưỡng). */
function RuleRows({ rule }) {
  const t = rule.thresholds;
  const w = rule.weights;
  const rows = [
    ["C1 – Vắng học", `vắng từ ${pct(t.absence_yellow)} (số buổi điểm danh, hoặc theo điểm chuyên cần trong sổ điểm)`,
      `từ ${pct(t.absence_red)}`, pct(w.attendance)],
    ["C2 – Không tương tác", `quá ${t.inactive_yellow_days} ngày chưa vào môn, hoặc lượt truy cập 14 ngày qua dưới ${pct(t.low_access_ratio)} trung vị lớp`,
      `quá ${t.inactive_red_days} ngày, hoặc chưa từng vào môn`, pct(w.inactivity)],
    ["C3 – Thiếu bài tập, kiểm tra", `thiếu từ ${pct(t.missing_yellow)} số bài đã tới hạn`, `từ ${pct(t.missing_red)}`, pct(w.assignment)],
  ];
  return (
    <div className="help-table-wrap">
      <table className="help-rule-table">
        <thead><tr><th>Tiêu chí</th><th>1 điểm</th><th>2 điểm</th><th>Trọng số</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Pill({ level }) {
  const r = RISK[level];
  return <span className="help-pill" style={{ background: r.tint, color: r.ink }}>{r.label}</span>;
}

function LevelLines({ rule }) {
  const lr = rule.level_rules;
  const two = Math.ceil((lr.red_min_total * 2) / 3);
  const one = Math.ceil(lr.red_min_total / 3);
  return (
    <div className="help-levels">
      <div><Pill level="RED" /> khi{lr.red_if_inactivity_red ? " C2 = 2, hoặc" : ""} có từ {lr.red_min_red_criteria} tiêu chí đạt
        2 điểm, hoặc tổng điểm từ {lr.red_min_total} (từ {two} khi chỉ 2 tiêu chí có dữ liệu, từ {one} khi chỉ còn C2)
        {rule.extra_rules?.length ? ", hoặc khớp một luật bổ sung mức đỏ của môn" : ""}</div>
      <div><Pill level="YELLOW" /> khi tổng điểm từ 1 và không thuộc mức đỏ</div>
      <div><Pill level="GREEN" /> khi tổng điểm bằng 0</div>
    </div>
  );
}

const Caret = ({ isActive }) => (
  <svg className={`help-caret${isActive ? " open" : ""}`} viewBox="0 0 10 10" width="10" height="10" aria-hidden><path d="M2 1l6 4-6 4z" /></svg>
);
const Chevron = ({ down = false }) => (
  <svg className={`help-chevron${down ? " down" : ""}`} viewBox="0 0 16 16" width="14" height="14" aria-hidden>
    <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const TEAM = [["Nguyễn Thăng Thiêng", "2312755"], ["Nguyễn Ngọc Bảo Thịnh", "2312757"], ["Chung Thiện Ý", "2312804"]];

/** Công thức với trọng số thật của luật đang áp dụng (thay wC1/wC2/wC3 trong score_formula của API). */
function formulaWithWeights(rule) {
  const w = rule.weights;
  const f = rule.score_formula.replace("wC1", pct(w.attendance)).replace("wC2", pct(w.inactivity)).replace("wC3", pct(w.assignment));
  return `Điểm (0–100) = ${f}`;
}

/** Bảng ngưỡng gọn (hình tham chiếu GV); phép so sánh đúng như etl/transform/risk_rules.py của luật đang áp dụng. */
function CompactRuleRows({ rule }) {
  const t = rule.thresholds;
  const w = rule.weights;
  const rows = [
    ["C1 – Vắng học", `≥ ${pct(t.absence_yellow)}`, `≥ ${pct(t.absence_red)}`, pct(w.attendance),
      "Tỷ lệ buổi vắng; môn không điểm danh trên Moodle thì quy đổi từ điểm chuyên cần trong sổ điểm"],
    ["C2 – Không tương tác", `> ${t.inactive_yellow_days} ngày hoặc < ${pct(t.low_access_ratio)} TV lớp`,
      `> ${t.inactive_red_days} ngày hoặc chưa vào môn`, pct(w.inactivity),
      "Số ngày chưa vào môn; TV lớp = trung vị lượt truy cập 14 ngày qua của lớp"],
    ["C3 – Thiếu bài tập, kiểm tra", `≥ ${pct(t.missing_yellow)}`, `≥ ${pct(t.missing_red)}`, pct(w.assignment),
      "Tỷ lệ bài chưa nộp trên số bài đã tới hạn"],
  ];
  return (
    <div className="help-table-wrap">
      <table className="help-rule-table help-rule-compact">
        <thead><tr><th>Tiêu chí</th><th>1 điểm</th><th>2 điểm</th><th>Trọng số</th></tr></thead>
        <tbody>{rows.map(([name, one, two, weight, tip]) => (
          <tr key={name}><td><Tooltip title={tip}><span className="has-tip">{name}</span></Tooltip></td><td>{one}</td><td>{two}</td><td>{weight}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function CompactLevels({ rule }) {
  const lr = rule.level_rules;
  const two = Math.ceil((lr.red_min_total * 2) / 3);
  const one = Math.ceil(lr.red_min_total / 3);
  return (
    <div className="help-levels compact">
      <div><Pill level="RED" />
        <span>{lr.red_if_inactivity_red ? "C2 = 2, hoặc " : ""}≥ {lr.red_min_red_criteria} tiêu chí đạt 2 điểm, hoặc tổng ≥ {lr.red_min_total}
          <Tooltip title={`Khi chỉ 2 tiêu chí có dữ liệu thì tổng ≥ ${two}; khi chỉ còn C2 thì ≥ ${one}`}>
            <span className="help-more" aria-label="Chi tiết"> ⓘ</span></Tooltip>
          {rule.extra_rules?.length ? ", hoặc khớp luật bổ sung của môn" : ""}</span></div>
      <div><Pill level="YELLOW" /><span>Tổng ≥ 1 điểm (chưa ở mức cao)</span></div>
      <div><Pill level="GREEN" /><span>Tổng = 0 điểm</span></div>
    </div>
  );
}

/** Trọng số thật của môn đang chọn khi tiêu chí C1 thiếu dữ liệu (ETL chia lại trọng số cho các tiêu chí còn lại). */
function CourseWeightNote({ rule, summary }) {
  if (!summary || !summary.total || !summary.attendance_no_data) return null;
  const w = rule.weights;
  const rest = w.inactivity + w.assignment;
  const c2 = pct(w.inactivity / rest);
  const c3 = pct(w.assignment / rest);
  const all = summary.attendance_no_data === summary.total;
  return (
    <div className="help-course-note">
      {all
        ? <>Môn đang chọn chưa có dữ liệu điểm danh nên <b>không tính C1</b>; trọng số thật: C2 {c2}, C3 {c3}
            {" "}(Điểm = round(100 × ({c2}·C2 + {c3}·C3) ÷ 2)); ngưỡng tổng của Nguy cơ cao còn ≥ {Math.ceil((rule.level_rules.red_min_total * 2) / 3)}.</>
        : <>Môn đang chọn có {summary.attendance_no_data}/{summary.total} sinh viên chưa có dữ liệu điểm danh; với các sinh viên này
            không tính C1, trọng số thật: C2 {c2}, C3 {c3}.</>}
    </div>
  );
}

function TeacherHelp({ rule, filters, summary }) {
  const guide = [...TEACHER_GUIDE, ...COMMON_GUIDE].map((g) => ({ key: g.key, label: g.short, children: g.children }));
  const r = rule.data;
  return (
    <div className="help-grid help-teacher">
      <div className="help-main">
        <section className="help-card">
          <h2 className="help-title2">Hướng dẫn sử dụng</h2>
          <Collapse className="help-collapse" items={guide} defaultActiveKey={[guide[0].key]} bordered={false}
            expandIconPosition="end" expandIcon={({ isActive }) => <Chevron down={isActive} />} />
        </section>
        <section className="help-card">
          <div className="help-title2-row">
            <h2 className="help-title2">Cách tính mức rủi ro</h2>
            {r && (
              <Tooltip title={r.scope === "COURSE" ? `Luật riêng của môn đang chọn (${r.preset_name})` : "Luật mặc định của trường, đang áp dụng cho môn đang chọn"}>
                <span className="help-ver">{r.scope === "COURSE" ? `riêng ${r.label}` : r.label}</span>
              </Tooltip>
            )}
          </div>
          <div className="help-body">
            {!r ? <Skeleton active /> : (
              <>
                <div className="help-formula2"><code>{formulaWithWeights(r)}</code></div>
                <CourseWeightNote rule={r} summary={summary} />
                <CompactRuleRows rule={r} />
                <CompactLevels rule={r} />
                {r.extra_rules?.length > 0 && <p style={{ marginTop: 10 }}>Luật bổ sung của môn: {r.extra_rules.map((x) => x.text).join("; ")}.</p>}
                <p className="help-note">Tiêu chí chưa có dữ liệu (môn chưa điểm danh hoặc mới điểm danh dưới 3 buổi, chưa có bài tới
                  hạn) không được tính; trọng số chia lại cho các tiêu chí còn lại. Mức rủi ro là tín hiệu để chú ý, không phải kết
                  luận về kết quả học tập.</p>
              </>
            )}
          </div>
        </section>
      </div>
      <aside className="help-card">
        <h2 className="help-title2">Thông tin hệ thống</h2>
        <div className="help-body">
          <div className="help-app2">
            <div><b>LMS Analytics</b> <span className="help-ver">v{APP_VERSION}</span></div>
            <div className="muted">Trực quan hóa dữ liệu Moodle</div>
          </div>
          <div className="help-kv"><div className="k">Đơn vị</div><div>Khoa CNTT – Trường Đại học Đà Lạt</div></div>
          <div className="help-kv">
            <div className="k">Dữ liệu</div>
            <Tooltip title="Bản xuất Moodle 3.11 của khoa; nhật ký truy cập có từ 13/09/2026 đến 12/11/2026">
              <div>Moodle 3.11 · {filters ? fmtDateTime(filters.as_of) : "–"}</div>
            </Tooltip>
          </div>
          <div className="help-kv">
            <div className="k">Nhóm thực hiện</div>
            {TEAM.map(([name, id]) => <div key={id} className="help-team"><span>{name}</span><span className="tabular">{id}</span></div>)}
          </div>
          <Collapse className="help-tables" bordered={false} expandIconPosition="end"
            expandIcon={({ isActive }) => <Chevron down={isActive} />}
            items={[{ key: "t", label: `${MOODLE_TABLES.length} bảng dữ liệu Moodle (mdl_*)`, children: (
              <>
                <div className="help-code">{MOODLE_TABLES.join(", ")}</div>
                <div className="muted small" style={{ marginTop: 6 }}>Bảng hệ thống đọc và có dữ liệu trong bản xuất. Bản xuất không có
                  điểm danh và hoàn thành hoạt động, nên chuyên cần lấy từ sổ điểm của môn.</div>
              </>
            ) }]} />
        </div>
      </aside>
    </div>
  );
}

export default function HelpPage() {
  const { user } = useAuth();
  const { data: filters } = useFilters();
  const match = useMatch("/teacher/courses/:courseId/*");
  const isAdmin = user.role === "ADMIN";
  const courseId = !isAdmin ? (match?.params.courseId ?? lastCourse()) : undefined;
  const rule = useRiskRule(courseId);
  const summary = useRiskSummary(courseId);
  const guide = [...(isAdmin ? ADMIN_GUIDE : TEACHER_GUIDE), ...COMMON_GUIDE]
    .map((g) => ({ ...g, extra: <Chevron /> }));
  const r = rule.data;

  if (!isAdmin) {
    return <div className="help-page"><TeacherHelp rule={rule} filters={filters} summary={summary.data} /></div>;
  }

  return (
    <div className="help-page">
      <nav className="help-crumb" aria-label="Vị trí">
        <span>Trợ giúp</span><span className="sep">›</span><b>Hướng dẫn &amp; Giới thiệu</b>
      </nav>
      <div className="help-grid">
        <div className="help-main">
          <section className="help-card">
            <h2 className="help-title">I. Hướng dẫn sử dụng – {isAdmin ? "Quản trị viên" : "Giảng viên"}</h2>
            <Collapse className="help-collapse" items={guide} defaultActiveKey={[guide[0].key]} bordered={false}
              expandIcon={({ isActive }) => <Caret isActive={isActive} />} />
          </section>

          <section className="help-card">
            <h2 className="help-title">II. Cách hệ thống xếp mức rủi ro</h2>
            <div className="help-body">
              {!r ? <Skeleton active /> : (
                <>
                  <div className="help-formula">
                    {r.scope === "COURSE" ? `Luật riêng của môn [${r.label}]` : `Luật mặc định của trường [${r.label}]`}
                    {" · "}<code>Điểm rủi ro (0–100) = {r.score_formula}</code>
                  </div>
                  <p>
                    Mỗi sinh viên trong mỗi môn được chấm 0, 1 hoặc 2 điểm cho từng tiêu chí. Tiêu chí chưa có dữ liệu (môn chưa
                    điểm danh hoặc mới điểm danh dưới 3 ngày, chưa có bài tới hạn) không được tính; trọng số được chia lại cho các
                    tiêu chí còn lại.
                  </p>
                  <RuleRows rule={r} />
                  <LevelLines rule={r} />
                  {r.extra_rules?.length > 0 && <p>Luật bổ sung của môn: {r.extra_rules.map((x) => x.text).join("; ")}.</p>}
                </>
              )}
              <p className="help-note">Mức rủi ro là tín hiệu để giảng viên chú ý, không phải kết luận về kết quả học tập của sinh viên.</p>
            </div>
          </section>
        </div>

        <aside className="help-card help-about">
          <h2 className="help-title">Giới thiệu hệ thống</h2>
          <div className="help-body">
            <div className="help-app">
              LMS Analytics – Trực quan hóa dữ liệu Moodle <span className="help-ver">v{APP_VERSION}</span>
            </div>
            <dl className="help-dl">
              <dt>Đơn vị</dt>
              <dd>Khoa Công nghệ Thông tin – Trường Đại học Đà Lạt</dd>
              <dt>Thời điểm tham chiếu</dt>
              <dd>{filters ? fmtDateTime(filters.as_of) : "–"}</dd>
              <dt>Nhóm thực hiện</dt>
              <dd>Nguyễn Thăng Thiêng (2312755) · Nguyễn Ngọc Bảo Thịnh (2312757) · Chung Thiện Ý (2312804)</dd>
              <dt>Nguồn dữ liệu</dt>
              <dd>
                Dữ liệu Moodle 3.11 thật của Khoa Công nghệ Thông tin do khoa cung cấp (xuất ngày 12/11/2026), nạp vào CSDL theo
                lược đồ Moodle. Nhật ký truy cập có từ 13/09/2026 đến 12/11/2026. Các bảng được đọc:
                <div className="help-code">{MOODLE_TABLES.join(", ")}</div>
                Bản xuất không có dữ liệu điểm danh và hoàn thành hoạt động, nên chuyên cần lấy từ sổ điểm của môn.
              </dd>
            </dl>
            <div className="help-support">Cần hỗ trợ về tài khoản hoặc số liệu, liên hệ quản trị viên hệ thống.</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
