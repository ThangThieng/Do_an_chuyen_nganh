/**
 * GV – Cảnh báo, bố cục theo hình tham chiếu (12/2026):
 *   4 thẻ Tổng sĩ số / Nguy cơ cao / Cần lưu ý / An toàn · thẻ Tiêu chí rủi ro (C1–C3, tách 2 điểm / 1 điểm)
 *   · Tỷ lệ rủi ro (biểu đồ tròn) + Diễn biến mức rủi ro · Bảng cảnh báo sinh viên.
 * Số liệu: /teacher/courses/{id}/risk-summary (đếm trên fact_student_risk_summary của ngày số liệu mới nhất),
 * /risk-trend, /students. Không có số viết cứng.
 */
import { Alert, App, Button, Card, Dropdown, Segmented, Tooltip } from "antd";
import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { downloadFile, errorMessage, errorText } from "../../api/client.js";
import { useRiskStudents, useRiskSummary, useRiskTrend } from "../../api/hooks.js";
import RiskDoughnut from "../../charts/RiskDoughnut.jsx";
import RiskTrendChart, { trendTableColumns } from "../../charts/RiskTrendChart.jsx";
import { ChartCard } from "../../components/common.jsx";
import MetricInfo from "../../components/MetricInfo.jsx";
import RiskStudentTable, { INITIAL_TABLE_STATE, studentParams } from "../../components/RiskStudentTable.jsx";
import StudentDetailModal from "../../components/StudentDetailModal.jsx";
import { CRITERIA, RISK, RISK_LEVELS } from "../../theme/tokens.js";
import { fmtDate, fmtInt, fmtPercent, share } from "../../utils/format.js";
import useStudentParam from "../../utils/useStudentParam.js";
import "./TeacherRisk.css";

const CRIT_CODE = { attendance: "C1", inactivity: "C2", assignment: "C3" };
const pct = (v) => `${Math.round(Number(v) * 100)}%`;

/** Ngưỡng 1 điểm / 2 điểm của từng tiêu chí theo luật đang áp dụng cho môn (từ API, không viết cứng). */
function thresholdText(key, rule) {
  if (!rule) return "";
  const t = rule.thresholds;
  if (key === "attendance") return `1 điểm: vắng từ ${pct(t.absence_yellow)} · 2 điểm: vắng từ ${pct(t.absence_red)}`;
  if (key === "inactivity") {
    return `1 điểm: quá ${t.inactive_yellow_days} ngày chưa vào môn, hoặc lượt truy cập 14 ngày dưới ${pct(t.low_access_ratio)} trung vị lớp · 2 điểm: quá ${t.inactive_red_days} ngày hoặc chưa từng vào môn`;
  }
  return `1 điểm: thiếu từ ${pct(t.missing_yellow)} số bài đã tới hạn · 2 điểm: thiếu từ ${pct(t.missing_red)}`;
}

function MoreButton({ onClick, label = "Xem thêm" }) {
  return <Button size="small" className="more-btn" onClick={(e) => { e.stopPropagation(); onClick(); }}>{label} ›</Button>;
}

function StatCard({ label, value, tone, hint, onMore, selected, title }) {
  return (
    <button type="button" className={`tr-stat${selected ? " selected" : ""}`}
      aria-pressed={selected} onClick={onMore} title={title}>
      <span className="tr-stat-label" style={tone ? { color: tone.ink } : undefined}>{label}</span>
      <span className="tr-stat-value">{value}</span>
      {hint && <span className="tr-stat-hint">{hint}</span>}
    </button>
  );
}

function weekDelta(level, now, prev) {
  if (prev == null || now == null) return null;
  const d = now - prev;
  if (!d) return "Không đổi so với tuần trước";
  // Xám (chưa đủ dữ liệu) không tốt cũng không xấu: không tô màu
  if (level === "GRAY") return <span>{d > 0 ? "+" : "−"}{fmtInt(Math.abs(d))} SV so với tuần trước</span>;
  const better = level === "GREEN" ? d > 0 : d < 0;
  return <span className={better ? "tr-better" : "tr-worse"}>{d > 0 ? "+" : "−"}{fmtInt(Math.abs(d))} SV so với tuần trước</span>;
}

