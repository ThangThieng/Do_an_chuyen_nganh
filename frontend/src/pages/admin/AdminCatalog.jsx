/**
 * Danh mục môn học: môn, giảng viên phụ trách (chính / trợ giảng) và mức dùng Moodle (M6, kế hoạch E7.05): bài tập,
 * bài kiểm tra, tài nguyên, ngày thêm hoạt động gần nhất, số ngày GV vào môn. Cột phụ (nút "Thêm cột"): bộ môn,
 * liên kết, diễn đàn, luật cảnh báo, sĩ số, số liệu ngày. Ô thuộc nhóm 25% môn thấp nhất của cột tô nhạt (vẫn ghi số).
 * Chỉ tra cứu – danh mục được quản lý trong Moodle và nạp sang qua ETL.
 */
import { Alert, Card, Input, Table, Tag } from "antd";
import { useEffect, useMemo, useState } from "react";
import { errorText } from "../../api/client.js";
import { useCatalog, useFilters } from "../../api/hooks.js";
import TermFilterBar, { isSingleFaculty } from "../../components/TermFilterBar.jsx";
import { fmtDate, fmtInt } from "../../utils/format.js";
import { PageQuestion } from "../../components/common.jsx";
import { useVisibleColumns } from "../../components/table/ColumnPicker.jsx";
import { catalogUsage, lowQuartile } from "../../utils/conclusions.js";
import DataScopeLine from "../../components/DataScopeLine.jsx";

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

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (catalog.data?.items ?? [])
      .filter((c) => !departmentName || c.category_name === departmentName)
      .filter((c) => !q || [c.shortname, c.fullname, ...c.teachers.map((t) => t.full_name)]
        .some((v) => v?.toLowerCase().includes(q)));
  }, [catalog.data, search, departmentName]);

  // Ngưỡng "thấp" theo từng cột mức dùng (phân vị 25% trên các môn đang hiển thị)
  const low = useMemo(() => {
    const keys = ["assignments", "quizzes", "resources", "urls", "forums", "teacher_active_days"];
    return Object.fromEntries(keys.map((k) => [k, lowQuartile(rows.filter((r) => r.usage).map((r) => r.usage[k]))]));
  }, [rows]);
  const usageCol = (key, title, opts = {}) => ({
    key, title, titleText: title, pickLabel: opts.pickLabel ?? title, align: "right", ...opts,
    sorter: (a, b) => (a.usage?.[key] ?? -1) - (b.usage?.[key] ?? -1),
    render: (_, r) => {
      const v = r.usage?.[key];
      if (v == null) return <span className="no-data">chưa có dữ liệu</span>;
      const isLow = low[key] != null && v <= low[key];
      return <span className={isLow ? "cell-low" : undefined} title={isLow ? "Thuộc nhóm 25% môn thấp nhất của cột" : undefined}>{fmtInt(v)}</span>;
    },
  });

  const columns = [
    {
      key: "course", title: "Môn học", titleText: "Môn học", sorter: (a, b) => a.shortname.localeCompare(b.shortname),
      render: (_, r) => (
        <div style={{ maxWidth: 260 }}><b>{r.shortname}</b>
          <div className="muted" style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.fullname}>{r.fullname}</div>
        </div>),
    },
    {
      key: "teachers", title: "Giảng viên phụ trách", titleText: "Giảng viên phụ trách", dataIndex: "teachers",
      // Tối đa 3 tên (môn đồ án có tới 8 GV làm bảng tràn ngang); rê chuột vào "+n" xem đủ
      render: (list) => (list.length ? (
        <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 4, maxWidth: 320 }}>
          {list.slice(0, 3).map((t) => (
            <Tag key={t.user_id} style={{ marginInlineEnd: 0 }} title={t.is_editing ? "Giảng viên chính (được đổi luật cảnh báo của môn)" : "Trợ giảng"}>
              {t.full_name ?? `#${t.user_id}`}{t.is_editing ? "" : " (trợ giảng)"}
            </Tag>
          ))}
          {list.length > 3 && (
            <Tag style={{ marginInlineEnd: 0 }} title={list.slice(3).map((t) => t.full_name ?? `#${t.user_id}`).join(", ")}>+{list.length - 3}</Tag>
          )}
        </span>
      ) : <span className="no-data">Chưa phân công</span>),
    },
    usageCol("assignments", "Bài tập"),
    usageCol("quizzes", "Bài kiểm tra"),
    usageCol("resources", "Tài nguyên (tệp)"),
    {
      key: "last_added", title: "Thêm hoạt động cuối", titleText: "Thêm hoạt động gần nhất", pickLabel: "Ngày thêm hoạt động gần nhất",
      sorter: (a, b) => String(a.usage?.last_module_added ?? "").localeCompare(String(b.usage?.last_module_added ?? "")),
      render: (_, r) => (r.usage?.last_module_added ? fmtDate(r.usage.last_module_added) : <span className="no-data">chưa có dữ liệu</span>),
    },
    usageCol("teacher_active_days", "Ngày GV vào môn", { pickLabel: "Số ngày GV vào môn (từ 13/09)" }),
    // Cột phụ
    { key: "category_name", dataIndex: "category_name", title: "Bộ môn / Chuyên ngành", titleText: "Bộ môn / Chuyên ngành", optional: true },
    ...(single ? [] : [{ key: "faculty_name", dataIndex: "faculty_name", title: "Khoa", titleText: "Khoa", optional: true }]),
    usageCol("urls", "Liên kết", { optional: true }),
    usageCol("forums", "Diễn đàn", { optional: true }),
    {
      key: "rule_scope", title: "Luật cảnh báo", titleText: "Luật cảnh báo", dataIndex: "rule_scope", optional: true,
      filters: [{ text: "Mặc định của trường", value: "GLOBAL" }, { text: "Riêng của môn", value: "COURSE" }],
      onFilter: (value, r) => r.rule_scope === value,
      render: (v, r) => (v === "COURSE"
        ? <Tag color="orange" title={r.rule_updated_at ? `Cập nhật ${fmtDate(r.rule_updated_at)}` : undefined}>Riêng ({r.rule_label})</Tag>
        : <span className="muted">Mặc định ({r.rule_label})</span>),
    },
    { key: "enrolled", title: "Sĩ số", titleText: "Sĩ số", dataIndex: "enrolled", align: "right", render: fmtInt, optional: true,
      sorter: (a, b) => a.enrolled - b.enrolled },
    { key: "stat_date", title: "Số liệu ngày", titleText: "Số liệu ngày", dataIndex: "stat_date", render: fmtDate, optional: true },
  ];
  const { visible, picker } = useVisibleColumns("danh-muc", columns);

  return (
    <>
      <PageQuestion scope={<DataScopeLine />}>Môn nào do ai dạy, và môn nào đang dùng Moodle chỉ như kho tài liệu?</PageQuestion>
      <div className="filter-bar">
        <b>Danh mục môn học</b>
        <TermFilterBar filters={filters} term={term} onTermChange={setTerm} facultyId={facultyId} onFacultyChange={setFacultyId}
          departmentId={departmentId} onDepartmentChange={setDepartmentId} />
        <Input.Search allowClear placeholder="Tìm mã môn, tên môn, giảng viên" style={{ width: 300 }}
          value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Tìm môn học" />
      </div>
      <Card title={single && filters ? `Môn học và giảng viên phụ trách – ${filters.faculties[0].name}` : "Môn học và giảng viên phụ trách"}
        extra={catalog.data && <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span className="muted">{fmtInt(rows.length)} môn</span>{picker}</span>}>
        {catalog.error && <Alert type="error" showIcon message={errorText(catalog.error)} style={{ marginBottom: 12 }} />}
        {catalog.data && <div className="block-conclusion" data-role="conclusion">{catalogUsage(rows)}</div>}
        <Table rowKey="course_id" size="small" loading={catalog.isLoading} columns={visible} dataSource={rows}
          scroll={{ x: "max-content" }} pagination={{ pageSize: 20, hideOnSinglePage: true }} />
        <div className="muted" style={{ marginTop: 8, fontSize: 12 }}>
          Chỉ đếm nội dung sinh viên nhìn thấy (bài ẩn không tính). Moodle chỉ lưu ngày <b>thêm</b> hoạt động, không lưu ngày sửa;
          số ngày giảng viên vào môn đếm từ nhật ký, chỉ có từ 13/09/2026. Ô tô nhạt: thuộc nhóm 25% môn thấp nhất của cột.
          Danh mục khoa, môn học và phân công giảng dạy được quản lý trong Moodle; màn hình này chỉ tra cứu dữ liệu đã được ETL nạp sang.
        </div>
      </Card>
    </>
  );
}
