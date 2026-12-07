/**
 * Số liệu cho thanh ngang 3 màu (đề xuất B1; kế hoạch D8). Hàm thuần: tỷ lệ 1 chữ số thập phân, làm tròn theo phần dư
 * lớn nhất để ba đoạn luôn cộng đúng 100,0%.
 */
import { RISK_LEVELS } from "../theme/tokens.js";

export const NARROW_SEGMENT = 12;      // đoạn hẹp hơn 12% chuyển nhãn xuống chú thích dưới thanh

export function riskSegments(summary) {
  const counts = RISK_LEVELS.map((l) => Number(summary?.[l.toLowerCase()] ?? 0));
  const total = counts.reduce((s, v) => s + v, 0);
  if (!total) return { total: 0, segments: [] };
  const raw = counts.map((c) => (1000 * c) / total);           // phần nghìn
  const floor = raw.map(Math.floor);
  let left = 1000 - floor.reduce((s, v) => s + v, 0);
  const order = raw.map((v, i) => [v - floor[i], i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (left <= 0) break; floor[i] += 1; left -= 1; }
  return {
    total,
    segments: RISK_LEVELS.map((level, i) => ({ level, count: counts[i], pct: floor[i] / 10, narrow: floor[i] / 10 < NARROW_SEGMENT }))
      .filter((s) => s.count > 0),
  };
}
