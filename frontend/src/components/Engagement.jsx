/**
 * Hồ sơ tương tác môn (V019, phương án duyệt 09/12/2026) – thành phần dùng chung cho Tổng quan, trang Bộ môn, trang Môn.
 * Mọi số đọc từ /admin/engagement/*; nhãn Cao / Trung bình / Thấp do API tính so với TRUNG VỊ KHOA.
 * Không hiện tên giảng viên ở bất kỳ thành phần nào (tránh cảm giác xếp hạng giảng viên).
 */
import { Segmented, Tag, Tooltip } from "antd";
import { Scatter } from "react-chartjs-2";
import { Chart, ScatterController } from "chart.js";
import { useSearchParams } from "react-router-dom";
import { axis } from "../charts/setup.js";
import { CHROME, RISK, SERIES } from "../theme/tokens.js";
import { fmtDate, fmtDecimal, fmtInt, fmtPercent, fmtShortDate } from "../utils/format.js";
import "./Engagement.css";

Chart.register(ScatterController);

export const ENG_WINDOWS = [
  { value: 7, label: "7 ngày" }, { value: 14, label: "14 ngày" }, { value: 30, label: "30 ngày" },
  { value: 0, label: "Từ đầu kỳ" },
];
export const windowLabel = (w) => (w ? `${w} ngày` : "từ đầu kỳ");
export const windowPhrase = (w) => (w ? `${w} ngày gần nhất` : "từ đầu kỳ (nhật ký có từ 13/09/2026)");

/** Khoảng thời gian lưu trên URL (?win=), mặc định 14 ngày. */
export function useEngWindow() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("win");
  const win = ENG_WINDOWS.some((w) => String(w.value) === raw) ? Number(raw) : 14;
  const setWin = (w) => setParams((prev) => {
    const p = new URLSearchParams(prev);
    if (w === 14) p.delete("win"); else p.set("win", String(w));
    return p;
  }, { replace: true });
  return [win, setWin];
}

export function WindowPicker({ value, onChange }) {
  return (
    <span className="eng-window">
      <span className="eng-window-label">Khoảng thời gian:</span>
      <Segmented size="small" value={value} onChange={onChange} options={ENG_WINDOWS} aria-label="Khoảng thời gian tính tương tác" />
    </span>
  );
}

// Sáu chỉ số – nhóm A Vào môn, B Xem tài liệu, C Làm bài
export const ENG_METRICS = {
  reach: { code: "A1", short: "Độ phủ", label: "Độ phủ", unit: "%",
    desc: "% sinh viên có ít nhất một hoạt động trong môn (vào môn, nộp bài, làm bài kiểm tra) trong khoảng" },
  days: { code: "A2", short: "Ngày vào/tuần", label: "Độ đều đặn", unit: "ngày/tuần",
    desc: "Trung vị số ngày có vào môn mỗi tuần của sinh viên (tính cả người không vào: 0 ngày)" },
  material: { code: "B1", short: "Xem tài liệu", label: "Xem tài liệu", unit: "%",
    desc: "% sinh viên đã mở ít nhất một tài liệu (tệp, đường dẫn, trang, thư mục, bài giảng) trong khoảng" },
  coverage: { code: "B2", short: "Phủ nội dung", label: "Độ phủ nội dung", unit: "%",
    desc: "% tài liệu của môn được ít nhất một nửa lớp mở (cộng dồn tới cuối khoảng)" },
  ontime: { code: "C1", short: "Nộp đúng hạn", label: "Nộp đúng hạn", unit: "%",
    desc: "Số bài nộp trước hạn ÷ số bài phải nộp có hạn trong khoảng (mỗi sinh viên × mỗi bài)" },
  skip: { code: "C2", short: "Bỏ qua bài", label: "Bỏ qua bài tập", unit: "%", lowerBetter: true,
    desc: "% lượt (sinh viên, bài) mà sinh viên không mở bài và cũng không nộp – chỉ tính bài có hạn từ 13/09/2026" },
};
export const ENG_KEYS = Object.keys(ENG_METRICS);
const EMPTY_TEXT = {
  coverage: "Môn chưa có tài liệu", ontime: "Chưa có bài tới hạn trong khoảng", skip: "Chưa có bài tới hạn trong khoảng",
};

export function fmtMetric(key, value) {
  if (value == null) return "–";
  return ENG_METRICS[key].unit === "%" ? fmtPercent(value, 1) : fmtDecimal(value, 1);
}

