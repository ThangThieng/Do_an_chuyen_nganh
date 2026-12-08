/**
 * Khối "Nội dung nào sinh viên bỏ qua?" của trang Tiến độ lớp (đề xuất 3.8 khối 4; kế hoạch E7.04 – M4).
 * Thẻ chuyển: Theo chương (section_progress của bảng tiến độ) | Theo tài nguyên (bảng V018, job course_content).
 * Theo tài nguyên: xếp từ ít người mở nhất; mặc định 15 mục, nút "Xem tất cả". Nội dung không có tên trong dữ liệu
 * (tệp, liên kết ... – B-10, B-25) ghi "loại + vị trí – chương".
 */
import { Button, Progress, Segmented, Tag } from "antd";
import { useState } from "react";
import { useClassView } from "../api/hooks.js";
import { SERIES } from "../theme/tokens.js";
import { lowOpened } from "../utils/conclusions.js";
import { fmtPercent, fmtShortDate } from "../utils/format.js";
import { QuestionBlock } from "./common.jsx";

const LIMIT = 15;

function Bar({ label, title, value, verb, tag }) {
  return (
    <div className="content-bar">
      <span title={title ?? label} className="content-bar-label">{tag}{label}</span>
      <Progress percent={Number(value ?? 0)} showInfo={false} strokeColor={SERIES.blue} trailColor="#e8eef8" size="small"
        aria-label={`${label}: ${verb} ${fmtPercent(value, 0)}`} />
      <span className="tabular" style={{ textAlign: "right" }}>{fmtPercent(value, 0)}</span>
    </div>
  );
}

export default function ContentAccessBlock({ courseId, progress }) {
  const [view, setView] = useState("section");
  const [all, setAll] = useState(false);
  const modules = useClassView("module-access", view === "module" ? courseId : null);
  const d = progress;
  const accessSections = !!d && d.sections.some((sec) => sec.access_rate != null);
  const sectionItems = (d?.sections ?? []).map((sec) => ({ ...sec, rate: accessSections ? sec.access_rate : sec.completion_rate }));
  const items = [...(modules.data?.items ?? [])].filter((i) => i.rate != null).sort((a, b) => a.rate - b.rate);
  const shown = all ? items : items.slice(0, LIMIT);

  const control = (
    <Segmented size="small" value={view} onChange={(v) => { setView(v); setAll(false); }}
      options={[{ label: "Theo chương", value: "section" }, { label: "Theo tài nguyên", value: "module" }]} />
  );

  if (view === "module") {
    const since = modules.data?.stat_date ? ` Số liệu ngày ${fmtShortDate(modules.data.stat_date)}.` : "";
    return (
      <QuestionBlock question="Nội dung nào sinh viên bỏ qua?" bare extra={control} testId="khoi-noi-dung"
        loading={modules.isLoading} error={modules.error}
        conclusion={modules.data ? lowOpened(items, 50, "nội dung") : null}
        empty={modules.data && !items.length ? "Chưa có số liệu theo từng nội dung (chạy lệnh etl-content)." : undefined}
        note={`Tỷ lệ sinh viên đã mở từng nội dung, theo nhật ký truy cập (tính từ 13/09/2026), xếp từ ít người mở nhất. Tệp, liên kết, thư mục… không có tên trong dữ liệu trường cung cấp nên ghi theo loại và thứ tự trong chương (vd "Tệp 2 – Chủ đề 4" là tệp thứ 2 của chương).${since}`}>
        {shown.map((it) => (
          <Bar key={it.cmid} label={it.label} verb="đã mở" value={it.rate}
            title={`${it.kind_label} – ${it.section_name}, vị trí ${it.position}: ${it.students_opened}/${it.enrolled} SV đã mở`}
            tag={it.named ? <Tag className="content-kind">{it.kind_label}</Tag> : null} />
        ))}
        {items.length > LIMIT && (
          <Button size="small" type="link" style={{ padding: 0 }} onClick={() => setAll((v) => !v)}>
            {all ? `Chỉ ${LIMIT} nội dung ít người mở nhất` : `Xem tất cả ${items.length} nội dung`}
          </Button>
        )}
      </QuestionBlock>
    );
  }

  return (
    <QuestionBlock question="Nội dung nào sinh viên bỏ qua?" bare loading={!d} extra={control} testId="khoi-noi-dung"
      conclusion={d ? lowOpened(sectionItems, 50, "chương") : null}
      note={accessSections ? "Tỷ lệ sinh viên đã mở ít nhất một nội dung của chương, theo nhật ký truy cập (chỉ có từ ngày đầu của nhật ký, nên với môn mở sớm hơn, các chương đầu có thể thấp hơn thực tế)." : undefined}
      empty={d && !d.sections.length ? "Chưa có nội dung nào để tính mức tiếp cận." : undefined}>
      {sectionItems.map((sec) => (
        <Bar key={sec.section} label={sec.name} value={sec.rate} verb={accessSections ? "đã mở nội dung" : "hoàn thành"} />
      ))}
    </QuestionBlock>
  );
}
