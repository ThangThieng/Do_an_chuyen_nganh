/**
 * GV – Tiến độ lớp (đề xuất mục 3.8): câu hỏi chính "Lớp đang học tới đâu, phần nào bị bỏ lại?".
 * R5 (kế hoạch E3.13): gộp thẻ "Tiến độ lớp" (các thanh tỷ lệ) vào hàng KPI; thẻ Chuyên cần chỉ hiện khi môn có dữ liệu.
 * 5 khối: KPI → M2 SV × bài tập (E6.02) → M1 SV × tuần (E6.03, R6 bỏ biểu đồ "Sinh viên hoạt động") → nội dung bị bỏ qua
 * → tỷ lệ nộp bài. Nhấn hàng ma trận -> cửa sổ chi tiết sinh viên.
 */
import { Alert, Col, Row, Segmented } from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import { useParams } from "react-router-dom";
import { errorText } from "../../api/client.js";
import { useCourseProgress } from "../../api/hooks.js";
import { axis, crosshair } from "../../charts/setup.js";
import { KpiCard, PageQuestion, QuestionBlock } from "../../components/common.jsx";
import { ActivityMatrixBlock, AssignmentMatrixBlock } from "../../components/ClassMatrixBlocks.jsx";
import ContentAccessBlock from "../../components/ContentAccessBlock.jsx";
import DataScopeLine from "../../components/DataScopeLine.jsx";
import StudentDetailModal from "../../components/StudentDetailModal.jsx";
import { SelectedStudentProvider } from "../../utils/selectedStudent.jsx";
import useStudentParam from "../../utils/useStudentParam.js";
import { SERIES } from "../../theme/tokens.js";
import { submissionChange } from "../../utils/conclusions.js";
import { NO_DATA, fmtDate, fmtDecimal, fmtInt, fmtPercent } from "../../utils/format.js";

const periodLabel = (p, granularity) => (granularity === "week" ? `${dayjs(p.period_start).format("DD/MM")}` : dayjs(p.period_start).format("DD/MM"));

export default function TeacherProgress() {
  const { courseId } = useParams();
  const [granularity, setGranularity] = useState("week");
  const [openUser, setOpenUser, closeUser] = useStudentParam();
  const progress = useCourseProgress(courseId, granularity);
  const d = progress.data;
  const s = d?.summary;

  // Môn không theo dõi hoàn thành hoạt động (dữ liệu thật không có bảng hoàn thành): ẩn mọi chỗ "Hoàn thành".
  const hasCompletion = !!d && (d.summary?.avg_completion_rate != null || d.series.some((p) => p.avg_completion_rate != null));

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
  const submissionSeries = (d?.series ?? []).map((p) => ({ date: p.period_end ?? p.period_start, rate: p.assignment_submission_rate }));

  return (
    <SelectedStudentProvider>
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

      <Col span={24}>
        <AssignmentMatrixBlock courseId={courseId} onPick={setOpenUser} />
      </Col>
      <Col span={24}>
        <ActivityMatrixBlock courseId={courseId} onPick={setOpenUser} />
      </Col>

      <Col xs={24} xl={12}>
        <ContentAccessBlock courseId={courseId} progress={d} />
      </Col>

      <Col xs={24} xl={12}>
        <QuestionBlock question="Tỷ lệ nộp bài thay đổi thế nào?"
          conclusion={d ? submissionChange(submissionSeries) : null}
          note={`Khoảng trống trên đường = chưa có dữ liệu để tính${d?.attendance_from_gradebook ? ". Chuyên cần lấy từ sổ điểm không có lịch sử nên không vẽ theo thời gian" : ""}.`}
          extra={granularityControl} loading={progress.isLoading} error={progress.error} fetching={progress.isFetching}
          table={{ rowKey: "period", dataSource: d?.series ?? [], columns: tableColumns }}>
          {ratesChart && <Line data={ratesChart.data} options={ratesChart.options} plugins={[crosshair]} role="img" aria-label="Tỷ lệ nộp bài theo thời gian" />}
        </QuestionBlock>
      </Col>
    </Row>
    {openUser && <StudentDetailModal courseId={courseId} userId={openUser} onClose={closeUser} />}
    </SelectedStudentProvider>
  );
}
