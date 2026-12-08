/**
 * Trang Tổng quan (đề xuất mục 3.1): câu hỏi chính "Khoa đang có bao nhiêu sinh viên cần giúp, ở bộ môn nào?"
 *   1. KPI (4 thẻ) → 2. Tỷ lệ Nguy cơ cao qua các tuần → 3. Bộ môn nào cần chú ý? → liên kết trang Lưu lượng.
 * R2, R3 (kế hoạch E3.11): bỏ thẻ "Online hiện tại", "Giờ nhiều hoạt động nhất hôm nay" và hai khối lưu lượng
 * (trùng trang Lưu lượng, dữ liệu yếu). Nhấn một Khoa / bộ môn để mở trang Khoa (URL riêng).
 */
import { useQueryClient } from "@tanstack/react-query";
import { App, Button, Col, Dropdown, Row, Table } from "antd";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { downloadFile, errorMessage } from "../../api/client.js";
import { useFacultyCompare, useKpis } from "../../api/hooks.js";
import { ComparisonColumns, RiskShareBars, VolumeColumns, chartHeight } from "../../charts/ComparisonCharts.jsx";
import { Delta, KpiCard, PageQuestion, QuestionBlock } from "../../components/common.jsx";
import DataScopeLine from "../../components/DataScopeLine.jsx";
import LevelBreadcrumb from "../../components/LevelBreadcrumb.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import TermFilterBar from "../../components/TermFilterBar.jsx";
import { RISK } from "../../theme/tokens.js";
import { compareGroups, kpiRed } from "../../utils/conclusions.js";
import { fmtInt, fmtPercent } from "../../utils/format.js";
import useTerm from "../../utils/useTerm.js";
import { useVisibleColumns } from "../../components/table/ColumnPicker.jsx";

const MANY_FACULTIES = 8;
const TOP_FACULTIES = 10;

const EXPORTS = [
  { key: "enrollment:xlsx", label: "Báo cáo quy mô & tương tác – Excel" },
  { key: "enrollment:pdf", label: "Báo cáo quy mô & tương tác – PDF" },
  { key: "risk:xlsx", label: "Báo cáo cảnh báo sinh viên – Excel" },
  { key: "risk:pdf", label: "Báo cáo cảnh báo sinh viên – PDF" },
];

