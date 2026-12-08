/**
 * Cửa sổ chi tiết sinh viên (đề xuất mục 3.7): câu hỏi chính "Vì sao em này bị xếp mức này, và nên làm gì?" – 5 khối:
 *   1 đầu cửa sổ: mức + "Đỏ vì: …" (H8) + lý do bằng lời
 *   2 "Em đang ở đâu so với ngưỡng cảnh báo?" – thanh 3 vùng (B7); chế độ "Bảng" = phân tích điểm chi tiết
 *   3 "Em có nộp bài đúng hạn không?" – bài tập (khối dữ liệu mạnh đứng trước khối nhật ký)
 *   4 "Em có học đều và so với lớp thế nào?" – đường hoạt động + trung bình lớp (B8), câu nhóm hoạt động (B6); R9 gộp
 *     khối "So sánh với trung bình lớp" vào chế độ "Bảng" của khối này
 *   5 "Đã làm gì với em này?" – lịch sử cảnh báo + can thiệp trước đây, thu gọn mặc định
 * "Gửi tin nhắn Moodle" / "Gửi email" mở trình soạn tin; "Ghi chú", "Hẹn gặp" ghi nhật ký. readOnly: quản trị viên chỉ xem.
 */
import { Alert, App, Button, Collapse, Empty, Form, Input, List, Modal, Segmented, Skeleton, Space, Tag, Tooltip } from "antd";
import { useState } from "react";
import { errorMessage, errorText } from "../api/client.js";
import { useAdminStudentCompare, useAdminStudentDetail, useCreateIntervention, useRiskRule, useStudentCompare,
  useStudentDetail } from "../api/hooks.js";
import { StudentCompareChart, WeeklyActivityChart } from "../charts/StudentCharts.jsx";
import { ACTIONS, RISK } from "../theme/tokens.js";
import { fewAttendanceDays, absenceCountText, fmtDate, fmtDateTime, fmtDaysSince, fmtShortDate, isGradebookAttendance, riskTransitions } from "../utils/format.js";
import MessageComposer from "./MessageComposer.jsx";
import MetricInfo from "./MetricInfo.jsx";
import ScoreBreakdown from "./ScoreBreakdown.jsx";
import ThresholdBars from "./ThresholdBars.jsx";
import { Rate, RiskBadge } from "./common.jsx";
import { studentActivityGroup, studentAssignments, studentThresholds } from "../utils/conclusions.js";
import { redCauseText } from "../utils/redCause.js";

/** Một khối trong cửa sổ: tiêu đề câu hỏi + dòng kết luận (data-block để kiểm thử đếm khối). */
function Section({ question, conclusion, extra, children }) {
  return (
    <section className="modal-block" data-block="question" data-question={question}>
      <div className="modal-section">
        <h4>{question}</h4>
        {extra}
      </div>
      {conclusion && <div className="block-conclusion" data-role="conclusion" style={{ marginTop: 0 }}>{conclusion}</div>}
      {children}
    </section>
  );
}

// Nền nhạt + chữ đậm cùng tông (tag màu preset của Ant Design không đạt tương phản WCAG AA)
const ASSIGNMENT_TAG = {
  on_time: { tone: RISK.GREEN, text: "đúng hạn" },
  late: { tone: RISK.YELLOW, text: "trễ hạn" },
  missing: { tone: RISK.RED, text: "thiếu" },
  not_due: { tone: null, text: "chưa tới hạn" },
};

function assignmentState(a) {
  if (a.status === "submitted") return a.late ? "late" : "on_time";
  return a.status === "missing" ? "missing" : "not_due";
}

