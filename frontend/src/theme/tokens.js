/**
 * Màu & nhãn dùng chung.
 *
 * - Đèn giao thông: đúng màu của kế hoạch (SPEC 5.4) và LUÔN đi kèm chữ (“Nguy cơ cao”, “Cần lưu ý”, “An toàn”),
 *   không bao giờ để màu đứng một mình. Không dùng icon trang trí (v1.2 – giảm nhiễu giao diện).
 * - Chuỗi dữ liệu: 3 màu đầu của bảng màu phân loại đã kiểm định mù màu (skill dataviz),
 *   dùng theo thứ tự cố định, không xoay vòng.
 * - Chữ luôn dùng màu mực (ink/secondary/muted), không tô bằng màu dữ liệu.
 */
export const RISK = {
  RED: { color: "#D64545", tint: "#FBEAEA", ink: "#9B2C2C", label: "Nguy cơ cao", short: "Đỏ" },
  YELLOW: { color: "#E0A100", tint: "#FDF3D8", ink: "#7A5800", label: "Cần lưu ý", short: "Vàng" },
  GREEN: { color: "#2E9D5B", tint: "#E3F3EA", ink: "#1E6B3E", label: "An toàn", short: "Xanh" },
};
export const RISK_LEVELS = ["RED", "YELLOW", "GREEN"];

export const CRITERIA = {
  attendance: "Vắng học",
  inactivity: "Không tương tác",
  assignment: "Thiếu bài tập",
};

/** Thứ tự cố định: 1 xanh dương, 2 cam, 3 xanh ngọc. */
export const SERIES = {
  blue: "#2a78d6",
  orange: "#eb6834",
  aqua: "#1baf7a",
};

export const CHROME = {
  page: "#f5f7fb",
  surface: "#ffffff",
  ink: "#1f2937",
  secondary: "#52514e",
  muted: "#6b6a65",        // >= 4.5:1 trên nền trắng
  grid: "#e1e0d9",
  axis: "#c3c2b7",
  neutral: "#c9c8c0",      // phần "không tương tác", "TB lớp" – đại lượng tham chiếu, lùi về sau
  peakWash: "rgba(214, 69, 69, 0.08)",
};

/** Thang tuần tự một màu (xanh dương, nhạt -> đậm) cho heatmap. */
export const SEQUENTIAL_BLUE = [
  "#eef5fd", "#cde2fb", "#b7d3f6", "#9ec5f4", "#86b6ef", "#6da7ec", "#5598e7",
  "#3987e5", "#2a78d6", "#256abf", "#1c5cab", "#184f95", "#104281", "#0d366b",
];

/**
 * Thang 5 mức cố định cho bảng màu SV × tuần (đề xuất M1, mục 2.5; kế hoạch D7). Một sắc xanh dương (an toàn cho người mù
 * màu đỏ–lục). Mốc theo phân bố thật 19.852 ô: 45% bằng 0, trung vị 2, P75 24, P90 49 – thang liên tục sẽ bị vài em hoạt
 * động rất nhiều (tối đa 1.783 lượt / tuần) kéo nhạt cả bảng. ink = màu chữ đủ tương phản trên nền ô.
 */
export const ACTIVITY_BINS = [
  { max: 0, label: "0 lượt", fill: "#ffffff", ink: "#52514e" },
  { max: 5, label: "1–5", fill: "#cde2fb", ink: "#1f2937" },
  { max: 20, label: "6–20", fill: "#86b6ef", ink: "#1f2937" },
  { max: 50, label: "21–50", fill: "#256abf", ink: "#ffffff" },
  { max: Infinity, label: "trên 50", fill: "#0d366b", ink: "#ffffff" },
];
export const NO_LOG_CELL = { fill: "#e1e0d9", label: "chưa có nhật ký" };
export const PARTIAL_LOG_CELL = { fill: "#f1f0eb", label: "nhật ký chưa đủ tuần" };

export function activityBin(value) {
  return ACTIVITY_BINS.find((b) => Number(value) <= b.max) ?? ACTIVITY_BINS[ACTIVITY_BINS.length - 1];
}

/**
 * Trạng thái bài trong bảng SV × bài tập (đề xuất M2): màu luôn kèm ký hiệu trong ô (không dựa vào màu).
 * Xanh dương / cam / đỏ đậm / xám – không dùng cặp đỏ – xanh lá.
 */
export const ASSIGNMENT_STATUS = {
  submitted: { symbol: "✓", label: "Đúng hạn", fill: "#d6e6fa", ink: "#184f95" },
  late: { symbol: "!", label: "Trễ hạn", fill: "#fbe0d4", ink: "#9a3a12" },
  missing: { symbol: "✗", label: "Thiếu", fill: "#9B2C2C", ink: "#ffffff" },
  not_due: { symbol: "–", label: "Chưa tới hạn", fill: "#f1f0eb", ink: "#52514e" },
};

export const ACTIONS = {
  MESSAGE: { label: "Tin nhắn Moodle" },
  EMAIL: { label: "Email" },
  NOTE: { label: "Ghi chú" },
  MEETING: { label: "Hẹn gặp" },
};

/** Màu nút/link chính: bậc 500 của thang xanh, chữ trắng đạt 5,5:1 (màu chuỗi #2a78d6 chỉ 4,47:1). */
export const UI_PRIMARY = "#256abf";

export const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** Kênh gửi tin của Trung tâm can thiệp. */
export const CHANNELS = {
  MOODLE: { label: "Tin nhắn Moodle" },
  EMAIL: { label: "Email" },
};

/** Trạng thái tin trong hàng đợi gửi. */
export const MESSAGE_STATUS = {
  PENDING_REVIEW: { label: "Chờ duyệt", tone: "YELLOW" },
  QUEUED: { label: "Chờ gửi", tone: null },
  SENDING: { label: "Đang gửi", tone: null },
  SENT: { label: "Đã gửi", tone: "GREEN" },
  FAILED: { label: "Lỗi", tone: "RED" },
  CANCELLED: { label: "Đã hủy", tone: null },
};
