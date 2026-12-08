/**
 * "Đỏ vì: …" (đề xuất H8; kế hoạch E4.08). Diễn giải vì sao một lượt SV – môn ở mức Nguy cơ cao, theo đúng thứ tự xét
 * của etl/transform/risk_rules.score_student – KHÔNG chấm lại mức (mức vẫn lấy từ risk_level):
 *   1. "không vào môn" ở mức 2 và luật bật red_if_inactivity_red;
 *   2. số tiêu chí ở mức 2 >= red_min_red_criteria;
 *   3. tổng điểm >= ngưỡng tổng co theo số tiêu chí áp dụng: ceil(red_min_total × số tiêu chí / 3);
 *   4. còn lại: luật bổ sung của môn.
 */
const DEFAULT_LEVEL_RULES = { red_if_inactivity_red: true, red_min_red_criteria: 2, red_min_total: 4 };
const NAMES = { attendance: "vắng học", inactivity: "không vào môn", assignment: "thiếu bài" };

export function redCause(row, rule) {
  if (row?.risk_level !== "RED") return null;
  const lr = { ...DEFAULT_LEVEL_RULES, ...(rule?.level_rules ?? {}) };
  const score = { attendance: row.score_attendance ?? 0, inactivity: row.score_inactivity ?? 0, assignment: row.score_assignment ?? 0 };
  if (lr.red_if_inactivity_red && score.inactivity === 2) return { kind: "inactivity", text: "không vào môn" };
  const reds = Object.keys(score).filter((k) => score[k] === 2);
  if (reds.length >= lr.red_min_red_criteria) return { kind: "two_red", text: reds.map((k) => NAMES[k]).join(" và ") };
  const applicable = 1 + (row.total_sessions > 0 ? 1 : 0) + (row.total_assignments > 0 ? 1 : 0);
  const total = score.attendance + score.inactivity + score.assignment;
  if (total >= Math.ceil((lr.red_min_total * applicable) / 3)) {
    const parts = Object.keys(score).filter((k) => score[k] > 0).map((k) => NAMES[k]);
    return { kind: "total", text: `tổng điểm cao (${parts.join(", ")})` };
  }
  return { kind: "extra", text: "luật bổ sung của môn" };
}

export const redCauseText = (row, rule) => {
  const c = redCause(row, rule);
  return c ? `Đỏ vì: ${c.text}` : null;
};
