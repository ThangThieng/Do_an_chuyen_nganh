/**
 * Bộ sinh câu kết luận (đề xuất mục 2.4, 2.5; kế hoạch Phần D2). Hàm thuần: nhận số liệu, trả câu theo mẫu cố định.
 *
 * Quy tắc dùng từ chung:
 *   - "phần lớn" chỉ khi > 50%; từ 50% trở xuống ghi số "x/y (z%)".
 *   - "tăng / giảm" chỉ khi chênh >= 2 điểm %; dưới 2 điểm ghi "gần như không đổi". Lớp dưới 20 SV so bằng số em.
 *   - "cao nhất / thấp nhất" chỉ khi chênh với hạng kế tiếp >= 2 điểm %, nếu không thì nêu cả hai.
 *   - không dùng "vì / do" ngoài lý do của luật cảnh báo; luôn kèm mẫu số khi nêu tỷ lệ.
 */
import { fmtDecimal, fmtInt } from "./format.js";

export const MAJORITY = 50;          // > 50% mới là "phần lớn"
export const MIN_CHANGE_PP = 2;      // >= 2 điểm % mới là "tăng / giảm"
export const SMALL_CLASS = 20;       // lớp < 20 SV là lớp nhỏ
export const TIE_PP = 2;             // chênh < 2 điểm % với hạng kế = đồng hạng

const pct = (value, digits = 1) => `${fmtDecimal(value, digits)}%`;
const rate = (part, whole) => (whole ? (100 * part) / whole : null);
const round1 = (v) => Math.round(v * 10) / 10;

// ----------------------------------------------------------------------------- câu thay thế
export const alt = {
  noData: (metric, scope = "môn") => `Chưa có dữ liệu ${metric} cho ${scope} này.`,
  allEqual: (units, value) => `Các ${units} có tỷ lệ như nhau (${pct(value)}).`,
  smallClass: (n) => `Lớp có ${fmtInt(n)} SV: mỗi em bằng ${fmtDecimal(100 / n, 1)} điểm %, tỷ lệ dễ dao động.`,
  noRed: () => "Không có em nào Nguy cơ cao.",
  warmup: () => "Chưa đủ 14 ngày nhật ký để đánh giá.",
};

// ----------------------------------------------------------------------------- quy tắc dùng từ
/**
 * So sánh hai kỳ. cur/prev: tỷ lệ %. n: sĩ số (lớp < 20 so bằng số em curCount/prevCount).
 * Trả "tăng 2,1 điểm %", "giảm 3 em", "gần như không đổi", "không đổi".
 */
export function changeWord(cur, prev, n, { curCount, prevCount } = {}) {
  if (n != null && n < SMALL_CLASS && curCount != null && prevCount != null) {
    const d = curCount - prevCount;
    if (d === 0) return "không đổi";
    return `${d > 0 ? "tăng" : "giảm"} ${fmtInt(Math.abs(d))} em`;
  }
  if (cur == null || prev == null) return null;
  const d = round1(cur - prev);
  if (Math.abs(d) < MIN_CHANGE_PP) return "gần như không đổi";
  return `${d > 0 ? "tăng" : "giảm"} ${fmtDecimal(Math.abs(d), 1)} điểm %`;
}

/** Phần tử có giá trị lớn nhất (bỏ lớp nhỏ nếu có lớp đủ lớn). Trả {top, ties, excludedSmall}. */
export function extremeOf(items, key = "rate") {
  const valid = (items ?? []).filter((i) => i[key] != null);
  const big = valid.filter((i) => i.n == null || i.n >= SMALL_CLASS);
  const pool = big.length ? big : valid;
  const sorted = [...pool].sort((a, b) => Number(b[key]) - Number(a[key]));
  if (!sorted.length) return { top: null, ties: [], excludedSmall: false };
  const top = sorted[0];
  const ties = sorted.filter((i) => round1(Number(top[key]) - Number(i[key])) < TIE_PP);
  return { top, ties, excludedSmall: big.length > 0 && big.length < valid.length };
}

// ----------------------------------------------------------------------------- mẫu câu từng khối
/** KPI Nguy cơ cao (Tổng quan, Bộ môn). */
export function kpiRed({ red, total, prevRed, prevTotal, prevRate }) {
  if (!total) return alt.noData("cảnh báo", "phạm vi");
  if (!red) return alt.noRed();
  const head = `${fmtInt(red)}/${fmtInt(total)} lượt SV Nguy cơ cao (${pct(rate(red, total))})`;
  // prevRate: tỷ lệ tuần trước do API tính sẵn (vd red_rate_prev_week); hoặc truyền prevRed / prevTotal
  const prev = prevRate != null ? Number(prevRate) : (prevTotal ? rate(prevRed, prevTotal) : null);
  if (prev == null) return `${head}.`;
  const change = changeWord(rate(red, total), prev, prevRate != null && total >= SMALL_CLASS ? null : total,
    { curCount: red, prevCount: prevRed });
  return `${head}, ${change} so với tuần trước.`;
}

