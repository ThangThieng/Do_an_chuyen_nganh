/**
 * Phân tích mức và điểm rủi ro của một sinh viên theo luật v2 (09/12/2026):
 *  - Mỗi tiêu chí: số liệu thực tế → so với ngưỡng của luật đang áp dụng → điểm 0/1/2, hoặc "không áp dụng" (NULL).
 *  - Mức xét theo thứ tự cố định (không cộng điểm): Đỏ khi C1 = 2 hoặc C3 = 2; Vàng khi còn tiêu chí ≥ 1;
 *    Xanh khi không có dấu hiệu và đủ căn cứ; còn lại Xám (không có điểm).
 *  - Điểm rủi ro 0–100 = đầu dải của mức + round(độ rộng dải × E), E = Σ w·x ÷ Σ w trên các tiêu chí được áp dụng;
 *    x là mức độ liên tục 0–1 của từng tiêu chí. Điểm chỉ để xếp thứ tự trong cùng mức.
 * Ngưỡng, trọng số, dải điểm lấy từ API (cùng luật mà ETL đã dùng để chấm).
 */
import { Table, Tag, Tooltip } from "antd";
import { fewAttendanceDays, fmtDecimal, isGradebookAttendance } from "../utils/format.js";
import { RiskBadge } from "./common.jsx";

const RISK_LABEL = { RED: "Nguy cơ cao", YELLOW: "Cần lưu ý", GREEN: "An toàn", GRAY: "Chưa đủ dữ liệu" };
const pct = (v) => `${String(Math.round(Number(v) * 1000) / 10).replace(".", ",")}%`;
const VERDICT = { 2: "Vượt ngưỡng cao", 1: "Vượt ngưỡng lưu ý", 0: "Trong ngưỡng" };
// Dự phòng khi API cũ chưa trả `scoring` (giá trị mặc định của etl/config.py)
const DEFAULT_SCORING = { bands: { RED: { low: 70, high: 100 }, YELLOW: { low: 30, high: 69 }, GREEN: { low: 0, high: 29 } }, inactive_cap_days: 30 };

/** Số liệu ngắn cho bảng gọn (bố cục quản trị viên). */
function shortActual(key, s) {
  if (key === "c1") {
    if (!s.total_sessions) return fewAttendanceDays(s) ? `Mới điểm danh ${s.attendance_days} buổi` : "Chưa có điểm danh";
    return isGradebookAttendance(s) ? `Chuyên cần ${s.total_sessions - s.absent_sessions}/100 (sổ điểm)`
      : `Vắng ${s.absent_sessions}/${s.total_sessions} buổi`;
  }
  if (key === "c2") {
    return s.days_since_last_access == null ? "Chưa có hoạt động"
      : s.days_since_last_access === 0 ? "Hoạt động hôm nay" : `${s.days_since_last_access} ngày không hoạt động`;
  }
  return s.total_assignments ? `Thiếu ${s.missing_assignments_count}/${s.total_assignments} bài` : "Chưa có bài tới hạn";
}

