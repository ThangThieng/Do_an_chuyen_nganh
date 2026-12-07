/**
 * Liên kết "Nguồn & cách tính" mở ngăn giải thích bằng lời thường, để người không chuyên cũng hiểu:
 *   - mỗi chỉ số: cho biết gì · tính thế nào (từng bước) · vì sao tính như vậy · lấy dữ liệu từ đâu (bảng, trường, để làm gì);
 *   - mức / điểm rủi ro: một bài giải thích liền mạch với CON SỐ THẬT của luật đang áp dụng cho đúng môn
 *     (môn có luật riêng thì dùng luật riêng), kèm ví dụ tính tay.
 * Nội dung chữ đọc từ API /meta/metrics (common/metrics_catalog.py), ngưỡng / trọng số đọc từ /meta/risk-rule –
 * giao diện không tự viết công thức hay ngưỡng.
 *
 * metric: "risk_level" | ["risk_level", "risk_trend"] | { keys, courseId, note }
 */
import { Alert, Button, Divider, Drawer, Skeleton, Table } from "antd";
import { useState } from "react";
import { useFreshness, useMetaMetrics, useRiskRule } from "../api/hooks.js";
import { RISK } from "../theme/tokens.js";
import { fmtDateTime, fmtDecimal } from "../utils/format.js";

const RISK_KEYS = new Set(["risk_level", "risk_score", "c1_attendance", "c2_inactivity", "c3_assignment"]);
const pct = (v) => {
  const x = Math.round(Number(v) * 1000) / 10;
  return `${fmtDecimal(x, Number.isInteger(x) ? 0 : 1)}%`;
};

function normalize(metric) {
  if (typeof metric === "string") return { keys: [metric], courseId: undefined, note: undefined };
  if (Array.isArray(metric)) return { keys: metric, courseId: undefined, note: undefined };
  return { keys: metric.keys ?? [metric.key], courseId: metric.courseId, note: metric.note };
}

function SourceTable({ sources }) {
  if (!sources?.length) return <div className="muted">Tổng hợp từ các số liệu khác trên trang, không đọc thêm bảng nào.</div>;
  return (
    <Table size="small" pagination={false} rowKey="table" dataSource={sources}
      columns={[
        { title: "Bảng Moodle", dataIndex: "table", width: 170, render: (v) => <code style={{ fontSize: 12 }}>{v}</code> },
        { title: "Trường được đọc", dataIndex: "fields", width: 150, render: (v) => <span style={{ fontSize: 12 }}>{v}</span> },
        { title: "Dùng để làm gì", dataIndex: "purpose" },
      ]} />
  );
}

/** Một chỉ số thường: cho biết gì · tính thế nào · vì sao · lấy dữ liệu từ đâu. */
function MetricBlock({ m }) {
  return (
    <section style={{ marginBottom: 20 }}>
      <h3 style={{ margin: "0 0 6px" }}>{m.name}</h3>
      <p style={{ margin: "0 0 8px" }}>{m.meaning}</p>
      {m.how?.length > 0 && (
        <>
          <h4 className="explain-h">Tính như thế nào</h4>
          <ol style={{ paddingLeft: 20, margin: "0 0 8px" }}>{m.how.map((x) => <li key={x}>{x}</li>)}</ol>
        </>
      )}
      <h4 className="explain-h">Vì sao tính như vậy</h4>
      <p style={{ margin: "0 0 8px" }}>{m.why}</p>
      {m.notes?.map((n) => <Alert key={n} type="info" showIcon={false} style={{ marginBottom: 8 }} message={n} />)}
      <h4 className="explain-h">Lấy dữ liệu từ đâu</h4>
      <SourceTable sources={m.sources} />
    </section>
  );
}

