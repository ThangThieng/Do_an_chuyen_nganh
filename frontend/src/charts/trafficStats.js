/**
 * Số so sánh cho trang Lưu lượng (đề xuất R8, mục 1 – lưu lượng là dữ liệu yếu nên chỉ dùng số so sánh; kế hoạch E3.14).
 * Hàm thuần để kiểm thử.
 */
import { MIN_CHANGE_PP } from "../utils/conclusions.js";

/**
 * Lượt hoạt động trung bình theo giờ trong ngày (24 giá trị) trên các NGÀY TRỌN của khoảng.
 * partialDay (YYYY-MM-DD): ngày chưa trọn (ngày của mốc dữ liệu) bị bỏ, trừ khi khoảng chỉ có đúng ngày đó.
 */
export function hourAverages(items, partialDay) {
  const all = items ?? [];
  const days = new Set(all.map((i) => String(i.stat_hour).slice(0, 10)));
  const use = days.size > 1 && partialDay ? all.filter((i) => String(i.stat_hour).slice(0, 10) !== partialDay) : all;
  const sum = Array(24).fill(0);
  const cnt = Array(24).fill(0);
  for (const i of use) {
    const h = Number(String(i.stat_hour).slice(11, 13));
    sum[h] += Number(i.total_requests);
    cnt[h] += 1;
  }
  return sum.map((s, h) => (cnt[h] ? s / cnt[h] : 0));
}

/** Giờ đông nhất và hệ số so với trung bình mọi giờ. */
export function peakOfHours(avgByHour) {
  const mean = avgByHour.reduce((s, v) => s + v, 0) / (avgByHour.length || 1);
  if (!mean) return null;
  const hour = avgByHour.indexOf(Math.max(...avgByHour));
  return { hour, factor: avgByHour[hour] / mean, avg: avgByHour[hour] };
}

/** So tổng lượt hai khoảng cùng độ dài: {total, prevTotal, changePct, word}. Thay đổi < 2% = "gần như không đổi". */
export function compareTotals(items, prevItems) {
  const total = (items ?? []).reduce((s, i) => s + Number(i.total_requests), 0);
  const prevTotal = (prevItems ?? []).reduce((s, i) => s + Number(i.total_requests), 0);
  if (!prevItems?.length || !prevTotal) return { total, prevTotal: null, changePct: null, word: null };
  const changePct = (100 * (total - prevTotal)) / prevTotal;
  const word = Math.abs(changePct) < MIN_CHANGE_PP ? "gần như không đổi" : changePct > 0 ? "tăng" : "giảm";
  return { total, prevTotal, changePct, word };
}