function criteriaRows(s, rule, scoring) {
  const t = rule.thresholds;
  const lr = rule.level_rules ?? {};
  const w = rule.weights;
  const gradebook = isGradebookAttendance(s);
  const grade = gradebook ? s.total_sessions - s.absent_sessions : null;
  const cap = scoring.inactive_cap_days;
  const days = s.days_since_last_access;
  return [
    {
      key: "c1", name: "C1 – Vắng học", score: s.score_attendance, weight: w.attendance,
      x: s.score_attendance == null || !s.total_sessions ? null : s.absent_sessions / s.total_sessions,
      xText: gradebook ? `(100 − ${grade}) ÷ 100` : s.total_sessions ? `${s.absent_sessions} ÷ ${s.total_sessions} buổi` : "",
      actual: !s.total_sessions
        ? (fewAttendanceDays(s) ? `môn mới điểm danh ${s.attendance_days} buổi (cần từ 3 buổi mới tính)` : "môn chưa có điểm danh")
        : gradebook ? `điểm chuyên cần trong sổ điểm ${grade}/100` : `vắng ${s.absent_sessions}/${s.total_sessions} buổi = ${pct(s.absent_sessions / s.total_sessions)}`,
      band: s.score_attendance == null ? "không áp dụng"
        : gradebook
          ? (s.score_attendance === 2 ? `≤ ${lr.proxy_red_max}/100 → mức 2` : s.score_attendance === 1 ? `≤ ${lr.proxy_yellow_max}/100 → mức 1` : `trên ${lr.proxy_yellow_max}/100 → mức 0`)
          : (s.score_attendance === 2 ? `từ ${pct(t.absence_red)} và ít nhất ${lr.c1_red_min_absent ?? 2} buổi → mức 2`
            : s.score_attendance === 1 ? `từ ${pct(t.absence_yellow)} → mức 1` : `dưới ${pct(t.absence_yellow)} → mức 0`),
      source: gradebook ? "mdl_grade_items, mdl_grade_grades (mục điểm danh trong sổ điểm)"
        : s.total_sessions ? "mdl_attendance_sessions, mdl_attendance_log, mdl_attendance_statuses" : null,
    },
    {
      key: "c2", name: "C2 – Không tương tác", score: s.score_inactivity, weight: w.inactivity,
      x: s.score_inactivity == null ? null : days == null ? 1 : Math.min(days, cap) / cap,
      xText: days == null ? "chưa có hoạt động = 1" : `min(${days}, ${cap}) ÷ ${cap}`,
      actual: days == null ? "không có hoạt động nào được ghi nhận (nhật ký, bài nộp, bài kiểm tra)"
        : `${days} ngày không hoạt động; ${s.access_count_14d} lượt truy cập trong 14 ngày`,
      band: s.score_inactivity == null ? "không áp dụng (lớp ít dùng Moodle, hoặc chưa theo dõi đủ 14 ngày)"
        : s.score_inactivity === 2 ? `quá ${t.inactive_red_days} ngày → mức 2 (ưu tiên cao, vẫn là Cần lưu ý)`
          : s.score_inactivity === 1 ? `quá ${t.inactive_yellow_days} ngày, hoặc số ngày hoạt động dưới ${pct(t.low_access_ratio)} trung vị lớp → mức 1`
            : `hoạt động trong ${t.inactive_yellow_days} ngày → mức 0`,
      source: "mdl_logstore_standard_log, mdl_assign_submission, mdl_quiz_attempts",
    },
    {
      key: "c3", name: "C3 – Thiếu bài tập, kiểm tra", score: s.score_assignment, weight: w.assignment,
      x: s.score_assignment == null || !s.total_assignments ? null : s.missing_assignments_count / s.total_assignments,
      xText: s.total_assignments ? `${s.missing_assignments_count} ÷ ${s.total_assignments} bài` : "",
      actual: s.total_assignments ? `thiếu ${s.missing_assignments_count}/${s.total_assignments} bài đã tới hạn = ${pct(s.missing_assignments_count / s.total_assignments)}`
        : "chưa có bài tới hạn được tính",
      band: s.score_assignment == null ? "không áp dụng"
        : s.score_assignment === 2 ? `thiếu ≥ ${lr.c3_red_min_items ?? 2} bài mạnh ở ≥ ${lr.c3_red_min_dates ?? 2} ngày hạn, và từ ${pct(t.missing_red)} bài mạnh hoặc bỏ ${lr.c3_red_trailing_dates ?? 3} lần nộp gần nhất → mức 2`
          : s.score_assignment === 1 ? `thiếu từ ${pct(t.missing_yellow)} → mức 1` : `dưới ${pct(t.missing_yellow)} → mức 0`,
      source: "mdl_assign, mdl_assign_submission, mdl_quiz, mdl_quiz_attempts",
    },
  ];
}

/** Lý do xếp mức theo thứ tự quyết định của luật v2. */
function levelWhy(s, rows) {
  const by = Object.fromEntries(rows.map((r) => [r.key, r.score]));
  const extra = (s.risk_reasons ?? []).filter((x) => x.endsWith("(luật của môn)"));
  const why = [];
  if (s.risk_level === "RED") {
    if (by.c1 === 2) why.push("C1 = 2");
    if (by.c3 === 2) why.push("C3 = 2");
  } else if (s.risk_level === "YELLOW") {
    rows.filter((r) => r.score >= 1).forEach((r) => why.push(`${r.key.toUpperCase()} = ${r.score}`));
    if (by.c2 === 2) why.push("C2 = 2 không làm Nguy cơ cao");
  } else if (s.risk_level === "GREEN") {
    why.push("không tiêu chí nào ≥ 1 và có căn cứ (có điểm danh hoặc từ 2 bài tới hạn)");
  } else if (s.risk_level === "GRAY") {
    why.push("chưa có điểm danh và dưới 2 bài tới hạn để xét");
  }
  return [...why, ...extra];
}

