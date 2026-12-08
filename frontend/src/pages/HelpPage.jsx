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
    key: "overview", label: "Tổng quan – từ khoa xuống bộ môn, môn học, sinh viên",
    children: (
      <ol>
        <li>Mỗi khối có <b>tiêu đề là một câu hỏi</b> và một <b>dòng kết luận</b> ngay dưới tiêu đề trả lời câu hỏi đó bằng số
          liệu. Đầu mỗi trang ghi phạm vi dữ liệu ("Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026").</li>
        <li>Trang Tổng quan (cấp <b>Khoa</b>) có 3 khối: <i>Khoa có bao nhiêu sinh viên cần giúp?</i> (thẻ số, gồm % sinh viên
          hoạt động 14 ngày qua), <i>Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?</i> (thanh 3 màu và đường % Nguy cơ cao
          từ 27/09) và <i>Bộ môn nào cần chú ý?</i> (quy mô, % hoạt động 14 ngày, phân bố mức rủi ro theo bộ môn).</li>
        <li>Nhấn một bộ môn để mở <b>trang Bộ môn</b>: <i>Môn nào nhiều sinh viên Nguy cơ cao nhất?</i> (xếp theo tỷ lệ hoặc theo
          số em, có thể ẩn lớp dưới 20 sinh viên – đánh dấu ◇), <i>Môn nào sinh viên ít hoạt động, ít nộp bài?</i>, xu hướng của
          bộ môn và danh sách môn. Cột <b>Tiêu chí đánh giá</b> cho biết môn được chấm 3/3, 2/3 hay 1/3 tiêu chí và vì sao.</li>
        <li>Nhấn một môn để mở <b>trang Môn học</b> (cùng bố cục với trang Cảnh báo của giảng viên, chỉ xem); nhấn một sinh viên để xem chi tiết.</li>
        <li>Thanh cấp xem (Khoa › Bộ môn › Môn học › Sinh viên) ở đầu trang cho biết đang ở cấp nào; nút Back của trình duyệt và F5 giữ đúng cấp và học kỳ.</li>
        <li>Liên kết <b>Nguồn &amp; cách tính</b> trên mỗi biểu đồ cho biết số liệu lấy từ bảng Moodle nào và tính như thế nào.</li>
      </ol>
    ),
  },
  {
    key: "traffic", label: "Lưu lượng – theo dõi tải hệ thống",
    children: (
      <p>
        Chọn khoảng ngày (ngày 12/11 tính đến 15:00, 7 ngày, 30 ngày, cả giai đoạn). <i>Đông nhất và vắng nhất vào lúc nào?</i>:
        ba thẻ so sánh – giờ đông nhất trong ngày (gấp mấy lần trung bình), khung vắng nhất trong tuần, lượt hoạt động so với khoảng
        liền trước. <i>Hệ thống bận theo giờ ra sao?</i>: hai biểu đồ nhỏ chung trục thời gian (lượt hoạt động / giờ và người online
        / giờ), vùng tô là giờ cao điểm. <i>Nên bảo trì vào giờ nào?</i>: bảng màu giờ × thứ (màu càng đậm càng đông) trong 1–12
        tuần gần nhất. Cuối trang là 10 giờ đông người nhất. Số liệu ước tính từ nhật ký hoạt động trong các môn học (không có
        đăng nhập, trang chủ, ứng dụng điện thoại), chỉ tính người dùng thật – nên chỉ dùng để so sánh giờ đông / vắng.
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
    children: (
      <p>
        Tra cứu môn học theo học kỳ và khoa, kèm giảng viên phụ trách và <b>mức độ dùng Moodle</b> của từng môn: số bài tập, số bài
        kiểm tra, số tài nguyên (tệp), ngày thêm hoạt động cuối, số ngày giảng viên vào môn. Ô tô nhạt là nhóm 25% môn thấp nhất của
        cột. Chỉ đếm nội dung sinh viên nhìn thấy; Moodle chỉ lưu ngày <b>thêm</b> hoạt động, không lưu ngày sửa; số ngày giảng viên
        vào môn chỉ tính từ 13/09/2026. Danh mục được quản lý trong Moodle và nạp sang qua ETL, nên không sửa được tại đây.
      </p>
    ),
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
          <li>Đầu trang có huy hiệu <b>Đánh giá 3/3 tiêu chí</b> (hoặc 2/3, 1/3 kèm lý do, ví dụ môn không có dữ liệu chuyên cần).</li>
          <li><i>Lớp có bao nhiêu em cần giúp?</i>: ba thẻ <b>Nguy cơ cao</b>, <b>Cần lưu ý</b>, <b>An toàn</b> và thanh 3 màu.
            Bấm một thẻ hoặc một đoạn màu để bảng bên dưới chỉ còn các em ở mức đó.</li>
          <li><i>Các em bị cảnh báo vì lý do gì?</i>: mỗi hàng là một tổ hợp lý do bằng lời (ví dụ "chỉ vì không vào môn"), xếp từ
            nhiều xuống ít; bấm một hàng để lọc bảng.</li>
          <li><i>Em nào cần liên hệ trước?</i> có hai thẻ. <b>Danh sách</b> xếp theo mức → số lý do → số ngày chưa vào môn (dòng
            "Xếp theo" ghi ngay trên bảng); cạnh mức ghi "Đỏ vì: …". Cột Vắng chỉ có ở môn có dữ liệu chuyên cần. <b>Biểu đồ 4 ô</b>
            đặt mỗi em theo lượt truy cập 14 ngày (ngang) và % bài đã nộp (dọc), chia theo đúng ngưỡng của luật.</li>
          <li>Bấm vào một em để xem: vì sao em bị xếp mức này, em đang ở đâu so với ngưỡng từng tiêu chí, dòng thời gian bài tập
            (◆ hạn nộp · ● lúc nộp), hoạt động theo tuần so với trung bình lớp, và những gì đã làm với em.</li>
          <li>Đồ thị <i>Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?</i> bắt đầu từ 27/09 (đủ 14 ngày nhật ký). Số bài
            đã tới hạn tăng dần theo học kỳ nên tỷ lệ có thể tăng mà sinh viên không sa sút.</li>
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
        <li><i>Lớp đang học thế nào?</i>: số sinh viên đang học, số em hoạt động 7 ngày qua, % nộp bài trên số bài đã tới hạn,
          chuyên cần (chỉ khi môn có dữ liệu).</li>
        <li><i>Bài nào cả lớp đang bỏ, em nào hay thiếu?</i>: bảng em × bài, mỗi ô có ký hiệu ✓ đúng hạn, ! trễ, ✗ thiếu,
          – chưa tới hạn; cuối cột ghi số em thiếu. Mặc định chỉ hiện em Nguy cơ cao và Cần lưu ý; nút <b>Hiện cả lớp</b>.</li>
        <li><i>Em nào không hoạt động từ tuần nào?</i>: bảng em × tuần, màu càng đậm càng nhiều lượt (0 / 1–5 / 6–20 / 21–50 /
          trên 50); ô xám là tuần chưa có hoặc chỉ có một phần nhật ký; dòng cuối là số em hoạt động mỗi tuần.</li>
        <li><i>Nội dung nào sinh viên bỏ qua?</i>: thẻ <b>Theo chương</b> và <b>Theo tài nguyên</b> – phần trăm sinh viên đã mở,
          xếp từ thấp lên. Tên tệp không có trong dữ liệu nên tài nguyên ghi dạng "Tệp 2 – Chủ đề 4".</li>
        <li><i>Tỷ lệ nộp bài thay đổi thế nào?</i>: tỷ lệ nộp bài theo tuần (bấm “Theo ngày” để xem từng ngày).</li>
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
