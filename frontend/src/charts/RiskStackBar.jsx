/**
 * Thanh ngang 3 màu phân bố mức rủi ro (đề xuất B1, thay biểu đồ tròn ở mọi cấp; kế hoạch D8).
 * Mỗi đoạn là một nút (Tab tới được, aria-pressed khi đang lọc); nhãn "Nguy cơ cao 751 (33,4%)" ghi ngay trên đoạn,
 * đoạn hẹp dưới 12% thì nhãn xuống chú thích dưới thanh. Màu luôn kèm chữ.
 */
import { RISK } from "../theme/tokens.js";
import { alt } from "../utils/conclusions.js";
import { fmtDecimal, fmtInt } from "../utils/format.js";
import { riskSegments } from "./riskSegments.js";

// Màu đoạn + chữ đạt tương phản >= 4,5:1 (đỏ / xanh đậm hơn RISK.color một bậc; đoạn vàng dùng chữ sẫm)
const SEG = {
  RED: { fill: "#B83232", ink: "#ffffff" },
  YELLOW: { fill: RISK.YELLOW.color, ink: "#1f2937" },
  GREEN: { fill: "#1E7F45", ink: "#ffffff" },
};

const label = (s) => `${RISK[s.level].label} ${fmtInt(s.count)} (${fmtDecimal(s.pct, 1)}%)`;

export default function RiskStackBar({ summary, selected = [], onToggle, unit = "lượt" }) {
  const { total, segments } = riskSegments(summary);
  if (!total) return <div className="block-empty" role="status">{alt.noData("cảnh báo", "phạm vi")}</div>;
  return (
    <div data-role="risk-stackbar">
      <div className="risk-stackbar" role="group" aria-label={`Phân bố mức rủi ro của ${fmtInt(total)} ${unit}`}>
        {segments.map((s) => {
          const dim = selected.length && !selected.includes(s.level);
          return (
            <button key={s.level} type="button" className="risk-stackbar-seg"
              style={{ flexGrow: s.pct, background: dim ? RISK[s.level].tint : SEG[s.level].fill,
                color: dim ? RISK[s.level].ink : SEG[s.level].ink, cursor: onToggle ? "pointer" : "default" }}
              aria-pressed={onToggle ? selected.includes(s.level) : undefined} aria-label={label(s)} title={label(s)}
              onClick={onToggle ? () => onToggle(s.level) : undefined} disabled={!onToggle}>
              {!s.narrow && <span>{label(s)}</span>}
            </button>
          );
        })}
      </div>
      <div className="risk-stackbar-legend">
        {/* đoạn hẹp: nhãn luôn ở chú thích; đoạn rộng: chỉ hiện ở chú thích trên màn hình hẹp (nhãn trên đoạn bị ẩn) */}
        {segments.map((s) => (
          <span key={s.level} className={s.narrow ? undefined : "legend-mobile"}>
            <i style={{ background: SEG[s.level].fill }} />{label(s)}
          </span>
        ))}
        <span className="muted">Tổng {fmtInt(total)} {unit}</span>
      </div>
    </div>
  );
}
