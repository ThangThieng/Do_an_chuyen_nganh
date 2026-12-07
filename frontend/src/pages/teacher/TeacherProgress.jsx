/**
 * GV – Tiến độ lớp (đề xuất mục 3.8): câu hỏi chính "Lớp đang học tới đâu, phần nào bị bỏ lại?".
 * R5 (kế hoạch E3.13): gộp thẻ "Tiến độ lớp" (các thanh tỷ lệ) vào hàng KPI; thẻ Chuyên cần chỉ hiện khi môn có dữ liệu.
 */
import { Alert, Col, Progress, Row, Segmented } from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { useParams } from "react-router-dom";
import { errorText } from "../../api/client.js";
import { useCourseProgress } from "../../api/hooks.js";
import { axis, crosshair } from "../../charts/setup.js";
import { KpiCard, PageQuestion, QuestionBlock } from "../../components/common.jsx";
import DataScopeLine from "../../components/DataScopeLine.jsx";
import { SERIES } from "../../theme/tokens.js";
import { lowOpened, submissionChange } from "../../utils/conclusions.js";
import { NO_DATA, fmtDate, fmtDecimal, fmtInt, fmtPercent } from "../../utils/format.js";

const periodLabel = (p, granularity) => (granularity === "week" ? `${dayjs(p.period_start).format("DD/MM")}` : dayjs(p.period_start).format("DD/MM"));

