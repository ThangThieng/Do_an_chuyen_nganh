/** Thành phần giao diện nhỏ dùng chung: huy hiệu rủi ro, thẻ KPI, khung biểu đồ có chế độ xem bảng. */
import { Alert, Card, Segmented, Skeleton, Table, Tooltip } from "antd";
import { useState } from "react";
import { errorText } from "../api/client.js";
import { RISK } from "../theme/tokens.js";
import { NO_DATA, fmtDecimal, fmtInt, fmtPercent } from "../utils/format.js";
import MetricInfo, { useMetricInfo } from "./MetricInfo.jsx";

/** Chữ bên trái thanh phân trang: "Hiển thị 1 – 200 / 2.228 dòng" (dùng làm showTotal của mọi bảng có phân trang). */
export const pageRange = (unit = "dòng") => (total, [from, to]) => (
  <span>Hiển thị <b>{fmtInt(from)} – {fmtInt(to)}</b> / <b>{fmtInt(total)}</b> {unit}</span>
);

/**
 * Đèn giao thông: nền màu nhạt + chữ (không bao giờ chỉ có màu – SPEC 5.4). Không dùng icon trang trí.
 * compact: chữ ngắn "Đỏ/Vàng/Xanh" (dòng lịch sử, bảng hẹp) – nhãn đầy đủ nằm ở title.
 */
export function RiskBadge({ level, compact = false }) {
  const risk = RISK[level];
  if (!risk) return null;
  return (
    <span className={`risk-badge${compact ? " compact" : ""}`} style={{ background: risk.tint, color: risk.ink }}
      title={risk.label}>
      {compact ? risk.short : risk.label}
    </span>
  );
}

/**
 * Chênh lệch so với kỳ trước. betterWhen: "down" (vd tỷ lệ đỏ – giảm là tốt) | "up".
 * unit: "pp" (điểm %), "sv" (sinh viên) hoặc "" .
 */
export function Delta({ value, unit = "pp", betterWhen = "down", suffix = "so với tuần trước", current, what = "Tỷ lệ sinh viên nguy cơ cao" }) {
  if (value == null || Number.isNaN(Number(value))) return null;
  // Làm tròn theo đúng số chữ số hiển thị trước khi xét dấu: −0,04 hiển thị "không đổi", không tô màu tốt/xấu
  const v = unit === "pp" ? Math.round(Number(value) * 10) / 10 : Number(value);
  const good = v === 0 ? null : (v < 0) === (betterWhen === "down");
  if (unit === "pp") {
    // Tỷ lệ %: ghi rõ tăng/giảm bao nhiêu và đó là tốt lên hay xấu đi; rê chuột thấy số tuần trước → nay
    const verdict = good == null ? "không đổi" : good ? "tốt lên" : "xấu đi";
    const amount = `${fmtDecimal(Math.abs(v), 1)}%`;
    const tip = current != null
      ? `${what}: 7 ngày trước ${fmtPercent(Number(current) - v)} → nay ${fmtPercent(Number(current))}`
        + (good == null ? " (gần như không đổi)." : ` (${v > 0 ? "tăng" : "giảm"} ${amount}). ${betterWhen === "down" ? "Tỷ lệ này càng thấp càng tốt" : "Tỷ lệ này càng cao càng tốt"} → ${verdict}.`)
      : `${v > 0 ? "Tăng" : v < 0 ? "Giảm" : "Không đổi"} ${good == null ? "" : amount} so với 7 ngày trước → ${verdict}.`;
    return (
      <Tooltip title={tip}>
        <span className={good == null ? "delta flat" : good ? "delta good" : "delta bad"}>
          {current != null
            ? <>{fmtPercent(Number(current) - v)} → {fmtPercent(Number(current))} <span className="delta-verdict">{good == null ? "không đổi" : `${v > 0 ? "▲" : "▼"} ${verdict}`}</span></>
            : good == null ? "= không đổi" : <>{v > 0 ? "▲ tăng" : "▼ giảm"} {amount} <span className="delta-verdict">{verdict}</span></>}
          {suffix ? ` ${suffix}` : ""}
        </span>
      </Tooltip>
    );
  }
  const text = unit === "pp" ? `${fmtDecimal(Math.abs(v), 1)} điểm %` : `${Math.abs(v).toLocaleString("vi-VN")}${unit === "sv" ? " SV" : ""}`;
  const sign = v > 0 ? "+" : v < 0 ? "−" : "±";
  return (
    <span className={good == null ? "delta" : good ? "delta good" : "delta bad"}>
      {sign}{text}{suffix ? ` ${suffix}` : ""}
    </span>
  );
}

