/**
 * Huy hiệu độ phủ tiêu chí (đề xuất H9, H5; kế hoạch E3.04): "Đánh giá 3/3 tiêu chí" hoặc
 * "Đánh giá 2/3 tiêu chí · Không có dữ liệu chuyên cần". criteria lấy từ risk-summary (trường criteria).
 */
import { Tag } from "antd";

/** Lý do từng tiêu chí không áp dụng (dùng chung cho huy hiệu, cột "Tiêu chí đánh giá", báo cáo). */
export function coverageReasons(criteria) {
  if (!criteria) return [];
  const out = [];
  const a = criteria.attendance;
  if (!a?.applicable) {
    if (a?.reason === "few_days") out.push(`Môn mới điểm danh ${a.days} buổi`);
    else if (a?.reason === "item_no_grades") out.push("Có mục điểm danh nhưng chưa có điểm");
    else if (a?.reason === "not_used") out.push("Môn không dùng điểm danh trên Moodle");
    else out.push("Không có dữ liệu chuyên cần");
  }
  if (!criteria.assignment?.applicable) out.push("Chưa có bài đã tới hạn");
  return out;
}

export function coverageText(criteria, { short = false } = {}) {
  if (!criteria) return "";
  const head = short ? `${criteria.applicable}/3` : `Đánh giá ${criteria.applicable}/3 tiêu chí`;
  const reasons = coverageReasons(criteria);
  return reasons.length ? `${head} · ${reasons.join(" · ")}` : head;
}

export default function CoverageBadge({ criteria }) {
  if (!criteria) return null;
  const full = criteria.applicable === 3;
  const text = coverageText(criteria);
  return (
    <Tag className="coverage-badge" color={full ? "default" : "warning"} data-role="coverage-badge"
      aria-label={text} style={{ marginInlineEnd: 0, whiteSpace: "normal" }}>
      {text}
    </Tag>
  );
}