export default function TeacherRisk() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [table, setTable] = useState(INITIAL_TABLE_STATE);
  const [granularity, setGranularity] = useState("week");
  const [openUser, setOpenUser, closeUser] = useStudentParam();
  const [exporting, setExporting] = useState(false);
  const tableRef = useRef(null);
  const update = (patch) => setTable((s) => ({ ...s, ...patch }));

  const summary = useRiskSummary(courseId);
  const students = useRiskStudents(courseId, studentParams(table));
  const trend = useRiskTrend({ teacherCourseId: courseId, granularity });
  const sum = summary.data;
  const rule = sum?.rule;
  const firstPage = { ...table.page, current: 1 };
  const toTable = () => tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const toggleLevel = (level) => update({
    levels: table.levels.includes(level) ? table.levels.filter((l) => l !== level) : [...table.levels, level],
    page: firstPage,
  });
  const showLevel = (levels) => { update({ levels, criterion: undefined, page: firstPage }); toTable(); };
  const showCriterion = (criterion) => { update({ criterion: table.criterion === criterion ? undefined : criterion, page: firstPage }); toTable(); };

  async function onExport({ key }) {
    setExporting(true);
    try {
      const riskLevel = table.levels.length === 1 ? table.levels[0] : undefined;
      const name = await downloadFile(`/teacher/courses/${courseId}/export`, { format: key, risk_level: riskLevel }, `canh_bao.${key}`);
      message.success(`Đã tải ${name}`);
    } catch (err) {
      message.error(await errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  if (summary.error) {
    return <Alert type="error" showIcon message="Không mở được môn học" description={errorText(summary.error)} />;
  }
  const total = sum?.total;
  const onlyLevel = table.levels.length === 1 ? table.levels[0] : null;

  return (
    <div className="tr-page">
      {/* ---------------------------------------------------------------- 4 thẻ */}
      <div className="tr-stats">
        <StatCard label="Tổng sĩ số" value={sum ? `${fmtInt(total)} SV` : "–"}
          hint={sum ? `Số liệu ngày ${fmtDate(sum.snapshot_date)}` : undefined}
          title="Sinh viên ghi danh hợp lệ của môn được đánh giá mức rủi ro"
          onMore={() => showLevel([])} selected={!table.levels.length && !table.criterion} />
        {RISK_LEVELS.map((level) => {
          const key = level.toLowerCase();
          return (
            <StatCard key={level} label={RISK[level].label} tone={RISK[level]} selected={onlyLevel === level}
              value={sum ? `${fmtInt(sum[key])} SV (${fmtPercent(share(sum[key], total), 0)})` : "–"}
              hint={sum ? weekDelta(level, sum[key], sum.prev_week?.[key]) : undefined}
              title={`Lọc bảng cảnh báo chỉ còn mức ${RISK[level].label}`}
              onMore={() => showLevel([level])} />
          );
        })}
      </div>

      {/* ---------------------------------------------------------------- Tiêu chí rủi ro */}
      <Card className="tr-card" title="Tiêu chí rủi ro" loading={!sum}
        extra={(
          <span className="tr-card-extra">
            <span className="tr-legend"><i style={{ background: "var(--tr-c2)" }} />2 điểm<i style={{ background: "var(--tr-c1)" }} />1 điểm</span>
            <MoreButton onClick={() => navigate(`/teacher/courses/${courseId}/rules`)} />
          </span>
        )}>
        {sum && (
          <div className="tr-crit">
            {Object.entries(CRITERIA).map(([key, name]) => {
              const any = sum.by_criterion[key];
              const red = sum.by_criterion_red[key];
              const noData = key === "attendance" && sum.attendance_no_data === total;
              return (
                <Tooltip key={key} title={noData ? "Môn chưa điểm danh, hoặc mới điểm danh dưới 3 buổi, nên tiêu chí này không áp dụng"
                  : <>{fmtInt(red)} SV 2 điểm · {fmtInt(any - red)} SV 1 điểm<br />{thresholdText(key, rule)}<br />Nhấn để lọc bảng theo tiêu chí này</>}>
                  <button type="button" className={`tr-crit-item${table.criterion === key ? " on" : ""}`}
                    aria-pressed={table.criterion === key} onClick={() => showCriterion(key)}>
                    <span className="tr-crit-head">
                      <span>{CRIT_CODE[key]} – {name}</span>
                      <b className="tabular">{noData ? "Chưa có dữ liệu" : `${fmtInt(any)} / ${fmtInt(total)} SV (${fmtPercent(share(any, total), 0)})`}</b>
                    </span>
                    <span className="tr-crit-bar" aria-hidden>
                      <span style={{ width: `${share(red, total) ?? 0}%`, background: "var(--tr-c2)" }} />
                      <span style={{ width: `${share(any - red, total) ?? 0}%`, background: "var(--tr-c1)" }} />
                    </span>
                  </button>
                </Tooltip>
              );
            })}
          </div>
        )}
      </Card>

      {/* ---------------------------------------------------------------- Biểu đồ */}
      <div className="tr-charts">
        <Card className="tr-card" title="Tỷ lệ rủi ro" loading={!sum}
          extra={<MetricInfo metric={{ keys: ["risk_level", "risk_score"], courseId }} label="Xem thêm ›" bordered />}>
          {sum && <RiskDoughnut summary={sum} selectedLevels={table.levels} onToggleLevel={toggleLevel} />}
        </Card>
        <ChartCard title="Diễn biến mức rủi ro" info={{ keys: ["risk_trend", "risk_level"], courseId }} infoLabel="Xem thêm ›"
          extra={<Segmented size="small" value={granularity} onChange={setGranularity}
            options={[{ label: "Theo tuần", value: "week" }, { label: "Theo ngày", value: "day" }]} />}
          subtitle={trend.data?.hidden_before ? `Bắt đầu từ ${fmtDate(trend.data.hidden_before)}: tuần đầu tiên có nhật ký chưa đủ dữ liệu để đánh giá mức tương tác` : undefined}
          loading={trend.isLoading} error={trend.error} fetching={trend.isFetching} height={230}
          table={{ rowKey: "period", dataSource: trend.data?.series ?? [], columns: trendTableColumns }}>
          {trend.data && <RiskTrendChart series={trend.data.series} ruleChanges={trend.data.rule_changes} granularity={granularity} />}
        </ChartCard>
      </div>

      {/* ---------------------------------------------------------------- Bảng */}
      <div ref={tableRef} className="tr-anchor" />
      <Card className="tr-card" title={<>Bảng cảnh báo sinh viên{students.data && <span className="tr-count">{fmtInt(students.data.total)} sinh viên</span>}</>}>
        <RiskStudentTable state={table} setState={update} data={students.data} loading={students.isFetching}
          onOpen={setOpenUser} rule={rule}
          toolbarExtra={(
            <Dropdown menu={{ items: [{ key: "xlsx", label: "Excel (.xlsx)" }, { key: "pdf", label: "PDF" }], onClick: onExport }}>
              <Button loading={exporting}>Xuất danh sách</Button>
            </Dropdown>
          )} />
      </Card>
      {openUser && <StudentDetailModal courseId={courseId} userId={openUser} onClose={closeUser} />}
    </div>
  );
}
