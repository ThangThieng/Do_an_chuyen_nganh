/**
 * M5 – Dòng thời gian bài tập của một em (đề xuất 4.3; kế hoạch E6.01, thay danh sách chip – R7).
 * Mỗi bài một hàng xếp theo hạn; "◆" tại hạn, "●" tại lúc nộp; màu theo ASSIGNMENT_STATUS và luôn có chữ trạng thái.
 * Dưới 768 px: danh sách "Tên – hạn – nộp lúc / Chưa nộp".
 */
import { Grid } from "antd";
import { ASSIGNMENT_STATUS } from "../theme/tokens.js";
import { fmtDateTime, fmtShortDate } from "../utils/format.js";
import { timelineRows } from "./classViews.js";

function statusText(r) {
  if (r.status === "late") return `Trễ ${r.lateDays ?? ""} ngày`.replace("  ", " ");
  if (r.status === "submitted") return "Đúng hạn";
  return r.status === "missing" ? "Chưa nộp" : "Chưa tới hạn";
}

function rowName(r) {
  return `${r.name}${r.kind === "quiz" ? " (trắc nghiệm)" : ""}`;
}

export default function AssignmentTimeline({ details, start, end }) {
  const screens = Grid.useBreakpoint();
  const t = timelineRows(details, start, end);
  if (!t.rows.length) return <span className="muted">Môn chưa có bài tập</span>;

  if (screens.md === false) {
    return (
      <ul className="timeline-list" data-role="timeline-list">
        {t.rows.map((r) => {
          const s = ASSIGNMENT_STATUS[r.status];
          return (
            <li key={r.key}>
              <span className="timeline-symbol" style={{ background: s.fill, color: s.ink }} aria-hidden>{s.symbol}</span>
              <b>{rowName(r)}</b>
              <div className="muted">
                Hạn {fmtDateTime(r.duedate)} · {r.submitted_at ? `nộp ${fmtDateTime(r.submitted_at)}` : statusText(r)}
                {r.status === "late" && ` (${statusText(r).toLowerCase()})`}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="timeline" data-role="timeline" role="table" aria-label="Dòng thời gian bài tập">
      <div className="timeline-row timeline-head" role="row">
        <span role="columnheader">Bài</span>
        <span role="columnheader" className="timeline-axis">
          <span>{t.from ? fmtShortDate(t.from) : ""}</span>
          <span className="muted">◆ hạn nộp · ● lúc nộp</span>
          <span>{t.to ? fmtShortDate(t.to) : ""}</span>
        </span>
        <span role="columnheader">Trạng thái</span>
      </div>
      {t.rows.map((r) => {
        const s = ASSIGNMENT_STATUS[r.status];
        const title = `Hạn ${fmtDateTime(r.duedate)}${r.submitted_at ? ` · nộp ${fmtDateTime(r.submitted_at)}` : ""}`;
        const a = r.posSubmit != null && r.posDue != null ? Math.min(r.posDue, r.posSubmit) : null;
        const b = r.posSubmit != null && r.posDue != null ? Math.max(r.posDue, r.posSubmit) : null;
        return (
          <div className="timeline-row" role="row" key={r.key} data-status={r.status}>
            <span role="cell" className="timeline-name" title={rowName(r)}>{rowName(r)}</span>
            <span role="cell" className="timeline-track" title={title}>
              {a != null && <span className="timeline-gap" style={{ left: `${a}%`, width: `${b - a}%`, background: s.ink }} />}
              {r.posDue != null && <span className="timeline-due" style={{ left: `${r.posDue}%`, color: s.ink }} aria-hidden>◆</span>}
              {r.posSubmit != null && <span className="timeline-dot" style={{ left: `${r.posSubmit}%`, background: s.ink }} aria-hidden />}
            </span>
            <span role="cell" className="timeline-status" style={{ background: s.fill, color: s.ink }}>
              {s.symbol} {statusText(r)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
