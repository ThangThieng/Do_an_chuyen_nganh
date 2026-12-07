/**
 * Trợ giúp: hướng dẫn sử dụng theo vai trò, cách hệ thống xếp mức rủi ro, giới thiệu hệ thống.
 * v1.2: ngưỡng, trọng số và luật xếp mức ĐỌC TỪ API (/meta/risk-rule) – cùng luật mà ETL dùng, không viết cứng;
 * với giảng viên hiện luật của môn đang chọn (có thể là luật riêng của môn).
 */
import { Card, Col, Collapse, Descriptions, Row, Skeleton } from "antd";
import { useMatch } from "react-router-dom";
import { useFilters, useMetaMetrics, useRiskRule } from "../api/hooks.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { RiskExplain } from "../components/MetricInfo.jsx";
import { fmtDateTime } from "../utils/format.js";

const APP_VERSION = "1.2.0";

const ADMIN_GUIDE = [
  {
    key: "overview", label: "Tổng quan – từ toàn trường xuống khoa, môn học, sinh viên",
    children: (
      <ol>
        <li>Trang Tổng quan là bức tranh toàn trường: thẻ KPI, biểu đồ tròn và đồ thị xu hướng mức rủi ro, so sánh giữa các khoa
          (quy mô, tỷ lệ tương tác, phân bố rủi ro) kèm bảng tóm tắt, và lưu lượng hệ thống.</li>
        <li>Nhấn vào cột hoặc dòng của một khoa để mở <b>trang Khoa</b>: so sánh các môn trong khoa và bảng môn học.</li>
        <li>Khi dữ liệu chỉ có <b>một khoa</b> (như dữ liệu Khoa CNTT hiện tại), khối so sánh tự chuyển sang so sánh các
          <b> bộ môn / chuyên ngành</b> của khoa đó, các đường trung bình ghi "toàn khoa", và ô chọn khoa trên thanh lọc được thay
          bằng ô chọn bộ môn. Nhấn một bộ môn để mở trang Khoa đã lọc sẵn bộ môn đó: số liệu đầu trang, biểu đồ tròn, xu hướng
          và đường trung bình khi ấy chỉ tính các môn của bộ môn.</li>
        <li>Nhấn vào một môn để mở <b>trang Môn học</b>: biểu đồ rủi ro của lớp, bảng cảnh báo, danh sách sinh viên; nhấn một sinh viên để xem chi tiết.</li>
        <li>Thanh cấp xem (Toàn trường › Khoa › Môn học) ở đầu trang cho biết đang ở cấp nào; nút Back của trình duyệt và F5 giữ đúng cấp và học kỳ.</li>
        <li>Liên kết <b>Nguồn &amp; cách tính</b> trên mỗi biểu đồ cho biết số liệu lấy từ bảng Moodle nào và tính như thế nào.</li>
      </ol>
    ),
  },
  {
    key: "traffic", label: "Lưu lượng – theo dõi tải hệ thống",
    children: (
      <p>
        Chọn khoảng ngày; ba thẻ đầu trang cho biết giờ đông nhất trong ngày (gấp mấy lần trung bình), khung vắng nhất trong tuần
        và lượt hoạt động so với khoảng liền trước. Bên dưới là lượt hoạt động và số người online theo giờ. Biểu đồ <b>Giờ đông / giờ vắng</b> tô màu theo số người online trung bình của từng giờ trong tuần (màu càng
        đậm càng đông) trong 1–12 tuần gần nhất, kèm dòng tóm tắt giờ đông nhất và khung giờ vắng nhất. Số liệu ước tính từ nhật ký
        hoạt động trong các môn học của Moodle.
      </p>
    ),
  },
  {
    key: "reports", label: "Báo cáo – xem trước và xuất Excel/PDF",
    children: (
      <p>
        Chọn loại báo cáo, đặt bộ lọc rồi nhấn <b>Xem trước</b>. Khi số liệu đúng như mong muốn, nhấn <b>Xuất Excel</b> hoặc <b>Xuất PDF</b>.
        PDF giới hạn 5.000 dòng, Excel giới hạn 200.000 dòng.
      </p>
    ),
  },
  {
    key: "catalog", label: "Danh mục – môn học và giảng viên phụ trách",
    children: <p>Tra cứu môn học theo học kỳ và khoa, kèm giảng viên phụ trách và sĩ số. Danh mục được quản lý trong Moodle và nạp sang qua ETL, nên không sửa được tại đây.</p>,
  },
  {
    key: "system", label: "Hệ thống – người dùng, nhật ký ETL, sao lưu",
    children: (
      <ul>
        <li><b>Quản lý người dùng</b>: khóa/mở khóa tài khoản, đặt lại mật khẩu. Mật khẩu tạm chỉ hiện một lần; người dùng nên đổi ngay sau khi đăng nhập.</li>
        <li><b>Nhật ký ETL</b>: xem các lần chạy của tiến trình nạp dữ liệu, lọc các lần chạy lỗi để biết số liệu có bị chậm cập nhật hay không.</li>
        <li><b>Sao lưu &amp; phục hồi</b>: tạo bản sao lưu CSDL phân tích, tải về, hoặc phục hồi. Phục hồi thay toàn bộ dữ liệu hiện tại nên phải gõ lại tên file để xác nhận.</li>
        <li><b>Kênh gửi tin</b>: xem chế độ gửi email và tin nhắn Moodle, kiểm tra kết nối Moodle, gửi email thử. Tin chỉ tới sinh viên thật khi bật cờ cho phép, dùng dữ liệu thật và kênh đã kiểm tra thành công.</li>
      </ul>
    ),
  },
];

