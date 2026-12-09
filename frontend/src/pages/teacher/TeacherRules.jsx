/**
 * Chức năng 1 – Thiết lập ngưỡng, trọng số và luật cảnh báo riêng cho môn (luật v2, 09/12/2026).
 *
 * Bố cục: (1) chọn mẫu cấu hình, (2) cách xếp mức và điểm ưu tiên, (3) ngưỡng và trọng số từng tiêu chí;
 * cột phải: tác động lên lớp (xem trước), lịch sử thiết lập, luật bổ sung của môn.
 *
 * Luật v2 KHÔNG cộng điểm các tiêu chí để xếp mức: Đỏ khi C1 = 2 hoặc C3 = 2; Vàng khi còn tiêu chí ≥ 1 (C2 tối đa
 * là Vàng); Xanh khi không có dấu hiệu và đủ căn cứ; còn lại là Xám (chưa đủ dữ liệu). Trọng số chỉ dùng cho điểm ưu
 * tiên 0–100 trong cùng mức. Mọi con số trên trang lấy từ API: tác động do backend chấm lại cả lớp bằng đúng hàm của
 * ETL (không ghi CSDL); lưu tạo phiên bản mới và áp dụng cho số liệu hôm nay.
 */
import {
  Alert, App, Breadcrumb, Button, Card, Empty, Input, InputNumber, Popconfirm, Select, Skeleton, Space, Table, Tag,
} from "antd";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { errorMessage, errorText } from "../../api/client.js";
import { useCourseRules, usePreviewRules, useResetRules, useSaveRules } from "../../api/hooks.js";
import { RiskBadge, pageRange } from "../../components/common.jsx";
import MetricInfo from "../../components/MetricInfo.jsx";
import { RISK } from "../../theme/tokens.js";
import { fmtDateTime, fmtInt, fmtPercent, share } from "../../utils/format.js";

/** Luật v2 có thêm mức Xám; trang này hiển thị đủ 4 mức để tổng khớp sĩ số lớp. */
const LEVELS = ["RED", "YELLOW", "GREEN", "GRAY"];
const PCT_KEYS = ["absence_yellow", "absence_red", "missing_yellow", "missing_red", "low_access_ratio"];
const EXTRA_LABEL = {
  consecutive_missing: "Bỏ nộp bài liên tiếp", absent_sessions: "Vắng số buổi", absence_rate: "Tỷ lệ vắng",
  inactive_days: "Không truy cập", missing_count: "Thiếu bài",
};
const EXTRA_UNIT = { consecutive_missing: "bài", absent_sessions: "buổi", absence_rate: "%", inactive_days: "ngày", missing_count: "bài" };
const WEIGHT_LABEL = { attendance: "Vắng học", inactivity: "Không tương tác", assignment: "Thiếu bài tập" };
const PRESET_HINT = {
  DEFAULT: "Phổ biến nhất, áp dụng cho môn lý thuyết kết hợp thực hành",
  THEORY: "Ít bài lớn, mỗi bài nặng hơn nên ngưỡng thiếu bài cao hơn",
  PRACTICE: "Tập trung số buổi thực hành và nộp bài",
  PROJECT: "Tập trung tiến độ, nộp báo cáo định kỳ",
};
const PRESET_TITLE = { DEFAULT: "Mặc định của trường", THEORY: "Môn Lý thuyết", PRACTICE: "Môn Thực hành", PROJECT: "Đồ án / Dự án" };
/** Màu riêng cho mức 2 của C2: “ưu tiên cao” nhưng vẫn là Cần lưu ý (không phải Nguy cơ cao). */
const PRIORITY_YELLOW = "#B7791F";

const toPct = (v) => Math.round(Number(v) * 1000) / 10;
const fromPct = (v) => Math.round(Number(v) * 10) / 1000;
const pctText = (v) => `${toPct(v)}%`;

function cleanParams(p) {
  return {
    thresholds: { ...p.thresholds },
    weights: { ...p.weights },
    extra_rules: (p.extra_rules ?? []).map(({ text, ...r }) => r),
  };
}

