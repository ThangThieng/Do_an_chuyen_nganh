/**
 * Trang Môn học – cấp Micro của quản trị viên (chỉ đọc), bố cục theo hình tham chiếu (09/12/2026):
 *   I.   Tóm tắt mức độ rủi ro: tổng SV + 3 thẻ Đỏ/Vàng/Xanh, so với tuần trước – /admin/courses/{id}/risk-summary
 *   II.  Biểu đồ tròn + xu hướng rủi ro của môn                                 – cùng summary + /admin/risk-trend?course_id=
 *   III. Hồ sơ tương tác: 6 thẻ chỉ số + phễu từng bài + dải tuần               – /admin/engagement/courses/{id}?window=
 *   IV.  Bảng cảnh báo / Tất cả sinh viên                                       – /admin/courses/{id}/risk-students, /students
 * Mở cửa sổ chi tiết sinh viên (?student=<id> trên URL). Không có số viết cứng. Gửi tin / đổi luật là việc của giảng viên.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Dropdown, Tabs } from "antd";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadFile, errorMessage, errorText } from "../../api/client.js";
import { useAdminRiskStudents, useAdminRiskSummary, useCourseStudents, useEngagementCourse } from "../../api/hooks.js";
import { CourseStudentsTable } from "../../components/CourseTables.jsx";
import { AssignmentFunnel, ENG_KEYS, MetricCard, WeeklyStrip, WindowPicker, useEngWindow, windowPhrase } from "../../components/Engagement.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import RiskStudentTable, { INITIAL_TABLE_STATE, studentParams } from "../../components/RiskStudentTable.jsx";
import StudentDetailModal from "../../components/StudentDetailModal.jsx";
import { RISK, RISK_LEVELS } from "../../theme/tokens.js";
import { fmtDate, fmtInt, fmtPercent, share } from "../../utils/format.js";
import useStudentParam from "../../utils/useStudentParam.js";
import useTerm from "../../utils/useTerm.js";
import "./AdminOverview.css";
import "./AdminFaculty.css";

const EXPORTS = [
  { key: "risk:xlsx", label: "Báo cáo cảnh báo sinh viên – Excel" },
  { key: "risk:pdf", label: "Báo cáo cảnh báo sinh viên – PDF" },
  { key: "enrollment:xlsx", label: "Báo cáo quy mô & tương tác – Excel" },
  { key: "enrollment:pdf", label: "Báo cáo quy mô & tương tác – PDF" },
];

const ICONS = {
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M15.5 5.2a3 3 0 0 1 0 5.6" /><path d="M17 14.3c1.9.6 3.1 2.2 3.5 4.7" /></>,
  RED: <><path d="M12 3.5 2.8 19.5h18.4z" /><path d="M12 10v4.2" /><path d="M12 17.2v.1" /></>,
  YELLOW: <><path d="M12 3.5 2.8 19.5h18.4z" /><path d="M12 10v4.2" /><path d="M12 17.2v.1" /></>,
  GREEN: <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6z" /><path d="m8.8 12 2.2 2.2 4.2-4.4" /></>,
  GRAY: <><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6" /><path d="M12 16.8v.1" /></>,
};

function Icon({ name, bg, fg }) {
  return (
    <span className="ov-kpi-icon" style={{ background: bg, color: fg }} aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{ICONS[name]}</svg>
    </span>
  );
}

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

export default function AdminCourse() {
  const { courseId } = useParams();
  const { term, search, filters } = useTerm();
  const [win, setWin] = useEngWindow();
  const eng = useEngagementCourse(courseId, win);
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  // Bảng cảnh báo mặc định chỉ hiện Nguy cơ cao + Cần lưu ý (đổi được ở ô "Mức")
  const [table, setTable] = useState({ ...INITIAL_TABLE_STATE, levels: ["RED", "YELLOW"] });
  const [tab, setTab] = useState("risk");
  const [exporting, setExporting] = useState(false);
  const [openUser, setOpenUser, closeUser] = useStudentParam();
  const update = (patch) => setTable((s) => ({ ...s, ...patch }));
  const summary = useAdminRiskSummary(courseId);
  const students = useAdminRiskStudents(courseId, studentParams(table));
  const headerQuery = useCourseStudents(courseId, { page: 1, page_size: 1 });
  const header = headerQuery.data?.course;
  const sum = summary.data;

  if (summary.error) {
    return <Alert type="error" showIcon message="Không mở được môn học" description={errorText(summary.error)} />;
  }

  async function onExport({ key }) {
    const [reportType, format] = key.split(":");
    setExporting(true);
    try {
      const name = await downloadFile("/admin/reports/export", { report_type: reportType, format,
        academic_year: header?.academic_year ?? term?.academic_year, semester: header?.semester ?? term?.semester,
        course_id: Number(courseId) }, `bao_cao.${format}`);
      message.success(`Đã tải ${name}`);
    } catch (err) {
      message.error(await errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const courseName = header ? `${header.shortname} – ${header.fullname}` : "Môn học";
  const deptLink = header ? `/admin/faculties/${header.faculty_id}${search}${search ? "&" : "?"}dept=${encodeURIComponent(header.category_name)}` : null;
  const warned = sum ? sum.red + sum.yellow : null;

  return (
    <>
      <nav className="fc-crumb" aria-label="Cấp xem">
        <Link to={`/admin${search}`}>Toàn trường</Link>
        <span className="sep" aria-hidden>›</span>
        {header ? <Link to={`/admin/faculties/${header.faculty_id}${search}`}>{header.faculty_name}</Link> : <span>Khoa</span>}
        {header?.category_name && <><span className="sep" aria-hidden>›</span><Link to={deptLink}>{header.category_name}</Link></>}
        <span className="sep" aria-hidden>›</span>
        {openUser ? <a role="button" onClick={closeUser}>{header?.shortname ?? "Môn học"}</a>
          : <span className="on" aria-current="page">{header?.shortname ?? "Môn học"}</span>}
        {openUser && <><span className="sep" aria-hidden>›</span><span className="on" aria-current="page">Sinh viên</span></>}
      </nav>

      <div className="filter-bar ov-filter">
        <div style={{ fontSize: 19, fontWeight: 650, color: "#111827" }}>Chi tiết môn học: {courseName}</div>
        <span className="spacer" />
        {header && (
          <span className="muted" title="Học kỳ của môn (theo danh mục Moodle)">
            Học kỳ {header.semester === 3 ? "hè" : header.semester} · {header.academic_year}
          </span>
        )}
        <Button onClick={() => queryClient.invalidateQueries()}>Làm mới</Button>
        <Dropdown menu={{ items: EXPORTS, onClick: onExport }} disabled={!header}>
          <Button type="primary" loading={exporting}>Xuất báo cáo</Button>
        </Dropdown>
      </div>

      {/* ------------------------------------------------------------------ I */}
      <Section no="I" title="Rủi ro sinh viên"
        sub={sum ? `Số liệu ngày ${fmtDate(sum.snapshot_date)} · luật cảnh báo ${sum.rule?.scope === "COURSE" ? `riêng của môn (${sum.rule.label})` : "mặc định của trường"}` : undefined} />
      <div className="ov-kpis" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))" }}>
        <div className="ov-kpi">
          <Icon name="users" bg="#e8f0fc" fg="#2563c9" />
          <div className="ov-kpi-body">
            <div className="ov-kpi-label">Tổng sinh viên</div>
            <div className="ov-kpi-value">{sum ? `${fmtInt(sum.total)} SV` : "–"}</div>
            <div className="ov-kpi-hint">sinh viên ghi danh hợp lệ được đánh giá</div>
          </div>
        </div>
        {RISK_LEVELS.map((level) => {
          const key = level.toLowerCase();
          const r = RISK[level];
          const prev = sum?.prev_week?.[key];
          const d = prev != null && sum ? sum[key] - prev : null;
          return (
            <div key={level} className="ov-kpi">
              <Icon name={level} bg="#ffffffaa" fg={r.ink} />
              <div className="ov-kpi-body">
                <div className="ov-kpi-label" style={{ color: r.ink }}>{r.label}</div>
                <div className="ov-kpi-value">{sum ? `${fmtInt(sum[key])} SV` : "–"}</div>
                <div className="ov-kpi-hint" style={{ justifyContent: "space-between" }}>
                  <span>{sum ? fmtPercent(share(sum[key], sum.total), 0) : ""}</span>
                  {d != null && (
                    <span className="muted" style={{ fontSize: 12 }}
                      title={`Ngày ${fmtDate(sum.snapshot_date)} so với 7 ngày trước (${fmtInt(prev)} SV)`}>
                      {d > 0 ? "+" : d < 0 ? "−" : "±"}{fmtInt(Math.abs(d))} SV so với tuần trước
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ------------------------------------------------------------------ II */}
      <Section no="II" title="Biểu đồ phân bố & xu hướng rủi ro" sub="Phân bố mức rủi ro hiện tại và xu hướng biến động theo thời gian" />
      <RiskOverviewPanel title={header?.shortname} loading={!sum} courseId={courseId} centerLabel="sinh viên"
        summary={sum ? { red: sum.red, yellow: sum.yellow, green: sum.green, gray: sum.gray, total: sum.total } : null}
        trend={{ term, courseId: Number(courseId) }} />

      {/* ------------------------------------------------------------------ III */}
      <Section no="III" title="Hồ sơ tương tác môn"
        sub={`Sinh viên có vào môn, xem tài liệu và nộp bài thế nào trong ${windowPhrase(win)} – màu theo so sánh với trung vị các môn trong khoa`}
        extra={<WindowPicker value={win} onChange={setWin} />} />
      <div className="ov-panel">
        {eng.error ? <Alert type="info" showIcon message="Chưa có số liệu tương tác của môn này" description={errorText(eng.error)} />
          : (
            <div className={eng.isFetching ? "is-fetching" : undefined}>
              <div className="eng-cards">
                {ENG_KEYS.map((key) => <MetricCard key={key} metricKey={key} m={eng.data?.course?.metrics?.[key]} win={win} />)}
              </div>
              {eng.data?.course?.small && (
                <div className="muted" style={{ marginTop: 8 }}>Môn có ít sinh viên ({fmtInt(eng.data.course.enrolled)}), tỷ lệ dễ dao động – chỉ nên tham khảo.</div>
              )}
              <div className="ov-panel-title" style={{ marginTop: 18 }}>Từng bài tập / bài kiểm tra</div>
              <AssignmentFunnel items={eng.data?.funnel} asOf={filters?.as_of} />
              <div className="ov-panel-title" style={{ marginTop: 18 }}>Sinh viên có vào môn theo tuần</div>
              <WeeklyStrip weeks={eng.data?.weekly} />
            </div>
          )}
      </div>

      {/* ------------------------------------------------------------------ IV */}
      <Section no="IV" title="Danh sách sinh viên & cảnh báo" sub="Danh sách chi tiết sinh viên và các cảnh báo học tập – nhấn một dòng để xem chi tiết" />
      <div className="ov-panel">
        <Tabs activeKey={tab} onChange={setTab} items={[
          { key: "risk", label: `Bảng cảnh báo${warned != null ? ` (${fmtInt(warned)})` : ""}`, children: (
            <RiskStudentTable variant="admin" state={table} setState={update} data={students.data} loading={students.isFetching}
              onOpen={setOpenUser} rule={sum?.rule} />) },
          { key: "all", label: `Tất cả sinh viên${sum ? ` (${fmtInt(sum.total)})` : ""}`,
            children: <CourseStudentsTable courseId={courseId} onPick={setOpenUser} /> },
        ]} />
      </div>
      {openUser && <StudentDetailModal readOnly courseId={courseId} userId={openUser} onClose={closeUser} />}
    </>
  );
}
