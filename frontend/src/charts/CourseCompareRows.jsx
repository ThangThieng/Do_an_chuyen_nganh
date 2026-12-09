/**
 * Trang Khoa / Bộ môn – khối "So sánh các môn": mỗi môn một dòng, hai cột thẳng hàng theo cùng thứ tự:
 *   trái  = thanh ngang của chỉ số đang chọn (thang 0–100%), vạch đứt = trung bình của phạm vi (khoa / bộ môn);
 *   phải  = phân bố Đỏ/Vàng/Xanh/Xám 100% của môn đó (cùng số liệu red/yellow/green/gray_count với bảng môn học).
 * Vẽ bằng HTML (không dùng canvas) để hai cột luôn thẳng hàng từng dòng. Rê chuột xem số tuyệt đối; nhấn dòng -> onSelect.
 * Giá trị null hiện "Chưa có dữ liệu" (không vẽ thanh 0%).
 */
import { Tooltip } from "antd";
import { RISK, RISK_LEVELS, SERIES } from "../theme/tokens.js";
import { fmtInt, fmtPercent } from "../utils/format.js";

const COUNT = { RED: "red_count", YELLOW: "yellow_count", GREEN: "green_count", GRAY: "gray_count" };

function riskTip(c) {
  return (
    <div style={{ fontSize: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{c.shortname} · {c.fullname}</div>
      {RISK_LEVELS.map((lv) => (
        <div key={lv}>{RISK[lv].label}: {fmtInt(c[COUNT[lv]])} ({fmtPercent(c[`${lv.toLowerCase()}_rate`], 1, "–")})</div>
      ))}
      <div>Tổng: {fmtInt(c.enrolled)} sinh viên ghi danh</div>
    </div>
  );
}

export default function CourseCompareRows({ items, metricKey, metricLabel, reference, onSelect, highlight }) {
  const refPos = reference?.value != null ? Math.min(100, Math.max(0, Number(reference.value))) : null;
  return (
    <div className="cc-grid" role="table" aria-label={`So sánh ${metricLabel.toLowerCase()} và phân bố mức rủi ro theo môn`}>
      <div className="cc-head" role="row">
        <div role="columnheader" className="cc-title">{metricLabel} (%)</div>
        <div role="columnheader" className="cc-ref-label">
          {refPos != null && (
            <span style={{ position: "absolute", bottom: 8, whiteSpace: "nowrap", transform: "translateX(-50%)",
              left: `calc((100% - 52px) * ${refPos / 100})` }}>{reference.label}</span>
          )}
        </div>
        <div role="columnheader" className="cc-title cc-risk-head">
          <span>Phân bố mức rủi ro theo môn</span>
          <span className="cc-legend">
            {RISK_LEVELS.map((lv) => (
              <span key={lv}><i style={{ background: RISK[lv].color }} />{RISK[lv].label}</span>
            ))}
          </span>
        </div>
      </div>
      {items.map((c) => {
        const v = c[metricKey] == null ? null : Number(c[metricKey]);
        const dim = highlight && !highlight(c);
        return (
          <div key={c.course_id} role="row" className={`cc-row${dim ? " dim" : ""}${onSelect ? " clickable" : ""}`}
            onClick={() => onSelect?.(c)} title="Nhấn để xem sinh viên của môn">
            <div role="cell" className="cc-name">{c.shortname} · {c.fullname}</div>
            <div role="cell" className="cc-bar-cell">
              <Tooltip title={`${c.shortname} – ${metricLabel}: ${v == null ? "Chưa có dữ liệu" : fmtPercent(v)}`}>
                <div className="cc-track">
                  {v == null ? <span className="cc-nodata">Chưa có dữ liệu</span> : (
                    <>
                      <div className="cc-bar" style={{ width: `${Math.min(100, v)}%`, background: SERIES.blue }} />
                      <span className="cc-value" style={{ left: `calc(${Math.min(100, v)}% + 6px)` }}>{fmtPercent(v)}</span>
                    </>
                  )}
                  {refPos != null && <div className="cc-ref" style={{ left: `${refPos}%` }} aria-hidden />}
                </div>
              </Tooltip>
            </div>
            <div role="cell" className="cc-risk-cell">
              <Tooltip title={riskTip(c)}>
                <div className="cc-stack">
                  {c.enrolled ? RISK_LEVELS.map((lv) => {
                    const n = Number(c[COUNT[lv]] ?? 0);
                    return n > 0 ? <div key={lv} style={{ flexGrow: n, flexBasis: 0, background: RISK[lv].color }} /> : null;
                  }) : <span className="cc-nodata">Chưa có dữ liệu</span>}
                </div>
              </Tooltip>
            </div>
          </div>
        );
      })}
    </div>
  );
}
