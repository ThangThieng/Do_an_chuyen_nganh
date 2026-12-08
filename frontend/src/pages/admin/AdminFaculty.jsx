/**
 * Trang Khoa / Bộ môn (đề xuất mục 3.2): câu hỏi chính "Trong bộ môn này, môn nào cần chú ý?"
 *   1 KPI → 2 "Môn nào nhiều sinh viên Nguy cơ cao nhất?" (B4: sĩ số cạnh tên, ◇ lớp dưới 20 SV, Ẩn lớp nhỏ, Xếp theo số em)
 *   → 3 "Môn nào sinh viên ít hoạt động, ít nộp bài?" → 4 tỷ lệ Nguy cơ cao theo tuần (B1, B2) → 5 Danh sách môn (H9).
 * Nhấn môn -> trang Môn học.
 */
import { Alert, Col, Input, Row, Segmented, Select, Switch } from "antd";
import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { errorText } from "../../api/client.js";
import { useFacultyCourses } from "../../api/hooks.js";
import { ComparisonColumns, RiskShareBars, chartHeight } from "../../charts/ComparisonCharts.jsx";
import { CourseTable } from "../../components/CourseTables.jsx";
import { Delta, KpiCard } from "../../components/common.jsx";
import LevelBreadcrumb from "../../components/LevelBreadcrumb.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import TermFilterBar from "../../components/TermFilterBar.jsx";
import { RISK } from "../../theme/tokens.js";
import { fmtInt, fmtPercent, share } from "../../utils/format.js";
import useTerm from "../../utils/useTerm.js";
import { PageQuestion, QuestionBlock } from "../../components/common.jsx";
import DataScopeLine from "../../components/DataScopeLine.jsx";
import { SMALL_CLASS, compareGroups, kpiRed } from "../../utils/conclusions.js";

const METRICS = {
  // B9 (kế hoạch E5.09): % SV hoạt động 14 ngày thay tỷ lệ tương tác từ đầu kỳ (bão hòa ~100%)
  active_14d_rate: { label: "Hoạt động 14 ngày", ref: "avg_active_14d_rate", info: "active_14d_rate" },
  assignment_submission_rate: { label: "Nộp bài", ref: "avg_submission_rate", info: "submission_rate" },
};
// R4 (đề xuất 4.4, kế hoạch E3.12): bỏ lựa chọn "Chuyên cần" – chỉ 9/38 môn có dữ liệu chuyên cần, so sánh không có nghĩa.
// Khoa có hơn 25 môn: biểu đồ mặc định hiện 15 môn thấp nhất theo chỉ số đang chọn, kèm "Xem tất cả" (Mục 3.3)
const MANY_COURSES = 25;
const TOP_N = 15;

