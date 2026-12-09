/**
 * Bảng cảnh báo sinh viên – dùng chung cho trang Cảnh báo (giảng viên) và trang Môn học (quản trị, chỉ đọc).
 * Giữ nguyên lọc/sắp xếp/phân trang v1.1; v1.2 thêm cột điểm từng tiêu chí C1/C2/C3 và chú giải công thức ở tiêu đề
 * cột "Điểm" (góp ý 4), bỏ icon trang trí.
 */
import { Input, Select, Space, Table, Tag, Tooltip } from "antd";
import { CRITERIA, RISK, RISK_LEVELS } from "../theme/tokens.js";
import { fewAttendanceDays, fmtDaysSince, fmtInt, fmtPercent, isGradebookAttendance } from "../utils/format.js";
import { shortReason } from "../utils/riskReason.js";
import { Rate, RiskBadge, pageRange } from "./common.jsx";

const SORT_FIELDS = {
  risk_score: "risk_score", student_code: "student_code", student_name: "student_name", absence_rate: "absence_rate",
  days_since_last_access: "days_since_last_access", assignments: "missing_assignments",
};

/** Câu giải thích cột "Điểm rủi ro" theo luật v2: điểm chỉ xếp thứ tự TRONG cùng mức, không quyết định mức. */
export function formulaText(rule) {
  const b = rule?.scoring?.bands ?? { RED: { low: 70, high: 100 }, YELLOW: { low: 30, high: 69 }, GREEN: { low: 0, high: 29 } };
  const w = rule?.weights;
  const p = (x) => `${Math.round(x * 100)}%`;
  const weights = w ? ` (trọng số C1 ${p(w.attendance)}, C2 ${p(w.inactivity)}, C3 ${p(w.assignment)})` : "";
  return `Điểm ưu tiên trong cùng mức: Nguy cơ cao ${b.RED.low}–${b.RED.high}, Cần lưu ý ${b.YELLOW.low}–${b.YELLOW.high}, `
    + `An toàn ${b.GREEN.low}–${b.GREEN.high}; Chưa đủ dữ liệu không có điểm. Vị trí trong dải theo mức độ vắng, `
    + `không hoạt động, thiếu bài${weights}. Ngoặc: điểm từng tiêu chí 0/1/2, “–” = không áp dụng`;
}

