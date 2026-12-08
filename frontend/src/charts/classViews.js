/**
 * Hàm thuần cho các biểu đồ mới (kế hoạch giai đoạn 6; vitest kiểm – B-23):
 *  M5 timelineRows   dòng thời gian bài tập của một em
 *  M2 assignmentCell ô của bảng SV × bài tập
 *  M1 activityCell   ô của bảng màu SV × tuần; inactiveRows đổi dữ liệu API sang dạng của inactiveSince()
 *  M3 quadrantOf / quadrantGroups / sqrtScale  biểu đồ 4 ô
 */
import { ACTIVITY_BINS, ASSIGNMENT_STATUS, NO_LOG_CELL, PARTIAL_LOG_CELL, activityBin } from "../theme/tokens.js";

const DAY = 86400000;
const toMs = (v) => (v ? new Date(v).getTime() : null);

/** Trạng thái hiển thị của một bài: submitted (đúng hạn) | late | missing | not_due. */
export function assignmentStatus(a) {
  if (a.status === "submitted") return a.late ? "late" : "submitted";
  return a.status === "missing" ? "missing" : "not_due";
}

/**
 * M5: mỗi bài một hàng, xếp theo hạn. pos* = vị trí % trên trục [start, end] (kẹp 0–100; null khi không có mốc).
 * start = ngày bắt đầu môn (nếu không có: hạn sớm nhất), end = mốc dữ liệu (nếu không có: hạn / lúc nộp muộn nhất).
 */
export function timelineRows(details, start, end) {
  const list = [...(details ?? [])].sort((a, b) => (toMs(a.duedate) ?? Infinity) - (toMs(b.duedate) ?? Infinity)
    || String(a.name).localeCompare(String(b.name), "vi"));
  const times = list.flatMap((a) => [toMs(a.duedate), toMs(a.submitted_at)]).filter((t) => t != null);
  const lo = toMs(start) ?? (times.length ? Math.min(...times) : null);
  const hi = Math.max(toMs(end) ?? -Infinity, ...times);
  const span = lo != null && Number.isFinite(hi) && hi > lo ? hi - lo : null;
  const pos = (t) => (t == null || span == null ? null : Math.min(100, Math.max(0, ((t - lo) / span) * 100)));
  return {
    from: lo != null ? new Date(lo) : null,
    to: Number.isFinite(hi) ? new Date(hi) : null,
    rows: list.map((a) => {
      const status = assignmentStatus(a);
      const due = toMs(a.duedate);
      const sub = toMs(a.submitted_at);
      return {
        key: a.assign_id ?? a.name, name: a.name, kind: a.kind ?? "assign", status,
        duedate: a.duedate, submitted_at: a.submitted_at, dueSource: a.due_source ?? null,
        posDue: pos(due), posSubmit: status === "submitted" || status === "late" ? pos(sub) : null,
        lateDays: status === "late" && due != null && sub != null ? Math.ceil((sub - due) / DAY) : null,
      };
    }),
  };
}

/** M2: ô của bảng SV × bài tập (ký hiệu luôn có – không dựa vào màu). null = bài không giao cho em. */
export function assignmentCell(status, studentName, column) {
  if (!status) return { text: "", fill: "#ffffff", ink: "#52514e", title: `${column?.name ?? ""}: không giao cho em này` };
  const s = ASSIGNMENT_STATUS[status];
  return { text: s.symbol, fill: s.fill, ink: s.ink, title: `${studentName} – ${column?.name ?? ""}: ${s.label}` };
}

/** M1: ô của bảng màu SV × tuần. week = {week, no_log, partial_log}. */
export function activityCell(value, week, studentName) {
  if (week?.no_log || value == null) return { text: "", fill: NO_LOG_CELL.fill, ink: "#52514e", title: `Tuần ${week?.week}: ${NO_LOG_CELL.label}` };
  const bin = activityBin(value);
  const partial = week?.partial_log;
  return {
    text: partial ? "·" : "",
    fill: partial ? PARTIAL_LOG_CELL.fill : bin.fill,
    ink: partial ? "#52514e" : bin.ink,
    title: `${studentName} – tuần ${week.week}: ${value} lượt${partial ? ` (${PARTIAL_LOG_CELL.label})` : ""}`,
  };
}

/** Chú thích thang màu M1 (dùng chung bảng và kiểm thử). */
export const ACTIVITY_LEGEND = [
  ...ACTIVITY_BINS.map((b) => ({ fill: b.fill, label: b.label })),
  { fill: PARTIAL_LOG_CELL.fill, label: PARTIAL_LOG_CELL.label },
  { fill: NO_LOG_CELL.fill, label: NO_LOG_CELL.label },
];

/** Dữ liệu API M1 -> dạng inactiveSince(): tuần nhật ký không trọn cũng bỏ qua (không kết luận theo tuần thiếu nhật ký). */
export function inactiveRows(matrix) {
  const weeks = matrix?.weeks ?? [];
  return (matrix?.rows ?? []).map((r) => ({
    ...r,
    weeks: weeks.map((w, i) => ({ week: w.week, total: r.cells[i] ?? 0, no_log: w.no_log || w.partial_log })),
  }));
}

/** Tuần cuối có số liệu (bỏ các tuần chưa bắt đầu ở cuối: cả lớp đều null). */
export function lastWeekIndex(matrix) {
  const rows = matrix?.rows ?? [];
  let last = -1;
  rows.forEach((r) => r.cells.forEach((c, i) => { if (c != null && i > last) last = i; }));
  return last;
}

/* ------------------------------------------------------------------ M3 */
export const QUADRANTS = {
  ok: { label: "Ổn", hint: "vào môn đủ, nộp từ ngưỡng" },
  no_submit: { label: "Vào nhiều nhưng không nộp", hint: "vào môn đủ, nộp dưới ngưỡng" },
  low_access: { label: "Ít vào nhưng vẫn nộp", hint: "ít vào môn, nộp từ ngưỡng" },
  neither: { label: "Không vào, không nộp", hint: "ít vào môn, nộp dưới ngưỡng" },
};
export const QUADRANT_ORDER = ["neither", "no_submit", "low_access", "ok"];

/** Ô của một em: ít vào = x dưới đường chia (đúng chiều "dưới 50% trung vị" của luật); nộp đủ = y từ đường chia. */
export function quadrantOf(p, xSplit, ySplit) {
  const many = p.x >= xSplit;
  const enough = p.y >= ySplit;
  if (many) return enough ? "ok" : "no_submit";
  return enough ? "low_access" : "neither";
}

export function quadrantGroups(points, xSplit, ySplit) {
  const groups = Object.fromEntries(QUADRANT_ORDER.map((k) => [k, []]));
  for (const p of points ?? []) groups[quadrantOf(p, xSplit, ySplit)].push(p);
  return groups;
}

/** Thang căn bậc hai cho trục ngang (giãn phần gần 0 – nhiều em có ít lượt). */
export const sqrtScale = { to: (v) => Math.sqrt(Math.max(0, v)), from: (v) => v * v };

/** Gom các em trùng đúng một điểm (cùng mức) để vẽ một chấm kèm "×n" – tránh 15 em (0 lượt, 0%) chỉ thấy một chấm. */
export function stackPoints(points) {
  const map = new Map();
  for (const p of points ?? []) {
    const k = `${p.level}|${p.x}|${p.y}`;
    if (!map.has(k)) map.set(k, { x: p.x, y: p.y, level: p.level, members: [] });
    map.get(k).members.push(p);
  }
  return [...map.values()];
}