const periodLabel = (p) => {
  const m = /^T(\d+)$/.exec(String(p.period ?? ""));
  const range = p.period_start && p.period_end ? ` (${dm(p.period_start)}–${dm(p.period_end)})` : "";
  return m ? `tuần ${m[1]}${range}` : `ngày ${dm(p.period_end ?? p.period)}`;
};
const dm = (d) => { const [, mo, da] = String(d).slice(0, 10).split("-"); return `${da}/${mo}`; };

/** Tỷ lệ Nguy cơ cao qua các tuần: series của /risk-trend (red_rate). */
export function trendPeak(series, key = "red_rate") {
  const pts = (series ?? []).filter((p) => p[key] != null);
  if (!pts.length) return alt.noData("cảnh báo theo tuần", "phạm vi");
  const now = pts[pts.length - 1];
  if (pts.length === 1) return `Hiện ${pct(now[key])}.`;
  const max = Math.max(...pts.map((p) => round1(Number(p[key]))));
  const peaks = pts.filter((p) => round1(Number(p[key])) === max);
  return `Cao nhất ${pct(max)} vào ${peaks.map(periodLabel).join(" và ")}; hiện ${pct(now[key])}.`;
}

/** So sánh bộ môn / môn: items [{label, rate, n}]. */
export function compareGroups(items, { metric = "tỷ lệ Nguy cơ cao", units = "bộ môn" } = {}) {
  const valid = (items ?? []).filter((i) => i.rate != null);
  if (!valid.length) return alt.noData(metric, "phạm vi");
  if (valid.length > 1 && valid.every((i) => round1(i.rate) === round1(valid[0].rate))) return alt.allEqual(units, valid[0].rate);
  const { top, ties, excludedSmall } = extremeOf(valid);
  const note = excludedSmall ? " (không tính lớp dưới 20 SV)" : "";
  if (ties.length > 1) {
    return `${ties.map((i) => i.label).join(" và ")} có ${metric} cao nhất (chênh dưới ${TIE_PP} điểm${
      excludedSmall ? "; không tính lớp dưới 20 SV" : ""}).`;
  }
  return `${top.label} có ${metric} cao nhất (${pct(top.rate)}, ${fmtInt(top.n)} SV)${note}.`;
}

const REASON = { a: "vắng học", i2: "không vào môn", i1: "ít vào môn", s: "thiếu bài" };
/** Tên tổ hợp lý do từ 3 điểm tiêu chí. */
export function comboParts({ a, i, s }) {
  return [a > 0 && REASON.a, i === 2 && REASON.i2, i === 1 && REASON.i1, s > 0 && REASON.s].filter(Boolean);
}
export function comboLabel(combo) {
  const parts = comboParts(combo);
  if (!parts.length) return "không có lý do theo tiêu chí";
  return parts.length === 1 ? `chỉ vì ${parts[0]}` : parts.join(" + ");
}

/** Lý do bị cảnh báo: combos [{a, i, s, level, n}]; câu xét các em Nguy cơ cao. */
export function reasonCombos(combos) {
  const red = (combos ?? []).filter((c) => c.level === "RED");
  const total = red.reduce((s, c) => s + c.n, 0);
  if (!total) return alt.noRed();
  const top = [...red].sort((x, y) => y.n - x.n)[0];
  let text = `Lý do gặp nhiều nhất: ${comboLabel(top)} (${fmtInt(top.n)}/${fmtInt(total)} em Nguy cơ cao).`;
  const byReason = {};
  for (const c of red) for (const p of comboParts(c)) byReason[p] = (byReason[p] ?? 0) + c.n;
  const [reason, count] = Object.entries(byReason).sort((x, y) => y[1] - x[1])[0] ?? [];
  const share = (100 * count) / total;
  if (reason && share > MAJORITY) {
    // Làm tròn về số nguyên; nếu ra đúng 50 thì giữ 1 chữ số để không đọc thành "phần lớn (50%)"
    text += ` Phần lớn em Nguy cơ cao (${pct(share, Math.round(share) === MAJORITY ? 1 : 0)}) có lý do ${reason}.`;
  }
  return text;
}

