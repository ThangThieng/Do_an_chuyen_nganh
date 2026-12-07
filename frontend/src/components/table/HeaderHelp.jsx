/**
 * Tiêu đề cột có dấu "?" giải thích ngắn khi rê chuột / focus bằng bàn phím (đề xuất mục 2.2; kế hoạch E3.06).
 */
import { Tooltip } from "antd";
import { useId } from "react";

export default function HeaderHelp({ label, help }) {
  const id = useId();
  if (!help) return label;
  return (
    <span style={{ whiteSpace: "nowrap" }}>
      {label}{" "}
      <Tooltip title={help}>
        <span className="header-help" tabIndex={0} role="button" aria-label={`Giải thích cột ${label}`}
          aria-describedby={id}>?</span>
      </Tooltip>
      <span id={id} hidden>{help}</span>
    </span>
  );
}
