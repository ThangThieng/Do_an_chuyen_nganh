/**
 * Trang Khoa / Bộ môn – cấp Meso, mở khi nhấn một cột / dòng ở trang Tổng quan (/admin/faculties/:id?dept=<tên bộ môn>).
 * Bố cục theo hình tham chiếu (09/12/2026), dùng chung cho mọi bộ môn / chuyên ngành và cho cả khoa:
 *   I.   Mức độ rủi ro: biểu đồ tròn + xu hướng      – summary của /admin/enrollment/faculties/{id}/courses?category_id=
 *                                                     và /admin/risk-trend?faculty_id=&category_id=
 *   II.  So sánh các môn: chỉ số chọn được + phân bố rủi ro, hai cột thẳng hàng theo môn
 *   III. Hồ sơ tương tác môn (09/12/2026): biểu đồ 4 ô + bảng 6 chỉ số – /admin/engagement/courses (không hiện tên GV)
 *   IV.  Bảng môn học                               – items của /admin/enrollment/faculties/{id}/courses
 * Không có số viết cứng; bộ môn (?dept=) và khoảng thời gian tương tác (?win=) lưu trên URL.
 */
import { Alert, App, Button, Dropdown, Input, Segmented, Select, Skeleton, Table, Tag, Tooltip } from "antd";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { downloadFile, errorMessage, errorText } from "../../api/client.js";
import { useEngagementCourses, useFacultyCourses } from "../../api/hooks.js";
import CourseCompareRows from "../../charts/CourseCompareRows.jsx";
import { Delta, pageRange } from "../../components/common.jsx";
import { ENG_KEYS, ENG_METRICS, MetricCell, QUADRANTS, QuadrantChart, WindowPicker, fmtMetric, useEngWindow, windowLabel,
  windowPhrase } from "../../components/Engagement.jsx";
import MetricInfo from "../../components/MetricInfo.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import TermFilterBar, { isSingleFaculty } from "../../components/TermFilterBar.jsx";
import { RISK, SERIES } from "../../theme/tokens.js";
import { fmtDate, fmtInt, fmtPercent } from "../../utils/format.js";
import useTerm from "../../utils/useTerm.js";
import "./AdminOverview.css";
import "./AdminFaculty.css";

// Khối II: 4 chỉ số tương tác (so với trung vị khoa, theo khoảng đã chọn) + chuyên cần (từ đầu kỳ, so với TB)
const METRICS = {
  eng_reach: { label: "Độ phủ", eng: "reach" },
  eng_material: { label: "Xem tài liệu", eng: "material" },
  eng_ontime: { label: "Nộp đúng hạn", eng: "ontime" },
  eng_skip: { label: "Bỏ qua bài", eng: "skip" },
  attendance_rate: { label: "Chuyên cần", ref: "avg_attendance_rate", info: "attendance_rate" },
};
// Hơn 25 môn: khối so sánh mặc định hiện 15 môn thấp nhất theo chỉ số đang chọn, kèm "Xem tất cả"
const MANY_COURSES = 25;
const TOP_N = 15;

const EXPORTS = [
  { key: "enrollment:xlsx", label: "Báo cáo quy mô & tương tác – Excel" },
  { key: "enrollment:pdf", label: "Báo cáo quy mô & tương tác – PDF" },
  { key: "risk:xlsx", label: "Báo cáo cảnh báo sinh viên – Excel" },
  { key: "risk:pdf", label: "Báo cáo cảnh báo sinh viên – PDF" },
];

const num = (key) => (a, b) => (a[key] == null) - (b[key] == null) || Number(a[key] ?? 0) - Number(b[key] ?? 0);

function Section({ no, title, sub, extra }) {
  return (
    <div className="ov-section">
      <div className="ov-section-head">
        <div>
          <h2>{no}. {title}</h2>
          {sub && <div className="ov-section-sub">{sub}</div>}
        </div>
        {extra}
      </div>
    </div>
  );
}