function clientErrors(p, bounds) {
  if (!bounds) return [];
  const errs = [];
  const t = p.thresholds;
  for (const [k, [lo, hi]] of Object.entries(bounds.thresholds)) {
    const v = Number(t[k]);
    if (Number.isNaN(v) || v < lo || v > hi) errs.push(`${k}: phải từ ${PCT_KEYS.includes(k) ? pctText(lo) : lo} đến ${PCT_KEYS.includes(k) ? pctText(hi) : hi}`);
  }
  if (t.absence_red <= t.absence_yellow) errs.push("Ngưỡng vắng mức 2 phải lớn hơn mức 1");
  if (t.missing_red <= t.missing_yellow) errs.push("Ngưỡng thiếu bài mức 2 phải lớn hơn mức 1");
  if (t.inactive_red_days <= t.inactive_yellow_days) errs.push("Số ngày mức 2 phải lớn hơn mức 1");
  const [wlo, whi] = bounds.weight;
  const sum = Object.values(p.weights).reduce((a, v) => a + Number(v), 0);
  Object.entries(p.weights).forEach(([k, v]) => { if (v < wlo || v > whi) errs.push(`Trọng số ${WEIGHT_LABEL[k].toLowerCase()} phải từ ${pctText(wlo)} đến ${pctText(whi)}`); });
  if (Math.abs(sum - 1) > 0.001) errs.push(`Tổng trọng số phải bằng 100% (hiện ${toPct(sum)}%)`);
  if (p.extra_rules.length > bounds.max_extra_rules) errs.push(`Tối đa ${bounds.max_extra_rules} luật bổ sung`);
  p.extra_rules.forEach((r, i) => {
    const spec = bounds.extra_rule_types[r.type];
    const v = Number(r[spec.field]);
    if (Number.isNaN(v) || v < spec.min || v > spec.max) errs.push(`Luật bổ sung ${i + 1}: giá trị từ ${spec.min} đến ${spec.max}`);
  });
  return errs;
}

// Nhãn cho trình đọc màn hình (WCAG 2.1 – mọi ô nhập phải có tên)
const THRESHOLD_LABEL = {
  absence_yellow: "Ngưỡng vắng học mức cần lưu ý", absence_red: "Ngưỡng vắng học mức nguy cơ cao",
  inactive_yellow_days: "Số ngày chưa vào mức cần lưu ý", inactive_red_days: "Số ngày chưa vào mức ưu tiên cao",
  low_access_ratio: "Tỷ lệ số ngày hoạt động so với trung vị lớp",
  missing_yellow: "Ngưỡng thiếu bài mức cần lưu ý", missing_red: "Ngưỡng thiếu bài mạnh mức nguy cơ cao",
};

function Pct({ value, onChange, disabled, label }) {
  return <InputNumber size="small" min={0} max={100} step={1} value={toPct(value)} disabled={disabled}
    onChange={(v) => onChange(fromPct(v ?? 0))} suffix="%" style={{ width: 84 }} aria-label={label} />;
}

function Days({ value, onChange, disabled, label }) {
  return <InputNumber size="small" min={1} max={60} value={value} disabled={disabled} onChange={(v) => onChange(v ?? 1)}
    suffix="ngày" style={{ width: 96 }} aria-label={label} />;
}

function SectionHead({ title, sub, extra }) {
  return (
    <div className="rules-head">
      <div>
        <h2>{title}</h2>
        {sub && <div className="rules-sub">{sub}</div>}
      </div>
      {extra}
    </div>
  );
}

