/**
 * Cửa sổ chi tiết sinh viên (SPEC 5.3, v1.2): lý do cảnh báo · PHÂN TÍCH ĐIỂM RỦI RO (góp ý 4) · so sánh với lớp ·
 * hoạt động theo tuần · bài tập · lịch sử cảnh báo · can thiệp. Nút "Gửi tin nhắn Moodle" / "Gửi email" mở trình soạn
 * tin và gửi THẬT (chức năng 2); "Ghi chú", "Hẹn gặp" vẫn chỉ ghi nhật ký. readOnly: quản trị viên xem, không thao tác.
 */
import { Alert, App, Button, Col, Divider, Empty, Form, Input, List, Modal, Row, Skeleton, Space, Tag, Tooltip } from "antd";
import { useState } from "react";
import { Line } from "react-chartjs-2";
import "../charts/setup.js";
import { errorMessage, errorText } from "../api/client.js";
import { useAdminStudentCompare, useFilters, useAdminStudentDetail, useCreateIntervention, useRiskRule, useStudentCompare,
  useStudentDetail } from "../api/hooks.js";
import { StudentCompareChart, WeeklyActivityChart } from "../charts/StudentCharts.jsx";
import { ACTIONS, RISK } from "../theme/tokens.js";
import { absenceCountText, fmtDate, fmtDateTime, fmtDaysSince, fmtShortDate, isGradebookAttendance, riskTransitions } from "../utils/format.js";
import MessageComposer from "./MessageComposer.jsx";
import MetricInfo from "./MetricInfo.jsx";
import ScoreBreakdown from "./ScoreBreakdown.jsx";
import { Rate, RiskBadge } from "./common.jsx";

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

/** Khối có viền trong cửa sổ chi tiết (bố cục quản trị viên). */
function Box({ title, extra, children }) {
  return (
    <div className="sd-box">
      <div className="sd-box-title"><span>{title}</span>{extra}</div>
      {children}
    </div>
  );
}

const ICON = {
  warn: <><path d="M12 3.5 2.8 19.5h18.4z" /><path d="M12 10v4.2" /><path d="M12 17.2v.1" /></>,
  check: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.2 2.4 2.4 4.6-4.8" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
};
const Svg = ({ name, size = 14 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flex: "none" }}>{ICON[name]}</svg>
);
const STATE_LABEL = { on_time: "Đúng hạn", late: "Trễ hạn", missing: "Thiếu", not_due: "Chưa tới hạn", early: "Đã nộp sớm (chưa tới hạn)" };
const STATE_ICON = { on_time: "check", late: "clock", missing: "warn", not_due: "clock", early: "check" };
// Thứ tự giống hình tham chiếu; "Hoàn thành hoạt động" chỉ hiện khi môn có theo dõi hoàn thành
const COMPARE_ORDER = ["submission_rate", "attendance_rate", "access_14d", "total_access", "completion_rate"];
const COMPARE_LABEL = { submission_rate: "Nộp bài" };

/** So sánh với trung bình lớp: mỗi chỉ số 2 thanh (xanh = sinh viên, xám = TB lớp), % theo thang 0–100, lượt theo số lớn hơn. */
function CompareBars({ metrics }) {
  const rows = COMPARE_ORDER.map((k) => metrics.find((m) => m.key === k))
    .filter((m) => m && (m.student != null || m.class_avg != null));
  const unitText = (m, v) => (v == null ? "Chưa có dữ liệu" : m.unit === "%" ? fmtPercentShort(v)
    : `${fmtNum(v)} ${m.key === "access_14d" ? "lượt" : m.unit}`);
  return (
    <div className="sd-compare">
      {rows.map((m) => {
        const max = m.unit === "%" ? 100 : Math.max(Number(m.student ?? 0), Number(m.class_avg ?? 0), 1);
        const w = (v) => `${Math.max(0, Math.min(100, (100 * Number(v ?? 0)) / max))}%`;
        return (
          <div key={m.key} className="sd-cmp-row">
            <div className="sd-cmp-label">{COMPARE_LABEL[m.key] ?? m.label}</div>
            <div className="sd-cmp-bars">
              <Tooltip title={`Sinh viên: ${unitText(m, m.student)}`}>
                <div className="sd-cmp-line"><div className="sd-cmp-track"><span style={{ width: w(m.student), background: "#2a78d6" }} /></div>
                  <b>{unitText(m, m.student)}</b></div>
              </Tooltip>
              <Tooltip title={`Trung bình lớp: ${unitText(m, m.class_avg)}`}>
                <div className="sd-cmp-line"><div className="sd-cmp-track"><span style={{ width: w(m.class_avg), background: "#b8bcc6" }} /></div>
                  <span className="muted">{unitText(m, m.class_avg)}</span></div>
              </Tooltip>
            </div>
          </div>
        );
      })}
      <div className="sd-legend"><span><i style={{ background: "#2a78d6" }} />Sinh viên</span><span><i style={{ background: "#b8bcc6" }} />Trung bình lớp</span></div>
    </div>
  );
}

