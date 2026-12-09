/**
 * Trang Tổng quan, khu vực IV – lưu lượng theo giờ của một ngày: cột = lượt hoạt động / giờ (trục trái),
 * đường = số người online trung bình trong giờ (trục phải). Hai đại lượng khác đơn vị nên mỗi đại lượng một trục,
 * tiêu đề trục ghi rõ. Cột của giờ cao điểm (peakHour) tô đậm. Nguồn: analytics.fact_server_traffic_hourly.
 */
import { BarController, Chart as ChartJS, LineController } from "chart.js";
import dayjs from "dayjs";
import { useMemo } from "react";
import { Chart } from "react-chartjs-2";
import { CHROME, SERIES } from "../theme/tokens.js";
import { fmtDecimal, fmtInt } from "../utils/format.js";
import { axis, vnNumber } from "./setup.js";

ChartJS.register(BarController, LineController);

const BAR = "#8db8ee";
const BAR_PEAK = "#1f4fb8";

export default function HourlyTrafficCombo({ items, peakHour }) {
  const { data, options } = useMemo(() => ({
    data: {
      labels: items.map((i) => dayjs(i.stat_hour).format("HH:mm")),
      datasets: [
        {
          type: "line", label: "Người online TB (trục phải)", yAxisID: "y1", order: 0,
          data: items.map((i) => (i.avg_online_users == null ? null : Number(i.avg_online_users))),
          borderColor: SERIES.orange, backgroundColor: "#fff", pointBorderColor: SERIES.orange, pointRadius: 3,
          pointBorderWidth: 1.5, cubicInterpolationMode: "monotone",   // không vẽ vọt xuống dưới 0
        },
        {
          type: "bar", label: "Lượt hoạt động / giờ (trục trái)", yAxisID: "y", order: 1,
          data: items.map((i) => i.total_requests),
          backgroundColor: items.map((i) => (peakHour && i.stat_hour === peakHour ? BAR_PEAK : BAR)),
          borderRadius: 3, maxBarThickness: 34,
        },
      ],
    },
    options: {
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "top", align: "end", labels: { boxWidth: 10, boxHeight: 10, usePointStyle: false } },
        tooltip: {
          callbacks: {
            title: (ctx) => dayjs(items[ctx[0].dataIndex].stat_hour).format("dddd, DD/MM/YYYY HH:mm"),
            label: (ctx) => (ctx.dataset.type === "bar"
              ? ` Lượt hoạt động: ${fmtInt(ctx.raw)}`
              : ` Online trung bình: ${fmtDecimal(ctx.raw, 1)} người`),
            afterBody: (ctx) => {
              const it = items[ctx[0].dataIndex];
              return [`Online cao nhất trong giờ: ${fmtInt(it.peak_online_users)}`,
                `Người dùng có hoạt động: ${fmtInt(it.unique_users)}`,
                ...(peakHour && it.stat_hour === peakHour ? ["Giờ nhiều hoạt động nhất trong ngày"] : [])];
            },
          },
        },
      },
      scales: {
        x: axis({ grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }),
        y: axis({ position: "left", beginAtZero: true, ticks: { callback: vnNumber },
          title: { display: true, text: "Lượt hoạt động", color: CHROME.secondary } }),
        y1: axis({ position: "right", beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { callback: vnNumber },
          title: { display: true, text: "Người online", color: CHROME.secondary } }),
      },
    },
  }), [items, peakHour]);
  return <Chart type="bar" data={data} options={options} role="img"
    aria-label="Biểu đồ lượt hoạt động và người online theo giờ" />;
}