/** Dòng "Xếp theo: …". */
export const sortLine = (keys) => `Xếp theo: ${keys.join(" → ")}.`;

const CRITERIA_NAME = { attendance: "vắng học", inactivity: "không vào môn", assignment: "thiếu bài" };
/** Ngưỡng của một em: row có score_* và total_sessions / total_assignments. */
export function studentThresholds(row) {
  const applies = { attendance: row.total_sessions > 0, inactivity: true, assignment: row.total_assignments > 0 };
  const keys = Object.keys(applies).filter((k) => applies[k]);
  const over = keys.filter((k) => row[`score_${k}`] > 0);
  if (!over.length) return `Em chưa vượt ngưỡng tiêu chí nào trong ${keys.length} tiêu chí đang áp dụng.`;
  return `Em vượt ngưỡng ${over.length}/${keys.length} tiêu chí đang áp dụng: ${over.map((k) => CRITERIA_NAME[k]).join(", ")}.`;
}

/** Bài tập của một em: assignment_detail [{status, late}]. */
export function studentAssignments(details) {
  const due = (details ?? []).filter((d) => d.status !== "not_due");
  if (!due.length) return "Chưa có bài đã tới hạn.";
  const submitted = due.filter((d) => d.status === "submitted").length;
  const late = due.filter((d) => d.status === "submitted" && d.late).length;
  return `Đã nộp ${fmtInt(submitted)}/${fmtInt(due.length)} bài đã tới hạn, ${fmtInt(late)} bài trễ.`;
}

/** Hoạt động của một em trong 14 ngày – nhận đúng dạng API activity_group: {group: zero | low | mid | high, zero_count, n}. */
export function studentActivityGroup({ group, zero_count: zeroCount, n }) {
  if (group === "zero") return `Không có hoạt động nào trong 14 ngày qua (cùng ${fmtInt(zeroCount)}/${fmtInt(n)} em).`;
  const label = { low: "nhóm 25% hoạt động ít nhất", mid: "nhóm giữa", high: "nhóm 25% hoạt động nhiều nhất" }[group];
  return label ? `Trong 14 ngày qua, em thuộc ${label} lớp.` : alt.noData("hoạt động", "em");
}

/** SV × bài tập: columns [{name, missing, due_total}]. */
export function matrixMissing(columns) {
  const due = (columns ?? []).filter((c) => c.due_total > 0);
  if (!due.length) return "Chưa có bài đã tới hạn.";
  const max = Math.max(...due.map((c) => c.missing));
  if (!max) return "Chưa có bài nào bị thiếu.";
  const tops = due.filter((c) => c.missing === max);
  const names = tops.map((c) => c.name).join(" và ");
  return `Bài ${names} có nhiều em thiếu nhất (${fmtInt(max)}/${fmtInt(tops[0].due_total)}${tops.length > 1 ? " mỗi bài" : ""}).`;
}

/**
 * SV × tuần: rows [{weeks: [{week, total, no_log}]}]. Em "không hoạt động" khi các tuần cuối (bỏ tuần chưa có nhật ký)
 * bằng 0 liên tiếp ít nhất minWeeks tuần. Câu nêu tuần muộn nhất mà MỌI em đó đều không hoạt động từ đó đến nay.
 */
export function inactiveSince(rows, minWeeks = 2) {
  const starts = [];
  for (const r of rows ?? []) {
    const weeks = (r.weeks ?? []).filter((w) => !w.no_log);
    let i = weeks.length;
    while (i > 0 && !weeks[i - 1].total) i -= 1;
    if (weeks.length - i >= minWeeks) starts.push(weeks[i].week);
  }
  if (!starts.length) return `Không có em nào ngừng hoạt động từ ${minWeeks} tuần trở lên.`;
  return `${fmtInt(starts.length)} em không có hoạt động nào từ tuần ${Math.max(...starts)} đến nay.`;
}

/** Tài nguyên ít mở: items [{rate}] (% SV đã mở). */
export function lowOpened(items, p = 50, unit = "tài nguyên") {
  const valid = (items ?? []).filter((i) => i.rate != null);
  if (!valid.length) return alt.noData("mức mở nội dung");
  const k = valid.filter((i) => i.rate < p).length;
  return k ? `${fmtInt(k)}/${fmtInt(valid.length)} ${unit} có dưới ${p}% SV mở.` : `Mọi ${unit} đều có từ ${p}% SV mở.`;
}

