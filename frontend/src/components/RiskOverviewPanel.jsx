/**
 * Khối "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?" cho một phạm vi (khoa / bộ môn / môn) – đề xuất mục 3.1 khối 2,
 * 3.2 khối 4. B1 (kế hoạch E5.01): thanh ngang 3 màu thay biểu đồ tròn; B2 (E5.02): đường % Nguy cơ cao là chính;
 * H4: bắt đầu khi đủ 14 ngày nhật ký, chú thích số bài tới hạn tăng dần.
 * summary: {red, yellow, green, total} của snapshot hiện tại; trend: tham số useRiskTrend.
 * focusLevel / onFocusLevel: nhấn một đoạn của thanh 3 màu để chọn mức – trang cha tô nổi các khoa / bộ môn / môn có tỷ lệ
 * mức đó cao hơn trung bình. Nhấn lại để bỏ chọn. ruleNote: ghi chú luật riêng, hiện trong "Nguồn & cách tính".
 */
import { Segmented } from "antd";
import { useState } from "react";
import { useRiskTrend } from "../api/hooks.js";
import RiskStackBar from "../charts/RiskStackBar.jsx";
import RiskTrendChart, { trendTableColumns } from "../charts/RiskTrendChart.jsx";
import { trendPeak } from "../utils/conclusions.js";
import { fmtDate } from "../utils/format.js";
import { QuestionBlock } from "./common.jsx";

export const TREND_NOTE = "Số bài đã tới hạn tăng dần theo học kỳ, nên tỷ lệ Nguy cơ cao có thể tăng mà sinh viên không sa sút.";

export default function RiskOverviewPanel({ title, question, summary, loading, trend, courseId, centerLabel = "lượt ghi danh",
  footnote, focusLevel, onFocusLevel, ruleNote, showBar = true }) {
  const [granularity, setGranularity] = useState("week");
  const query = useRiskTrend({ ...trend, granularity });
  const series = query.data?.series ?? [];
  const startNote = query.data?.hidden_before
    ? `Bắt đầu từ ${fmtDate(query.data.hidden_before)}: trước ngày này chưa đủ 14 ngày nhật ký để đánh giá tiêu chí không vào môn. ` : "";
  return (
    <QuestionBlock
      question={question ?? `Tỷ lệ Nguy cơ cao${title && title !== "toàn trường" ? ` – ${title}` : ""} thay đổi thế nào qua các tuần?`}
      testId="khoi-xu-huong"
      conclusion={query.data ? trendPeak(series) : null}
      info={{ keys: ["risk_trend", "risk_level"], courseId, note: ruleNote }}
      extra={<Segmented size="small" value={granularity} onChange={setGranularity}
        options={[{ label: "Theo tuần", value: "week" }, { label: "Theo ngày", value: "day" }]} />}
      loading={loading || query.isLoading} error={query.error} fetching={query.isFetching} bare
      note={`${startNote}${TREND_NOTE}${footnote ? ` ${footnote}` : ""}`}
      table={{ rowKey: "period", dataSource: series, columns: trendTableColumns }}>
      {showBar && summary && (
        <div style={{ marginBottom: 12 }}>
          <RiskStackBar summary={summary} unit={centerLabel} selected={focusLevel ? [focusLevel] : []}
            onToggle={onFocusLevel ? (lv) => onFocusLevel(focusLevel === lv ? null : lv) : undefined} />
        </div>
      )}
      <div className="chart-box" style={{ height: 250 }}>
        {query.data && <RiskTrendChart series={series} ruleChanges={query.data.rule_changes} granularity={granularity} />}
      </div>
    </QuestionBlock>
  );
}