export default function AdminFaculty() {
  const { facultyId } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const { term, setTerm, search, filters } = useTerm();
  const [params, setParams] = useSearchParams();
  const [metric, setMetric] = useState("eng_reach");
  const [win, setWin] = useEngWindow();
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [focusLevel, setFocusLevel] = useState(null);
  const [exporting, setExporting] = useState(false);

  const dept = params.get("dept") || undefined;          // tên bộ môn / chuyên ngành đang xem
  const setDept = (name) => setParams((prev) => {
    const p = new URLSearchParams(prev);
    if (name) p.set("dept", name); else p.delete("dept");
    return p;
  }, { replace: true });

  const courses = useFacultyCourses(Number(facultyId), term);
  const eng = useEngagementCourses(term, win, Number(facultyId));
  const engById = useMemo(() => new Map((eng.data?.items ?? []).map((e) => [e.course_id, e])), [eng.data]);
  const medians = eng.data?.medians;
  // Gắn giá trị tương tác (khoảng đang chọn) vào dòng môn để khối II / IV dùng chung một nguồn
  const all = useMemo(() => (courses.data?.items ?? []).map((c) => {
    const e = engById.get(c.course_id);
    const out = { ...c, eng: e };
    for (const k of ENG_KEYS) out[`eng_${k}`] = e?.metrics?.[k]?.value ?? null;
    return out;
  }), [courses.data, engById]);
  const deptId = dept ? all.find((c) => c.category_name === dept)?.category_id : undefined;
  // Đang lọc một bộ môn: tóm tắt (biểu đồ tròn, đường trung bình) tính riêng bộ môn đó
  const scoped = useFacultyCourses(Number(facultyId), term, "active_rate", "desc", deptId);
  const single = isSingleFaculty(filters);
  const summary = scoped.data?.summary ?? (dept ? undefined : courses.data?.summary);
  const openCourse = (c) => navigate(`/admin/courses/${c.course_id}${search}`);

  const filtered = useMemo(() => all
    .filter((c) => !dept || c.category_name === dept)
    .filter((c) => !query || `${c.shortname} ${c.fullname}`.toLowerCase().includes(query.toLowerCase())),
  [all, dept, query]);
  const inScope = useMemo(() => all.filter((c) => !dept || c.category_name === dept), [all, dept]);
  const limited = !showAll && filtered.length > MANY_COURSES;
  // Cao -> thấp theo chỉ số đang chọn; môn chưa có dữ liệu xếp cuối (hiện "Chưa có dữ liệu", không vẽ thanh 0%)
  const byMetric = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => (a[metric] == null) - (b[metric] == null)
      || Number(b[metric] ?? 0) - Number(a[metric] ?? 0) || String(a.shortname).localeCompare(String(b.shortname)));
    return limited ? sorted.filter((c) => c[metric] != null).slice(-TOP_N) : sorted;
  }, [filtered, metric, limited]);
  const departments = [...new Set(all.map((c) => c.category_name))];

  if (courses.error) {
    return <Alert type="error" showIcon message="Không mở được khoa" description={errorText(courses.error)} />;
  }
  const facultyName = courses.data?.summary?.faculty_name ?? "Khoa";
  const unit = dept ? "bộ môn" : "khoa";
  const scopeName = dept ?? facultyName;
  const m = METRICS[metric];
  const engScope = inScope.map((c) => c.eng).filter(Boolean);
  const reachNum = engScope.reduce((t, e) => t + (e.metrics.reach.num ?? 0), 0);
  const reachDen = engScope.reduce((t, e) => t + (e.metrics.reach.den ?? 0), 0);
  const scopeReach = reachDen ? (100 * reachNum) / reachDen : null;
  const quadItems = engScope;
  const rateKey = focusLevel ? `${focusLevel.toLowerCase()}_rate` : null;
  const scopeRate = focusLevel && summary?.enrolled ? (100 * summary[focusLevel.toLowerCase()]) / summary.enrolled : null;
  const highlight = scopeRate != null ? (c) => c[rateKey] != null && Number(c[rateKey]) > scopeRate : undefined;

  async function onExport({ key }) {
    const [reportType, format] = key.split(":");
    setExporting(true);
    try {
      const name = await downloadFile("/admin/reports/export", { report_type: reportType, format, ...term,
        faculty_id: Number(facultyId), ...(deptId ? { category_id: deptId } : {}) }, `bao_cao.${format}`);
      message.success(`Đã tải ${name}`);
    } catch (err) {
      message.error(await errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const deptOption = (filters?.departments ?? []).find((d) => d.name === dept && d.faculty_id === Number(facultyId));
  const redAvg = summary?.red_rate;

  return (
    <>
      <nav className="fc-crumb" aria-label="Cấp xem">
        <Link to={`/admin${search}`}>Toàn trường</Link>
        <span className="sep" aria-hidden>›</span>
        {dept ? <a role="button" onClick={() => setDept(undefined)}>{facultyName}</a>
          : <span className="on" aria-current="page">{facultyName}</span>}
        {dept && <><span className="sep" aria-hidden>›</span><span className="on" aria-current="page">{dept}</span></>}
      </nav>

      <div className="filter-bar ov-filter">
        <TermFilterBar filters={filters} term={term} onTermChange={setTerm} facultyId={Number(facultyId)}
          onFacultyChange={(id) => navigate(id ? `/admin/faculties/${id}${search}` : `/admin${search}`)}
          departmentId={deptOption?.id}
          onDepartmentChange={single ? (id) => setDept((filters?.departments ?? []).find((d) => d.id === id)?.name) : undefined} />
        {!single && (
          <Select allowClear placeholder="Bộ môn / Chuyên ngành: tất cả" style={{ width: 260 }} value={dept} onChange={setDept}
            aria-label="Lọc bộ môn / chuyên ngành" options={departments.map((d) => ({ value: d, label: d }))} />
        )}
        <WindowPicker value={win} onChange={setWin} />
        <span className="spacer" />
        <Dropdown menu={{ items: EXPORTS, onClick: onExport }} disabled={!term}>
          <Button type="primary" loading={exporting}>Xuất báo cáo</Button>
        </Dropdown>
      </div>

      {/* ------------------------------------------------------------------ I */}
      <Section no="I" title={dept ? `Mức độ rủi ro bộ môn – ${dept}` : `Mức độ rủi ro – ${facultyName}`}
        sub={summary ? <>
          Phân bố mức rủi ro và xu hướng biến động theo thời gian · {fmtInt(summary.course_count)} môn ·{" "}
          {fmtInt(summary.enrolled)} lượt ghi danh ({fmtInt(summary.unique_students)} sinh viên) · độ phủ {windowLabel(win)}{" "}
          {fmtPercent(scopeReach)} · nguy cơ cao {fmtPercent(summary.red_rate)}
          {summary.red_rate_delta_week != null && <> (<Delta value={summary.red_rate_delta_week} />)</>}
        </> : "Phân bố mức rủi ro và xu hướng biến động theo thời gian"} />
      <RiskOverviewPanel title={scopeName} loading={!summary}
        summary={summary ? { red: summary.red, yellow: summary.yellow, green: summary.green, gray: summary.gray, total: summary.enrolled } : null}
        trend={{ term, facultyId: Number(facultyId), categoryId: deptId }} focusLevel={focusLevel} onFocusLevel={setFocusLevel}
        ruleNote={summary ? `${summary.custom_rule_courses}/${summary.course_count} môn của ${unit} dùng luật cảnh báo riêng do giảng viên đặt; số Đỏ/Vàng/Xanh của các môn đó được chấm theo luật riêng.` : undefined} />

      {/* ------------------------------------------------------------------ II */}
      <Section no="II" title={`So sánh các môn – ${scopeName}`}
        sub={m.eng ? `So sánh ${m.label.toLowerCase()} (${windowPhrase(win)}) và phân bố rủi ro giữa các môn học trong ${unit}; vạch đứt = trung vị khoa`
          : `So sánh chuyên cần (từ đầu kỳ) và phân bố rủi ro giữa các môn học trong ${unit}`}
        extra={<MetricInfo metric={{ keys: [m.info ?? "active_rate", "risk_level"] }} />} />
      <div className="ov-panel">
        <div className="fc-toolbar">
          <Input.Search allowClear placeholder="Tìm môn học..." style={{ width: 320, maxWidth: "100%" }}
            onSearch={(v) => setQuery(v.trim())} onChange={(e) => !e.target.value && setQuery("")} />
          <Segmented value={metric} onChange={setMetric}
            options={Object.entries(METRICS).map(([value, x]) => ({ value, label: x.label }))} />
        </div>
        {highlight && (
          <div className="focus-note" style={{ marginBottom: 8 }}>
            Đang tô nổi các môn có tỷ lệ <b>{RISK[focusLevel].label.toLowerCase()}</b> cao hơn trung bình {unit}
            ({fmtPercent(scopeRate)}). <a role="button" onClick={() => setFocusLevel(null)}>Bỏ chọn</a>
          </div>
        )}
        {courses.isLoading ? <Skeleton active paragraph={{ rows: 8 }} />
          : !byMetric.length ? <div className="no-data">{query ? "Không có môn nào khớp từ khóa" : "Chưa có dữ liệu trong học kỳ đã chọn"}</div>
            : <CourseCompareRows items={byMetric} metricKey={metric} metricLabel={m.label} onSelect={openCourse}
              highlight={highlight}
              reference={m.eng ? (medians?.[m.eng] != null ? { value: Number(medians[m.eng]), label: `Trung vị khoa ${fmtPercent(medians[m.eng])}` } : undefined)
                : summary?.[m.ref] != null ? { value: Number(summary[m.ref]), label: `TB ${unit} ${fmtPercent(summary[m.ref])}` } : undefined} />}
        {filtered.length > MANY_COURSES && (
          <a role="button" style={{ display: "inline-block", marginTop: 8 }} onClick={() => setShowAll((v) => !v)}>
            {showAll ? `Chỉ hiện ${TOP_N} môn thấp nhất` : `Xem tất cả ${filtered.length} môn`}
          </a>
        )}
      </div>

      {/* ------------------------------------------------------------------ III */}
      <Section no="III" title={`Hồ sơ tương tác môn – ${scopeName}`}
        sub={`6 chỉ số ${windowPhrase(win)}; màu ô so với trung vị các môn trong khoa: xanh = tốt hơn rõ, vàng = tương đương, đỏ = kém hơn rõ (chênh từ 10 điểm %, riêng ngày vào/tuần từ 0,5 ngày). Mũi tên: so với ${win ? `${win} ngày trước đó` : "–"}`} />
      <div className="ov-panel">
        {eng.isLoading ? <Skeleton active paragraph={{ rows: 8 }} /> : !quadItems.length ? <div className="no-data">Chưa có hồ sơ tương tác cho học kỳ đã chọn</div> : (
          <>
            <div className="ov-panel-title">Biểu đồ 4 ô – độ phủ × nộp đúng hạn</div>
            <div className="eng-quad-grid">
              <div className="eng-quad-chart"><QuadrantChart items={quadItems} medians={medians} onSelect={openCourse} /></div>
              <div className="eng-quad-list">
                {Object.entries(QUADRANTS).map(([key, q]) => {
                  const list = quadItems.filter((c) => c.quadrant === key);
                  return (
                    <div key={key} className="eng-quad-group">
                      <h4><i className="eng-quad-dot" style={{ background: q.color }} />{q.label} ({list.length}) <span className="hint">– {q.hint}</span></h4>
                      {list.length > 0 && <ul>{list.map((c) => <li key={c.course_id}><a role="button" onClick={() => openCourse(c)}>{c.shortname}</a></li>)}</ul>}
                    </div>
                  );
                })}
                {quadItems.some((c) => !c.quadrant) && (
                  <div className="eng-quad-group">
                    <h4><i className="eng-quad-dot" style={{ background: "#c9c8c0" }} />Chưa xếp ô ({quadItems.filter((c) => !c.quadrant).length})
                      <span className="hint">– chưa có bài tới hạn trong {windowLabel(win)}</span></h4>
                    <div className="muted small">{quadItems.filter((c) => !c.quadrant).map((c) => c.shortname).join(", ")}</div>
                  </div>
                )}
              </div>
            </div>
            <div className="ov-panel-title" style={{ marginTop: 18 }}>Bảng hồ sơ tương tác ({fmtInt(quadItems.length)} môn)</div>
            <Table rowKey="course_id" size="small" dataSource={quadItems} scroll={{ x: "max-content" }}
              pagination={quadItems.length > 50 ? { pageSize: 50, showSizeChanger: false, showTotal: pageRange("môn") } : false}
              onRow={(row) => ({ onClick: () => openCourse(row), style: { cursor: "pointer" } })}
              columns={[
                { title: "Môn học", key: "name", fixed: "left", sorter: (a, b) => String(a.shortname).localeCompare(String(b.shortname)),
                  render: (_, c) => <span>{c.shortname}{c.small && <Tooltip title="Dưới 10 sinh viên – chỉ tham khảo"><Tag style={{ marginLeft: 6 }}>ít SV</Tag></Tooltip>}</span> },
                ...(dept ? [] : [{ title: "Bộ môn", dataIndex: "category_name", responsive: ["lg"],
                  sorter: (a, b) => String(a.category_name).localeCompare(String(b.category_name), "vi") }]),
                { title: "SV", dataIndex: "enrolled", align: "right", sorter: num("enrolled"), render: fmtInt },
                ...ENG_KEYS.map((k) => ({
                  title: <Tooltip title={ENG_METRICS[k].desc}><span className="has-tip">{ENG_METRICS[k].short}</span></Tooltip>,
                  key: k, align: "right",
                  sorter: (a, b) => (a.metrics[k].value == null) - (b.metrics[k].value == null) || Number(a.metrics[k].value ?? 0) - Number(b.metrics[k].value ?? 0),
                  defaultSortOrder: k === "reach" ? "ascend" : undefined,
                  render: (_, c) => <MetricCell metricKey={k} m={c.metrics[k]} win={win} />,
                })),
                { title: "Nhóm", key: "quadrant", sorter: (a, b) => String(a.quadrant ?? "z").localeCompare(String(b.quadrant ?? "z")),
                  render: (_, c) => (c.quadrant ? <span style={{ color: QUADRANTS[c.quadrant].color, fontWeight: 500 }}>{QUADRANTS[c.quadrant].label}</span>
                    : <span className="muted">Chưa xếp</span>) },
              ]} />
            {medians && (
              <div className="eng-legend">
                <span><i style={{ background: RISK.GREEN.tint }} />Tốt hơn rõ so với trung vị khoa</span>
                <span><i style={{ background: RISK.YELLOW.tint }} />Tương đương</span>
                <span><i style={{ background: RISK.RED.tint }} />Kém hơn rõ</span>
                <span>Trung vị khoa: {ENG_KEYS.map((k) => `${ENG_METRICS[k].short} ${fmtMetric(k, medians[k])}`).join(" · ")}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* ------------------------------------------------------------------ IV */}
      <Section no="IV" title={`Bảng môn học – ${scopeName} (${fmtInt(inScope.length)} môn)`}
        sub={`Danh sách môn học, độ phủ ${windowLabel(win)} và mức rủi ro${courses.data?.items?.[0]?.stat_date ? ` · số liệu ngày ${fmtDate(courses.data.items[0].stat_date)}` : ""}`} />
      <div className="ov-panel" style={{ padding: 0, overflow: "hidden" }}>
        <Table rowKey="course_id" size="middle" loading={courses.isFetching && !courses.data} dataSource={filtered}
          pagination={filtered.length > 50 ? { pageSize: 50, showSizeChanger: false, showTotal: pageRange("môn") } : false} scroll={{ x: "max-content" }}
          onRow={(row) => ({ onClick: () => openCourse(row), style: { cursor: "pointer" } })}
          rowClassName={(row) => (highlight?.(row) ? "row-focus" : "")}
          columns={[
            { title: "Môn học", key: "name", sorter: (a, b) => String(a.shortname).localeCompare(String(b.shortname)),
              render: (_, c) => <span>{c.shortname} · {c.fullname}</span> },
            ...(dept ? [] : [{ title: "Bộ môn / Chuyên ngành", dataIndex: "category_name", responsive: ["lg"],
              sorter: (a, b) => String(a.category_name).localeCompare(String(b.category_name), "vi") }]),
            { title: "Đăng ký", dataIndex: "enrolled", align: "right", sorter: num("enrolled"),
              render: (v) => `${fmtInt(v)} SV` },
            { title: `Độ phủ ${windowLabel(win)}`, dataIndex: "eng_reach", sorter: num("eng_reach"), defaultSortOrder: "descend",
              render: (v, c) => v == null ? "–" : (
                <Tooltip title={`${fmtInt(c.eng?.metrics.reach.num)}/${fmtInt(c.eng?.metrics.reach.den)} sinh viên có hoạt động trong ${windowPhrase(win)}`}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 210 }}>
                    <span className="tabular" style={{ width: 52, textAlign: "right" }}>{fmtPercent(v)}</span>
                    <span className="ov-progress" style={{ flex: 1 }}>
                      <span style={{ width: `${Math.min(100, Number(v ?? 0))}%`, background: SERIES.blue }} />
                    </span>
                  </span>
                </Tooltip>
              ) },
            { title: <Tooltip title="Bài đã nộp / bài đã tới hạn từ đầu kỳ (cùng số liệu với tiêu chí C3 của luật rủi ro)"><span className="has-tip">Nộp bài</span></Tooltip>,
              dataIndex: "assignment_submission_rate", align: "right", sorter: num("assignment_submission_rate"),
              render: (v) => fmtPercent(v, 1, "–") },
            { title: "Chuyên cần", dataIndex: "attendance_rate", align: "right", sorter: num("attendance_rate"),
              render: (v) => fmtPercent(v, 1, "–") },
            { title: <Tooltip title={`Nền đỏ: cao hơn trung bình ${unit} (${fmtPercent(redAvg)}); nền xanh: bằng hoặc thấp hơn`}>
                <span className="has-tip">% Nguy cơ cao</span></Tooltip>,
              dataIndex: "red_rate", align: "center", sorter: num("red_rate"),
              render: (v, c) => {
                if (v == null) return "–";
                const high = redAvg != null && Number(v) > Number(redAvg);
                const tone = redAvg == null ? null : high ? RISK.RED : RISK.GREEN;
                return (
                  <Tooltip title={`${fmtInt(c.red_count)}/${fmtInt(c.enrolled)} sinh viên · TB ${unit} ${fmtPercent(redAvg)}`}>
                    <span className="fc-pill" style={tone ? { background: tone.tint, color: tone.ink } : undefined}>{fmtPercent(v)}</span>
                  </Tooltip>
                );
              } },
            { title: "Luật", dataIndex: "rule_scope", align: "center",
              render: (v, r) => (v === "COURSE" ? <Tag color="orange">Riêng ({r.rule_label})</Tag> : "Mặc định") },
            { title: "Chi tiết", key: "open", align: "center",
              render: (_, r) => <Button size="small" onClick={(e) => { e.stopPropagation(); openCourse(r); }}>Xem SV →</Button> },
          ]} />
      </div>
    </>
  );
}