const fmtNum = (v) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(Number(v));
const fmtPercentShort = (v) => `${fmtNum(Math.round(Number(v)))}%`;

/** Hoạt động theo tuần: một đường = lượt xem (crud r) + lượt thao tác (crud c/u) trong nhật ký môn; tuần chưa có nhật ký bỏ trống. */
function WeeklyLine({ weeks }) {
  const labels = weeks.map((w) => `T${w.week}`);
  const values = weeks.map((w) => (w.no_log ? null : Number(w.views ?? 0) + Number(w.actions ?? 0)));
  const data = {
    labels,
    datasets: [{ label: "Lượt hoạt động", data: values, borderColor: "#2a78d6", backgroundColor: "rgba(42,120,214,0.12)",
      fill: "origin", tension: 0.25, pointRadius: 3, pointBackgroundColor: "#2a78d6", spanGaps: false }],
  };
  const options = {
    plugins: { legend: { display: false },
      tooltip: { callbacks: {
        title: (ctx) => `Tuần ${weeks[ctx[0].dataIndex].week}`,
        label: (ctx) => {
          const w = weeks[ctx.dataIndex];
          return w.no_log ? " Chưa có nhật ký" : ` ${fmtNum(ctx.raw)} lượt (xem ${fmtNum(w.views)} · thao tác ${fmtNum(w.actions)})`;
        } } } },
    scales: { x: { grid: { display: false } }, y: { beginAtZero: true, suggestedMax: 10, ticks: { precision: 0 } } },
  };
  return <div style={{ height: 150 }}><Line data={data} options={options} role="img" aria-label="Lượt hoạt động theo tuần" /></div>;
}

/**
 * Bố cục cửa sổ chi tiết khi QUẢN TRỊ VIÊN xem (hình tham chiếu 09/12/2026): lý do cảnh báo · trái: phân tích điểm rủi ro,
 * bài tập · phải: so sánh với lớp, hoạt động theo tuần, lịch sử cảnh báo & can thiệp. Cùng dữ liệu với bố cục giảng viên.
 */