export default function TeacherProgress() {
  const { courseId } = useParams();
  const [granularity, setGranularity] = useState("week");
  const progress = useCourseProgress(courseId, granularity);
  const d = progress.data;
  const s = d?.summary;

  const activeChart = useMemo(() => {
    if (!d) return null;
    const key = granularity === "week" ? "active_students_7d" : "active_students_day";
    return {
      data: {
        labels: d.series.map((p) => periodLabel(p, granularity)),
        datasets: [{
          label: granularity === "week" ? "SV hoạt động trong tuần" : "SV hoạt động trong ngày",
          data: d.series.map((p) => p[key]), borderColor: SERIES.blue, backgroundColor: "rgba(42, 120, 214, 0.10)", fill: "origin", tension: 0.3,
          pointRadius: granularity === "week" ? 4 : 0, pointBackgroundColor: SERIES.blue, pointBorderColor: "#fff", pointBorderWidth: 2,
        }],
      },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (ctx) => {
                const p = d.series[ctx[0].dataIndex];
                return granularity === "week" ? `Tuần ${p.period} (${fmtDate(p.period_start)} – ${fmtDate(p.period_end)})` : fmtDate(p.period_start);
              },
              label: (ctx) => ` ${fmtInt(ctx.parsed.y)} / ${fmtInt(d.series[ctx.dataIndex].enrolled)} SV hoạt động`,
            },
          },
        },
        scales: { x: axis({ grid: { display: false }, ticks: { maxTicksLimit: 16, maxRotation: 0 } }), y: axis({ beginAtZero: true, ticks: { precision: 0 } }) },
      },
    };
  }, [d, granularity]);

  // Môn không theo dõi hoàn thành hoạt động (dữ liệu thật không có bảng hoàn thành): ẩn mọi chỗ "Hoàn thành".
  const hasCompletion = !!d && (d.summary?.avg_completion_rate != null || d.series.some((p) => p.avg_completion_rate != null));
  const accessSections = !!d && d.sections.some((sec) => sec.access_rate != null);

  const ratesChart = useMemo(() => {
    if (!d) return null;
    const series = [
      ...(hasCompletion ? [["Hoàn thành hoạt động", "avg_completion_rate", SERIES.blue, []]] : []),
      ["Nộp bài", "assignment_submission_rate", SERIES.orange, [6, 4]],
      ...(d.attendance_from_gradebook ? [] : [["Chuyên cần", "attendance_rate", SERIES.aqua, [2, 3]]]),
    ];
    return {
      data: {
        labels: d.series.map((p) => periodLabel(p, granularity)),
        datasets: series.map(([label, key, color, dash]) => ({
          label, data: d.series.map((p) => (p[key] == null ? null : Number(p[key]))), borderColor: color, backgroundColor: color,
          borderDash: dash, tension: 0.3, spanGaps: false, pointStyle: "line",
        })),
      },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "top", align: "start", labels: { pointStyle: "line", pointStyleWidth: 22 } },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw == null ? NO_DATA.toLowerCase() : `${fmtDecimal(ctx.raw, 1)}%`}` } },
        },
        scales: {
          x: axis({ grid: { display: false }, ticks: { maxTicksLimit: 16, maxRotation: 0 } }),
          y: axis({ min: 0, max: 100, ticks: { callback: (v) => `${v}%` } }),
        },
      },
    };
  }, [d, granularity, hasCompletion]);

  const tableColumns = [
    { title: granularity === "week" ? "Tuần" : "Ngày", dataIndex: "period" },
    { title: "SV hoạt động", dataIndex: granularity === "week" ? "active_students_7d" : "active_students_day", align: "right", render: fmtInt },
    ...(hasCompletion ? [{ title: "Hoàn thành", dataIndex: "avg_completion_rate", align: "right", render: (v) => fmtPercent(v, 1, "–") }] : []),
    { title: "Nộp bài", dataIndex: "assignment_submission_rate", align: "right", render: (v) => fmtPercent(v, 1, "–") },
    { title: "Chuyên cần", dataIndex: "attendance_rate", align: "right", render: (v) => fmtPercent(v, 1, "–") },
    { title: "Lượt xem", dataIndex: "total_views_day", align: "right", render: fmtInt },
    { title: "Bài nộp", dataIndex: "submissions_day", align: "right", render: fmtInt },
  ];
  if (progress.error && !d) {
    return <Alert type="error" showIcon message="Không mở được môn học" description={errorText(progress.error)} />;
  }

  const granularityControl = (
    <Segmented size="small" value={granularity} onChange={setGranularity} options={[{ label: "Theo tuần", value: "week" }, { label: "Theo ngày", value: "day" }]} />
  );

  const attendanceApplies = s?.attendance_rate != null;
  const sectionItems = (d?.sections ?? []).map((sec) => ({ rate: accessSections ? sec.access_rate : sec.completion_rate }));
  const submissionSeries = (d?.series ?? []).map((p) => ({ date: p.period_end ?? p.period_start, rate: p.assignment_submission_rate }));

  return (
    <>
    <PageQuestion scope={<DataScopeLine />}>Lớp đang học tới đâu, phần nào bị bỏ lại?</PageQuestion>
    <Row gutter={[16, 16]}>
      <Col span={24}>
        <QuestionBlock bare question="Lớp đang học thế nào?" loading={!s} testId="khoi-kpi">
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={attendanceApplies ? 6 : 8}>
              <KpiCard label="SV đang học" value={fmtInt(s?.enrolled)} hint={s && `Số liệu ngày ${fmtDate(s.stat_date)}`} />
            </Col>
            <Col xs={24} sm={12} lg={attendanceApplies ? 6 : 8}>
              <KpiCard label="SV hoạt động 7 ngày qua" value={fmtInt(s?.active_students_7d)}
                hint={s && `${fmtInt(s.active_students_7d)}/${fmtInt(s.enrolled)} SV (${fmtPercent(s.enrolled ? (100 * s.active_students_7d) / s.enrolled : null)})`} />
            </Col>
            <Col xs={24} sm={12} lg={attendanceApplies ? 6 : 8}>
              <KpiCard label="Nộp bài" value={s?.submission_rate == null ? "–" : fmtPercent(s.submission_rate)}
                hint={s && (s.total_assignments ? `trên ${fmtInt(s.total_assignments)} bài tập, kiểm tra đã tới hạn` : "Chưa có bài đã tới hạn")} info="submission_rate" />
            </Col>
            {attendanceApplies && (
              <Col xs={24} sm={12} lg={6}>
                <KpiCard label={d?.attendance_from_gradebook ? "Chuyên cần (theo sổ điểm)" : "Chuyên cần"} value={fmtPercent(s.attendance_rate)}
                  hint={s.attendance_days ? `Môn đã điểm danh ${fmtInt(s.attendance_days)} buổi` : undefined} info="attendance_rate" />
              </Col>
            )}
          </Row>
        </QuestionBlock>
      </Col>

      <Col xs={24} xl={12}>
        <QuestionBlock question="Nội dung nào sinh viên bỏ qua?" bare loading={!d}
          conclusion={d ? lowOpened(sectionItems, 50, "chương") : null}
          note={accessSections ? "Tỷ lệ sinh viên đã mở ít nhất một nội dung của chương, theo nhật ký truy cập (chỉ có từ ngày đầu của nhật ký, nên với môn mở sớm hơn, các chương đầu có thể thấp hơn thực tế)." : undefined}
          empty={d && !d.sections.length ? "Chưa có nội dung nào để tính mức tiếp cận." : undefined}>
          {d && d.sections.map((sec) => {
            const value = accessSections ? sec.access_rate : sec.completion_rate;
            const verb = accessSections ? "đã mở nội dung" : "hoàn thành";
            return (
              <div key={sec.section} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 160px) 1fr 64px", gap: 12, alignItems: "center", marginBottom: 6 }}>
                <span title={sec.name} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sec.name}</span>
                <Progress percent={Number(value)} showInfo={false} strokeColor={SERIES.blue} trailColor="#e8eef8" size="small"
                  aria-label={`${sec.name}: ${verb} ${fmtPercent(value, 0)}`} />
                <span className="tabular" style={{ textAlign: "right" }}>{fmtPercent(value, 0)}</span>
              </div>
            );
          })}
        </QuestionBlock>
      </Col>

      <Col xs={24} xl={12}>
        <QuestionBlock question="Bao nhiêu sinh viên hoạt động mỗi tuần?" subtitle={granularity === "week" ? "Số SV có truy cập trong mỗi tuần" : "Số SV có truy cập trong mỗi ngày"}
          extra={granularityControl} loading={progress.isLoading} error={progress.error} fetching={progress.isFetching}
          table={{ rowKey: "period", dataSource: d?.series ?? [], columns: tableColumns }}>
          {activeChart && <Line data={activeChart.data} options={activeChart.options} plugins={[crosshair]} role="img" aria-label="Sinh viên hoạt động theo thời gian" />}
        </QuestionBlock>
      </Col>
      <Col span={24}>
        <QuestionBlock question="Tỷ lệ nộp bài thay đổi thế nào?"
          conclusion={d ? submissionChange(submissionSeries) : null}
          note={`Khoảng trống trên đường = chưa có dữ liệu để tính${d?.attendance_from_gradebook ? ". Chuyên cần lấy từ sổ điểm không có lịch sử nên không vẽ theo thời gian" : ""}.`}
          extra={granularityControl} loading={progress.isLoading} error={progress.error} fetching={progress.isFetching}
          table={{ rowKey: "period", dataSource: d?.series ?? [], columns: tableColumns }}>
          {ratesChart && <Line data={ratesChart.data} options={ratesChart.options} plugins={[crosshair]} role="img" aria-label="Tỷ lệ nộp bài theo thời gian" />}
        </QuestionBlock>
      </Col>
    </Row>
    </>
  );
}
