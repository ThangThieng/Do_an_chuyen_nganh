/**
 * Bảng cảnh báo sinh viên – dùng chung cho trang Cảnh báo (giảng viên) và trang Môn học (quản trị, chỉ đọc).
 * Đề xuất 2.2, H5, H7, H8 (kế hoạch E4.05, E4.07, E4.08):
 *  - cột đầu là thứ cần quyết định: Mức (kèm "Đỏ vì: …") → Họ tên → Lý do → Hoạt động cuối → Bài đã nộp / đã tới hạn
 *    → Vắng (chỉ khi môn có chuyên cần) → MSSV; cột Điểm, Điểm tiêu chí là cột phụ ("Thêm cột");
 *  - mặc định xếp theo cột nhìn thấy được (sort=visible) và luôn có dòng "Xếp theo: …".
 */
import { Input, Select, Space, Table, Tag, Tooltip } from "antd";
import { CRITERIA, RISK, RISK_LEVELS } from "../theme/tokens.js";
import { absenceCountText, fewAttendanceDays, fmtDaysSince, fmtInt, fmtPercent } from "../utils/format.js";
import { redCauseText } from "../utils/redCause.js";
import { useSelectedStudent } from "../utils/selectedStudent.jsx";
import { Rate, RiskBadge } from "./common.jsx";
import SortLine from "./SortLine.jsx";
import { useVisibleColumns } from "./table/ColumnPicker.jsx";
import HeaderHelp from "./table/HeaderHelp.jsx";

const SORT_FIELDS = {
  risk_score: "risk_score", student_code: "student_code", student_name: "student_name", absence_rate: "absence_rate",
  days_since_last_access: "days_since_last_access", assignments: "missing_assignments",
};

function ScoreChips({ r }) {
  const items = [["C1", r.score_attendance, "Vắng học"], ["C2", r.score_inactivity, "Không tương tác"],
    ["C3", r.score_assignment, "Thiếu bài tập"]];
  return (
    <span className="score-chips">
      {items.map(([k, v, name]) => (
        <Tooltip key={k} title={`${name}: ${v}/2 điểm`}>
          <span className={`score-chip s${v}`}>{k} {v}</span>
        </Tooltip>
      ))}
    </span>
  );
}

export function formulaText(rule) {
  if (!rule) return "Điểm = 100 × (wC1·C1 + wC2·C2 + wC3·C3) ÷ 2; mỗi tiêu chí 0/1/2 điểm";
  const w = rule.weights;
  const p = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
  return `Điểm = 100 × (${p(w.attendance)}·C1 + ${p(w.inactivity)}·C2 + ${p(w.assignment)}·C3) ÷ 2; mỗi tiêu chí 0/1/2 điểm`;
}

const SORT_LABELS = { student_code: "MSSV", student_name: "Họ tên", absence_rate: "Vắng",
  days_since_last_access: "Hoạt động cuối", assignments: "Bài chưa nộp", risk_score: "Điểm" };

export const LOG_SCOPE_NOTE = "Nhật ký chỉ ghi hoạt động trong môn học; sinh viên học ngoài Moodle có thể bị tính là không vào môn. "
  + "Bài đã nộp và bài kiểm tra đã làm vẫn được tính là có hoạt động.";