/** Cột gọn theo hình tham chiếu trang Môn học của quản trị viên (variant="admin"); cùng dữ liệu, cùng cách sắp xếp. */
function adminColumns(rule, sortOrder) {
  const chips = (r) => [["C1", r.score_attendance], ["C2", r.score_inactivity], ["C3", r.score_assignment]]
    .filter(([, v]) => v > 0);
  return [
    { title: "Mức", dataIndex: "risk_level", render: (v) => <RiskBadge level={v} />, width: 130 },
    { title: "Sinh viên", key: "student_name", dataIndex: "student_name", sorter: true, sortOrder: sortOrder("student_name"),
      render: (v, r) => <div><div style={{ fontWeight: 500 }}>{v}</div><div className="muted" style={{ fontSize: 12 }}>{r.student_code || "chưa rõ MSSV"}</div></div> },
    { title: "Vắng", key: "absence_rate", sorter: true, sortOrder: sortOrder("absence_rate"),
      render: (_, r) => (r.total_sessions
        ? (isGradebookAttendance(r) ? <span className="tabular">{fmtPercent(r.absence_rate, 0)} <span className="muted">(sổ điểm)</span></span>
          : <span className="tabular">{fmtInt(r.absent_sessions)}/{fmtInt(r.total_sessions)} buổi ({fmtPercent(r.absence_rate, 0)})</span>)
        : fewAttendanceDays(r) ? <span className="muted" title="Môn điểm danh dưới 3 buổi: chưa tính chuyên cần">Mới điểm danh {r.attendance_days} buổi</span>
          : <Rate value={null} />) },
    { title: "Hoạt động cuối", key: "days_since_last_access", dataIndex: "days_since_last_access", sorter: true,
      sortOrder: sortOrder("days_since_last_access"), render: fmtDaysSince },
    { title: "Bài tập", key: "assignments", sorter: true, sortOrder: sortOrder("assignments"),
      render: (_, r) => (r.total_assignments ? <span className="tabular">{r.submitted_assignments}/{r.total_assignments} nộp</span> : <span className="muted">chưa tới hạn</span>) },
    { title: <Tooltip title={formulaText(rule)}><span className="has-tip">Điểm</span></Tooltip>,
      key: "risk_score", dataIndex: "risk_score", sorter: true, sortOrder: sortOrder("risk_score"),
      render: (v) => (v == null ? <span className="muted">–</span> : <span className="tabular">{v} / 100</span>) },
    { title: <Tooltip title="Điểm từng tiêu chí (0/1/2): C1 vắng học · C2 không tương tác · C3 thiếu bài tập; chỉ hiện tiêu chí trên 0"><span className="has-tip">Tiêu chí</span></Tooltip>,
      key: "scores", render: (_, r) => (chips(r).length ? (
        <span className="score-chips">{chips(r).map(([k, v]) => <span key={k} className={`score-chip s${v}`}>{k}:{v}</span>)}</span>
      ) : <span className="muted">–</span>) },
    { title: "Lý do cảnh báo", dataIndex: "risk_reasons", width: 340,
      render: (reasons, r) => (reasons.length
        ? <Space size={[4, 4]} wrap>{reasons.map((x, i) => (
          <Tag key={x} style={{ marginInlineEnd: 0, ...(i === 0 && RISK[r.risk_level] && r.risk_level !== "GREEN"
            ? { background: RISK[r.risk_level].tint, color: RISK[r.risk_level].ink, borderColor: `${RISK[r.risk_level].color}66` } : {}) }}>{x}</Tag>
        ))}</Space>
        : <span className="muted">–</span>) },
  ];
}

const CRIT_SHORT = [["C1", "score_attendance"], ["C2", "score_inactivity"], ["C3", "score_assignment"]];

/** Cột trang Cảnh báo của giảng viên theo hình tham chiếu (12/2026). Mọi ô lấy từ fact_student_risk_summary. */
function teacherColumns(rule, sortOrder) {
  return [
    { title: "Mức", dataIndex: "risk_level", render: (v) => <RiskBadge level={v} />, width: 130 },
    { title: "Sinh viên", key: "student_name", dataIndex: "student_name", sorter: true, sortOrder: sortOrder("student_name"),
      render: (v, r) => <span className="sv-cell"><span className="sv-name">{v}</span> <span className="sv-code">{r.student_code || "chưa rõ MSSV"}</span></span> },
    { title: <Tooltip title="Tỷ lệ vắng và điểm tiêu chí C1 (0/1/2)"><span className="has-tip">Vắng</span></Tooltip>,
      key: "absence_rate", sorter: true, sortOrder: sortOrder("absence_rate"),
      render: (_, r) => (r.total_sessions
        ? <Tooltip title={isGradebookAttendance(r) ? `Theo điểm chuyên cần trong sổ điểm: chuyên cần ${r.total_sessions - r.absent_sessions}%`
          : `Vắng ${r.absent_sessions}/${r.total_sessions} buổi`}>
          <span className="tabular">{fmtPercent(r.absence_rate, 0)} <span className="muted">({r.score_attendance == null ? "không áp dụng" : `${r.score_attendance} điểm`})</span></span>
        </Tooltip>
        : fewAttendanceDays(r) ? <span className="muted" title="Môn điểm danh dưới 3 buổi: chưa tính chuyên cần">Mới điểm danh {r.attendance_days} buổi</span>
          : <span className="muted">Chưa có dữ liệu</span>) },
    { title: "Hoạt động cuối", key: "days_since_last_access", dataIndex: "days_since_last_access", sorter: true,
      sortOrder: sortOrder("days_since_last_access"), render: fmtDaysSince },
    { title: "Bài tập (đã nộp)", key: "assignments", sorter: true, sortOrder: sortOrder("assignments"),
      render: (_, r) => (r.total_assignments ? (
        <Tooltip title={`Đã nộp ${r.submitted_assignments}/${r.total_assignments} bài đã tới hạn`}>
          <span className="assign-cell">
            <span className="tabular">{r.submitted_assignments}/{r.total_assignments}</span>
            <span className="assign-bar"><span style={{ width: `${(100 * r.submitted_assignments) / r.total_assignments}%` }} /></span>
          </span>
        </Tooltip>) : <span className="muted">chưa tới hạn</span>) },
    { title: <Tooltip title={formulaText(rule)}><span className="has-tip">Điểm rủi ro</span></Tooltip>,
      key: "risk_score", dataIndex: "risk_score", sorter: true, sortOrder: sortOrder("risk_score"),
      render: (v, r) => (
        <span className="tabular">{v ?? "–"} <span className="muted">({CRIT_SHORT.map(([k, f], i) => (
          <span key={k}>{i ? " " : ""}{k}:{r[f] == null ? "–" : r[f]}</span>))})</span></span>) },
    { title: "Lý do cảnh báo", dataIndex: "risk_reasons",
      render: (reasons) => (reasons.length
        ? <Space size={[4, 4]} wrap>{reasons.map((x) => (
          <Tooltip key={x} title={x}><Tag style={{ marginInlineEnd: 0 }}>{shortReason(x)}</Tag></Tooltip>))}</Space>
        : <span className="muted">–</span>) },
  ];
}