/** Thanh phân bố mức của cả lớp; nhãn dưới mỗi đoạn (chỉ vẽ mức có sinh viên). */
function LevelBar({ counts, total, withShare }) {
  const parts = LEVELS.filter((lv) => counts[lv] > 0);
  if (!total) return <div className="muted">Lớp chưa có sinh viên trong số liệu.</div>;
  return (
    <div className="level-bar" role="img"
      aria-label={parts.map((lv) => `${RISK[lv].label} ${counts[lv]} sinh viên`).join(", ")}>
      {parts.map((lv) => (
        <div key={lv} className="level-bar-part" style={{ flexGrow: counts[lv], flexBasis: 0 }}>
          <span className="level-bar-fill" style={{ background: RISK[lv].color }}>{fmtInt(counts[lv])} SV</span>
          <span className="level-bar-label">
            {RISK[lv].label}{withShare && ` (${fmtPercent(share(counts[lv], total))})`}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Thanh ngưỡng 3 vùng của một tiêu chí (minh họa, chia đều như một thang thứ bậc). */
function ThresholdTrack({ marks, weight, onWeight, canEdit, weightLabel, topLabel }) {
  return (
    <div className="th-track">
      <div className="th-track-top">
        {marks.map((m, i) => <span key={i} style={{ left: `${(100 * i) / 3}%` }}>{m}</span>)}
      </div>
      <div className="th-weight">
        <span>Trọng số</span>
        <InputNumber size="small" min={0} max={100} value={toPct(weight)} onChange={onWeight} suffix="%"
          style={{ width: 76 }} disabled={!canEdit} aria-label={weightLabel} />
      </div>
      <div className="th-line" aria-hidden>
        <span style={{ background: RISK.GREEN.color }} />
        <span style={{ background: RISK.YELLOW.color }} />
        <span style={{ background: topLabel.color }} />
        <i style={{ left: "33.33%", borderColor: RISK.YELLOW.color }} />
        <i style={{ left: "66.66%", borderColor: topLabel.color }} />
      </div>
      <div className="th-track-bottom">
        <span style={{ color: RISK.GREEN.ink }}>An toàn</span>
        <span style={{ color: RISK.YELLOW.ink }}>Cần lưu ý</span>
        <span style={{ color: topLabel.ink }}>{topLabel.text}</span>
      </div>
    </div>
  );
}

export default function TeacherRules() {
  const { courseId } = useParams();
  const { message } = App.useApp();
  const rules = useCourseRules(courseId);
  const preview = usePreviewRules(courseId);
  const save = useSaveRules(courseId);
  const reset = useResetRules(courseId);
  const [preset, setPreset] = useState("DEFAULT");
  const [params, setParams] = useState(null);
  const [note, setNote] = useState("");
  const data = rules.data;
  const canEdit = !!data?.can_edit;

  useEffect(() => {
    if (!data) return;
    setPreset(data.active.scope === "COURSE" ? data.active.preset : "DEFAULT");
    setParams(cleanParams(data.active));
  }, [data]);

  const errors = useMemo(() => (params ? clientErrors(params, data?.bounds) : []), [params, data?.bounds]);
  useEffect(() => {
    if (!params || errors.length) return undefined;
    const timer = setTimeout(() => preview.mutate({ preset, params }), 400);
    return () => clearTimeout(timer);
  }, [JSON.stringify(params), errors.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (rules.error) return <Alert type="error" showIcon message="Không mở được thiết lập cảnh báo" description={errorText(rules.error)} />;
  if (!data || !params) return <Skeleton active paragraph={{ rows: 12 }} />;

  const choosePreset = (code) => {
    if (!canEdit) return;
    setPreset(code);
    if (code === "CUSTOM") return;
    const p = data.presets.find((x) => x.code === code);
    if (p) setParams(cleanParams(p.params));
  };
  const edit = (fn) => { setPreset("CUSTOM"); setParams((p) => fn(structuredClone(p))); };
  const setT = (k) => (v) => edit((p) => { p.thresholds[k] = v; return p; });
  const setW = (k) => (v) => edit((p) => { p.weights[k] = fromPct(v ?? 0); return p; });
  const t = params.thresholds;
  const w = params.weights;
  const lr = data.active.level_rules ?? {};
  const sc = data.scoring;
  const weightSum = Object.values(w).reduce((a, v) => a + Number(v), 0);
  const activities = data.attendance_activities ?? [];
  const activePreset = data.active.scope === "COURSE" ? data.active.preset : "DEFAULT";

  async function onSave() {
    try {
      const res = await save.mutateAsync({ preset, params, note: note || undefined });
      message.success(`Đã lưu luật ${res.active.label} và áp dụng cho ${fmtInt(res.applied.total)} sinh viên hôm nay`);
      setNote("");
    } catch (err) {
      message.error(await errorMessage(err));
    }
  }
  async function onReset() {
    try {
      await reset.mutateAsync();
      message.success("Đã khôi phục luật mặc định của trường");
    } catch (err) {
      message.error(await errorMessage(err));
    }
  }

  const pv = preview.data;
  const presetCards = [
    ...data.presets.map((p) => ({
      code: p.code,
      title: p.code === "DEFAULT" ? `${PRESET_TITLE.DEFAULT} (${data.active.default_label})` : (PRESET_TITLE[p.code] ?? p.name),
      desc: PRESET_HINT[p.code] ?? p.description,
      full: p.description,
    })),
    { code: "CUSTOM", title: "Tự tùy chỉnh", desc: "Tự đặt ngưỡng và trọng số riêng", full: "Chỉnh tay từ một mẫu" },
  ];
  const bands = sc.bands;
  const bandWidth = (lv) => bands[lv].high - bands[lv].low + 1;
  const c1Red = lr.c1_red_min_absent ?? 2;
  const strongRate = pctText(sc.items.strong_rate);

  return (
    <div className="rules-page">
      <Breadcrumb className="rules-crumb" items={[{ title: "Thiết lập cảnh báo" }, { title: "Cấu hình luật cho lớp học phần" }]} />
      {!canEdit && <Alert style={{ marginBottom: 16 }} type="info" message="Chỉ giảng viên chính của môn được thay đổi luật cảnh báo; bạn có thể xem và xem trước." />}

      <div className="rules-grid">
        <div className="rules-main">
          {/* ------------------------------------------------------------------ 1. mẫu cấu hình */}
          <Card className="rules-card">
            <SectionHead title="1. Chọn mẫu cấu hình cho lớp" sub="Chọn mẫu quy tắc cảnh báo phù hợp với loại học phần hoặc tùy chỉnh thủ công"
              extra={<MetricInfo metric={{ keys: ["risk_level", "risk_score"], courseId }} />} />
            <div className="preset-grid" role="radiogroup" aria-label="Mẫu cấu hình">
              {presetCards.map((c) => (
                <button type="button" key={c.code} role="radio" aria-checked={preset === c.code} title={c.full}
                  className={`preset-card${preset === c.code ? " is-selected" : ""}`} disabled={!canEdit && preset !== c.code}
                  onClick={() => choosePreset(c.code)}>
                  {activePreset === c.code && <span className="preset-badge">Đang áp dụng</span>}
                  <b>{c.title}</b>
                  <span>{c.desc}</span>
                </button>
              ))}
            </div>
          </Card>

          {/* ------------------------------------------------------------------ 2. xếp mức + điểm ưu tiên */}
          <Card className="rules-card">
            <SectionHead title="2. Cách xếp mức và điểm rủi ro (0 – 100 điểm)"
              sub="Mức cảnh báo xét theo thứ tự cố định, không cộng điểm các tiêu chí; điểm rủi ro chỉ dùng để xếp thứ tự trong cùng mức" />

            <ol className="level-order">
              <li><RiskBadge level="RED" /><span><b>C1 = 2</b> hoặc <b>C3 = 2</b> (không hoạt động trên Moodle không bao giờ tự làm Nguy cơ cao)</span></li>
              <li><RiskBadge level="YELLOW" /><span>còn lại, có ít nhất một tiêu chí ≥ 1 (kể cả C2 = 2: ưu tiên cao trong nhóm)</span></li>
              <li><RiskBadge level="GREEN" /><span>không tiêu chí nào ≥ 1 <b>và</b> có căn cứ: có điểm danh, hoặc ≥ {lr.green_min_items ?? 2} bài đã tới hạn</span></li>
              <li><RiskBadge level="GRAY" /><span>các trường hợp còn lại: môn chưa có bài tới hạn hay điểm danh để xét</span></li>
            </ol>

            <div className="formula-box">
              <div className="formula-term formula-lhs"><b>E</b><span>(0 – 1)</span></div>
              <span className="formula-op">=</span>
              <span className="formula-paren">(</span>
              {[["attendance", "C1: Vắng học", "x₁"], ["inactivity", "C2: Không tương tác", "x₂"], ["assignment", "C3: Thiếu bài tập", "x₃"]].map(([k, label, x], i) => (
                <span key={k} className="formula-item">
                  {i > 0 && <span className="formula-op">+</span>}
                  <span className="formula-term"><b>{label}</b><span>{x} × trọng số {pctText(w[k])}</span></span>
                </span>
              ))}
              <span className="formula-paren">)</span>
              <span className="formula-op">÷</span>
              <div className="formula-term formula-div"><b>Tổng trọng số</b><span>của tiêu chí được áp dụng</span></div>
            </div>
            <div className="formula-notes">
              <div><b>x₁</b> = tỷ lệ buổi vắng, hoặc (100 − điểm chuyên cần) ÷ 100 nếu lấy từ sổ điểm</div>
              <div><b>x₂</b> = min(số ngày không hoạt động, {sc.inactive_cap_days}) ÷ {sc.inactive_cap_days}</div>
              <div><b>x₃</b> = số bài thiếu ÷ số bài được tính đã tới hạn</div>
              <div><b>Điểm rủi ro</b> = đầu dải của mức + độ rộng dải × E (làm tròn). Tiêu chí “không áp dụng” không đưa vào E.</div>
            </div>

            <div className="band-bar">
              {["GREEN", "YELLOW", "RED"].map((lv) => (
                <div key={lv} style={{ flexGrow: bandWidth(lv), flexBasis: 0 }}>
                  <div className="band-range"><b>{bands[lv].low} – {bands[lv].high} điểm</b></div>
                  <span className="band-line" style={{ background: RISK[lv].color }} />
                  <div className="band-label"><RiskBadge level={lv} /></div>
                  <div className="muted small">
                    {lv === "GREEN" ? "Chưa thấy dấu hiệu rủi ro" : lv === "YELLOW" ? "Có dấu hiệu chểnh mảng" : "Cần can thiệp sớm"}
                  </div>
                </div>
              ))}
            </div>
            <div className="muted small" style={{ marginTop: 8 }}>
              <RiskBadge level="GRAY" compact /> Chưa đủ dữ liệu: không có điểm rủi ro.
            </div>
          </Card>

          {/* ------------------------------------------------------------------ 3. ngưỡng + trọng số */}
          <Card className="rules-card">
            <SectionHead title="3. Ngưỡng cảnh báo và trọng số chi tiết"
              sub="Mỗi tiêu chí chấm 0 điểm (bình thường), 1 điểm (lưu ý) hoặc 2 điểm; tiêu chí không đủ dữ liệu thì không áp dụng" />

            <div className="criterion">
              <div className="criterion-text">
                <h3>C1 — Vắng học</h3>
                <div>Cần lưu ý (1 điểm): vắng từ <Pct value={t.absence_yellow} onChange={setT("absence_yellow")} label={THRESHOLD_LABEL.absence_yellow} disabled={!canEdit} /> số buổi, hoặc điểm chuyên cần trong sổ điểm ≤ {lr.proxy_yellow_max}/100</div>
                <div>Nguy cơ cao (2 điểm): vắng từ <Pct value={t.absence_red} onChange={setT("absence_red")} label={THRESHOLD_LABEL.absence_red} disabled={!canEdit} /> số buổi và ít nhất {c1Red} buổi, hoặc điểm chuyên cần ≤ {lr.proxy_red_max}/100</div>
                <div className="muted small">Không áp dụng khi môn chưa điểm danh (điểm chuyên cần sổ điểm chỉ xét khi môn đã điểm danh ít nhất {sc.min_attendance_days} ngày).</div>
              </div>
              <ThresholdTrack marks={["0%", pctText(t.absence_yellow), pctText(t.absence_red)]} weight={w.attendance}
                onWeight={setW("attendance")} canEdit={canEdit} weightLabel="Trọng số vắng học"
                topLabel={{ text: "Nguy cơ cao", color: RISK.RED.color, ink: RISK.RED.ink }} />
            </div>

            <div className="criterion">
              <div className="criterion-text">
                <h3>C2 — Không tương tác</h3>
                <div>Cần lưu ý (1 điểm): quá <Days value={t.inactive_yellow_days} onChange={setT("inactive_yellow_days")} label={THRESHOLD_LABEL.inactive_yellow_days} disabled={!canEdit} /> không hoạt động, hoặc số ngày hoạt động trong {sc.c2.window_days} ngày dưới <Pct value={t.low_access_ratio} onChange={setT("low_access_ratio")} label={THRESHOLD_LABEL.low_access_ratio} disabled={!canEdit} /> trung vị lớp</div>
                <div>Ưu tiên cao (2 điểm, vẫn là Cần lưu ý): quá <Days value={t.inactive_red_days} onChange={setT("inactive_red_days")} label={THRESHOLD_LABEL.inactive_red_days} disabled={!canEdit} /> không có hoạt động nào</div>
                <div className="muted small">
                  Chỉ chấm khi lớp dùng Moodle đều (≥ {sc.c2.min_class} sinh viên, ≥ {pctText(sc.c2.week_active_share)} lớp hoạt động trong từng tuần,
                  trung vị ≥ {sc.c2.min_median_days} ngày hoạt động) và sinh viên đã được theo dõi đủ {sc.c2.window_days} ngày.
                </div>
              </div>
              <ThresholdTrack marks={[`< ${t.inactive_yellow_days} ngày`, `${t.inactive_yellow_days} ngày`, `${t.inactive_red_days} ngày`]}
                weight={w.inactivity} onWeight={setW("inactivity")} canEdit={canEdit} weightLabel="Trọng số không tương tác"
                topLabel={{ text: "Ưu tiên cao", color: PRIORITY_YELLOW, ink: "#744210" }} />
            </div>

            <div className="criterion">
              <div className="criterion-text">
                <h3>C3 — Thiếu bài tập</h3>
                <div>Cần lưu ý (1 điểm): thiếu ít nhất 1 bài và từ <Pct value={t.missing_yellow} onChange={setT("missing_yellow")} label={THRESHOLD_LABEL.missing_yellow} disabled={!canEdit} /> số bài đã tới hạn</div>
                <div>Nguy cơ cao (2 điểm): thiếu ≥ {lr.c3_red_min_items} bài mạnh ở ≥ {lr.c3_red_min_dates} ngày hạn khác nhau, và từ <Pct value={t.missing_red} onChange={setT("missing_red")} label={THRESHOLD_LABEL.missing_red} disabled={!canEdit} /> số bài mạnh hoặc bỏ hết {lr.c3_red_trailing_dates} lần nộp gần nhất</div>
                <div className="muted small">
                  Bài mạnh: ≥ {strongRate} lớp đã nộp (lớp ≥ {sc.items.min_peers} sinh viên). Bài chỉ tính đã tới hạn sau {sc.items.grace_hours} giờ;
                  bỏ bài dưới {pctText(sc.items.min_rate)} lớp nộp và bài có hạn trước ngày sinh viên vào lớp.
                </div>
              </div>
              <ThresholdTrack marks={[`< ${pctText(t.missing_yellow)}`, pctText(t.missing_yellow), pctText(t.missing_red)]}
                weight={w.assignment} onWeight={setW("assignment")} canEdit={canEdit} weightLabel="Trọng số thiếu bài tập"
                topLabel={{ text: "Nguy cơ cao", color: RISK.RED.color, ink: RISK.RED.ink }} />
            </div>

            <div className={`muted small${Math.abs(weightSum - 1) > 0.001 ? " text-error" : ""}`}>
              Tổng trọng số {toPct(weightSum)}% (phải bằng 100%). Mỗi trọng số {toPct(data.bounds.weight[0])}–{toPct(data.bounds.weight[1])}%.
              Trọng số chỉ ảnh hưởng điểm rủi ro, không đổi mức cảnh báo.
            </div>
          </Card>
        </div>

        <div className="rules-side">
          {/* ------------------------------------------------------------------ tác động */}
          <Card className="rules-card">
            <SectionHead title={`Tác động lên lớp hiện tại${pv ? ` (${fmtInt(pv.total)} SV)` : ""}`}
              sub="Dự kiến số lượng sinh viên thay đổi theo cấu hình này" />
            {errors.length > 0 && <Alert type="error" style={{ marginBottom: 12 }} message="Chưa hợp lệ"
              description={<ul style={{ margin: 0, paddingLeft: 18 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>} />}
            {preview.isPending && !pv && <Skeleton active />}
            {preview.error && <Alert type="error" message={errorText(preview.error)} />}
            {pv && (
              <div className={preview.isPending ? "is-fetching" : undefined}>
                <div className="impact-title">Hiện tại</div>
                <LevelBar counts={pv.before} total={pv.total} />
                <div className="impact-title">Sau khi áp dụng</div>
                <LevelBar counts={pv.after} total={pv.total} withShare />
                <div className="impact-summary">
                  {pv.changed ? `${fmtInt(pv.changed)} sinh viên đổi mức cảnh báo` : "Không có thay đổi về mức cảnh báo (0 SV thay đổi)"}
                </div>
                {pv.changed > 0 && (
                  <Table size="small" rowKey="user_id" dataSource={pv.changes} pagination={{ pageSize: 6, size: "small", showTotal: pageRange("sinh viên") }}
                    locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không ai đổi mức" /> }}
                    columns={[
                      { title: "MSSV", dataIndex: "student_code" },
                      { title: "Họ tên", dataIndex: "student_name" },
                      { title: "Từ → sang", render: (_, r) => <Space size={4}><RiskBadge level={r.from_level} compact />→<RiskBadge level={r.to_level} compact /></Space> },
                      { title: "Do", dataIndex: "reasons", render: (v) => <span className="small">{v.slice(0, 2).join("; ")}</span> },
                    ]} />
                )}
              </div>
            )}
            {canEdit && (
              <>
                <Input style={{ marginTop: 12 }} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                  placeholder="Ghi chú lý do thay đổi (lưu vào lịch sử)" aria-label="Ghi chú lý do thay đổi" />
                <Space style={{ marginTop: 12 }} wrap>
                  <Button type="primary" onClick={onSave} loading={save.isPending} disabled={errors.length > 0}>Lưu và áp dụng cho lớp</Button>
                  <Popconfirm title="Khôi phục luật mặc định của trường cho môn này?" okText="Khôi phục" cancelText="Hủy"
                    onConfirm={onReset} disabled={data.active.scope !== "COURSE"}>
                    <Button loading={reset.isPending} disabled={data.active.scope !== "COURSE"}
                      title={data.active.scope !== "COURSE" ? "Môn đang dùng luật mặc định của trường" : undefined}>Khôi phục mặc định</Button>
                  </Popconfirm>
                </Space>
              </>
            )}
          </Card>

          {/* ------------------------------------------------------------------ lịch sử */}
          <Card className="rules-card">
            <SectionHead title="Lịch sử thiết lập" />
            <Table size="small" rowKey="rule_set_id" pagination={data.history.length > 5 ? { pageSize: 5, size: "small", showTotal: pageRange("phiên bản") } : false}
              dataSource={data.history} bordered
              columns={[
                { title: "Phiên bản", render: (_, r) => <>{r.scope === "COURSE" ? r.label : `${r.label} (Mặc định)`}{r.rule_set_id === data.active.rule_set_id && <Tag color="green" style={{ marginLeft: 6 }}>đang dùng</Tag>}</> },
                { title: "Người thiết lập", dataIndex: "created_by_name", render: (v) => v ?? "Hệ thống" },
                { title: "Thời gian", dataIndex: "created_at", render: fmtDateTime },
                { title: "Ghi chú", dataIndex: "note", render: (v, r) => <span className="small">{v ?? (r.scope === "GLOBAL" ? "Áp dụng mặc định" : "")}</span> },
              ]} />
          </Card>

          {/* ------------------------------------------------------------------ luật bổ sung */}
          <Card className="rules-card">
            <SectionHead title="Luật bổ sung của môn" />
            {params.extra_rules.length ? params.extra_rules.map((r, i) => {
              const spec = data.bounds.extra_rule_types[r.type];
              const setR = (patch) => edit((p) => { p.extra_rules[i] = { ...p.extra_rules[i], ...patch }; return p; });
              return (
                <div className="rule-row" key={i}>
                  <Select size="small" value={r.type} disabled={!canEdit} style={{ width: 180 }} aria-label="Loại luật"
                    onChange={(type) => {
                      const next = data.bounds.extra_rule_types[type];
                      edit((p) => { p.extra_rules[i] = { type, level: p.extra_rules[i].level, [next.field]: next.min }; return p; });
                    }}
                    options={Object.keys(data.bounds.extra_rule_types).map((k) => (
                      k === "absent_sessions" && !activities.length
                        // Môn không có điểm danh theo buổi (chỉ có tỷ lệ trong sổ điểm hoặc không có điểm danh): luật không bao giờ khớp
                        ? { value: k, label: `${EXTRA_LABEL[k]} (môn không có số buổi)`, disabled: true }
                        : { value: k, label: EXTRA_LABEL[k] }))} />
                  <span>từ</span>
                  <InputNumber size="small" min={spec.min} max={spec.max} value={r[spec.field]} disabled={!canEdit}
                    onChange={(v) => setR({ [spec.field]: v ?? spec.min })} suffix={EXTRA_UNIT[r.type]} style={{ width: 100 }}
                    aria-label={`Giá trị luật bổ sung ${i + 1}`} />
                  {r.type === "absent_sessions" && !activities.length && (
                    <span className="muted small">Môn không có số buổi điểm danh nên luật này không có tác dụng; dùng “Tỷ lệ vắng”.</span>
                  )}
                  {r.type === "absent_sessions" && activities.length > 0 && (
                    <Select size="small" style={{ width: 220 }} disabled={!canEdit} aria-label="Hoạt động điểm danh"
                      value={r.attendance_id ?? (r.attendance_name ? `name:${r.attendance_name}` : "all")}
                      onChange={(v) => setR(v === "all" ? { attendance_id: undefined, attendance_name: undefined }
                        : String(v).startsWith("name:") ? { attendance_id: undefined, attendance_name: v.slice(5) }
                          : { attendance_id: v, attendance_name: undefined })}
                      options={[{ value: "all", label: "mọi hoạt động điểm danh" },
                        ...activities.map((a) => ({ value: a.attendance_id, label: `${a.name} (${a.sessions} buổi)` })),
                        ...(r.attendance_name ? [{ value: `name:${r.attendance_name}`, label: `hoạt động có tên chứa “${r.attendance_name}”` }] : [])]} />
                  )}
                  <span>→</span>
                  <Select size="small" value={r.level} disabled={!canEdit} style={{ width: 130 }} aria-label="Mức"
                    onChange={(level) => setR({ level })}
                    options={[{ value: "RED", label: RISK.RED.label }, { value: "YELLOW", label: RISK.YELLOW.label }]} />
                  {canEdit && <Button size="small" type="link" danger onClick={() => edit((p) => { p.extra_rules.splice(i, 1); return p; })}>Xóa</Button>}
                </div>
              );
            }) : <div className="muted">Hiện tại không có luật bổ sung cho học phần này.</div>}
            <div className="muted small" style={{ marginTop: 8 }}>
              Luật bổ sung chỉ nâng mức. “Không truy cập” tối đa là Cần lưu ý; luật về thiếu bài chỉ nâng lên Nguy cơ cao khi các bài thiếu là bài mạnh.
            </div>
            {canEdit && (
              <Button type="link" style={{ paddingLeft: 0, marginTop: 4 }} disabled={params.extra_rules.length >= data.bounds.max_extra_rules}
                onClick={() => edit((p) => { p.extra_rules.push({ type: "consecutive_missing", count: 2, level: "RED" }); return p; })}>
                + Thêm quy tắc bổ sung</Button>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