function AdminBody({ s, compare, rule, asOf }) {
  const level = RISK[s.risk_level];
  // Bài chưa tới hạn tại thời điểm dữ liệu: chưa nộp (ETL ghi not_due) hoặc đã nộp sớm (hạn sau thời điểm dữ liệu).
  // Luật cảnh báo chỉ tính bài đã tới hạn -> đếm riêng, khớp số "x/y đã nộp".
  const early = (a) => a.status === "submitted" && asOf && a.duedate && new Date(a.duedate) > new Date(asOf);
  const stateOf = (a) => (early(a) ? "early" : assignmentState(a));
  const notDue = s.assignment_detail.filter((a) => ["not_due", "early"].includes(stateOf(a))).length;
  const history = riskTransitions(s.risk_history);
  const weeks = s.weekly_activity ?? [];
  return (
    <>
      <div className="sd-reason" style={{ background: level?.tint, borderColor: `${level?.color}66`, color: level?.ink }}>
        <Svg name={s.risk_level === "GREEN" ? "check" : "warn"} size={16} />
        <span>
          <b>{s.risk_reasons.length ? "Lý do cảnh báo: " : "Không có dấu hiệu bất thường"}</b>
          {s.risk_reasons.join(" · ")}
        </span>
      </div>
      <Row gutter={[16, 0]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <Box title="Phân tích điểm rủi ro">
            {rule.data ? <ScoreBreakdown s={s} rule={rule.data} compact /> : <Skeleton active paragraph={{ rows: 3 }} />}
          </Box>
          <Box title={`Bài tập và bài kiểm tra (${s.submitted_assignments}/${s.total_assignments} đã nộp${notDue ? ` · ${notDue} bài chưa tới hạn` : ""})`}>
            {s.assignment_detail.length ? (
              <div className="sd-pills">
                {s.assignment_detail.map((a) => {
                  const key = stateOf(a);
                  const tone = key === "early" ? RISK.GREEN : ASSIGNMENT_TAG[key].tone;
                  return (
                    <Tooltip key={a.assign_id ?? a.name} title={`Hạn ${fmtDateTime(a.duedate)}${a.submitted_at ? ` · nộp ${fmtDateTime(a.submitted_at)}` : ""}`}>
                      <span className="sd-pill" style={tone ? { color: tone.ink, background: tone.tint, borderColor: `${tone.color}88` } : undefined}>
                        <Svg name={STATE_ICON[key]} />{a.name}{a.kind === "quiz" ? " (trắc nghiệm)" : ""} – {STATE_LABEL[key]}
                      </span>
                    </Tooltip>
                  );
                })}
              </div>
            ) : <span className="muted">Môn chưa có bài tập</span>}
          </Box>
        </Col>
        <Col xs={24} lg={9}>
          <Box title="So sánh với trung bình lớp">
            {compare.data ? <CompareBars metrics={compare.data.metrics} /> : <Skeleton active />}
          </Box>
          <Box title={`Hoạt động ${weeks.length} tuần${weeks.length ? ` (T${weeks[0].week} – T${weeks[weeks.length - 1].week})` : ""}`}>
            {weeks.length ? <WeeklyLine weeks={weeks} /> : <span className="muted">Chưa có dữ liệu</span>}
          </Box>
          <Box title="Lịch sử cảnh báo & Can thiệp trước đây">
            <div className="sd-timeline">
              {history.slice(-6).reverse().map((p) => (
                <div key={p.date}><i style={{ background: RISK[p.risk_level]?.color }} />
                  {fmtShortDate(p.date)}: {RISK[p.risk_level]?.label}{p.risk_score != null ? ` (điểm ${p.risk_score})` : ""}</div>
              ))}
              {history.length > 6 && <div className="muted" style={{ fontSize: 12 }}>… và {history.length - 6} lần đổi mức trước đó</div>}
            </div>
            {s.interventions.length ? (
              <List size="small" dataSource={s.interventions} renderItem={(i) => (
                <List.Item style={{ paddingInline: 0 }}>
                  <Space wrap size={[6, 2]} align="start">
                    <span className="muted">{fmtDateTime(i.created_at)}</span>
                    <Tag>{ACTIONS[i.action_type]?.label ?? i.action_type}</Tag>
                    {i.origin === "AUTO" && <Tag color="blue">Tự động</Tag>}
                    <span style={{ whiteSpace: "pre-line" }}>{i.content ?? <span className="muted">(không có nội dung)</span>}</span>
                    <span className="muted">– {i.teacher_name ?? `GV #${i.teacher_id}`}</span>
                  </Space>
                </List.Item>
              )} />
            ) : <div className="muted sd-no-iv">Chưa có can thiệp nào</div>}
          </Box>
        </Col>
      </Row>
    </>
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
  const { data: filters } = useFilters();
  const [note, setNote] = useState(null);
  const [compose, setCompose] = useState(null);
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
      <Tooltip title="Xem bảng phân tích điểm bên dưới"><Tag>Điểm rủi ro {s.risk_score ?? "–"}</Tag></Tooltip>
    </Space>
  ) : "Chi tiết sinh viên";

  const adminTitle = s ? (
    <div className="sd-head">
      <div>
        <span className="sd-badge" style={{ background: RISK[s.risk_level]?.tint, color: RISK[s.risk_level]?.ink }}>
          <Svg name={s.risk_level === "GREEN" ? "check" : "warn"} size={13} />{RISK[s.risk_level]?.label}</span>
        <div style={{ fontSize: 20, fontWeight: 650, marginTop: 6 }}>{s.student_name}</div>
        <div className="muted" style={{ fontWeight: 400, fontSize: 13 }}>
          <Tooltip title="MSSV lấy từ mã số (idnumber) trong Moodle; Moodle để trống thì suy từ cụm 7 chữ số trong tên đăng nhập">
            <span>MSSV: {s.student_code || "chưa rõ"}</span>
          </Tooltip> · {s.email ?? "không có email"}
        </div>
      </div>
      <Tooltip title="Xem bảng phân tích điểm rủi ro bên dưới">
        <span className="sd-score" style={{ background: RISK[s.risk_level]?.color }}><Svg name={s.risk_level === "GREEN" ? "check" : "warn"} size={17} />Điểm rủi ro: {s.risk_score ?? "–"}</span>
      </Tooltip>
    </div>
  ) : "Chi tiết sinh viên";

  return (
    <Modal open={!!userId} onCancel={onClose} title={readOnly ? <><div style={{ marginBottom: 12 }}>Chi tiết sinh viên</div>{s && adminTitle}</> : title}
      width={readOnly ? 1200 : 1080} destroyOnHidden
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
      {s && readOnly && <AdminBody s={s} compare={compare} rule={rule} asOf={filters?.as_of} />}
      {s && !readOnly && (
        <>
          <Alert
            type={s.risk_level === "GREEN" ? "success" : s.risk_level === "YELLOW" ? "warning" : "error"}
            message={s.risk_reasons.length ? <>Lý do: {s.risk_reasons.join("; ")}</> : "Không có dấu hiệu bất thường"}
            description={(
              <Space wrap size={[16, 4]} className="muted" style={{ fontSize: 12 }}>
                <span>Vắng: <Rate value={s.absence_rate} /> ({absenceCountText(s, " buổi")})</span>
                <span>Bài tập: đã nộp {s.submitted_assignments}/{s.total_assignments}{s.late_submissions ? `, trong đó ${s.late_submissions} bài trễ hạn` : ""}</span>
                <span title="Lần muộn nhất trong nhật ký, nộp bài hoặc làm bài kiểm tra">Hoạt động cuối: {fmtDaysSince(s.days_since_last_access)}</span>
                {s.completion_rate != null && <span>Hoàn thành hoạt động: <Rate value={s.completion_rate} /></span>}
                <span>Snapshot {fmtDate(s.snapshot_date)}</span>
              </Space>
            )}
          />

          {/* Tiêu đề mục có liên kết: dùng h4 thay Divider (separator không được chứa phần tử tương tác – WCAG) */}
          <div className="modal-section">
            <h4>Phân tích điểm rủi ro</h4>
            <MetricInfo metric={{ keys: ["risk_score", "risk_level"], courseId }} compact />
          </div>
          {rule.data ? <ScoreBreakdown s={s} rule={rule.data} /> : <Skeleton active paragraph={{ rows: 3 }} />}
          {s.attendance_detail?.length > 1 && (
            <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
              Theo hoạt động điểm danh: {s.attendance_detail.map((a) => (isGradebookAttendance(a) ? `${a.name} vắng ${a.absent}%` : `${a.name} vắng ${a.absent}/${a.sessions}`)).join(" · ")}
              {s.max_consecutive_missing > 0 && ` · bỏ nộp liên tiếp tối đa ${s.max_consecutive_missing} bài`}
            </div>
          )}

          <Row gutter={[24, 16]} style={{ marginTop: 16 }}>
            <Col xs={24} md={11}>
              <b>So sánh với trung bình lớp</b>
              {compare.data ? <StudentCompareChart metrics={compare.data.metrics} /> : <Skeleton active />}
            </Col>
            <Col xs={24} md={13}>
              <b>Hoạt động {s.weekly_activity.length} tuần</b>
              <WeeklyActivityChart weeks={s.weekly_activity} gradebook={isGradebookAttendance(s)} />
            </Col>
          </Row>

          <Divider orientation="left" plain>Bài tập và bài kiểm tra</Divider>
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

          <Divider orientation="left" plain>Lịch sử cảnh báo</Divider>
          <Space wrap size={[4, 6]}>
            {riskTransitions(s.risk_history).map((p, i) => (
              <span key={p.date}>
                {i > 0 && <span className="muted"> – </span>}
                <span className="muted">{fmtShortDate(p.date)} </span><RiskBadge level={p.risk_level} compact />
              </span>
            ))}
          </Space>

          <Divider orientation="left" plain>Can thiệp trước đây</Divider>
          {s.interventions.length ? (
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
          ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có can thiệp nào" />}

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