/** Mức và điểm rủi ro: giải thích liền mạch bằng con số của luật đang áp dụng. */
export function RiskExplain({ rule: r, byKey, note }) {
  const t = r.thresholds;
  const w = r.weights;
  const lr = r.level_rules;
  const signs = [
    { key: "c1", name: "1. Vắng học", look: "Tỷ lệ buổi vắng (hoặc điểm chuyên cần trong sổ điểm)",
      one: `vắng từ ${pct(t.absence_yellow)} đến dưới ${pct(t.absence_red)}`, two: `vắng từ ${pct(t.absence_red)} trở lên`,
      weight: w.attendance },
    { key: "c2", name: "2. Không tương tác", look: "Bao lâu rồi chưa hoạt động trong môn; vào môn nhiều hay ít so với lớp",
      one: `quá ${t.inactive_yellow_days} ngày không hoạt động, hoặc 14 ngày qua vào môn ít hơn ${pct(t.low_access_ratio)} so với mức giữa của lớp`,
      two: `quá ${t.inactive_red_days} ngày không hoạt động, hoặc chưa có hoạt động nào`, weight: w.inactivity },
    { key: "c3", name: "3. Thiếu bài", look: "Tỷ lệ bài tập, bài kiểm tra đã đến hạn mà chưa nộp",
      one: `thiếu từ ${pct(t.missing_yellow)} đến dưới ${pct(t.missing_red)} số bài`, two: `thiếu từ ${pct(t.missing_red)} trở lên`,
      weight: w.assignment },
  ];
  // Ví dụ tính tay với trọng số thật của luật: vắng 1 điểm, không tương tác 1 điểm, thiếu bài 2 điểm
  const ex = 100 * (w.attendance * 1 + w.inactivity * 1 + w.assignment * 2) / 2;
  const two = w.inactivity + w.assignment;
  const ex2 = 100 * ((w.inactivity / two) * 1 + (w.assignment / two) * 2) / 2;
  const redTwo = Math.ceil((lr.red_min_total * 2) / 3);
  const redOne = Math.ceil(lr.red_min_total / 3);
  const sourcesOf = (k) => byKey[k]?.sources ?? [];

  return (
    <section>
      <h3 style={{ margin: "0 0 6px" }}>Mức rủi ro và điểm rủi ro</h3>
      <p style={{ margin: "0 0 8px" }}>
        Mỗi sinh viên trong môn được gắn một trong ba màu: <b style={{ color: RISK.RED.ink }}>Nguy cơ cao</b>,{" "}
        <b style={{ color: RISK.YELLOW.ink }}>Cần lưu ý</b>, <b style={{ color: RISK.GREEN.ink }}>An toàn</b>, kèm một điểm từ 0 đến 100
        (càng cao càng đáng lo). Đây là tín hiệu để giảng viên để ý và liên hệ sớm, không phải kết luận về kết quả học tập.
      </p>
      <Alert type={r.scope === "COURSE" ? "warning" : "info"} showIcon={false} style={{ marginBottom: 12 }}
        message={r.scope === "COURSE"
          ? `Môn này dùng luật riêng do giảng viên đặt${r.preset !== "CUSTOM" && r.preset_name ? ` (mẫu "${r.preset_name}")` : ""}. Các con số bên dưới là của luật riêng.`
          : "Môn này dùng luật mặc định của trường. Các con số bên dưới là của luật đó."}
        description={r.differs_from_default?.length
          ? <>Khác luật mặc định ở: <ul style={{ margin: 0, paddingLeft: 18 }}>{r.differs_from_default.map((d) => <li key={d}>{d}</li>)}</ul></>
          : (note || undefined)} />

      <h4 className="explain-h">Bước 1 – Xem ba dấu hiệu, mỗi dấu hiệu chấm 0, 1 hoặc 2 điểm</h4>
      <Table size="small" pagination={false} rowKey="key" dataSource={signs}
        columns={[
          { title: "Dấu hiệu", dataIndex: "name", width: 110, render: (v) => <b>{v}</b> },
          { title: "Nhìn vào", dataIndex: "look" },
          { title: "1 điểm khi", dataIndex: "one" },
          { title: "2 điểm khi", dataIndex: "two" },
        ]} />
      <p className="muted" style={{ margin: "6px 0 12px" }}>
        Thấp hơn mức 1 điểm thì được 0 điểm. Dấu hiệu nào chưa có dữ liệu (môn không điểm danh hoặc mới điểm danh dưới 3 buổi,
        sinh viên chưa có bài nào đến hạn) thì <b>bỏ qua</b>, không tính là 0 cũng không tính là 2.
      </p>

      <h4 className="explain-h">Bước 2 – Xếp màu</h4>
      <ul style={{ paddingLeft: 20, margin: "0 0 8px" }}>
        <li><b style={{ color: RISK.RED.ink }}>Nguy cơ cao</b> khi có <b>một</b> trong các trường hợp:
          <ul style={{ paddingLeft: 18 }}>
            {lr.red_if_inactivity_red && <li>dấu hiệu 2 được 2 điểm (quá {t.inactive_red_days} ngày không hoạt động trong môn);</li>}
            <li>có từ {lr.red_min_red_criteria} dấu hiệu bị 2 điểm;</li>
            <li>cộng điểm các dấu hiệu được từ {lr.red_min_total} trở lên (nếu chỉ 2 dấu hiệu có dữ liệu: từ {redTwo}; chỉ 1 dấu hiệu: từ {redOne}).</li>
          </ul>
        </li>
        <li><b style={{ color: RISK.YELLOW.ink }}>Cần lưu ý</b> khi có ít nhất một dấu hiệu từ 1 điểm nhưng chưa tới mức đỏ.</li>
        <li><b style={{ color: RISK.GREEN.ink }}>An toàn</b> khi cả ba dấu hiệu đều 0 điểm.</li>
      </ul>
      {r.extra_rules?.length > 0 && (
        <div style={{ marginBottom: 8 }}>Luật bổ sung của môn (chỉ nâng mức, không hạ):
          <ul style={{ paddingLeft: 20, margin: "4px 0" }}>{r.extra_rules.map((x) => <li key={x.text}>{x.text}</li>)}</ul>
        </div>
      )}

      <h4 className="explain-h">Bước 3 – Tính điểm rủi ro từ 0 đến 100</h4>
      <p style={{ margin: "0 0 6px" }}>
        Mỗi dấu hiệu có một <b>mức quan trọng</b>: vắng học {pct(w.attendance)}, không tương tác {pct(w.inactivity)}, thiếu bài{" "}
        {pct(w.assignment)} (cộng lại 100%). Lấy điểm của từng dấu hiệu nhân với mức quan trọng của nó, cộng lại, rồi đổi ra
        thang 100 (chia cho 2 vì mỗi dấu hiệu tối đa 2 điểm, rồi nhân 100):
      </p>
      <div className="explain-formula">
        Điểm rủi ro = ({pct(w.attendance)} × điểm vắng học + {pct(w.inactivity)} × điểm không tương tác + {pct(w.assignment)} × điểm thiếu bài) ÷ 2 × 100
      </div>
      <p style={{ margin: "6px 0" }}>
        <b>Ví dụ:</b> sinh viên vắng ở mức 1 điểm, không tương tác 1 điểm, thiếu bài 2 điểm:
        ({pct(w.attendance)} × 1 + {pct(w.inactivity)} × 1 + {pct(w.assignment)} × 2) ÷ 2 × 100 = <b>{fmtDecimal(ex, 1)}</b>, làm tròn{" "}
        <b>{Math.round(ex)}</b>.
      </p>
      <p className="muted" style={{ margin: "0 0 12px" }}>
        Nếu một dấu hiệu bị bỏ qua (ví dụ môn không điểm danh), mức quan trọng của hai dấu hiệu còn lại được chia lại cho đủ 100%:
        không tương tác {pct(w.inactivity / two)}, thiếu bài {pct(w.assignment / two)}. Ví dụ trên khi đó thành{" "}
        {fmtDecimal(ex2, 1)} ≈ {Math.round(ex2)}. Nhờ vậy điểm của môn có và không có điểm danh vẫn so được với nhau.
      </p>

      <h4 className="explain-h">Vì sao cách tính này hợp lý</h4>
      <ul style={{ paddingLeft: 20, margin: "0 0 12px" }}>
        <li>Vắng học, không vào học và bỏ bài là những tín hiệu sớm thường thấy trước khi sinh viên học sút hoặc bỏ học, và
          đều đọc được ngay từ Moodle, giảng viên không phải nhập thêm gì.</li>
        <li>Mỗi dấu hiệu chấm theo ngưỡng rõ ràng (0, 1, 2 điểm) nên ai cũng có thể tự kiểm tra lại bằng tay; cửa sổ chi tiết
          sinh viên hiện đúng phép tính của từng người.</li>
        <li>Không hoạt động quá {t.inactive_red_days} ngày luôn là Nguy cơ cao, vì đây là nhóm dễ mất liên lạc nhất – cần liên hệ
          ngay dù hai dấu hiệu kia còn ổn.</li>
        <li>Số lần vào môn được so với chính lớp đó, nên công bằng giữa môn lý thuyết và môn thực hành có nhịp học khác nhau.</li>
        <li>Dấu hiệu thiếu dữ liệu được bỏ qua thay vì tính 0 hay 2, để không phạt oan cũng không bỏ sót.</li>
        <li>Môn đặc thù (đồ án, thực tập…) có thể chỉnh ngưỡng riêng ở trang Thiết lập cảnh báo.</li>
      </ul>

      <h4 className="explain-h">Lấy dữ liệu từ đâu</h4>
      <div className="explain-sub">Dấu hiệu 1 – Vắng học</div>
      <SourceTable sources={sourcesOf("c1_attendance")} />
      <div className="explain-sub">Dấu hiệu 2 – Không tương tác</div>
      <SourceTable sources={sourcesOf("c2_inactivity")} />
      <div className="explain-sub">Dấu hiệu 3 – Thiếu bài</div>
      <SourceTable sources={sourcesOf("c3_assignment")} />
      <div className="explain-sub">Danh sách sinh viên của môn</div>
      <SourceTable sources={sourcesOf("enrolled")} />
    </section>
  );
}