export default function ScoreBreakdown({ s, rule, compact = false }) {
  if (!rule) return null;
  const scoring = rule.scoring ?? DEFAULT_SCORING;
  const rows = criteriaRows(s, rule, scoring);
  const used = rows.filter((r) => r.score != null && r.x != null);
  const weightSum = used.reduce((a, r) => a + r.weight, 0);
  rows.forEach((r) => { r.part = r.score != null && r.x != null ? r.weight * Math.min(Math.max(r.x, 0), 1) : null; });
  const evidence = weightSum ? used.reduce((a, r) => a + r.part, 0) / weightSum : 0;
  const band = scoring.bands[s.risk_level];
  const width = band ? band.high - band.low : 0;
  const expected = band ? band.low + Math.round(width * evidence) : null;
  const mismatch = expected !== (s.risk_score ?? null);
  const why = levelWhy(s, rows);
  const ruleText = `Luật: ${rule.scope === "COURSE" ? `riêng của môn (${rule.label})` : `mặc định của trường (${rule.label})`}.`;
  const scoreLine = band
    ? <>Điểm rủi ro = {band.low} + round({width} × E) = {band.low} + round({width} × {fmtDecimal(evidence, 3)}) = <b>{expected}</b></>
    : <>Mức Chưa đủ dữ liệu không có điểm rủi ro.</>;
  const eLine = used.length
    ? <>E = ({used.map((r) => `${fmtDecimal(r.weight, 2)}·${fmtDecimal(r.x, 3)}`).join(" + ")}) ÷ {fmtDecimal(weightSum, 2)} = {fmtDecimal(evidence, 3)}</>
    : <>E = 0 (không có tiêu chí nào được áp dụng)</>;

  const columns = compact ? [
    { title: "Tiêu chí", dataIndex: "name" },
    { title: "Số liệu sinh viên", key: "short", render: (_, r) => shortActual(r.key, s) },
    { title: "So với ngưỡng", key: "verdict",
      render: (_, r) => (
        <Tooltip title={`${r.actual} – ${r.band}`}>
          <span className="has-tip" style={{ whiteSpace: "nowrap", ...(r.score > 0 ? { color: r.score === 2 && r.key !== "c2" ? "#9b2c2c" : "#7a5800" } : {}) }}>
            {r.score == null ? "Không áp dụng" : VERDICT[r.score]}</span>
        </Tooltip>) },
    { title: "Điểm", dataIndex: "score", align: "center", render: (v) => (v == null ? "–" : `${v}/2`) },
    { title: <Tooltip title="Mức độ liên tục 0–1 của tiêu chí, dùng để tính E"><span className="has-tip">x</span></Tooltip>,
      dataIndex: "x", align: "right", render: (v, r) => (r.part == null ? "–" : fmtDecimal(v, 2)) },
    { title: "Trọng số", dataIndex: "weight", align: "right", render: (v, r) => (r.part == null ? "–" : pct(v)) },
  ] : [
    { title: "Tiêu chí", dataIndex: "name", width: 150 },
    { title: "Số liệu của sinh viên", dataIndex: "actual" },
    { title: "So với ngưỡng", dataIndex: "band" },
    { title: "Điểm", dataIndex: "score", align: "center", render: (v) => (v == null ? "–" : <b>{v}/2</b>) },
    { title: <Tooltip title="Mức độ liên tục 0–1 của tiêu chí, dùng để tính E"><span className="has-tip">x</span></Tooltip>,
      dataIndex: "x", align: "right", render: (v, r) => (r.part == null ? "–" : <span title={r.xText}>{fmtDecimal(v, 3)}</span>) },
    { title: "Trọng số", dataIndex: "weight", align: "right", render: (v, r) => (r.part == null ? "–" : pct(v)) },
    { title: "w·x", dataIndex: "part", align: "right", render: (v) => (v == null ? "–" : fmtDecimal(v, 3)) },
  ];

  return (
    <div className="score-breakdown">
      <Table size="small" pagination={false} rowKey="key" dataSource={rows} columns={columns}
        className={compact ? "sd-score-table" : undefined} />
      <div style={{ marginTop: 8 }}>
        Xếp <RiskBadge level={s.risk_level} /> vì {why.join(" · ")}.
        <span className="muted" style={{ fontSize: 12 }}> Mức xét theo thứ tự: Nguy cơ cao khi C1 = 2 hoặc C3 = 2; Cần lưu ý khi còn tiêu chí ≥ 1; An toàn khi không có dấu hiệu và đủ căn cứ.</span>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        {eLine}. {scoreLine}{band ? ` (dải ${RISK_LABEL[s.risk_level]}: ${band.low}–${band.high}).` : ""}
        {mismatch && s.risk_level !== "GRAY" && (
          <Tag color="warning" style={{ marginLeft: 8 }}>Điểm đã lưu {s.risk_score ?? "–"} – chấm theo luật khác thời điểm này</Tag>
        )}
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
        {!compact && <>Nguồn Moodle: {rows.map((r) => r.source).filter(Boolean).join(" · ")}. </>}{ruleText}
      </div>
    </div>
  );
}