export default function AdminOverview() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { term, setTerm, search, filters } = useTerm();
  const [exporting, setExporting] = useState(false);
  const [focusLevel, setFocusLevel] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const kpis = useKpis(term);
  const compare = useFacultyCompare(term);
  // Chỉ có một khoa (dữ liệu thật của Khoa CNTT): so sánh các bộ môn / chuyên ngành của khoa đó thay cho các khoa
  const onlyOneFaculty = (compare.data?.items ?? []).length === 1;
  const departments = useFacultyCompare(term, "department", onlyOneFaculty);

  const k = kpis.data;
  const school = compare.data?.school;
  const byDepartment = onlyOneFaculty && (departments.data?.items ?? []).length > 1;
  const allFaculties = (byDepartment ? departments.data?.items : compare.data?.items) ?? [];
  const unitLabel = byDepartment ? "bộ môn / chuyên ngành" : "khoa";
  // Chỉ một khoa: "trung bình toàn trường" chính là trung bình của khoa đó – gọi đúng tên
  const avgLabel = onlyOneFaculty ? "toàn khoa" : "toàn trường";
  const labelKey = byDepartment ? "group_name" : "faculty_name";
  // Hơn 8 khoa: biểu đồ tự chuyển thanh ngang; mặc định hiện 10 khoa đầu (theo quy mô) kèm "Xem tất cả" (Mục 3.2)
  // B4: ghi số SV (lượt ghi danh) cạnh tên – đơn vị nhỏ dễ dao động
  const faculties = (!showAll && allFaculties.length > MANY_FACULTIES ? allFaculties.slice(0, TOP_FACULTIES) : allFaculties)
    .map((f) => ({ ...f, [labelKey]: f[labelKey], chart_label: `${f[labelKey]} – ${fmtInt(f.enrolled)} lượt` }));
  const rateKey = focusLevel ? `${focusLevel.toLowerCase()}_rate` : null;
  const highlight = rateKey && school?.[rateKey] != null
    ? (f) => f[rateKey] != null && Number(f[rateKey]) > Number(school[rateKey]) : undefined;
  const highlightNote = focusLevel && school
    ? `Tỷ lệ ${RISK[focusLevel].label.toLowerCase()} cao hơn trung bình ${avgLabel} (${fmtPercent(school[rateKey])})` : undefined;
  // So sánh theo bộ môn / chuyên ngành: mở trang khoa đã lọc sẵn đúng bộ môn vừa nhấn
  const openFaculty = (f) => navigate(`/admin/faculties/${f.faculty_id}${search}${
    byDepartment && f.group_name ? `${search ? "&" : "?"}dept=${encodeURIComponent(f.group_name)}` : ""}`);

  async function onExport({ key }) {
    const [reportType, format] = key.split(":");
    setExporting(true);
    try {
      const name = await downloadFile("/admin/reports/export", { report_type: reportType, format, ...term }, `bao_cao.${format}`);
      message.success(`Đã tải ${name}`);
    } catch (err) {
      message.error(await errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  const redDelta = k?.red_rate_prev_week == null ? null : Number(k.red_rate) - Number(k.red_rate_prev_week);
  const onlyOne = onlyOneFaculty;
  const customCourses = allFaculties.reduce((n, f) => n + (f.custom_rule_courses ?? 0), 0);

  const compareColumnDefs = [
                { title: byDepartment ? "Bộ môn / Chuyên ngành" : "Khoa", dataIndex: labelKey, render: (v) => <b>{v}</b> },
                { title: "Số môn", dataIndex: "course_count", align: "right" },
                { title: "Lượt ghi danh", dataIndex: "enrolled", align: "right", render: fmtInt },
                { title: "SV duy nhất", dataIndex: "unique_students", align: "right", render: fmtInt, optional: true, pickLabel: "SV duy nhất" },
                { title: "Hoạt động 14 ngày", dataIndex: "active_14d_rate", align: "right", render: (v) => fmtPercent(v) },
                { title: "Nộp bài", dataIndex: "avg_submission_rate", align: "right", render: (v) => fmtPercent(v, 1, "–") },
                { title: "Chuyên cần", dataIndex: "avg_attendance_rate", align: "right", render: (v) => fmtPercent(v, 1, "–"), optional: true, pickLabel: "Chuyên cần" },
                { title: "% Nguy cơ cao", dataIndex: "red_rate", align: "right",
                  render: (v) => <span style={{ color: RISK.RED.ink }}>{fmtPercent(v)}</span> },
                { title: "So với tuần trước", dataIndex: "red_rate_delta_week", align: "right",
                  render: (v) => <Delta value={v} suffix="" /> },
                { title: "Môn dùng luật riêng", dataIndex: "custom_rule_courses", align: "right", optional: true, pickLabel: "Môn dùng luật riêng" },
  ];
  const { visible: compareColumns, picker: comparePicker } = useVisibleColumns("so-sanh-bo-mon", compareColumnDefs);
  return (
    <>
      <LevelBreadcrumb level="school" search={search} />
      <div className="filter-bar">
        <TermFilterBar filters={filters} term={term} onTermChange={setTerm} facultyId={undefined}
          onFacultyChange={(id) => id && navigate(`/admin/faculties/${id}${search}`)}
          onDepartmentChange={(id) => {          // chỉ một khoa: chọn bộ môn -> trang Khoa lọc sẵn bộ môn đó
            const d = (filters?.departments ?? []).find((x) => x.id === id);
            if (d) navigate(`/admin/faculties/${d.faculty_id}${search}${search ? "&" : "?"}dept=${encodeURIComponent(d.name)}`);
          }} />
        <span className="spacer" />
        <Button onClick={() => queryClient.invalidateQueries()}>Làm mới</Button>
        <Dropdown menu={{ items: EXPORTS, onClick: onExport }} disabled={!term}>
          <Button type="primary" loading={exporting}>Xuất báo cáo</Button>
        </Dropdown>
      </div>

      <PageQuestion scope={<DataScopeLine />}>
        {onlyOneFaculty ? "Khoa đang có bao nhiêu sinh viên cần giúp, ở bộ môn nào?" : "Trường đang có bao nhiêu sinh viên cần giúp, ở khoa nào?"}
      </PageQuestion>

      <Row gutter={[16, 16]}>
        <Col span={24}>
        <QuestionBlock bare testId="khoi-kpi"
          question={onlyOneFaculty ? "Khoa có bao nhiêu sinh viên cần giúp?" : "Trường có bao nhiêu sinh viên cần giúp?"}
          loading={!k}
          conclusion={k ? kpiRed({ red: k.red_students, total: k.total_enrolled, prevRate: k.red_rate_prev_week }) : null}>
        <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <KpiCard label="Tổng môn học" loading={!k} value={fmtInt(k?.total_courses)}
            hint={byDepartment ? `1 khoa · ${fmtInt(allFaculties.length)} bộ môn / chuyên ngành` : `${fmtInt((compare.data?.items ?? []).length)} khoa`} detail={`Năm học ${term?.academic_year ?? ""} · HK${term?.semester ?? ""}`} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <KpiCard label="SV đăng ký" loading={!k} value={fmtInt(k?.total_enrolled)} hint={`${fmtInt(k?.unique_students)} sinh viên`}
            detail="Số lớn là lượt ghi danh (một sinh viên học nhiều môn được tính nhiều lần); số nhỏ là số sinh viên khác nhau"
            info="enrolled" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <KpiCard label="SV hoạt động 14 ngày qua" loading={!k} value={fmtInt(k?.total_active_14d)}
            hint={k ? `${fmtInt(k.total_active_14d)}/${fmtInt(k.total_enrolled)} lượt (${fmtPercent(k.active_14d_rate)})` : undefined}
            detail="Lượt ghi danh có ít nhất một thao tác trong môn trong 14 ngày gần nhất (B9: thay tỷ lệ tương tác từ đầu kỳ, gần như luôn ~100%)"
            info="active_14d_rate" />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <KpiCard label="SV nguy cơ cao" loading={!k} accent={RISK.RED.color} value={fmtInt(k?.red_students)}
            hint={<>{fmtPercent(k?.red_rate)} · <Delta value={redDelta} /></>} info="risk_level"
            detail="Tỷ lệ tính trên lượt ghi danh; so với số liệu 7 ngày trước" />
        </Col>
        </Row>
        </QuestionBlock>
        </Col>

        <Col span={24}>
          <RiskOverviewPanel title="toàn trường" loading={!school}
            summary={school ? { red: school.red, yellow: school.yellow, green: school.green, total: school.enrolled } : null}
            trend={{ term }} focusLevel={focusLevel} onFocusLevel={setFocusLevel}
            ruleNote={school ? `${customCourses}/${school.course_count} môn trong trường dùng luật cảnh báo riêng do giảng viên đặt; số Đỏ/Vàng/Xanh của các môn đó được chấm theo luật riêng.` : undefined} />
        </Col>

        <Col span={24}>
          <QuestionBlock question={byDepartment ? "Bộ môn nào cần chú ý?" : "Khoa nào cần chú ý?"} bare testId="khoi-so-sanh"
            conclusion={allFaculties.length ? compareGroups(allFaculties.map((f) => ({ label: f[labelKey], rate: f.red_rate, n: f.enrolled })),
              { units: unitLabel }) : null}
            info={{ keys: ["enrolled", "unique_students", "active_14d_rate", "risk_level"],
              note: school ? `${customCourses}/${school.course_count} môn dùng luật cảnh báo riêng (cột "Môn dùng luật riêng" trong bảng).` : undefined }}
            loading={compare.isLoading || (onlyOneFaculty && departments.isLoading)}>
            {byDepartment && <div className="muted" style={{ marginBottom: 8 }}>Học kỳ này chỉ có dữ liệu của 1 khoa nên so sánh các bộ môn / chuyên ngành của khoa đó. Nhấn vào một cột hoặc dòng để xem các môn của bộ môn / chuyên ngành đó.</div>}
            {onlyOne && !byDepartment && <div className="muted" style={{ marginBottom: 8 }}>Học kỳ này mới có dữ liệu của 1 khoa.</div>}
            {highlightNote && (
              <div className="focus-note" style={{ marginBottom: 8 }}>
                Đang tô nổi các {unitLabel} có tỷ lệ <b>{RISK[focusLevel].label.toLowerCase()}</b> cao hơn trung bình {avgLabel}
                ({fmtPercent(school[rateKey])}). <a role="button" onClick={() => setFocusLevel(null)}>Bỏ chọn</a>
              </div>
            )}
            <Row gutter={[24, 16]}>
              <Col xs={24} lg={8}>
                <div className="chart-title">Quy mô (lượt ghi danh)</div>
                <div style={{ height: chartHeight(faculties.length) }}>
                  <VolumeColumns items={faculties} labelKey="chart_label" onSelect={openFaculty}
                    highlight={highlight} highlightNote={highlightNote} />
                </div>
              </Col>
              <Col xs={24} lg={8}>
                <div className="chart-title">% SV hoạt động 14 ngày qua</div>
                <div style={{ height: chartHeight(faculties.length) }}>
                  <ComparisonColumns items={faculties} labelKey="chart_label" valueKey="active_14d_rate" label="% SV hoạt động 14 ngày qua"
                    reference={school?.active_14d_rate != null ? { value: Number(school.active_14d_rate), label: `TB ${avgLabel} ${fmtPercent(school.active_14d_rate)}` } : undefined}
                    onSelect={openFaculty} highlight={highlight} highlightNote={highlightNote} />
                </div>
              </Col>
              <Col xs={24} lg={8}>
                <div className="chart-title">Phân bố mức rủi ro</div>
                <div style={{ height: chartHeight(faculties.length) }}>
                  <RiskShareBars items={faculties} labelKey="chart_label" onSelect={openFaculty}
                    highlight={highlight} highlightNote={highlightNote} />
                </div>
              </Col>
            </Row>
            <div style={{ marginTop: 16 }}>{comparePicker}</div>
            <Table style={{ marginTop: 8 }} size="middle" rowKey="group_id" pagination={false} dataSource={faculties}
              scroll={{ x: "max-content" }}
              onRow={(row) => ({ onClick: () => openFaculty(row), style: { cursor: "pointer" } })}
              rowClassName={(row) => (highlight?.(row) ? "row-focus" : "")}
              columns={compareColumns} />
            {allFaculties.length > MANY_FACULTIES && (
              <a role="button" style={{ display: "inline-block", marginTop: 8 }} onClick={() => setShowAll((v) => !v)}>
                {showAll ? `Chỉ hiện ${TOP_FACULTIES} ${unitLabel} lớn nhất` : `Xem tất cả ${allFaculties.length} ${unitLabel}`}
              </a>
            )}
          </QuestionBlock>
        </Col>

        <Col span={24}>
          <div className="muted" data-role="link-traffic">
            Lưu lượng hệ thống (giờ đông, giờ vắng): xem trang <Link to="/admin/traffic">Lưu lượng</Link>.
          </div>
        </Col>
      </Row>
    </>
  );
}
