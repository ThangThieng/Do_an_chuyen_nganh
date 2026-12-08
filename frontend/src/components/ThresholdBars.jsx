/**
 * "Em đang ở đâu so với ngưỡng cảnh báo?" (đề xuất B7, mục 3.7 khối 2; kế hoạch E5.07).
 * Mỗi tiêu chí một thanh trên nền 3 vùng màu CÓ CHỮ (An toàn / Cần lưu ý / Nguy cơ cao), vạch đánh dấu vị trí của em.
 * Ngưỡng đọc từ luật đang áp dụng (/meta/risk-rule) – cùng luật ETL đã chấm, không viết cứng. Tiêu chí không áp dụng
 * được thì ghi lý do bằng chữ. Hàm thuần thresholdZones() để kiểm thử.
 */
import { RISK } from "../theme/tokens.js";
import { fewAttendanceDays, fmtDecimal, fmtInt } from "../utils/format.js";

/** Vùng [{from, to, level}] và vị trí em trên thang 0..max. */
export function thresholdZones(kind, s, t) {
  if (kind === "attendance") {
    if (!s.total_sessions) return null;
    const v = (100 * s.absent_sessions) / s.total_sessions;
    return { max: 100, value: v, unit: "%", zones: [[0, 100 * t.absence_yellow], [100 * t.absence_yellow, 100 * t.absence_red], [100 * t.absence_red, 100]] };
  }
  if (kind === "assignment") {
    if (!s.total_assignments) return null;
    const v = (100 * s.missing_assignments_count) / s.total_assignments;
    return { max: 100, value: v, unit: "%", zones: [[0, 100 * t.missing_yellow], [100 * t.missing_yellow, 100 * t.missing_red], [100 * t.missing_red, 100]] };
  }
  const days = s.days_since_last_access;
  const max = Math.max(30, (days ?? 0) + 2);
  return { max, value: days == null ? max : days, unit: " ngày", never: days == null,
    zones: [[0, t.inactive_yellow_days], [t.inactive_yellow_days, t.inactive_red_days], [t.inactive_red_days, max]] };
}

const LEVELS = ["GREEN", "YELLOW", "RED"];
const NAME = { attendance: "Vắng học", inactivity: "Không vào môn", assignment: "Thiếu bài" };
const SCORE = { attendance: "score_attendance", inactivity: "score_inactivity", assignment: "score_assignment" };

function valueText(kind, s, z) {
  if (kind === "attendance") return `vắng ${fmtDecimal(z.value, 0)}%`;
  if (kind === "assignment") return `thiếu ${fmtInt(s.missing_assignments_count)}/${fmtInt(s.total_assignments)} bài (${fmtDecimal(z.value, 0)}%)`;
  return z.never ? "chưa có hoạt động nào" : `${fmtInt(s.days_since_last_access)} ngày chưa vào môn`;
}

function notApplicable(kind, s) {
  if (kind === "attendance") return fewAttendanceDays(s) ? `Môn mới điểm danh ${s.attendance_days} buổi – chưa tính` : "Môn không có dữ liệu chuyên cần – không tính";
  return "Chưa có bài đã tới hạn – không tính";
}

export default function ThresholdBars({ s, rule }) {
  if (!rule) return null;
  const t = rule.thresholds;
  return (
    <div className="threshold-list" data-role="threshold-bars">
      {["attendance", "inactivity", "assignment"].map((kind) => {
        const z = thresholdZones(kind, s, t);
        const level = LEVELS[s[SCORE[kind]]] ?? "GREEN";
        return (
          <div key={kind} className="threshold-row">
            <div className="threshold-head">
              <b>{NAME[kind]}</b>
              {z ? <span>{valueText(kind, s, z)} → <span style={{ color: RISK[level].ink, fontWeight: 600 }}>{RISK[level].label}</span>
                {" "}<span className="muted">({s[SCORE[kind]]}/2 điểm)</span></span>
                : <span className="muted">{notApplicable(kind, s)}</span>}
            </div>
            {z && (
              <div className="threshold-bar" role="img"
                aria-label={`${NAME[kind]}: ${valueText(kind, s, z)}, thuộc vùng ${RISK[level].label}`}>
                {z.zones.map(([from, to], i) => (
                  <span key={LEVELS[i]} style={{ width: `${(100 * (to - from)) / z.max}%`, background: RISK[LEVELS[i]].tint,
                    color: RISK[LEVELS[i]].ink }}>{RISK[LEVELS[i]].label}</span>
                ))}
                <i className="threshold-mark" style={{ left: `${Math.min(100, (100 * z.value) / z.max)}%` }} />
              </div>
            )}
            {kind === "inactivity" && z && (
              <div className="muted" style={{ fontSize: 12 }}>
                Lượt truy cập 14 ngày: {fmtInt(s.access_count_14d)} · dưới {fmtDecimal(100 * t.low_access_ratio, 0)}% trung vị lớp cũng tính là Cần lưu ý
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
