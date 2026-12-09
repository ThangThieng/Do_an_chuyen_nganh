/**
 * Danh mục môn học: khoa, bộ môn, mã/tên môn, giảng viên phụ trách (chính / trợ giảng), sĩ số, luật cảnh báo đang áp dụng.
 * Chỉ tra cứu – danh mục được quản lý trong Moodle và nạp sang qua ETL.
 */
import { pageRange } from "../../components/common.jsx";
import { Alert, Card, Input, Table, Tag } from "antd";
import { useEffect, useMemo, useState } from "react";
import { errorText } from "../../api/client.js";
import { useCatalog, useFilters } from "../../api/hooks.js";
import TermFilterBar, { isSingleFaculty } from "../../components/TermFilterBar.jsx";
import { fmtDate, fmtInt } from "../../utils/format.js";

export default function AdminCatalog() {
  const { data: filters } = useFilters();
  const [term, setTerm] = useState(null);
  const [facultyId, setFacultyId] = useState();
  const [departmentId, setDepartmentId] = useState();
  const single = isSingleFaculty(filters);
  const departmentName = (filters?.departments ?? []).find((d) => d.id === departmentId)?.name;
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (filters && !term) setTerm(filters.current);
  }, [filters, term]);
  const catalog = useCatalog(term, facultyId);

  const [ruleScopes, setRuleScopes] = useState([]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (catalog.data?.items ?? [])
      .filter((c) => !ruleScopes.length || ruleScopes.includes(c.rule_scope))
      .filter((c) => !departmentName || c.category_name === departmentName)
      .filter((c) => !q || [c.shortname, c.fullname, ...c.teachers.map((t) => t.full_name)]
        .some((v) => v?.toLowerCase().includes(q)));
  }, [catalog.data, search, departmentName, ruleScopes]);

  const columns = [
    ...(single ? [] : [{ title: "Khoa", dataIndex: "faculty_name" }]),     // một khoa: cột lặp cùng một tên – ẩn
    { title: "Bộ môn / Chuyên ngành", dataIndex: "category_name" },
    { title: "Mã môn", dataIndex: "shortname", sorter: (a, b) => a.shortname.localeCompare(b.shortname) },
    { title: "Tên môn học", dataIndex: "fullname" },
    {
      title: "Giảng viên phụ trách", dataIndex: "teachers",
      render: (list) => (list.length ? list.map((t) => (
        <Tag key={t.user_id} title={t.is_editing ? "Giảng viên chính (được đổi luật cảnh báo của môn)" : "Trợ giảng"}>
          {t.full_name ?? `#${t.user_id}`}{t.is_editing ? "" : " (trợ giảng)"}
        </Tag>
      )) : <span className="no-data">Chưa phân công</span>),
    },
    {
      title: "Luật cảnh báo", dataIndex: "rule_scope",
      filters: [{ text: "Mặc định của trường", value: "GLOBAL" }, { text: "Riêng của môn", value: "COURSE" }],
      filteredValue: ruleScopes,
      render: (v, r) => (v === "COURSE"
        ? <Tag color="orange" title={r.rule_updated_at ? `Cập nhật ${fmtDate(r.rule_updated_at)}` : undefined}>Riêng ({r.rule_label})</Tag>
        : <span className="muted">Mặc định ({r.rule_label})</span>),
    },
    { title: "Sĩ số", dataIndex: "enrolled", align: "right", render: fmtInt, sorter: (a, b) => a.enrolled - b.enrolled },
    { title: "Số liệu ngày", dataIndex: "stat_date", render: fmtDate },
  ];

  return (
    <>
      <header style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 12 }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>Danh mục môn học</h1>
        {catalog.data && <span className="muted">{fmtInt(rows.length)} môn</span>}
      </header>
      <div className="filter-bar">
        <TermFilterBar filters={filters} term={term} onTermChange={setTerm} facultyId={facultyId} onFacultyChange={setFacultyId}
          departmentId={departmentId} onDepartmentChange={setDepartmentId} />
        <Input.Search allowClear placeholder="Tìm mã môn, tên môn, giảng viên" style={{ width: 300 }}
          value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Tìm môn học" />
      </div>
      <Card>
        {catalog.error && <Alert type="error" showIcon message={errorText(catalog.error)} style={{ marginBottom: 12 }} />}
        <Table rowKey="course_id" size="small" loading={catalog.isLoading} columns={columns} dataSource={rows}
          onChange={(_, filters) => setRuleScopes(filters.rule_scope ?? [])}
          scroll={{ x: "max-content" }} pagination={{ pageSize: 20, hideOnSinglePage: true, showTotal: pageRange("môn") }} />
      </Card>
    </>
  );
}