const TEACHER_GUIDE = [
  {
    key: "risk", label: "Cảnh báo – tìm sinh viên cần hỗ trợ",
    children: (
      <>
        <ol>
          <li>Chọn môn ở ô chọn môn trên thanh tiêu đề.</li>
          <li>Ba thẻ màu trên cùng cho biết lớp có bao nhiêu bạn <b>Nguy cơ cao</b>, <b>Cần lưu ý</b>, <b>An toàn</b>. Bấm một thẻ
            (hoặc một phần của biểu đồ tròn) để bảng bên dưới chỉ còn các bạn ở mức đó.</li>
          <li>Bảng đã xếp sẵn bạn đáng lo nhất lên đầu: đỏ trước, rồi vàng, rồi xanh; cùng màu thì điểm rủi ro cao hơn đứng
            trước. Ô lọc phía trên bảng giúp tìm theo tên, MSSV hoặc theo từng dấu hiệu (vắng học, không tương tác, thiếu bài).</li>
          <li>Bấm vào một sinh viên để xem: vì sao bạn đó bị cảnh báo, từng dấu hiệu được mấy điểm, so với trung bình lớp, hoạt
            động từng tuần và bài nào đã nộp, bài nào chưa.</li>
          <li>Đồ thị <b>Diễn biến mức rủi ro</b> cho biết lớp đang tốt lên hay xấu đi qua từng tuần.</li>
          <li>Trong cửa sổ sinh viên có nút gửi tin nhắn Moodle, gửi email, ghi chú, hẹn gặp. Mọi việc đã làm đều được lưu lại
            để lần sau biết đã liên hệ hay chưa.</li>
        </ol>
        <p className="muted">
          Dấu hiệu nào chưa có dữ liệu (môn không điểm danh hoặc mới điểm danh dưới 3 buổi, sinh viên chưa có bài nào đến hạn) thì
          ghi “bỏ qua” và không tính vào điểm. MSSV lấy từ Moodle; nếu Moodle để trống thì lấy 7 chữ số trong tên đăng nhập.
        </p>
      </>
    ),
  },
  {
    key: "progress", label: "Tiến độ lớp – lớp đang đi tới đâu",
    children: (
      <ul>
        <li><b>Ba ô trên cùng</b>: số sinh viên đang học, số bạn có vào môn trong 7 ngày qua, số bài tập và bài kiểm tra đã đến hạn.</li>
        <li><b>Tiến độ lớp</b>: cả lớp đã nộp được bao nhiêu phần trăm số bài đến hạn, và mức chuyên cần.</li>
        <li><b>Mức tiếp cận nội dung theo chương</b>: mỗi chương có bao nhiêu phần trăm sinh viên đã mở ít nhất một nội dung. Chương
          nào thấp là chương lớp đang bỏ qua.</li>
        <li><b>Hai biểu đồ</b>: số sinh viên hoạt động và tỷ lệ nộp bài theo tuần (bấm “Theo ngày” để xem từng ngày).</li>
      </ul>
    ),
  },
  {
    key: "rules", label: "Thiết lập cảnh báo – luật riêng cho môn",
    children: (
      <ol>
        <li>Mặc định mọi môn dùng luật chung của trường. Môn có đặc thù (thực hành, đồ án…) có thể chọn một mẫu có sẵn rồi chỉnh
          các ngưỡng, ví dụ cho phép vắng nhiều hơn hay coi việc bỏ 2 bài liên tiếp là nguy cơ cao.</li>
        <li>Trước khi lưu, khối <b>Nếu lưu luật này, bao nhiêu em đổi mức?</b> cho biết bao nhiêu sinh viên sẽ đổi màu.</li>
        <li><b>Lưu và áp dụng</b> có hiệu lực ngay với số liệu của ngày mới nhất; số liệu các ngày trước giữ nguyên. <b>Khôi phục mặc
          định</b> quay về luật chung của trường.</li>
      </ol>
    ),
  },
  {
    key: "interventions", label: "Can thiệp – liên hệ và nhắc sinh viên",
    children: (
      <ol>
        <li><b>Cần liên hệ</b>: danh sách bạn đỏ / vàng chưa được liên hệ gần đây. Chọn nhiều bạn rồi soạn tin một lần; nội dung
          tự điền số liệu riêng của từng người và sửa được trước khi gửi.</li>
        <li><b>Đã gửi</b>: xem tin nào đã tới nơi, tin nào lỗi để gửi lại, tin nào đang chờ duyệt.</li>
        <li><b>Nhắc tự động</b>: đặt điều kiện (ví dụ không vào môn quá 7 ngày, vừa chuyển sang nguy cơ cao, quá hạn nộp bài) để
          hệ thống tự soạn tin; chọn tự gửi hoặc chờ bạn duyệt. Nút <b>Chạy thử</b> cho xem ai sẽ nhận trước khi bật.</li>
      </ol>
    ),
  },
];