function NoteDialog({ action, student, courseId, onClose }) {
  const { message } = App.useApp();
  const mutation = useCreateIntervention(courseId, student.user_id);
  const [form] = Form.useForm();
  const meta = ACTIONS[action];

  async function submit({ content }) {
    try {
      await mutation.mutateAsync({ action_type: action, content });
      message.success(`Đã ghi nhận: ${meta.label}`);
      onClose();
    } catch (err) {
      message.error(await errorMessage(err));
    }
  }

  return (
    <Modal open title={`${meta.label} – ${student.student_name}`} onCancel={onClose} okText="Ghi nhận"
      cancelText="Hủy" onOk={() => form.submit()} confirmLoading={mutation.isPending} destroyOnHidden>
      <Form form={form} layout="vertical" onFinish={submit}>
        <Form.Item name="content" label="Nội dung" rules={[{ max: 2000, message: "Tối đa 2.000 ký tự" }]}>
          <Input.TextArea rows={4} placeholder="vd: Đã nhắc nhở trên lớp, hẹn gặp thứ 5" showCount maxLength={2000} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function StudentDetailModal({ courseId, userId, onClose, readOnly = false }) {
  const teacherDetail = useStudentDetail(readOnly ? null : courseId, userId);
  const adminDetail = useAdminStudentDetail(readOnly ? courseId : null, userId);
  const detail = readOnly ? adminDetail : teacherDetail;
  const teacherCompare = useStudentCompare(readOnly ? null : courseId, userId);
  const adminCompare = useAdminStudentCompare(readOnly ? courseId : null, userId);
  const compare = readOnly ? adminCompare : teacherCompare;
  const rule = useRiskRule(courseId);
  const [note, setNote] = useState(null);
  const [compose, setCompose] = useState(null);
  const [scoreView, setScoreView] = useState("bars");
  const [activityView, setActivityView] = useState("chart");
  const s = detail.data;

  const title = s ? (
    <Space wrap size={[8, 4]}>
      <RiskBadge level={s.risk_level} />
      <span>{s.student_name}</span>
      <span className="muted" style={{ fontWeight: 400 }}>
        <Tooltip title="MSSV lấy từ mã số (idnumber) trong Moodle; Moodle để trống thì suy từ cụm 7 chữ số trong tên đăng nhập">
          <span>{s.student_code || "chưa rõ MSSV"}</span>
        </Tooltip> · {s.email ?? "không có email"}
      </span>
      {redCauseText(s, rule.data) && <span style={{ fontSize: 13, fontWeight: 400 }}>{redCauseText(s, rule.data)}</span>}
    </Space>
  ) : "Chi tiết sinh viên";

  return (
    <Modal open={!!userId} onCancel={onClose} title={title} width={1080} destroyOnHidden
      footer={(
        <Space wrap>
          {!readOnly && (
            <>
              <Button type="primary" ghost disabled={!s} onClick={() => setCompose(["MOODLE"])}>Gửi tin nhắn Moodle</Button>
              <Button type="primary" ghost disabled={!s} onClick={() => setCompose(["EMAIL"])}>Gửi email</Button>
              <Button disabled={!s} onClick={() => setNote("NOTE")}>Ghi chú</Button>
              <Button disabled={!s} onClick={() => setNote("MEETING")}>Hẹn gặp</Button>
            </>
          )}
          <Button type="primary" onClick={onClose}>Đóng</Button>
        </Space>
      )}>
      {detail.error && <Alert type="error" showIcon message={errorText(detail.error)} />}
      {detail.isLoading && <Skeleton active paragraph={{ rows: 10 }} />}
      {s && (
        <>
          <Alert
            type={s.risk_level === "GREEN" ? "success" : s.risk_level === "YELLOW" ? "warning" : "error"}
            message={s.risk_reasons.length ? <>Lý do: {s.risk_reasons.join("; ")}</> : "Không có dấu hiệu bất thường"}
            description={(
              <Space wrap size={[16, 4]} className="muted" style={{ fontSize: 12 }}>
                <span>Vắng: {s.total_sessions ? <><Rate value={s.absence_rate} /> ({absenceCountText(s, " buổi")})</>
                  : fewAttendanceDays(s) ? `chưa tính (môn mới điểm danh ${s.attendance_days} buổi)` : "môn chưa có dữ liệu điểm danh"}</span>
                <span>Bài đã nộp: {s.submitted_assignments}/{s.total_assignments} bài đến hạn{s.late_submissions ? ` (${s.late_submissions} bài nộp trễ)` : ""}</span>
                <span title="Lần muộn nhất trong nhật ký, nộp bài hoặc làm bài kiểm tra">Hoạt động cuối: {fmtDaysSince(s.days_since_last_access)}</span>
                {s.completion_rate != null && <span>Hoàn thành hoạt động: <Rate value={s.completion_rate} /></span>}
                <span>Số liệu ngày {fmtDate(s.snapshot_date)}</span>
              </Space>
            )}
          />

          <Section question="Em đang ở đâu so với ngưỡng cảnh báo?" conclusion={studentThresholds(s)}
            extra={(
              <Space size={8}>
                <MetricInfo metric={{ keys: ["risk_score", "risk_level"], courseId }} compact />
                <Segmented size="small" value={scoreView} onChange={setScoreView}
                  options={[{ label: "Thanh", value: "bars" }, { label: "Bảng", value: "table" }]} />
              </Space>
            )}>
            {!rule.data ? <Skeleton active paragraph={{ rows: 3 }} />
              : scoreView === "bars" ? <ThresholdBars s={s} rule={rule.data} /> : <ScoreBreakdown s={s} rule={rule.data} />}
            {s.attendance_detail?.length > 1 && (
              <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                Theo hoạt động điểm danh: {s.attendance_detail.map((a) => (isGradebookAttendance(a) ? `${a.name} vắng ${a.absent}%` : `${a.name} vắng ${a.absent}/${a.sessions}`)).join(" · ")}
                {s.max_consecutive_missing > 0 && ` · bỏ nộp liên tiếp tối đa ${s.max_consecutive_missing} bài`}
              </div>
            )}
          </Section>

          <Section question="Em có nộp bài đúng hạn không?" conclusion={studentAssignments(s.assignment_detail)}>
            {s.assignment_detail.length ? (
              <Space wrap size={[6, 6]}>
                {s.assignment_detail.map((a) => {
                  const state = ASSIGNMENT_TAG[assignmentState(a)];
                  return (
                    <Tooltip key={a.assign_id ?? a.name} title={`Hạn ${fmtDateTime(a.duedate)}${a.submitted_at ? ` · nộp ${fmtDateTime(a.submitted_at)}` : ""}`}>
                      <Tag style={state.tone ? { color: state.tone.ink, background: state.tone.tint, borderColor: state.tone.color } : undefined}>
                        {a.name}{a.kind === "quiz" ? " (trắc nghiệm)" : ""} – {state.text}
                      </Tag>
                    </Tooltip>
                  );
                })}
              </Space>
            ) : <span className="muted">Môn chưa có bài tập</span>}
          </Section>

          <Section question="Em có học đều và so với lớp thế nào?"
            conclusion={compare.data?.activity_group ? studentActivityGroup(compare.data.activity_group) : null}
            extra={<Segmented size="small" value={activityView} onChange={setActivityView}
              options={[{ label: "Theo tuần", value: "chart" }, { label: "So với lớp", value: "compare" }]} />}>
            {activityView === "chart"
              ? <WeeklyActivityChart weeks={s.weekly_activity} gradebook={isGradebookAttendance(s)} classWeekly={s.class_weekly ?? []} />
              : (compare.data ? <StudentCompareChart metrics={compare.data.metrics} /> : <Skeleton active />)}
          </Section>

          <Section question="Đã làm gì với em này?"
            conclusion={`${s.interventions.length ? `${s.interventions.length} lần liên hệ / ghi chú` : "Chưa có can thiệp nào"}; mức hiện tại ${RISK[s.risk_level].label.toLowerCase()}.`}>
            <Collapse size="small" items={[
              { key: "history", label: "Lịch sử cảnh báo", children: (
                <Space wrap size={[4, 6]}>
                  {riskTransitions(s.risk_history).map((p, i) => (
                    <span key={p.date}>
                      {i > 0 && <span className="muted"> – </span>}
                      <span className="muted">{fmtShortDate(p.date)} </span><RiskBadge level={p.risk_level} compact />
                    </span>
                  ))}
                </Space>
              ) },
              { key: "interventions", label: `Can thiệp trước đây (${s.interventions.length})`, children: s.interventions.length ? (
                <List size="small" dataSource={s.interventions} renderItem={(i) => (
                  <List.Item>
                    <Space wrap size={[8, 2]} align="start">
                      <span className="muted">{fmtDateTime(i.created_at)}</span>
                      <Tag>{ACTIONS[i.action_type]?.label ?? i.action_type}</Tag>
                      {i.origin === "AUTO" && <Tag color="blue">Tự động</Tag>}
                      <span style={{ whiteSpace: "pre-line" }}>{i.content ?? <span className="muted">(không có nội dung)</span>}</span>
                      <span className="muted">– {i.teacher_name ?? `GV #${i.teacher_id}`}</span>
                      {i.risk_level_at_time && <RiskBadge level={i.risk_level_at_time} compact />}
                    </Space>
                  </List.Item>
                )} />
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có can thiệp nào" /> },
            ]} />
          </Section>

          {note && <NoteDialog action={note} student={s} courseId={courseId} onClose={() => setNote(null)} />}
          {compose && (
            <MessageComposer courseId={courseId} students={[s]} defaultChannels={compose}
              defaultPurpose={s.risk_level === "RED" ? "RISK_HIGH" : "CHECK_IN"} onClose={() => setCompose(null)} />
          )}
        </>
      )}
    </Modal>
  );
}