export default function AdminFaculty() {
  const { facultyId } = useParams();
  const navigate = useNavigate();
  const { term, setTerm, search, filters } = useTerm();
  const [metric, setMetric] = useState("active_14d_rate");
  const [params] = useSearchParams();
  const [dept, setDept] = useState(params.get("dept") || undefined);   // ?dept=: mở từ khối so sánh bộ môn
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [focusLevel, setFocusLevel] = useState(null);
  const [hideSmall, setHideSmall] = useState(false);       // B4: ẩn lớp dưới 20 SV
  const [riskSort, setRiskSort] = useState("rate");        // B4: xếp theo tỷ lệ | số em Nguy cơ cao
  const courses = useFacultyCourses(Number(facultyId), term);
  const all = courses.data?.items ?? [];
  // Đang lọc một bộ môn: KPI, biểu đồ tròn, xu hướng, đường trung bình đều tính riêng bộ môn đó (cùng khóa truy vấn
  // với `courses` khi không lọc nên không gọi API hai lần)
  const deptId = dept ? all.find((c) => c.category_name === dept)?.category_id : undefined;
  const scoped = useFacultyCourses(Number(facultyId), term, "active_rate", "desc", deptId);
  // Dữ liệu chỉ có một khoa: "toàn trường" trùng với khoa -> không hiện các dòng so sánh với toàn trường
  const singleFaculty = (filters?.faculties ?? []).length === 1;
  const vsSchool = (text) => (singleFaculty ? undefined : text);
  const summary = scoped.data?.summary ?? (dept ? undefined : courses.data?.summary);
  const openCourse = (c) => navigate(`/admin/courses/${c.course_id}${search}`);

  const filtered = useMemo(() => all
    .filter((c) => !dept || c.category_name === dept)
    .filter((c) => !query || `${c.shortname} ${c.fullname}`.toLowerCase().includes(query.toLowerCase()))
    .map((c) => ({ ...c, label: `${c.enrolled < SMALL_CLASS ? "◇ " : ""}${c.shortname} – ${c.enrolled} SV` })), [all, dept, query]);
  const limited = !showAll && filtered.length > MANY_COURSES;
  const byMetric = useMemo(() => {
    const withData = filtered.filter((c) => c[metric] != null).sort((a, b) => Number(a[metric]) - Number(b[metric]));
    return limited ? withData.slice(0, TOP_N) : withData;
  }, [filtered, metric, limited]);
  const byRisk = useMemo(() => {
    const key = riskSort === "count" ? "red_count" : "red_rate";
    const sorted = filtered.filter((c) => !hideSmall || c.enrolled >= SMALL_CLASS)
      .sort((a, b) => Number(b[key] ?? 0) - Number(a[key] ?? 0));
    return limited ? sorted.slice(0, TOP_N) : sorted;
  }, [filtered, limited, hideSmall, riskSort]);
  const smallCount = filtered.filter((c) => c.enrolled < SMALL_CLASS).length;
  const noData = filtered.filter((c) => c[metric] == null).length;
  const departments = [...new Set(all.map((c) => c.category_name))];

  if (courses.error) {
    return <Alert type="error" showIcon message="Không mở được khoa" description={errorText(courses.error)} />;
  }
  const facultyName = courses.data?.summary?.faculty_name ?? "Khoa";
  const unit = dept ? "bộ môn" : "khoa";                 // đơn vị đang xem trong các chú thích "trung bình …"
  const scopeName = dept ?? facultyName;
  const m = METRICS[metric];
  // Nhấn lát cắt biểu đồ tròn của khoa -> tô nổi các môn có tỷ lệ mức đó cao hơn trung bình khoa (Mục 3.2–3.3)
  const rateKey = focusLevel ? `${focusLevel.toLowerCase()}_rate` : null;
  const facultyRate = focusLevel && summary?.enrolled
    ? (100 * summary[focusLevel.toLowerCase()]) / summary.enrolled : null;
  const highlight = facultyRate != null ? (c) => c[rateKey] != null && Number(c[rateKey]) > facultyRate : undefined;
  const highlightNote = facultyRate != null
    ? `Tỷ lệ ${RISK[focusLevel].label.toLowerCase()} cao hơn trung bình ${unit} (${fmtPercent(facultyRate)})` : undefined;

  return (
    <>
      <LevelBreadcrumb level="faculty" faculty={{ id: facultyId, name: facultyName }} dept={dept} search={search} />
      <div className="filter-bar">
        <TermFilterBar filters={filters} term={term} onTermChange={setTerm} facultyId={Number(facultyId)}
          onFacultyChange={(id) => navigate(id ? `/admin/faculties/${id}${search}` : `/admin${search}`)} />
        <Select allowClear placeholder="Bộ môn / Chuyên ngành: tất cả" style={{ width: 260 }} value={dept} onChange={setDept}
          aria-label="Lọc bộ môn / chuyên ngành" options={departments.map((d) => ({ value: d, label: d }))} />
      </div>

      <PageQuestion scope={<DataScopeLine />}>
        {singleFaculty ? `Trong ${dept ? `bộ môn ${dept}` : "các bộ môn của khoa"}, môn nào cần chú ý?` : `Trong ${facultyName}, môn nào cần chú ý?`}
      </PageQuestion>
      <Row gutter={[16, 16]}>
        <Col span={24}>
        <QuestionBlock bare testId="khoi-kpi" loading={!summary}
          question={singleFaculty ? (dept ? "Bộ môn có bao nhiêu sinh viên cần giúp?" : "Các bộ môn có bao nhiêu sinh viên cần giúp?") : "Khoa có bao nhiêu sinh viên cần giúp?"}
          conclusion={summary ? kpiRed({ red: summary.red, total: summary.enrolled,
            prevRate: summary.red_rate != null && summary.red_rate_delta_week != null ? Number(summary.red_rate) - Number(summary.red_rate_delta_week) : null }) : null}>
        <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={5}>
          <KpiCard label="Số môn" loading={!summary} value={fmtInt(summary?.course_count)}
            hint={dept ? `của ${dept}` : `${departments.length} bộ môn / chuyên ngành`} />
        </Col>
        <Col xs={24} sm={12} xl={5}>
          <KpiCard label="Lượt ghi danh" loading={!summary} value={fmtInt(summary?.enrolled)}
            hint={singleFaculty ? `${fmtInt(summary?.unique_students)} sinh viên`
              : `${fmtPercent(share(summary?.enrolled, summary?.school_enrolled), 0)} toàn trường`}
            detail={`${fmtInt(summary?.unique_students)} sinh viên khác nhau${vsSchool(`; toàn trường ${fmtInt(summary?.school_enrolled)} lượt ghi danh`) ?? ""}`}
            info="enrolled" />
        </Col>
        <Col xs={24} sm={12} xl={5}>
          <KpiCard label="Hoạt động 14 ngày qua" loading={!summary} value={fmtPercent(summary?.avg_active_14d_rate)}
            hint={summary ? `${fmtInt(summary.active_14d)}/${fmtInt(summary.enrolled)} lượt${vsSchool(` · toàn trường ${fmtPercent(summary.school_active_14d_rate)}`) ?? ""}` : undefined}
            info="active_14d_rate" />
        </Col>
        <Col xs={24} sm={12} xl={4}>
          <KpiCard label="Nộp bài" loading={!summary} value={fmtPercent(summary?.avg_submission_rate)}
            hint={vsSchool(`toàn trường ${fmtPercent(summary?.school_submission_rate)}`)}
            detail={`Chuyên cần của khoa ${fmtPercent(summary?.avg_attendance_rate)}${vsSchool(`, toàn trường ${fmtPercent(summary?.school_attendance_rate)}`) ?? ""}`}
            info="submission_rate" />
        </Col>
        <Col xs={24} sm={12} xl={5}>
          <KpiCard label="SV nguy cơ cao" loading={!summary} accent={RISK.RED.color} value={fmtInt(summary?.red)}
            hint={<>{fmtPercent(summary?.red_rate)} · <Delta value={summary?.red_rate_delta_week} /></>}
            detail={`${vsSchool(`Toàn trường ${fmtPercent(summary?.school_red_rate)}. `) ?? ""}${summary?.custom_rule_courses ? `${summary.custom_rule_courses} môn dùng luật cảnh báo riêng.` : ""}`}
            info="risk_level" />
        </Col>
        </Row>
        </QuestionBlock>
        </Col>

        <Col span={24}>
          <QuestionBlock question="Môn nào nhiều sinh viên Nguy cơ cao nhất?" bare loading={courses.isLoading} testId="khoi-mon-do"
            conclusion={filtered.length ? compareGroups(filtered.map((c) => ({ label: c.shortname, rate: c.red_rate, n: c.enrolled })),
              { units: "môn" }) : null}
            info={{ keys: ["risk_level"], note: summary ? `${summary.custom_rule_courses}/${summary.course_count} môn của ${unit} dùng luật cảnh báo riêng.` : undefined }}
            extra={(
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <Segmented size="small" value={riskSort} onChange={setRiskSort}
                  options={[{ label: "Xếp theo tỷ lệ", value: "rate" }, { label: "Xếp theo số em", value: "count" }]} />
                <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
                  <Switch size="small" checked={hideSmall} onChange={setHideSmall} aria-label="Ẩn lớp dưới 20 SV" /> Ẩn lớp dưới {SMALL_CLASS} SV
                </label>
              </div>
            )}
            note={smallCount ? `◇ lớp dưới ${SMALL_CLASS} SV (${smallCount} môn): mỗi em đã hơn 5 điểm %, tỷ lệ dễ dao động.` : undefined}>
            {highlightNote && (
              <div className="focus-note" style={{ marginBottom: 8 }}>
                Đang tô nổi các môn có tỷ lệ <b>{RISK[focusLevel].label.toLowerCase()}</b> cao hơn trung bình {unit}
                ({fmtPercent(facultyRate)}). <a role="button" onClick={() => setFocusLevel(null)}>Bỏ chọn</a>
              </div>
            )}
            <div style={{ height: chartHeight(byRisk.length, "horizontal") }}>
              <RiskShareBars items={byRisk} labelKey="label" orientation="horizontal" onSelect={openCourse}
                countKeys={{ RED: "red_count", YELLOW: "yellow_count", GREEN: "green_count" }}
                highlight={highlight} highlightNote={highlightNote} />
            </div>
            {filtered.length > MANY_COURSES && (
              <a role="button" onClick={() => setShowAll((v) => !v)}>
                {showAll ? `Chỉ hiện ${TOP_N} môn đầu` : `Xem tất cả ${filtered.length} môn`}
              </a>
            )}
          </QuestionBlock>
        </Col>

        <Col span={24}>
          <QuestionBlock question="Môn nào sinh viên ít hoạt động, ít nộp bài?" bare loading={courses.isLoading} testId="khoi-so-sanh-mon"
            conclusion={byMetric.length ? (() => {
              const low = byMetric[0];
              return `${low.shortname} có ${m.label.toLowerCase()} thấp nhất (${fmtPercent(low[metric])}, ${fmtInt(low.enrolled)} SV); trung bình ${unit} ${fmtPercent(summary?.[m.ref])}.`;
            })() : null}
            info={{ keys: [m.info] }}
            extra={(
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <Segmented size="small" value={metric} onChange={setMetric}
                  options={Object.entries(METRICS).map(([value, x]) => ({ value, label: x.label }))} />
                <Input.Search allowClear placeholder="Tìm môn" style={{ width: 180 }} onSearch={(v) => setQuery(v.trim())} />
              </div>
            )}
            note={noData > 0 ? `${noData} môn chưa có dữ liệu ${m.label.toLowerCase()} – không vẽ.` : undefined}>
            {dept && (
              <div className="muted" style={{ marginBottom: 8 }}>
                Đang xem riêng <b>{dept}</b>. <a role="button" onClick={() => setDept(undefined)}>Xem cả khoa</a>
              </div>
            )}
            <div style={{ height: chartHeight(byMetric.length, "horizontal") }}>
              <ComparisonColumns items={byMetric} labelKey="label" valueKey={metric} label={m.label}
                orientation="horizontal" onSelect={openCourse} highlight={highlight} highlightNote={highlightNote}
                reference={summary?.[m.ref] != null ? { value: Number(summary[m.ref]), label: `TB ${unit} ${fmtPercent(summary[m.ref])}` } : undefined} />
            </div>
          </QuestionBlock>
        </Col>

        <Col span={24}>
          <RiskOverviewPanel title={scopeName} loading={!summary}
            question={`Tỷ lệ Nguy cơ cao của ${dept ? "bộ môn" : unit} thay đổi thế nào qua các tuần?`}
            summary={summary ? { red: summary.red, yellow: summary.yellow, green: summary.green, total: summary.enrolled } : null}
            trend={{ term, facultyId: Number(facultyId), categoryId: deptId }} focusLevel={focusLevel} onFocusLevel={setFocusLevel}
            ruleNote={summary ? `${summary.custom_rule_courses}/${summary.course_count} môn của ${unit} dùng luật cảnh báo riêng do giảng viên đặt; số Đỏ/Vàng/Xanh của các môn đó được chấm theo luật riêng.` : undefined} />
        </Col>

        <Col span={24}>
          <QuestionBlock question="Danh sách môn" bare testId="danh-sach-mon">
            <CourseTable facultyId={Number(facultyId)} term={term} onPick={openCourse} department={dept} highlight={highlight} />
          </QuestionBlock>
        </Col>
      </Row>
    </>
  );
}