const LEVEL_TEXT = { HIGH: "Cao", MID: "Trung bình", LOW: "Thấp" };
const TONE = { good: RISK.GREEN, neutral: RISK.YELLOW, bad: RISK.RED };

export function toneOf(m) {
  return m?.label ? TONE[m.label.tone] : null;
}

/** Mũi tên thay đổi so với khoảng liền trước (màu theo chiều tốt của chỉ số). */
export function DeltaArrow({ metricKey, delta, win, current }) {
  if (delta == null || !win) return null;
  const meta = ENG_METRICS[metricKey];
  const pct = meta.unit === "%";
  const flat = pct ? Math.abs(delta) < 0.5 : Math.abs(delta) < 0.05;
  const before = current != null ? Number(current) - Number(delta) : null;
  const fmtV = (x) => (pct ? fmtPercent(x) : `${fmtDecimal(x, 2)} ngày/tuần`);
  const change = pct ? `${fmtDecimal(Math.abs(delta), 1)}%` : `${fmtDecimal(Math.abs(delta), 2)} ngày/tuần`;
  const compare = before != null ? `${win} ngày trước đó ${fmtV(before)} → nay ${fmtV(Number(current))}` : `So với ${win} ngày trước đó`;
  if (flat) return <span className="eng-delta flat" title={`${compare}: gần như không đổi`}>=</span>;
  const better = meta.lowerBetter ? delta < 0 : delta > 0;
  const tip = `${compare} (${delta > 0 ? "tăng" : "giảm"} ${change}) → ${better ? "tốt lên" : "kém đi"}`
    + (meta.lowerBetter ? ". Chỉ số này càng thấp càng tốt." : ".");
  return (
    <span className={`eng-delta ${better ? "up" : "down"}`} title={tip}>
      {delta > 0 ? "▲" : "▼"}{fmtDecimal(Math.abs(delta), pct ? 0 : 1)}
    </span>
  );
}

function detailText(key, m) {
  const parts = [ENG_METRICS[key].desc + "."];
  if (m.num != null && m.den != null) {
    parts.push(key === "coverage" ? `${fmtInt(m.num)}/${fmtInt(m.den)} tài liệu.`
      : key === "ontime" ? `${fmtInt(m.num)}/${fmtInt(m.den)} lượt nộp đúng hạn${m.late ? `, ${fmtInt(m.late)} lượt nộp trễ` : ""}.`
        : key === "skip" ? `${fmtInt(m.num)}/${fmtInt(m.den)} lượt bỏ qua.` : `${fmtInt(m.num)}/${fmtInt(m.den)} sinh viên.`);
  }
  if (m.median != null) parts.push(`Trung vị khoa: ${fmtMetric(key, m.median)}${m.label ? ` → ${LEVEL_TEXT[m.label.level]}` : ""}.`);
  return parts.join(" ");
}

/** Ô của bảng hồ sơ: số + nền theo nhãn so với trung vị khoa + mũi tên thay đổi. */
export function MetricCell({ metricKey, m, win }) {
  if (!m || m.value == null) {
    return <Tooltip title={EMPTY_TEXT[metricKey] ?? "Chưa có dữ liệu"}><span className="eng-cell empty">–</span></Tooltip>;
  }
  const tone = toneOf(m);
  return (
    <Tooltip title={detailText(metricKey, m)}>
      <span className="eng-cell" style={tone ? { background: tone.tint, color: tone.ink } : undefined}>
        <span className="tabular">{fmtMetric(metricKey, m.value)}</span>
        <DeltaArrow metricKey={metricKey} delta={m.delta} win={win} />
      </span>
    </Tooltip>
  );
}

export function LevelTag({ m }) {
  if (!m?.label) return null;
  const tone = toneOf(m);
  return <span className="eng-level" style={{ background: tone.tint, color: tone.ink }}>{LEVEL_TEXT[m.label.level]}</span>;
}

/** Thẻ chỉ số (trang Môn): tên, số, nhãn so với trung vị khoa, thay đổi. */
export function MetricCard({ metricKey, m, win }) {
  const meta = ENG_METRICS[metricKey];
  return (
    <div className="eng-card">
      <div className="eng-card-head">
        <span className="eng-code">{meta.code}</span>
        <Tooltip title={meta.desc}><span className="has-tip">{meta.label}</span></Tooltip>
      </div>
      {m?.value == null ? <div className="eng-card-empty">{EMPTY_TEXT[metricKey] ?? "Chưa có dữ liệu"}</div> : (
        <>
          <div className="eng-card-value">
            <span className="tabular">{fmtMetric(metricKey, m.value)}</span>
            {meta.unit !== "%" && <span className="eng-unit"> {meta.unit}</span>}
            <DeltaArrow metricKey={metricKey} delta={m.delta} win={win} />
          </div>
          <div className="eng-card-foot">
            <LevelTag m={m} />
            <span className="muted">trung vị khoa {fmtMetric(metricKey, m.median)}</span>
          </div>
        </>
      )}
    </div>
  );
}

