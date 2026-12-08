/**
 * B3 (đề xuất 4.2, kế hoạch E5.03): thay biểu đồ 2 trục bằng HAI biểu đồ nhỏ xếp trên dưới, chung trục thời gian – mỗi
 * biểu đồ một đại lượng, trục Y riêng bắt đầu từ 0, nên không tạo cảm giác hai đại lượng liên quan nhau.
 * Vùng tô nền = giờ cao điểm (is_peak_hour: vượt P90 của 28 ngày) ở cả hai.
 */
import dayjs from "dayjs";
import { useMemo } from "react";
import { Line } from "react-chartjs-2";
import { CHROME, SERIES } from "../theme/tokens.js";
import { fmtDecimal, fmtInt, peakRanges } from "../utils/format.js";
import { axis, crosshair, vnNumber } from "./setup.js";

function useLineConfig(items, labelFormat, { key, label, color, format, fill }) {
  return useMemo(() => {
    const annotations = Object.fromEntries(peakRanges(items).map((range, k) => [`peak${k}`, {
      type: "box", xMin: range.from - 0.5, xMax: range.to + 0.5, backgroundColor: CHROME.peakWash, borderWidth: 0,
      drawTime: "beforeDatasetsDraw",
    }]));
    return {
      data: {
        labels: items.map((i) => dayjs(i.stat_hour).format(labelFormat)),
        datasets: [{ label, data: items.map((i) => Number(i[key])), borderColor: color, backgroundColor: fill,
          fill: "origin", tension: 0.3, pointRadius: 0, borderWidth: 1.8 }],
      },
      options: {
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          annotation: { annotations },
          tooltip: {
            callbacks: {
              title: (ctx) => dayjs(items[ctx[0].dataIndex].stat_hour).format("dddd, DD/MM/YYYY HH:mm"),
              label: (ctx) => ` ${label}: ${format(ctx.parsed.y)}`,
              afterBody: (ctx) => (items[ctx[0].dataIndex].is_peak_hour ? ["Giờ cao điểm"] : []),
            },
          },
        },
        scales: {
          x: axis({ grid: { display: false }, ticks: { maxTicksLimit: 12, maxRotation: 0, autoSkip: true } }),
          y: axis({ beginAtZero: true, ticks: { callback: vnNumber, maxTicksLimit: 5 } }),
        },
      },
    };
  }, [items, labelFormat, key, label, color, format, fill]);
}

export default function TrafficSmallMultiples({ items, labelFormat = "HH:mm" }) {
  const requests = useLineConfig(items, labelFormat, { key: "total_requests", label: "Lượt hoạt động", color: SERIES.blue,
    fill: "rgba(42, 120, 214, 0.10)", format: fmtInt });
  const online = useLineConfig(items, labelFormat, { key: "avg_online_users", label: "Người online trung bình", color: SERIES.orange,
    fill: "rgba(235, 104, 52, 0.10)", format: (v) => fmtDecimal(v, 1) });
  return (
    <div data-role="traffic-small-multiples">
      <div className="chart-title">Lượt hoạt động mỗi giờ</div>
      <div style={{ height: 170 }}>
        <Line data={requests.data} options={requests.options} plugins={[crosshair]} role="img" aria-label="Lượt hoạt động mỗi giờ" />
      </div>
      <div className="chart-title" style={{ marginTop: 12 }}>Người online trung bình mỗi giờ (ước tính)</div>
      <div style={{ height: 170 }}>
        <Line data={online.data} options={online.options} plugins={[crosshair]} role="img" aria-label="Người online trung bình mỗi giờ" />
      </div>
    </div>
  );
}
