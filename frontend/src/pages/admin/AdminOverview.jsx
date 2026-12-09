/**
 * Trang Tổng quan – cấp Toàn trường (Macro). Bố cục 4 khu vực theo hình tham chiếu (09/12/2026):
 *   I.   Tóm tắt số liệu: 5 thẻ KPI            – GET /admin/overview/kpis (lọc năm học, học kỳ, bộ môn)
 *   II.  Mức độ rủi ro hiện tại: tròn + xu hướng – /admin/compare/faculties (số hiện tại) + /admin/risk-trend
 *   III. So sánh giữa các bộ môn / khoa: 3 biểu đồ + bảng – /admin/compare/faculties
 *   IV.  Tổng quan lưu lượng: cột + đường theo giờ, bảng tóm tắt – /admin/traffic/hourly (ngày tham chiếu)
 * Mọi số đều từ API (bảng fact của CSDL analytics), không có số viết cứng.
 *
 * Bộ lọc bộ môn (dữ liệu chỉ có một khoa) lưu trên URL (?cat=<category_id>) và áp dụng TẠI CHỖ cho khu vực I, II;
 * khu vực III vẫn hiện mọi bộ môn để so sánh, bộ môn đang chọn được tô nổi; khu vực IV là lưu lượng toàn hệ thống
 * (nhật ký máy chủ không gắn với bộ môn hay học kỳ) – có ghi chú ngay trên khu vực.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Dropdown, Segmented, Skeleton, Table, Tooltip } from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { downloadFile, errorMessage, errorText } from "../../api/client.js";
import { useEngagementGroups, useFacultyCompare, useKpis, useTrafficHourly } from "../../api/hooks.js";
import { ComparisonColumns, RiskShareBars, VolumeColumns, chartHeight } from "../../charts/ComparisonCharts.jsx";
import HourlyTrafficCombo from "../../charts/HourlyTrafficCombo.jsx";
import { trafficColumnsFor } from "../../charts/TrafficDualAxisChart.jsx";
import { Delta, pageRange } from "../../components/common.jsx";
import { DeltaArrow, WindowPicker, useEngWindow, windowLabel, windowPhrase } from "../../components/Engagement.jsx";
import MetricInfo from "../../components/MetricInfo.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import TermFilterBar, { isSingleFaculty } from "../../components/TermFilterBar.jsx";
import { RISK } from "../../theme/tokens.js";
import { fmtDate, fmtDateTime, fmtDecimal, fmtHour, fmtInt, fmtPercent } from "../../utils/format.js";
import { hoursUntil, summarizeTraffic } from "../../utils/trafficSummary.js";
import useTerm from "../../utils/useTerm.js";
import "./AdminOverview.css";

const MANY_FACULTIES = 8;
const TOP_FACULTIES = 10;

const EXPORTS = [
  { key: "enrollment:xlsx", label: "Báo cáo quy mô & tương tác – Excel" },
  { key: "enrollment:pdf", label: "Báo cáo quy mô & tương tác – PDF" },
  { key: "risk:xlsx", label: "Báo cáo cảnh báo sinh viên – Excel" },
  { key: "risk:pdf", label: "Báo cáo cảnh báo sinh viên – PDF" },
];

// Biểu tượng nét mảnh cho thẻ KPI (SVG nội tuyến, không thêm thư viện)
const ICON_PATHS = {
  book: <><path d="M3 5.5C5.5 4.3 8.5 4.3 12 6v13c-3.5-1.7-6.5-1.7-9-.5z" /><path d="M21 5.5C18.5 4.3 15.5 4.3 12 6v13c3.5-1.7 6.5-1.7 9-.5z" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M15.5 5.2a3 3 0 0 1 0 5.6" /><path d="M17 14.3c1.9.6 3.1 2.2 3.5 4.7" /></>,
  trend: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  alert: <><path d="M12 3.5 2.8 19.5h18.4z" /><path d="M12 10v4.2" /><path d="M12 17.2v.1" /></>,
};
function KpiIcon({ name }) {
  const [bg, fg] = name === "alert" ? ["#fbe3e3", "#c53030"] : ["#f1f3f5", "#475569"];
  return (
    <span className="ov-kpi-icon" style={{ background: bg, color: fg }} aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {ICON_PATHS[name]}
      </svg>
    </span>
  );
}

function Kpi({ icon, label, value, hint, detail, loading, info, danger }) {
  const labelNode = <div className="ov-kpi-label">{label}{info && <MetricInfo metric={info} compact />}</div>;
  return (
    <div className={`ov-kpi${danger ? " danger" : ""}`}>
      <KpiIcon name={icon} />
      <div className="ov-kpi-body">
        {detail ? <Tooltip title={detail} placement="topLeft">{labelNode}</Tooltip> : labelNode}
        {loading ? <Skeleton.Input active size="small" style={{ marginTop: 6 }} /> : <div className="ov-kpi-value">{value}</div>}
        {!loading && hint && <div className="ov-kpi-hint">{hint}</div>}
      </div>
    </div>
  );
}

function Section({ title, sub, extra }) {
  return (
    <div className="ov-section">
      <div className="ov-section-head">
        <div>
          <h2>{title}</h2>
          {sub && <div className="ov-section-sub">{sub}</div>}
        </div>
        {extra}
      </div>
    </div>
  );
}

const sortNum = (key) => (a, b) => (Number(a[key] ?? -1) - Number(b[key] ?? -1));

export default function AdminOverview() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { term, setTerm, search, filters } = useTerm();
  const [exporting, setExporting] = useState(false);
  const [focusLevel, setFocusLevel] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [trafficView, setTrafficView] = useState("chart");
  const [win, setWin] = useEngWindow();

  const single = isSingleFaculty(filters);
  const catId = single ? Number(params.get("cat")) || undefined : undefined;
  const department = catId ? (filters?.departments ?? []).find((d) => d.id === catId) : undefined;
  const setCategory = (id) => setParams((prev) => {
    const p = new URLSearchParams(prev);
    if (id) p.set("cat", String(id)); else p.delete("cat");
    return p;
  }, { replace: true });

  const kpis = useKpis(term, undefined, catId);
  const compare = useFacultyCompare(term);
  // Chỉ có một khoa (dữ liệu thật của Khoa CNTT): so sánh các bộ môn / chuyên ngành của khoa đó thay cho các khoa
  const onlyOneFaculty = (compare.data?.items ?? []).length === 1;
  const departments = useFacultyCompare(term, "department", onlyOneFaculty);
  const asOf = filters ? dayjs(filters.as_of) : null;
  const trafficDay = asOf?.format("YYYY-MM-DD");
  const traffic = useTrafficHourly(trafficDay, trafficDay);

  const engGroups = useEngagementGroups(term, win, undefined, onlyOneFaculty ? "department" : "faculty");
  const k = kpis.data;
  const school = compare.data?.school;
  const byDepartment = onlyOneFaculty && (departments.data?.items ?? []).length > 1;
  // Gắn số tương tác theo cửa sổ (GET /admin/engagement/groups) vào từng bộ môn / khoa của khu vực III
  const allFaculties = useMemo(() => {
    const base = (byDepartment ? departments.data?.items : compare.data?.items) ?? [];
    const eng = new Map((engGroups.data?.items ?? []).map((g) => [g.group_id, g.metrics]));
    return base.map((f) => {
      const m = eng.get(byDepartment ? f.group_id : f.faculty_id);
      // Biểu đồ Quy mô: chia lượt ghi danh thành có / không vào môn trong khoảng đã chọn (thay cho số cộng dồn cả kỳ)
      return m ? { ...f, eng: m, eng_reach: m.reach.value, eng_ontime: m.ontime.value, eng_skip: m.skip.value,
        active: m.reach.num, inactive: m.reach.num == null ? null : m.reach.den - m.reach.num }
        : { ...f, active: null, inactive: null };
    });
  }, [byDepartment, departments.data, compare.data, engGroups.data]);

  const selectedItem = catId ? (departments.data?.items ?? []).find((d) => d.group_id === catId) : undefined;
  const unitLabel = byDepartment ? "bộ môn / chuyên ngành" : "khoa";
  const avgLabel = onlyOneFaculty ? "toàn khoa" : "toàn trường";
  const scopeName = department ? department.name : avgLabel;
  const labelKey = byDepartment ? "group_name" : "faculty_name";
  const faculties = !showAll && allFaculties.length > MANY_FACULTIES ? allFaculties.slice(0, TOP_FACULTIES) : allFaculties;

  // Tô nổi: bộ môn đang lọc, hoặc (khi nhấn một mức trên biểu đồ tròn) các mục có tỷ lệ mức đó cao hơn trung bình
  const rateKey = focusLevel ? `${focusLevel.toLowerCase()}_rate` : null;
  const { highlight, highlightNote } = useMemo(() => {
    if (rateKey && school?.[rateKey] != null) {
      return {
        highlight: (f) => f[rateKey] != null && Number(f[rateKey]) > Number(school?.[rateKey]),
        highlightNote: `Tỷ lệ ${RISK[focusLevel].label.toLowerCase()} cao hơn trung bình ${avgLabel} (${fmtPercent(school?.[rateKey])})`,
      };
    }
    if (catId && byDepartment) return { highlight: (f) => f.group_id === catId, highlightNote: "Bộ môn đang lọc" };
    return { highlight: undefined, highlightNote: undefined };
  }, [rateKey, school, focusLevel, avgLabel, catId, byDepartment]);

  const openFaculty = (f) => navigate(`/admin/faculties/${f.faculty_id}${search}${
    byDepartment && f.group_name ? `${search ? "&" : "?"}dept=${encodeURIComponent(f.group_name)}` : ""}`);

  async function onExport({ key }) {
    const [reportType, format] = key.split(":");
    setExporting(true);
    try {
      const name = await downloadFile("/admin/reports/export",
        { report_type: reportType, format, ...term, ...(catId ? { category_id: catId } : {}) }, `bao_cao.${format}`);
      message.success(`Đã tải ${name}`);
    } catch (err) {
      message.error(await errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const redDelta = k?.red_rate_prev_week == null ? null : Number(k.red_rate) - Number(k.red_rate_prev_week);
  const customCourses = allFaculties.reduce((n, f) => n + (f.custom_rule_courses ?? 0), 0);
  // Số Đỏ/Vàng/Xanh hiện tại cho biểu đồ tròn: cùng nguồn với khu vực III (tổng = lượt ghi danh của phạm vi)
  const riskScope = catId ? selectedItem : school;
  const riskSummary = riskScope
    ? { red: riskScope.red, yellow: riskScope.yellow, green: riskScope.green, gray: riskScope.gray, total: riskScope.enrolled } : null;

  // Khu vực IV: các giờ đã qua của ngày tham chiếu (cùng cách lọc với KPI "Giờ nhiều hoạt động nhất")
  const dayHours = useMemo(() => hoursUntil(traffic.data?.items, filters?.as_of), [traffic.data, filters?.as_of]);
  const ts = useMemo(() => summarizeTraffic(dayHours, filters?.as_of), [dayHours, filters?.as_of]);

  const headError = kpis.error ?? compare.error;

  return (
    <>
      <div className="filter-bar ov-filter">
        <TermFilterBar filters={filters} term={term} onTermChange={setTerm} facultyId={undefined}
          onFacultyChange={(id) => id && navigate(`/admin/faculties/${id}${search}`)}
          departmentId={catId} onDepartmentChange={setCategory} />
        <span className="spacer" />
        <Button onClick={() => queryClient.invalidateQueries()}>Làm mới</Button>
        <Dropdown menu={{ items: EXPORTS, onClick: onExport }} disabled={!term}>
          <Button type="primary" loading={exporting}>Xuất báo cáo</Button>
        </Dropdown>
      </div>

      {headError && <Alert type="error" showIcon style={{ marginBottom: 12 }}
        message="Không tải được số liệu tổng quan" description={errorText(headError)} />}

      {/* ------------------------------------------------------------------ I */}
      <Section title="Tóm tắt số liệu"
        sub={`Số liệu thống kê cốt lõi – ${department ? `bộ môn ${department.name}` : avgLabel}, năm học ${term?.academic_year ?? ""} · HK${term?.semester ?? ""}${k?.stat_date ? ` · số liệu ngày ${fmtDate(k.stat_date)}` : ""}`} />
      <div className="ov-kpis">
        <Kpi icon="book" label="Tổng môn học" loading={!k} value={fmtInt(k?.total_courses)}
          hint={department ? `Bộ môn: ${department.name}`
            : byDepartment ? `1 khoa · ${fmtInt(allFaculties.length)} bộ môn / chuyên ngành`
              : `${fmtInt((compare.data?.items ?? []).length)} khoa`}
          detail="Số môn có số liệu trong học kỳ đã chọn (dòng tiến độ mới nhất của mỗi môn)" />
        <Kpi icon="users" label="SV đăng ký" loading={!k} value={fmtInt(k?.total_enrolled)}
          hint={`${fmtInt(k?.unique_students)} sinh viên`} info="enrolled"
          detail="Số lớn là lượt ghi danh (một sinh viên học nhiều môn được tính nhiều lần); số nhỏ là số sinh viên khác nhau" />
        <Kpi icon="trend" label="SV tương tác" loading={!k} value={fmtInt(k?.total_active)} info="active_rate"
          detail="Lượt ghi danh có ít nhất một hoạt động trong môn từ đầu học kỳ; tỷ lệ = lượt có tương tác / lượt ghi danh"
          hint={<>{fmtPercent(k?.active_rate)}<span className="ov-progress" aria-hidden>
            <span style={{ width: `${Math.min(100, Number(k?.active_rate ?? 0))}%` }} /></span></>} />
        <Kpi icon="clock" label="Giờ nhiều hoạt động nhất" loading={!k}
          value={k?.peak_requests_today ? `${fmtInt(k.peak_requests_today.value)} lượt` : "Chưa có dữ liệu"}
          hint={k?.peak_requests_today ? `lúc ${k.peak_requests_today.hour} · ngày ${fmtDate(k.peak_requests_today.stat_hour)}` : undefined}
          detail="Giờ có nhiều lượt hoạt động nhất từ 00:00 tới thời điểm dữ liệu của ngày tham chiếu – toàn hệ thống (nhật ký không gắn với bộ môn)" />
        <Kpi icon="alert" danger label="SV nguy cơ cao" loading={!k} value={fmtInt(k?.red_students)} info="risk_level"
          hint={<span>{fmtPercent(k?.red_rate)}{redDelta != null && <> · <Delta value={redDelta} /></>}</span>}
          detail="Lượt ghi danh mức Nguy cơ cao; tỷ lệ tính trên lượt ghi danh; so với số liệu chốt 7 ngày trước" />
      </div>

      {/* ------------------------------------------------------------------ II */}
      <Section title="Mức độ rủi ro hiện tại" />
      <RiskOverviewPanel title={scopeName} loading={!riskSummary && (compare.isLoading || departments.isLoading)}
        summary={riskSummary} trend={{ term, categoryId: catId }} focusLevel={focusLevel} onFocusLevel={setFocusLevel}
        ruleNote={school ? `${customCourses}/${school.course_count} môn dùng luật cảnh báo riêng do giảng viên đặt; số Đỏ/Vàng/Xanh của các môn đó được chấm theo luật riêng.` : undefined} />

      {/* ------------------------------------------------------------------ III */}
      <Section title={byDepartment ? "So sánh giữa các chuyên ngành" : "So sánh giữa các khoa"}
        sub={`So sánh quy mô, độ phủ ${windowLabel(win)} và phân bố rủi ro giữa các ${unitLabel}${department ? ` – đang tô nổi ${department.name}` : ""}`}
        extra={<span className="ov-section-tools">
          <WindowPicker value={win} onChange={setWin} />
          <MetricInfo metric={{ keys: ["enrolled", "unique_students", "risk_level"],
          note: school ? `${customCourses}/${school.course_count} môn dùng luật cảnh báo riêng (cột "Môn dùng luật riêng" trong bảng).` : undefined }} />
        </span>} />
      <div className="ov-panel">
        {(compare.isLoading || (onlyOneFaculty && departments.isLoading)) ? <Skeleton active paragraph={{ rows: 8 }} />
          : !allFaculties.length ? <div className="no-data">Chưa có dữ liệu trong học kỳ đã chọn</div> : (
            <>
              {highlightNote && focusLevel && (
                <div className="focus-note" style={{ marginBottom: 8 }}>
                  Đang tô nổi các {unitLabel} có tỷ lệ <b>{RISK[focusLevel].label.toLowerCase()}</b> cao hơn trung bình {avgLabel}
                  ({fmtPercent(school?.[rateKey])}). <a role="button" onClick={() => setFocusLevel(null)}>Bỏ chọn</a>
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 24 }}>
                <div>
                  <div className="ov-panel-title">Quy mô (lượt ghi danh) – có vào môn trong {windowLabel(win)}</div>
                  <div style={{ height: chartHeight(faculties.length, "auto", 220) }}>
                    <VolumeColumns items={faculties} labelKey={labelKey} onSelect={openFaculty}
                      activeLabel={`Có vào môn (${windowLabel(win)})`} inactiveLabel="Không vào môn"
                      highlight={highlight} highlightNote={highlightNote} />
                  </div>
                </div>
                <div>
                  <div className="ov-panel-title">Độ phủ ({windowLabel(win)}) – % sinh viên có vào môn</div>
                  <div style={{ height: chartHeight(faculties.length, "auto", 220) }}>
                    <ComparisonColumns items={faculties} labelKey={labelKey} valueKey="eng_reach" label={`Độ phủ ${windowLabel(win)}`}
                      reference={engGroups.data?.scope?.metrics?.reach?.value != null ? { value: Number(engGroups.data.scope.metrics.reach.value), label: `${avgLabel} ${fmtPercent(engGroups.data.scope.metrics.reach.value)}` } : undefined}
                      onSelect={openFaculty} highlight={highlight} highlightNote={highlightNote} />
                  </div>
                </div>
                <div>
                  <div className="ov-panel-title">Phân bố mức rủi ro</div>
                  <div style={{ height: chartHeight(faculties.length, "auto", 220) }}>
                    <RiskShareBars items={faculties} labelKey={labelKey} onSelect={openFaculty}
                      highlight={highlight} highlightNote={highlightNote} />
                  </div>
                </div>
              </div>
              <div className="ov-panel-title" style={{ marginTop: 16 }}>Bảng số liệu chi tiết</div>
              <Table size="small" bordered rowKey="group_id" pagination={false} dataSource={faculties}
                scroll={{ x: "max-content" }}
                onRow={(row) => ({ onClick: () => openFaculty(row), style: { cursor: "pointer" } })}
                rowClassName={(row) => (highlight?.(row) ? "row-focus" : "")}
                columns={[
                  { title: byDepartment ? "Bộ môn / Chuyên ngành" : "Khoa", dataIndex: labelKey,
                    sorter: (a, b) => String(a[labelKey]).localeCompare(String(b[labelKey]), "vi") },
                  { title: "Số môn", dataIndex: "course_count", align: "right", sorter: sortNum("course_count") },
                  { title: "Lượt ghi danh", dataIndex: "enrolled", align: "right", render: fmtInt, sorter: sortNum("enrolled") },
                  { title: "SV duy nhất", dataIndex: "unique_students", align: "right", render: fmtInt, sorter: sortNum("unique_students") },
                  { title: <Tooltip title={`% lượt ghi danh có vào môn trong ${windowPhrase(win)}`}><span className="has-tip">Độ phủ ({windowLabel(win)})</span></Tooltip>,
                    dataIndex: "eng_reach", align: "right", sorter: sortNum("eng_reach"),
                    render: (v, r) => (v == null ? "–" : <>{fmtPercent(v)} <DeltaArrow metricKey="reach" delta={r.eng?.reach?.delta} win={win} /></>) },
                  { title: <Tooltip title={`Trong các bài có hạn nộp rơi vào ${windowPhrase(win)}: % (sinh viên, bài) nộp trước hạn`}><span className="has-tip">Nộp đúng hạn</span></Tooltip>,
                    dataIndex: "eng_ontime", align: "right", sorter: sortNum("eng_ontime"),
                    render: (v, r) => (v == null ? "–" : <>{fmtPercent(v)} <DeltaArrow metricKey="ontime" delta={r.eng?.ontime?.delta} win={win} /></>) },
                  { title: <Tooltip title="% (sinh viên, bài) đã quá hạn mà sinh viên không mở xem cũng không nộp – càng thấp càng tốt"><span className="has-tip">Bỏ qua bài</span></Tooltip>,
                    dataIndex: "eng_skip", align: "right", sorter: sortNum("eng_skip"),
                    render: (v, r) => (v == null ? "–" : <>{fmtPercent(v)} <DeltaArrow metricKey="skip" delta={r.eng?.skip?.delta} win={win} /></>) },
                  { title: "Chuyên cần", dataIndex: "avg_attendance_rate", align: "right", render: (v) => fmtPercent(v, 1, "–"), sorter: sortNum("avg_attendance_rate") },
                  { title: "% Nguy cơ cao", dataIndex: "red_rate", align: "right", sorter: sortNum("red_rate"),
                    render: (v) => <span style={{ color: RISK.RED.ink }}>{fmtPercent(v)}</span> },
                  { title: "So với tuần trước", dataIndex: "red_rate_delta_week", align: "right", sorter: sortNum("red_rate_delta_week"),
                    render: (v) => (v == null ? "–" : <Delta value={v} suffix="" />) },
                  { title: "Môn dùng luật riêng", dataIndex: "custom_rule_courses", align: "right", sorter: sortNum("custom_rule_courses") },
                ]} />
              {allFaculties.length > MANY_FACULTIES && (
                <a role="button" style={{ display: "inline-block", marginTop: 8 }} onClick={() => setShowAll((v) => !v)}>
                  {showAll ? `Chỉ hiện ${TOP_FACULTIES} ${unitLabel} lớn nhất` : `Xem tất cả ${allFaculties.length} ${unitLabel}`}
                </a>
              )}
            </>
          )}
      </div>

      {/* ------------------------------------------------------------------ IV */}
      <Section title="Tổng quan lưu lượng truy cập"
        sub={`Hoạt động toàn hệ thống ngày ${asOf ? asOf.format("DD/MM/YYYY") : "–"} (00:00 – ${asOf ? asOf.format("HH:mm") : "–"}) · không phụ thuộc bộ lọc học kỳ / bộ môn`}
        extra={<Link className="ov-detail-link" to={`/admin/traffic${search}`}>Xem chi tiết tại mục Lưu lượng →</Link>} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: 16 }}>
        <div className="ov-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div className="ov-panel-title" style={{ margin: 0 }}>Lưu lượng truy cập theo giờ</div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <MetricInfo metric="traffic" />
              <Segmented size="small" value={trafficView} onChange={setTrafficView}
                options={[{ label: "Biểu đồ", value: "chart" }, { label: "Bảng", value: "table" }]} />
            </div>
          </div>
          {traffic.error ? <Alert type="error" showIcon style={{ marginTop: 12 }} message={errorText(traffic.error)} />
            : traffic.isLoading || !filters ? <Skeleton active paragraph={{ rows: 6 }} />
              : !dayHours.length ? <div className="no-data" style={{ marginTop: 12 }}>Chưa có dữ liệu lưu lượng của ngày này</div>
                : trafficView === "table"
                  ? <Table size="small" style={{ marginTop: 12 }} rowKey="stat_hour" dataSource={dayHours}
                    columns={trafficColumnsFor(dayHours)} scroll={{ x: "max-content" }} pagination={{ pageSize: 8, showSizeChanger: false, showTotal: pageRange("giờ") }} />
                  : <div className={traffic.isFetching ? "is-fetching" : undefined} style={{ height: 260, marginTop: 8 }}>
                    <HourlyTrafficCombo items={dayHours} peakHour={ts?.peak.stat_hour} />
                  </div>}
        </div>
        <div className="ov-panel">
          <div className="ov-panel-title">Bảng tóm tắt chỉ số lưu lượng</div>
          {traffic.isLoading || !filters ? <Skeleton active paragraph={{ rows: 5 }} /> : !ts
            ? <div className="no-data">Chưa có dữ liệu lưu lượng của ngày này</div> : (
              <div className="ov-summary-table-wrap"><table className="ov-summary-table">
                <thead>
                  <tr><th>Chỉ số</th><th>Thời điểm</th><th>Người online (TB trong giờ)</th><th>Lượt hoạt động</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td><Tooltip title="Giờ có nhiều lượt hoạt động nhất trong ngày (cùng quy tắc với thẻ KPI)"><span className="has-tip">Giờ cao điểm nhất</span></Tooltip></td>
                    <td>{fmtDateTime(ts.peak.stat_hour)}</td>
                    <td>{fmtDecimal(ts.peak.avg_online, 1)} người · đỉnh {fmtInt(ts.peak.peak_online)}</td>
                    <td>{fmtInt(ts.peak.requests)} lượt</td>
                  </tr>
                  <tr>
                    <td><Tooltip title={`Trung vị của ${ts.completeHours} giờ đã trọn trong ngày (không tính giờ đang chạy dở)`}><span className="has-tip">Mức bình thường (trung vị)</span></Tooltip></td>
                    <td>{ts.completeHours} giờ đã trọn</td>
                    <td>{fmtDecimal(ts.normal.avg_online, 1)} người</td>
                    <td>{fmtDecimal(ts.normal.requests, ts.normal.requests % 1 ? 1 : 0)} lượt / giờ</td>
                  </tr>
                  <tr>
                    <td><Tooltip title="Giờ đã trọn có ít lượt hoạt động nhất trong ngày; các giờ liền nhau cùng mức thấp nhất được gộp thành khoảng"><span className="has-tip">Giờ thấp điểm nhất</span></Tooltip></td>
                    <td>{ts.low.ranges.join(", ")}</td>
                    <td>{fmtDecimal(ts.low.avg_online, 1)} người</td>
                    <td>{fmtInt(ts.low.requests)} lượt / giờ</td>
                  </tr>
                  <tr>
                    <td>Tổng lượt hoạt động</td>
                    <td>Từ 00:00 tới {asOf?.format("HH:mm")}</td>
                    <td>{k ? <>Gần nhất: {fmtInt(k.current_online)} người{k.current_online_at ? ` (lúc ${fmtHour(k.current_online_at)})` : ""}</> : "–"}</td>
                    <td><b>{fmtInt(ts.total)} lượt</b></td>
                  </tr>
                </tbody>
              </table></div>
            )}
        </div>
      </div>
    </>
  );
}