export default function RiskStudentTable({ state, setState, data, loading, onOpen, rule, toolbarExtra, variant }) {
  const { levels, criterion, sort, page } = state;
  const resetPage = { page: { ...page, current: 1 } };
  const sortOrder = (key) => (sort.key === key ? (sort.order === "asc" ? "ascend" : "descend") : null);
  const columns = variant === "admin" ? adminColumns(rule, sortOrder) : teacherColumns(rule, sortOrder);
  return (
    <>
      <div className="risk-toolbar">
        <Input.Search allowClear placeholder="Tìm MSSV / Họ tên..." style={{ width: 240 }}
          onSearch={(v) => setState({ search: v.trim(), ...resetPage })} />
        <Select mode="multiple" allowClear placeholder="Mức (Tất cả)" style={{ minWidth: variant === "admin" ? 250 : 150 }} value={levels} aria-label="Lọc mức rủi ro"
          onChange={(v) => setState({ levels: v, ...resetPage })} maxTagCount="responsive"
          options={RISK_LEVELS.map((l) => ({ value: l, label: RISK[l].label }))} />
        <Select allowClear placeholder="Tiêu chí (Tất cả)" style={{ width: 170 }} value={criterion} aria-label="Lọc tiêu chí"
          onChange={(v) => setState({ criterion: v, ...resetPage })}
          options={Object.entries(CRITERIA).map(([value, label]) => ({ value, label }))} />
        {toolbarExtra && <span className="risk-toolbar-end">{toolbarExtra}</span>}
      </div>
      <Table
        rowKey="user_id" size="middle" columns={columns} dataSource={data?.items ?? []}
        loading={loading} scroll={{ x: "max-content" }} rowClassName={() => "clickable-row"}
        onRow={(r) => ({ onClick: () => onOpen(r.user_id), style: { cursor: "pointer" } })}
        pagination={{ ...page, total: data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200], showTotal: pageRange("sinh viên") }}
        onChange={(pagination, _, sorter) => setState({
          page: { current: pagination.current, pageSize: pagination.pageSize },
          sort: sorter.order ? { key: sorter.columnKey, order: sorter.order === "ascend" ? "asc" : "desc" } : { key: null, order: "desc" },
        })}
      />
    </>
  );
}

export function studentParams(state) {
  return {
    risk_level: state.levels, criterion: state.criterion, search: state.search || undefined,
    sort: state.sort.key ? SORT_FIELDS[state.sort.key] : "risk", order: state.sort.order,
    page: state.page.current, page_size: state.page.pageSize,
  };
}

export const INITIAL_TABLE_STATE = { levels: [], criterion: undefined, search: "", sort: { key: null, order: "desc" },
  page: { current: 1, pageSize: 50 } };