// Biểu đồ 4 ô: trục ngang A1 Độ phủ, trục dọc C1 Nộp đúng hạn, cắt tại trung vị khoa
export const QUADRANTS = {
  ACTIVE: { label: "Lớp tích cực", hint: "vào nhiều, nộp bài tốt", color: "#1E8A4C" },
  VISIT_NO_WORK: { label: "Vào nhưng ít làm bài", hint: "cần nhắc nộp bài", color: "#C27C0E" },
  WORK_NO_VISIT: { label: "Làm bài nhưng ít vào", hint: "ít dùng tài liệu, chỉ vào khi nộp", color: SERIES.blue },
  ATTENTION: { label: "Cần chú ý", hint: "ít vào, ít nộp", color: "#C0392B" },
};

export function QuadrantChart({ items, medians, onSelect }) {
  const pts = items.filter((c) => c.quadrant);
  const mx = medians?.reach;
  const my = medians?.ontime;
  const datasets = Object.entries(QUADRANTS).map(([key, q]) => ({
    label: q.label,
    data: pts.filter((c) => c.quadrant === key).map((c) => ({ x: c.metrics.reach.value, y: c.metrics.ontime.value, c })),
    backgroundColor: q.color, borderColor: q.color, pointRadius: 6, pointHoverRadius: 8,
    pointStyle: "circle", clip: 10,
  }));
  const corner = (xAdj, yAdj, key) => ({
    type: "label", xValue: xAdj, yValue: yAdj, content: [QUADRANTS[key].label], color: QUADRANTS[key].color,
    font: { size: 12, weight: "600" }, backgroundColor: "rgba(255,255,255,0.85)",
  });
  const options = {
    responsive: true, maintainAspectRatio: false,
    onClick: (_, els) => { if (els[0]) onSelect?.(datasets[els[0].datasetIndex].data[els[0].index].c); },
    onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
    scales: {
      x: axis({ min: 0, max: 100, title: { display: true, text: "Độ phủ – % sinh viên có vào môn", color: CHROME.secondary },
        ticks: { callback: (v) => `${v}%` } }),
      y: axis({ min: 0, max: 100, title: { display: true, text: "Nộp đúng hạn (%)", color: CHROME.secondary },
        ticks: { callback: (v) => `${v}%` } }),
    },
    plugins: {
      legend: { position: "bottom" },
      tooltip: { callbacks: {
        title: (ctx) => { const c = ctx[0].raw.c; return `${c.shortname} · ${c.fullname}`; },
        label: (ctx) => { const c = ctx.raw.c; return [`Độ phủ ${fmtPercent(c.metrics.reach.value)} · nộp đúng hạn ${fmtPercent(c.metrics.ontime.value)}`,
          `${fmtInt(c.enrolled)} sinh viên${c.small ? " (ít sinh viên, chỉ tham khảo)" : ""}`, "Nhấn để mở trang môn"]; },
      } },
      annotation: { annotations: {
        ...(mx != null ? { vx: { type: "line", xMin: mx, xMax: mx, borderColor: CHROME.axis, borderDash: [5, 4], borderWidth: 1,
          label: { display: true, content: `Trung vị ${fmtPercent(mx, 0)}`, position: "end", backgroundColor: "#fff", color: CHROME.muted, font: { size: 11 } } } } : {}),
        ...(my != null ? { hy: { type: "line", yMin: my, yMax: my, borderColor: CHROME.axis, borderDash: [5, 4], borderWidth: 1,
          label: { display: true, content: `Trung vị ${fmtPercent(my, 0)}`, position: "center", backgroundColor: "#fff", color: CHROME.muted, font: { size: 11 } } } } : {}),
        q1: corner(97, 4, "VISIT_NO_WORK"), q2: corner(97, 97, "ACTIVE"), q3: corner(3, 97, "WORK_NO_VISIT"), q4: corner(3, 4, "ATTENTION"),
      } },
    },
  };
  options.plugins.annotation.annotations.q1.position = { x: "end", y: "end" };
  options.plugins.annotation.annotations.q2.position = { x: "end", y: "start" };
  options.plugins.annotation.annotations.q3.position = { x: "start", y: "start" };
  options.plugins.annotation.annotations.q4.position = { x: "start", y: "end" };
  return <Scatter data={{ datasets }} options={options} role="img" aria-label="Biểu đồ 4 ô: độ phủ và nộp đúng hạn của các môn" />;
}

