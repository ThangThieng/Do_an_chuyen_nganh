/**
 * Khối trang Tiến độ lớp dùng bảng ma trận (đề xuất 3.8 khối 2 và 3; kế hoạch E6.02 M2, E6.03 M1 + R6):
 *  AssignmentMatrixBlock "Bài nào cả lớp đang bỏ, em nào hay thiếu?"  – SV × bài tập, ô có ký hiệu ✓ ! ✗ –
 *  ActivityMatrixBlock   "Em nào không hoạt động từ tuần nào?"         – SV × tuần, tô theo số lượt (ACTIVITY_BINS)
 * Mặc định chỉ hiện em Nguy cơ cao + Cần lưu ý (MatrixView). Nhấn hàng -> cửa sổ chi tiết sinh viên.
 */
import { useClassView } from "../api/hooks.js";
import { ACTIVITY_LEGEND, activityCell, assignmentCell, inactiveRows, lastWeekIndex } from "../charts/classViews.js";
import { ASSIGNMENT_STATUS } from "../theme/tokens.js";
import { inactiveSince, matrixMissing } from "../utils/conclusions.js";
import { fmtDate, fmtDateTime, fmtShortDate } from "../utils/format.js";
import MatrixView from "./MatrixView.jsx";
import { QuestionBlock } from "./common.jsx";

function Legend({ items }) {
  return (
    <div className="matrix-legend" aria-label="Chú thích">
      {items.map((it) => (
        <span key={it.label}>
          <i style={{ background: it.fill, color: it.ink }}>{it.symbol ?? ""}</i>{it.label}
        </span>
      ))}
    </div>
  );
}

export function AssignmentMatrixBlock({ courseId, admin = false, onPick }) {
  const q = useClassView("assignment-matrix", courseId, admin);
  const d = q.data;
  const cols = d?.columns ?? [];
  const columns = cols.map((c, i) => ({
    key: c.assign_id, label: c.name, className: "matrix-rot",
    title: `${i + 1}. ${c.name}${c.kind === "quiz" ? " (trắc nghiệm)" : ""} – hạn ${c.duedate ? fmtDateTime(c.duedate) : "không có"}`,
  }));
  const footer = cols.map((c) => (c.due_total ? `${c.missing}/${c.due_total}` : "–"));
  const listText = (r) => {
    const by = (st) => r.cells.map((s, i) => (s === st ? cols[i].name : null)).filter(Boolean);
    const miss = by("missing");
    const late = by("late");
    return [miss.length && `Thiếu: ${miss.join(", ")}`, late.length && `Trễ: ${late.join(", ")}`].filter(Boolean).join(" · ");
  };
  return (
    <QuestionBlock question="Bài nào cả lớp đang bỏ, em nào hay thiếu?" bare testId="khoi-sv-bai"
      loading={q.isLoading} error={q.error} conclusion={d ? matrixMissing(cols) : null}
      empty={d && !cols.length ? "Môn chưa có bài tập hoặc bài kiểm tra có hạn nộp." : undefined}
      note="Cột xếp theo hạn nộp; dòng cuối: số em thiếu / số em đã tới hạn của bài. Ô trắng: bài không giao cho em (giới hạn theo nhóm).">
      {d && (
        <>
          <Legend items={Object.values(ASSIGNMENT_STATUS).map((s) => ({ ...s, label: s.label }))} />
          <MatrixView rows={d.rows} columns={columns} ariaLabel="Bảng sinh viên × bài tập" onPick={onPick}
            renderCell={(cell, row, i) => assignmentCell(cell, row.name, cols[i])}
            footer={footer} footerLabel="Thiếu / đã tới hạn" listText={listText} />
        </>
      )}
    </QuestionBlock>
  );
}

export function ActivityMatrixBlock({ courseId, admin = false, onPick }) {
  const q = useClassView("activity-matrix", courseId, admin);
  const d = q.data;
  const last = d ? lastWeekIndex(d) : -1;
  // Bỏ các tuần đầu chưa có nhật ký (cả lớp xám) – giữ 1 tuần xám để thấy ranh giới; bỏ tuần sau mốc.
  const firstLog = d ? d.weeks.findIndex((w) => !w.no_log) : 0;
  const from = Math.max(0, firstLog - 1);
  const weeks = d ? d.weeks.slice(from, last + 1) : [];
  const rows = d ? d.rows.map((r) => ({ ...r, cells: r.cells.slice(from, last + 1) })) : [];
  const columns = weeks.map((w) => ({
    key: w.week, label: `T${w.week}`,
    title: `Tuần ${w.week}${w.start ? ` (${fmtDate(w.start)} – ${fmtDate(w.end)})` : ""}${w.no_log ? ": chưa có nhật ký" : w.partial_log ? ": nhật ký chưa đủ tuần" : ""}`,
  }));
  const footer = weeks.map((w) => (w.no_log ? "" : String(w.active)));
  const listText = (r) => {
    const zero = r.cells.map((c, i) => (c === 0 && !weeks[i].no_log && !weeks[i].partial_log ? `T${weeks[i].week}` : null)).filter(Boolean);
    return zero.length ? `0 lượt ở tuần ${zero.join(", ")}` : "";
  };
  const partial = weeks.some((w) => w.partial_log);
  return (
    <QuestionBlock question="Em nào không hoạt động từ tuần nào?" bare testId="khoi-sv-tuan"
      loading={q.isLoading} error={q.error} conclusion={d ? inactiveSince(inactiveRows({ weeks, rows })) : null}
      empty={d && !rows.length ? "Chưa có dữ liệu hoạt động theo tuần." : undefined}
      note={`Ô = lượt xem + thao tác của em trong tuần học. Dòng cuối: số em có hoạt động.${d?.log_start ? ` Nhật ký bắt đầu ${fmtShortDate(d.log_start)}` : ""}${partial ? "; tuần chứa ngày đó chỉ có nhật ký một phần (ô có dấu ·), không dùng để kết luận" : ""}.`}>
      {d && (
        <>
          <Legend items={ACTIVITY_LEGEND} />
          <MatrixView rows={rows} columns={columns} ariaLabel="Bảng màu sinh viên × tuần" onPick={onPick}
            renderCell={(cell, row, i) => activityCell(cell, weeks[i], row.name)}
            footer={footer} footerLabel="Số em có hoạt động" listText={listText} />
        </>
      )}
    </QuestionBlock>
  );
}
