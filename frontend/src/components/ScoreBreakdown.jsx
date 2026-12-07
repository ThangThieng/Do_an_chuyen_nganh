/**
 * Phân tích điểm rủi ro của một sinh viên, viết bằng lời thường: số liệu của sinh viên → so với ngưỡng của luật đang
 * áp dụng → điểm 0/1/2 → mức quan trọng → phần góp vào điểm rủi ro; dòng tổng là phép tính đầy đủ; câu cuối nói vì sao
 * sinh viên bị xếp màu đó. Ngưỡng / mức quan trọng lấy từ API (/meta/risk-rule) – cùng luật mà ETL đã dùng để chấm.
 */
import { Table, Tag } from "antd";
import { fewAttendanceDays, fmtDecimal, isGradebookAttendance } from "../utils/format.js";
import { RiskBadge } from "./common.jsx";

const pct = (v) => {
  const x = Math.round(Number(v) * 1000) / 10;
  return `${fmtDecimal(x, Number.isInteger(x) ? 0 : 1)}%`;
};

function band(score, low, high, what) {
  if (score === 2) return `${what} từ ${high} trở lên → 2 điểm`;
  if (score === 1) return `${what} từ ${low} đến dưới ${high} → 1 điểm`;
  return `${what} dưới ${low} → 0 điểm`;
}

