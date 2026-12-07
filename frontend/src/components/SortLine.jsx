/**
 * Dòng "Xếp theo: …" (đề xuất mục 2.2, H7; kế hoạch E3.05): người xem luôn biết bảng đang xếp theo gì.
 * sort = khóa đang dùng; label = tên cột khi người dùng tự xếp; onReset = về thứ tự mặc định.
 */
import { Button } from "antd";
import { sortLine } from "../utils/conclusions.js";

export const DEFAULT_SORT_KEYS = ["mức", "số lý do", "số ngày chưa vào môn (nhiều trước)"];

export default function SortLine({ sortKey, label, order, onReset }) {
  const custom = sortKey && sortKey !== "visible";
  const text = custom ? sortLine([`${label} (${order === "ascend" || order === "asc" ? "tăng dần" : "giảm dần"})`])
    : sortLine(DEFAULT_SORT_KEYS);
  return (
    <div className="data-scope" data-role="sort-line" style={{ marginBottom: 8 }}>
      {text}
      {custom && onReset && <Button type="link" size="small" onClick={onReset}>Về thứ tự mặc định</Button>}
    </div>
  );
}