function MetricDrawer({ keys, courseId, note, onClose }) {
  const metrics = useMetaMetrics();
  const needsRule = keys.some((k) => RISK_KEYS.has(k));
  const rule = useRiskRule(courseId, needsRule);
  const fresh = useFreshness();
  const byKey = Object.fromEntries((metrics.data?.items ?? []).map((m) => [m.key, m]));
  const others = keys.filter((k) => !RISK_KEYS.has(k)).map((k) => byKey[k]).filter(Boolean);

  return (
    <Drawer open width={720} onClose={onClose} title="Nguồn & cách tính" destroyOnHidden
      styles={{ body: { padding: 0, overflow: "hidden" } }}>
      {/* Vùng cuộn nhận được tiêu điểm: người dùng bàn phím cuộn bằng phím mũi tên (WCAG scrollable-region-focusable) */}
      <div className="drawer-scroll explain" tabIndex={0} role="region" aria-label="Giải thích số liệu">
        {metrics.isLoading || (needsRule && !rule.data) ? <Skeleton active /> : (
          <>
            {needsRule && <RiskExplain rule={rule.data} byKey={byKey} note={note} />}
            {others.map((m, i) => (
              <div key={m.key}>
                {(needsRule || i > 0) && <Divider />}
                <MetricBlock m={m} />
              </div>
            ))}
            {!needsRule && note && <Alert type="info" showIcon={false} message={note} />}
          </>
        )}
        {fresh.data && (
          <div className="muted" style={{ marginTop: 16, borderTop: "1px solid #f0f0f0", paddingTop: 8 }}>
            Số liệu tính đến {fmtDateTime(fresh.data.as_of)}.
          </div>
        )}
      </div>
    </Drawer>
  );
}

export default function MetricInfo({ metric, compact = false, label }) {
  const [open, setOpen] = useState(false);
  const { keys, courseId, note } = normalize(metric);
  return (
    <>
      <Button type="link" size="small" className={compact ? "info-link compact" : "info-link"}
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        {label ?? (compact ? "Cách tính" : "Nguồn & cách tính")}
      </Button>
      {open && <MetricDrawer keys={keys} courseId={courseId} note={note} onClose={() => setOpen(false)} />}
    </>
  );
}
