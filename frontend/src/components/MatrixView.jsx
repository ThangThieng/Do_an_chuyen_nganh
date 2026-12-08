/**
 * Ma trận SV × (tuần | bài) có chế độ rút gọn (đề xuất mục 2.3, M1, M2; kế hoạch D9).
 *  - Mặc định chỉ hiện em mức Nguy cơ cao và Cần lưu ý; nút "Hiện cả lớp (n em)".
 *  - Cột tên dính khi cuộn ngang; nhấn hàng -> onPick(user_id) (mở cửa sổ chi tiết).
 *  - Màn hình dưới 768 px: chuyển sang danh sách (listText(row) = các ô bất thường bằng chữ).
 *
 * rows: [{user_id, name, level, cells: [...]}]; columns: [{key, label, title?}];
 * renderCell(cell, row, colIndex) -> {text, fill, ink, title}; footer: mảng chuỗi theo cột (dòng tổng) hoặc null.
 */
import { Button, Empty, Grid } from "antd";
import { useMemo, useState } from "react";
import { RiskBadge } from "./common.jsx";
import { useSelectedStudent } from "../utils/selectedStudent.jsx";

export const DEFAULT_LEVELS = ["RED", "YELLOW"];
const RANK = { RED: 0, YELLOW: 1, GREEN: 2 };

export function visibleRows(rows, showAll, levels = DEFAULT_LEVELS) {
  const sorted = [...(rows ?? [])].sort((a, b) => (RANK[a.level] - RANK[b.level]) || String(a.name).localeCompare(String(b.name), "vi"));
  return showAll ? sorted : sorted.filter((r) => levels.includes(r.level));
}

export default function MatrixView({ rows, columns, renderCell, footer, footerLabel = "Tổng", onPick, listText,
  ariaLabel, emptyText = "Không có em nào ở mức Nguy cơ cao hoặc Cần lưu ý." }) {
  const screens = Grid.useBreakpoint();
  const [showAll, setShowAll] = useState(false);
  const { selected, select } = useSelectedStudent();
  const shown = useMemo(() => visibleRows(rows, showAll), [rows, showAll]);
  const hidden = (rows?.length ?? 0) - shown.length;
  const pick = (id) => { select(id); onPick?.(id); };

  const toggle = (rows?.length ?? 0) > 0 && (
    <Button size="small" onClick={() => setShowAll((v) => !v)} style={{ marginBottom: 8 }}>
      {showAll ? "Chỉ em Nguy cơ cao và Cần lưu ý" : `Hiện cả lớp (${rows.length} em)`}
    </Button>
  );

  if (screens.md === false) {
    return (
      <div data-role="matrix-list">
        {toggle}
        {!shown.length ? <Empty description={emptyText} /> : (
          <ul className="matrix-list">
            {shown.map((r) => (
              <li key={r.user_id} aria-current={selected === r.user_id ? "true" : undefined}>
                <button type="button" onClick={() => pick(r.user_id)}>
                  <RiskBadge level={r.level} compact /> <b>{r.name}</b>
                  <div className="muted">{listText(r) || "Không có ô bất thường"}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div data-role="matrix">
      {toggle}
      {!showAll && hidden > 0 && <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>Đang ẩn {hidden} em An toàn</span>}
      {!shown.length ? <Empty description={emptyText} /> : (
        <div className="matrix-scroll">
          <table className="matrix" aria-label={ariaLabel}>
            <thead>
              <tr>
                <th scope="col" className="matrix-name">Sinh viên</th>
                {columns.map((c) => <th scope="col" key={c.key} title={c.title ?? c.label} className={c.className}><span>{c.label}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.user_id} onClick={() => pick(r.user_id)} className={selected === r.user_id ? "is-selected" : undefined}
                  aria-current={selected === r.user_id ? "true" : undefined}>
                  <th scope="row" className="matrix-name">
                    <button type="button" className="matrix-name-btn" onClick={(e) => { e.stopPropagation(); pick(r.user_id); }}>
                      <RiskBadge level={r.level} compact /> {r.name}
                    </button>
                  </th>
                  {r.cells.map((cell, i) => {
                    const v = renderCell(cell, r, i);
                    return <td key={columns[i]?.key ?? i} style={{ background: v.fill, color: v.ink }} title={v.title}>{v.text}</td>;
                  })}
                </tr>
              ))}
            </tbody>
            {footer && (
              <tfoot>
                <tr>
                  <th scope="row" className="matrix-name">{footerLabel}</th>
                  {footer.map((f, i) => <td key={columns[i]?.key ?? i}>{f}</td>)}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