const COMMON_GUIDE = [
  {
    key: "account", label: "Tài khoản – đổi mật khẩu, đăng xuất",
    children: <p>Mở menu tên người dùng ở góc phải thanh tiêu đề, chọn <b>Tài khoản &amp; đổi mật khẩu</b>. Mật khẩu mới cần ít nhất 8 ký tự, có cả chữ và số; sau khi đổi, các phiên đăng nhập khác của tài khoản bị đăng xuất.</p>,
  },
];

function lastCourse() {
  try {
    return sessionStorage.getItem("lms.lastCourse") ?? undefined;
  } catch {
    return undefined;
  }
}

export default function HelpPage() {
  const { user } = useAuth();
  const { data: filters } = useFilters();
  const match = useMatch("/teacher/courses/:courseId/*");
  const courseId = user.role === "TEACHER" ? (match?.params.courseId ?? lastCourse()) : undefined;
  const rule = useRiskRule(courseId);
  const metrics = useMetaMetrics();
  const guide = [...(user.role === "ADMIN" ? ADMIN_GUIDE : TEACHER_GUIDE), ...COMMON_GUIDE];
  const r = rule.data;
  const tables = [...new Set((metrics.data?.items ?? []).flatMap((m) => m.moodle_tables))];
  const byKey = Object.fromEntries((metrics.data?.items ?? []).map((m) => [m.key, m]));

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={15}>
        <Card title={`Hướng dẫn sử dụng – ${user.role === "ADMIN" ? "Quản trị viên" : "Giảng viên"}`} className="help-body">
          <Collapse items={guide} defaultActiveKey={[guide[0].key]} />
        </Card>
        <Card title="Cách hệ thống xếp mức rủi ro" style={{ marginTop: 16 }} className="help-body">
          {!r || metrics.isLoading ? <Skeleton active /> : <div className="explain"><RiskExplain rule={r} byKey={byKey} /></div>}
        </Card>
      </Col>
      <Col xs={24} xl={9}>
        <Card title="Giới thiệu hệ thống">
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Tên hệ thống">LMS Analytics – Trực quan hóa dữ liệu Moodle</Descriptions.Item>
            <Descriptions.Item label="Phiên bản">{APP_VERSION}</Descriptions.Item>
            <Descriptions.Item label="Đơn vị">Khoa Công nghệ Thông tin – Trường Đại học Đà Lạt</Descriptions.Item>
            <Descriptions.Item label="Nhóm thực hiện">
              Nguyễn Thăng Thiêng (2312755)<br />Nguyễn Ngọc Bảo Thịnh (2312757)<br />Chung Thiện Ý (2312804)
            </Descriptions.Item>
            <Descriptions.Item label="Nguồn dữ liệu">
              Dữ liệu Moodle 3.11 thật của Khoa Công nghệ Thông tin do khoa cung cấp (xuất ngày 12/11/2026), nạp vào CSDL
              theo lược đồ Moodle. Các bảng được đọc:{" "}
              <span className="small">{tables.join(", ") || "…"}</span>
            </Descriptions.Item>
            <Descriptions.Item label="Thời điểm tham chiếu">{filters ? fmtDateTime(filters.as_of) : "–"}</Descriptions.Item>
          </Descriptions>
          <div className="muted" style={{ marginTop: 12, fontSize: 12 }}>
            Cần hỗ trợ về tài khoản hoặc số liệu, liên hệ quản trị viên hệ thống.
          </div>
        </Card>
      </Col>
    </Row>
  );
}