/**
 * Thẻ KPI: một con số chính, một dòng phụ ngắn; thông tin thêm hiện khi rê chuột (detail).
 * info: khóa chỉ số – cả thẻ thành nút, nhấn vào mở ngăn "Nguồn dữ liệu & cách tính" (không cần liên kết riêng).
 */
export function KpiCard({ label, value, hint, detail, loading, accent, info, children }) {
  const metric = useMetricInfo(info);
  const labelNode = <div className="kpi-label">{label}</div>;
  const clickable = info ? {
    role: "button", tabIndex: 0, className: "kpi-card clickable", "aria-label": `${typeof label === "string" ? label + " – " : ""}nhấn để xem cách tính`,
    onClick: metric.open, onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); metric.open(); } },
  } : { className: "kpi-card" };
  return (
    <Card size="small" {...clickable} style={{ height: "100%", borderTop: accent ? `3px solid ${accent}` : undefined }}>
      {detail ? <Tooltip title={detail} placement="topLeft">{labelNode}</Tooltip> : labelNode}
      {loading ? <Skeleton.Input active size="small" style={{ marginTop: 8 }} /> : <div className="kpi-value">{value}</div>}
      {hint && <div className="kpi-hint">{hint}</div>}
      {children}
      {metric.drawer}
    </Card>
  );
}

/** Tỷ lệ %: null hiển thị "Chưa có dữ liệu" (khác 0%). */
export function Rate({ value, digits = 1 }) {
  return value == null ? <span className="no-data">{NO_DATA}</span> : <span className="tabular">{fmtPercent(value, digits)}</span>;
}

/**
 * Khung biểu đồ: tiêu đề, phụ đề ngắn, nút "Xem thêm" ở góc phải mở cách tính (info = khóa chỉ số + phạm vi),
 * nút chuyển "Biểu đồ | Bảng" (mọi giá trị trên biểu đồ đều xem được dạng bảng), giữ khung cũ mờ đi khi đang tải lại.
 */
export function ChartCard({ title, subtitle, extra, table, loading, error, fetching, height, bare = false, info, infoLabel, children }) {
  const [view, setView] = useState("chart");
  let body;
  if (error) body = <Alert type="error" showIcon message={errorText(error)} />;
  else if (loading) body = <Skeleton active paragraph={{ rows: 6 }} />;
  else if (view === "table" && table) body = <Table size="small" scroll={{ x: "max-content" }} pagination={{ pageSize: 10, showSizeChanger: false, showTotal: pageRange() }} {...table} />;
  else if (bare) body = <div className={fetching ? "is-fetching" : undefined}>{children}</div>;
  else body = <div className={`chart-box${fetching ? " is-fetching" : ""}`} style={height ? { height } : undefined}>{children}</div>;
  return (
    <Card
      title={title}
      extra={(
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {extra}
          {table && (
            <Segmented size="small" value={view} onChange={setView}
              options={[{ label: "Biểu đồ", value: "chart" }, { label: "Bảng", value: "table" }]} />
          )}
          {info && <MetricInfo metric={info} label={infoLabel} />}
        </div>
      )}
      style={{ height: "100%" }}
    >
      {subtitle && <div className="card-subtitle" style={{ marginTop: -8, marginBottom: 12 }}>{subtitle}</div>}
      {body}
    </Card>
  );
}