/** Tỷ lệ nộp bài: series [{date, rate}] theo thời gian; so với điểm cách 14 ngày. */
export function submissionChange(series) {
  const pts = (series ?? []).filter((p) => p.rate != null);
  if (!pts.length) return alt.noData("nộp bài");
  const now = pts[pts.length - 1];
  const cutoff = new Date(now.date);
  cutoff.setDate(cutoff.getDate() - 14);
  const prev = [...pts].reverse().find((p) => new Date(p.date) <= cutoff);
  const head = `Tỷ lệ nộp bài hiện ${pct(now.rate)}`;
  return prev ? `${head}, ${changeWord(now.rate, prev.rate)} so với 2 tuần trước.` : `${head}.`;
}

/** Giờ đông: avgByHour = mảng 24 giá trị trung bình theo giờ trong ngày. */
export function peakHour(avgByHour) {
  const values = (avgByHour ?? []).map(Number);
  const mean = values.reduce((s, v) => s + v, 0) / (values.length || 1);
  if (!values.length || !mean) return alt.noData("lưu lượng", "khoảng");
  const h = values.indexOf(Math.max(...values));
  return `Giờ đông nhất: ${h}h–${h + 1}h, gấp ${fmtDecimal(values[h] / mean, 1)} lần trung bình mỗi giờ.`;
}

// ----------------------------------------------------------------------------- phạm vi dữ liệu
const fmtDM = (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

/** "Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026" (đồng hồ cố định) hoặc "Dữ liệu từ 13/09/2026 đến hiện tại". */
export function scopeText(dataFrom, asOf, frozen) {
  if (!dataFrom) return null;
  const from = new Date(`${String(dataFrom).slice(0, 10)}T00:00:00`);
  if (!frozen || !asOf) return `Dữ liệu từ ${fmtDM(from)}/${from.getFullYear()} đến hiện tại`;
  const [date, time] = String(asOf).slice(0, 16).split("T");
  const [y, m, d] = date.split("-");
  return `Dữ liệu từ ${fmtDM(from)} đến ${time} ngày ${d}/${m}/${y}`;
}

/** Nhãn thay cho "hôm nay" khi đồng hồ cố định: "ngày 12/11 (tính đến 15:00)". */
export function dayLabel(asOf, frozen) {
  if (!frozen || !asOf) return "hôm nay";
  const [date, time] = String(asOf).slice(0, 16).split("T");
  const [, m, d] = date.split("-");
  return `ngày ${d}/${m} (tính đến ${time})`;
}

/** Biểu đồ 4 ô (M3): groups {neither, no_submit, low_access, ok} – mảng em; excluded = số em chưa có bài tới hạn. */
export function quadrantSummary(groups, excluded = 0) {
  const n = Object.values(groups ?? {}).reduce((s, g) => s + g.length, 0);
  if (!n) return excluded ? `${fmtInt(excluded)} em chưa có bài tới hạn, chưa vẽ được biểu đồ.` : alt.noData("bài tập và truy cập");
  const a = groups.neither.length;
  const b = groups.no_submit.length;
  const head = a ? `${fmtInt(a)}/${fmtInt(n)} em không vào, không nộp` : `Không em nào vừa ít vào vừa thiếu bài`;
  return `${head}; ${fmtInt(b)} em vào nhiều nhưng không nộp.`;
}

/** M6 – Danh mục: courses [{usage: {assignments, quizzes} | null}]. */
export function catalogUsage(courses) {
  const withUsage = (courses ?? []).filter((c) => c.usage);
  if (!withUsage.length) return alt.noData("mức dùng Moodle", "danh mục");
  const k = withUsage.filter((c) => c.usage.assignments + c.usage.quizzes === 0).length;
  return k
    ? `${fmtInt(k)}/${fmtInt(withUsage.length)} môn không có bài tập hay bài kiểm tra nào trên Moodle.`
    : `Mọi môn (${fmtInt(withUsage.length)}) đều có bài tập hoặc bài kiểm tra trên Moodle.`;
}

/**
 * Ngưỡng "thấp" của một cột số: phân vị 25% (nội suy tuyến tính) – ô ≤ ngưỡng tô nhạt. values: mảng số.
 * Trả null (không tô) khi quá nửa số ô ≤ ngưỡng – vd cột Bài kiểm tra gần như toàn 0, tô cả cột không còn ý nghĩa.
 */
export function lowQuartile(values) {
  const v = (values ?? []).filter((x) => x != null && !Number.isNaN(Number(x))).map(Number).sort((a, b) => a - b);
  if (!v.length) return null;
  const pos = (v.length - 1) * 0.25;
  const lo = Math.floor(pos);
  const q = v[lo] + (v[Math.min(lo + 1, v.length - 1)] - v[lo]) * (pos - lo);
  return v.filter((x) => x <= q).length > v.length / 2 ? null : q;
}
