/**
 * Các khối đầu trang Cảnh báo (giảng viên) và Môn học (quản trị, chỉ xem) – đề xuất mục 3.6, 3.3:
 *   LevelCardsBlock   "Lớp có bao nhiêu em cần giúp?"     – 3 thẻ mức + thanh 3 màu (B1); nhấn để lọc bảng.
 *   ReasonCombosBlock "Các em bị cảnh báo vì lý do gì?"   – cột ngang theo tổ hợp lý do bằng lời (B5, R1: thay biểu đồ tròn
 *                     và khối đếm theo tiêu chí); nhấn một hàng để lọc bảng theo tổ hợp đó.
 */
import { Col, Row } from "antd";
import RiskStackBar from "../charts/RiskStackBar.jsx";
import { RISK, RISK_LEVELS } from "../theme/tokens.js";
import { comboLabel, reasonCombos } from "../utils/conclusions.js";
import { fmtInt, fmtPercent, share } from "../utils/format.js";
import { Delta, KpiCard, QuestionBlock } from "./common.jsx";

export function LevelCardsBlock({ sum, levels, onToggleLevel }) {
  return (
    <QuestionBlock question="Lớp có bao nhiêu em cần giúp?" bare loading={!sum} testId="khoi-muc"
      conclusion={sum ? `${fmtInt(sum.red + sum.yellow)}/${fmtInt(sum.total)} em cần giúp: ${fmtInt(sum.red)} Nguy cơ cao, ${fmtInt(sum.yellow)} Cần lưu ý.` : null}>
      <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
        {RISK_LEVELS.map((level) => {
          const key = level.toLowerCase();
          const count = sum?.[key];
          const prev = sum?.prev_week?.[key];
          const selected = levels.includes(level);
          return (
            <Col xs={24} sm={8} key={level}>
              <div role="button" tabIndex={0} aria-pressed={selected} className={`risk-card${selected ? " selected" : ""}`}
                title={selected ? "Đang lọc bảng – nhấn để bỏ lọc" : "Nhấn để lọc bảng theo mức này"}
                style={{ height: "100%", borderRadius: 8, borderTopColor: RISK[level].color }}
                onClick={() => onToggleLevel(level)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onToggleLevel(level)}>
                <KpiCard label={RISK[level].label} accent={RISK[level].color}
                  value={<>{fmtInt(count)} SV <span className="muted" style={{ fontSize: 14, fontWeight: 400 }}>({fmtPercent(share(count, sum?.total), 0)})</span></>}
                  hint={prev != null ? <Delta value={count - prev} unit="sv" betterWhen={level === "GREEN" ? "up" : "down"} /> : undefined} />
              </div>
            </Col>
          );
        })}
      </Row>
      {sum && <RiskStackBar summary={sum} unit="sinh viên" selected={levels} onToggle={onToggleLevel} />}
    </QuestionBlock>
  );
}

const keyOf = (c) => `${c.a}-${c.i}-${c.s}`;

/** Gộp các dòng {a, i, s, level, n} theo tổ hợp: [{key, label, red, yellow, total}] xếp nhiều -> ít. */
export function groupCombos(combos) {
  const map = new Map();
  for (const c of combos ?? []) {
    const k = keyOf(c);
    const row = map.get(k) ?? { key: k, label: comboLabel(c), red: 0, yellow: 0, total: 0 };
    row[c.level === "RED" ? "red" : "yellow"] += c.n;
    row.total += c.n;
    map.set(k, row);
  }
  return [...map.values()].sort((x, y) => y.total - x.total || y.red - x.red);
}

export function ReasonCombosBlock({ sum, active, onPick }) {
  const rows = groupCombos(sum?.reason_combos);
  const max = Math.max(1, ...rows.map((r) => r.total));
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  return (
    <QuestionBlock question="Các em bị cảnh báo vì lý do gì?" bare loading={!sum} testId="khoi-ly-do"
      conclusion={sum ? reasonCombos(sum.reason_combos) : null}
      empty={sum && !rows.length ? "Không có em nào Nguy cơ cao hoặc Cần lưu ý." : undefined}
      note="Mỗi hàng là một tổ hợp lý do; số trên thanh là số em Nguy cơ cao (đỏ) và Cần lưu ý (vàng). Nhấn một hàng để lọc bảng bên dưới.">
      <div className="combo-list" role="list">
        {rows.map((r) => (
          <button key={r.key} type="button" role="listitem" className={`combo-row${active === r.key ? " active" : ""}`}
            aria-pressed={active === r.key} onClick={() => onPick(active === r.key ? null : r.key)}
            aria-label={`${cap(r.label)}: ${r.red} em Nguy cơ cao, ${r.yellow} em Cần lưu ý`}>
            <span className="combo-label">{cap(r.label)}</span>
            <span className="combo-bar">
              {r.red > 0 && <span style={{ width: `${(100 * r.red) / max}%`, background: "#B83232", color: "#fff" }}>{r.red}</span>}
              {r.yellow > 0 && <span style={{ width: `${(100 * r.yellow) / max}%`, background: RISK.YELLOW.color, color: "#1f2937" }}>{r.yellow}</span>}
            </span>
            <span className="combo-total tabular">{fmtInt(r.total)}</span>
          </button>
        ))}
      </div>
    </QuestionBlock>
  );
}