/** Phễu từng bài: được giao -> đã mở -> đã nộp -> đúng hạn (trang Môn). */
export function AssignmentFunnel({ items, asOf }) {
  if (!items?.length) return <div className="no-data">Môn chưa có bài tập / bài kiểm tra</div>;
  const now = asOf ? new Date(asOf) : null;
  const bar = (part, whole, color, title) => (
    <Tooltip title={title}>
      <span className="eng-fbar"><span style={{ width: `${whole ? (100 * part) / whole : 0}%`, background: color }} /></span>
    </Tooltip>
  );
  return (
    <div className="eng-funnel-wrap">
      <table className="eng-funnel">
        <thead><tr><th>Bài</th><th>Hạn</th><th className="num">Được giao</th><th>Đã mở xem</th><th>Đã nộp</th><th>Nộp đúng hạn</th></tr></thead>
        <tbody>
          {items.map((a) => {
            const notDue = a.duedate && now && new Date(a.duedate) > now;
            const pct = (x) => fmtPercent(a.assigned ? (100 * x) / a.assigned : null, 0);
            return (
              <tr key={a.assign_id}>
                <td className="name">{a.name}{a.kind === "quiz" && <Tag style={{ marginLeft: 6 }}>Kiểm tra</Tag>}</td>
                <td className="nowrap">{a.duedate ? fmtDate(a.duedate) : "Không đặt hạn"}{notDue && <Tag color="blue" style={{ marginLeft: 6 }}>Chưa tới hạn</Tag>}</td>
                <td className="num">{fmtInt(a.assigned)}</td>
                <td>{a.views_known
                  ? <span className="eng-fcell">{bar(a.opened, a.assigned, SERIES.blue, `${fmtInt(a.opened)}/${fmtInt(a.assigned)} sinh viên đã mở bài`)}<span className="tabular">{pct(a.opened)}</span></span>
                  : <Tooltip title="Hạn nộp trước ngày đầu của nhật ký (13/09/2026) nên không biết sinh viên đã mở bài hay chưa"><span className="muted">–</span></Tooltip>}</td>
                <td><span className="eng-fcell">{bar(a.submitted, a.assigned, SERIES.aqua, `${fmtInt(a.submitted)}/${fmtInt(a.assigned)} sinh viên đã nộp`)}<span className="tabular">{pct(a.submitted)}</span></span></td>
                <td>{notDue ? <span className="muted">–</span>
                  : <span className="eng-fcell">{bar(a.ontime, a.assigned, RISK.GREEN.color, `${fmtInt(a.ontime)}/${fmtInt(a.assigned)} sinh viên nộp trước hạn`)}<span className="tabular">{pct(a.ontime)}</span></span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const BLUES = ["#eef4fc", "#d4e4f7", "#a9c8ee", "#6fa3e0", "#3a7bd0", "#1f5aa8"];

/** Dải nhiệt theo tuần: % sinh viên có hoạt động mỗi tuần (trang Môn). */
export function WeeklyStrip({ weeks }) {
  if (!weeks?.length) return <div className="no-data">Chưa có dữ liệu</div>;
  return (
    <div className="eng-weeks" role="list" aria-label="Tỷ lệ sinh viên hoạt động theo tuần">
      {weeks.map((w) => {
        const rate = w.enrolled ? (100 * w.active) / w.enrolled : 0;
        const bg = BLUES[Math.min(BLUES.length - 1, Math.floor(rate / 20))];
        const dark = rate >= 60;
        return (
          <Tooltip key={w.week_start} title={`Tuần từ ${fmtDate(w.week_start)}: ${fmtInt(w.active)}/${fmtInt(w.enrolled)} sinh viên có hoạt động${w.days_in_week < 7 ? ` (tuần mới có ${w.days_in_week} ngày dữ liệu)` : ""}`}>
            <div className="eng-week" role="listitem" style={{ background: bg, color: dark ? "#fff" : CHROME.ink }}>
              <span className="eng-week-rate tabular">{fmtPercent(rate, 0)}</span>
              <span className="eng-week-date">{fmtShortDate(w.week_start)}{w.days_in_week < 7 ? "*" : ""}</span>
            </div>
          </Tooltip>
        );
      })}
    </div>
  );
}