export default function RiskStudentTable({ state, setState, data, loading, onOpen, rule, criteria, toolbarExtra, comboLabelText }) {
  const { levels, criterion, sort, page, combo } = state;
  const { selected, select } = useSelectedStudent();
  const resetPage = { page: { ...page, current: 1 } };
  const sortOrder = (key) => (sort.key === key ? (sort.order === "asc" ? "ascend" : "descend") : null);
  const attendanceApplies = criteria ? criteria.attendance?.applicable : true;
  const columns = [
    {
      title: "Mức", dataIndex: "risk_level", width: 150,
      render: (v, r) => {
        const cause = redCauseText(r, rule);
        return <div><RiskBadge level={v} />{cause && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{cause}</div>}</div>;
      },
    },
    { title: "Họ tên", key: "student_name", dataIndex: "student_name", sorter: true, sortOrder: sortOrder("student_name") },
    {
      title: "Lý do", dataIndex: "risk_reasons", width: 300,
      render: (reasons) => (reasons.length
        ? <Space size={[4, 4]} wrap>{reasons.map((x) => <Tag key={x} style={{ marginInlineEnd: 0 }}>{x}</Tag>)}</Space>
        : <span className="muted">–</span>),
    },
    {
      title: <HeaderHelp label="Hoạt động cuối" help="Lần muộn nhất trong nhật ký, nộp bài hoặc làm bài kiểm tra" />,
      key: "days_since_last_access", dataIndex: "days_since_last_access", sorter: true,
      sortOrder: sortOrder("days_since_last_access"), render: fmtDaysSince,
    },
    {
      title: "Bài đã nộp / đã tới hạn", key: "assignments", sorter: true, sortOrder: sortOrder("assignments"), align: "right",
      render: (_, r) => (r.total_assignments ? <span className="tabular">{r.submitted_assignments}/{r.total_assignments}</span> : <span className="muted">chưa có bài tới hạn</span>),
    },
    {
      title: "Vắng", key: "absence_rate", sorter: true, sortOrder: sortOrder("absence_rate"), align: "right",
      applies: attendanceApplies,
      render: (_, r) => (r.total_sessions ? <span className="tabular">{fmtPercent(r.absence_rate, 0)} <span className="muted">({absenceCountText(r)})</span></span>
        : fewAttendanceDays(r) ? <span className="muted" title="Môn điểm danh dưới 3 buổi: chưa tính chuyên cần">Mới điểm danh {r.attendance_days} buổi</span>
          : <Rate value={null} />),
    },
    { title: "MSSV", key: "student_code", dataIndex: "student_code", sorter: true, sortOrder: sortOrder("student_code") },
    {
      title: <HeaderHelp label="Điểm" help={formulaText(rule)} />, optional: true, pickLabel: "Điểm rủi ro (0–100)",
      key: "risk_score", dataIndex: "risk_score", sorter: true, sortOrder: sortOrder("risk_score"), align: "right",
    },
    { title: "Điểm tiêu chí", key: "scores", optional: true, pickLabel: "Điểm tiêu chí C1 / C2 / C3", render: (_, r) => <ScoreChips r={r} /> },
  ];
  const { visible, picker } = useVisibleColumns("bang-canh-bao", columns);
  const criteriaOptions = Object.entries(CRITERIA).filter(([k]) => k !== "attendance" || attendanceApplies)
    .map(([value, label]) => ({ value, label }));
  return (
    <>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input.Search allowClear placeholder="Tìm MSSV / tên" style={{ width: 220 }}
          onSearch={(v) => setState({ search: v.trim(), ...resetPage })} />
        <Select mode="multiple" allowClear placeholder="Mức" style={{ minWidth: 150 }} value={levels} aria-label="Lọc mức rủi ro"
          onChange={(v) => setState({ levels: v, ...resetPage })} maxTagCount="responsive"
          options={RISK_LEVELS.map((l) => ({ value: l, label: RISK[l].label }))} />
        <Select allowClear placeholder="Tiêu chí" style={{ width: 160 }} value={criterion} aria-label="Lọc tiêu chí"
          onChange={(v) => setState({ criterion: v, ...resetPage })} options={criteriaOptions} />
        {combo && (
          <Tag closable color="blue" onClose={() => setState({ combo: null, ...resetPage })} data-role="combo-filter">
            Lý do: {comboLabelText ?? combo}
          </Tag>
        )}
        {picker}
        {toolbarExtra}
      </Space>
      <SortLine sortKey={sort.key ?? "visible"} label={SORT_LABELS[sort.key]} order={sort.order}
        onReset={() => setState({ sort: { key: null, order: "desc" }, ...resetPage })} />
      <Table
        rowKey="user_id" size="middle" columns={visible} dataSource={data?.items ?? []}
        loading={loading} scroll={{ x: "max-content" }}
        rowClassName={(r) => `clickable-row${selected === r.user_id ? " is-selected" : ""}`}
        onRow={(r) => ({ onClick: () => { select(r.user_id); onOpen(r.user_id); }, style: { cursor: "pointer" } })}
        pagination={{ ...page, total: data?.total ?? 0, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200], showTotal: (t) => `${fmtInt(t)} sinh viên` }}
        onChange={(pagination, _, sorter) => setState({
          page: { current: pagination.current, pageSize: pagination.pageSize },
          sort: sorter.order ? { key: sorter.columnKey, order: sorter.order === "ascend" ? "asc" : "desc" } : { key: null, order: "desc" },
        })}
      />
      <div className="block-note">{LOG_SCOPE_NOTE}</div>
    </>
  );
}

export function studentParams(state) {
  return {
    risk_level: state.levels, criterion: state.criterion, search: state.search || undefined, combo: state.combo || undefined,
    sort: state.sort.key ? SORT_FIELDS[state.sort.key] : "visible", order: state.sort.order,
    page: state.page.current, page_size: state.page.pageSize,
  };
}

export const INITIAL_TABLE_STATE = { levels: [], criterion: undefined, combo: null, search: "", sort: { key: null, order: "desc" },
  page: { current: 1, pageSize: 50 } };