export default function ScoreBreakdown({ s, rule }) {
  if (!rule) return null;
  const t = rule.thresholds;
  const w = rule.weights;
  const absence = s.total_sessions ? s.absent_sessions / s.total_sessions : null;
  const missing = s.total_assignments ? s.missing_assignments_count / s.total_assignments : null;
  const rows = [
    {
      key: "c1", name: "1. Vắng học", score: s.score_attendance, weight: w.attendance,
      actual: absence == null
        ? (fewAttendanceDays(s) ? `môn mới điểm danh ${s.attendance_days} buổi` : "môn chưa có dữ liệu điểm danh")
        : isGradebookAttendance(s) ? `vắng ${pct(absence)} (chuyên cần ${s.attended_sessions}% trong sổ điểm)`
          : `vắng ${s.absent_sessions}/${s.total_sessions} buổi = ${pct(absence)}`,
      applies: absence != null,
      band: absence == null
        ? (fewAttendanceDays(s) ? "cần từ 3 buổi mới tính → bỏ qua" : "bỏ qua, không tính vào điểm")
        : band(s.score_attendance, pct(t.absence_yellow), pct(t.absence_red), "vắng"),
    },
    {
      key: "c2", name: "2. Không tương tác", score: s.score_inactivity, weight: w.inactivity, applies: true,
      actual: s.days_since_last_access == null ? "chưa có hoạt động nào trong môn"
        : `${s.days_since_last_access} ngày chưa hoạt động; ${s.access_count_14d} lần vào môn trong 14 ngày`,
      band: s.score_inactivity === 2 ? `quá ${t.inactive_red_days} ngày không hoạt động (hoặc chưa hoạt động) → 2 điểm`
        : s.score_inactivity === 1
          ? `quá ${t.inactive_yellow_days} ngày, hoặc vào môn ít hơn ${pct(t.low_access_ratio)} mức giữa của lớp → 1 điểm`
          : `hoạt động trong ${t.inactive_yellow_days} ngày và vào môn đủ nhiều → 0 điểm`,
    },
    {
      key: "c3", name: "3. Thiếu bài", score: s.score_assignment, weight: w.assignment,
      actual: missing == null ? "chưa có bài nào đến hạn" : `thiếu ${s.missing_assignments_count}/${s.total_assignments} bài = ${pct(missing)}`,
      applies: missing != null,
      band: missing == null ? "bỏ qua, không tính vào điểm" : band(s.score_assignment, pct(t.missing_yellow), pct(t.missing_red), "thiếu"),
    },
  ];
  // Dấu hiệu không có dữ liệu bị bỏ qua; mức quan trọng chia lại cho các dấu hiệu còn lại (cùng cách ETL chấm).
  const weightSum = rows.filter((r) => r.applies).reduce((a, r) => a + r.weight, 0);
  rows.forEach((r) => {
    r.used = r.applies ? r.weight / weightSum : 0;
    r.contribution = (100 * r.used * r.score) / 2;
  });
  const used = rows.filter((r) => r.applies);
  const reweighted = used.length < rows.length;
  const total = rows.reduce((a, r) => a + r.score, 0);
  const contribution = rows.reduce((a, r) => a + r.contribution, 0);

  const lr = rule.level_rules;
  const why = [];
  if (s.risk_level === "RED") {
    if (lr.red_if_inactivity_red && s.score_inactivity === 2) why.push(`quá ${t.inactive_red_days} ngày không hoạt động trong môn`);
    const twos = rows.filter((r) => r.score === 2).length;
    if (twos >= lr.red_min_red_criteria) why.push(`có ${twos} dấu hiệu bị 2 điểm`);
    // Ngưỡng cộng điểm co theo số dấu hiệu có dữ liệu: 3 dấu hiệu -> 4, 2 dấu hiệu -> 3, 1 dấu hiệu -> 2
    const redTotal = Math.ceil((lr.red_min_total * used.length) / 3);
    if (total >= redTotal) {
      why.push(`cộng điểm các dấu hiệu được ${total} (từ ${redTotal} trở lên là Nguy cơ cao${used.length < 3 ? ` khi chỉ ${used.length} dấu hiệu có dữ liệu` : ""})`);
    }
  } else if (s.risk_level === "YELLOW" && total >= 1) why.push(`có dấu hiệu bị trừ điểm (cộng được ${total}) nhưng chưa tới mức đỏ`);
  (s.risk_reasons ?? []).filter((x) => x.endsWith("(luật của môn)")).forEach((x) => why.push(x));

  const sum = used.map((r) => `${pct(r.used)} × ${r.score}`).join(" + ");

  return (
    <div className="score-breakdown">
      <Table size="small" pagination={false} rowKey="key" dataSource={rows}
        summary={() => (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={3}>
              <b>Điểm rủi ro</b> = ({sum}) ÷ 2 × 100
            </Table.Summary.Cell>
            <Table.Summary.Cell index={3} align="center"><b>{total}</b></Table.Summary.Cell>
            <Table.Summary.Cell index={4} />
            <Table.Summary.Cell index={5} align="right"><b>{Math.round(contribution)}</b></Table.Summary.Cell>
          </Table.Summary.Row>
        )}
        columns={[
          { title: "Dấu hiệu", dataIndex: "name", width: 130 },
          { title: "Số liệu của sinh viên", dataIndex: "actual" },
          { title: "So với ngưỡng", dataIndex: "band" },
          { title: "Điểm", dataIndex: "score", align: "center", render: (v, r) => (r.applies ? <b>{v}/2</b> : "–") },
          { title: "Mức quan trọng", dataIndex: "used", align: "right",
            render: (v, r) => (!r.applies ? "–" : reweighted ? <span title={`Mức gốc ${pct(r.weight)}`}>{pct(v)}</span> : pct(v)) },
          { title: "Góp vào điểm", dataIndex: "contribution", align: "right", render: (v) => fmtDecimal(v, 1) },
        ]} />
      <div style={{ marginTop: 8 }}>
        Xếp <RiskBadge level={s.risk_level} /> {why.length ? <>vì {why.join("; ")}.</> : "vì cả ba dấu hiệu đều 0 điểm."}
        {Math.round(contribution) !== s.risk_score && (
          <Tag color="warning" style={{ marginLeft: 8 }}>Điểm đã lưu {s.risk_score} – được chấm theo luật khác lúc đó</Tag>
        )}
      </div>
      {reweighted && (
        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          Dấu hiệu chưa có dữ liệu được bỏ qua; mức quan trọng của các dấu hiệu còn lại được chia lại cho đủ 100%.
        </div>
      )}
    </div>
  );
}
