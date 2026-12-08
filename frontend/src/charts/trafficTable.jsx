/**
 * Phần dùng chung của trang Lưu lượng: chú thích vùng giờ cao điểm và cột bảng số liệu theo giờ.
 * (Tách từ TrafficDualAxisChart.jsx khi bỏ biểu đồ 2 trục – B3, kế hoạch E8.06; biểu đồ thay thế: TrafficSmallMultiples.jsx.)
 */
import dayjs from "dayjs";
import { fmtDecimal, fmtInt } from "../utils/format.js";

/** Chú thích vùng tô nền giờ cao điểm (không phải một chuỗi dữ liệu nên nằm ngoài legend của Chart.js). */
export function PeakLegend({ inline = false }) {
  const key = <span className="legend-key" style={{ background: "rgba(214, 69, 69, 0.18)" }} />;
  if (inline) return <span style={{ whiteSpace: "nowrap" }}> · {key}vùng tô = giờ cao điểm (vượt P90 của 28 ngày)</span>;
  return (
    <div className="legend-row" style={{ marginTop: 8 }}>
      <span>{key}Giờ cao điểm (lượt hoạt động vượt P90 của 28 ngày)</span>
    </div>
  );
}

/** Có ít nhất một sự kiện đăng nhập (thành công hoặc lỗi) trong dữ liệu đang xem. */
export const hasLoginEvents = (items) => (items ?? []).some((i) => i.login_count > 0 || i.failed_login_count > 0);

/** Cột bảng lưu lượng; bỏ cột "Đăng nhập lỗi" khi nguồn không có sự kiện đăng nhập. */
export const trafficColumnsFor = (items) => trafficTableColumns.filter((c) => c.dataIndex !== "failed_login_count" || hasLoginEvents(items));

export const trafficTableColumns = [
  { title: "Giờ", dataIndex: "stat_hour", render: (v) => dayjs(v).format("DD/MM/YYYY HH:mm") },
  { title: "Lượt hoạt động", dataIndex: "total_requests", align: "right", render: fmtInt },
  { title: "Người dùng", dataIndex: "unique_users", align: "right", render: fmtInt },
  { title: "Online TB", dataIndex: "avg_online_users", align: "right", render: (v) => fmtDecimal(v, 1) },
  { title: "Online cao nhất", dataIndex: "peak_online_users", align: "right", render: fmtInt },
  { title: "Đăng nhập lỗi", dataIndex: "failed_login_count", align: "right", render: fmtInt },
  { title: "Giờ cao điểm", dataIndex: "is_peak_hour", render: (v) => (v ? "Có" : "") },
];
