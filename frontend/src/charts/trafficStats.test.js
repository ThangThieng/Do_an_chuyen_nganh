/** E3.14 – số so sánh của trang Lưu lượng. */
import { describe, expect, it } from "vitest";
import { compareTotals, hourAverages, peakOfHours } from "./trafficStats.js";

const item = (day, h, n) => ({ stat_hour: `${day}T${String(h).padStart(2, "0")}:00:00`, total_requests: n });

describe("trafficStats", () => {
  it("bỏ ngày chưa trọn khi khoảng có nhiều ngày", () => {
    const avg = hourAverages([item("2026-11-11", 13, 100), item("2026-11-12", 13, 900)], "2026-11-12");
    expect(avg[13]).toBe(100);
  });
  it("giữ ngày chưa trọn khi khoảng chỉ có ngày đó", () => {
    expect(hourAverages([item("2026-11-12", 9, 50)], "2026-11-12")[9]).toBe(50);
  });
  it("giờ đông nhất và hệ số", () => {
    const avg = Array(24).fill(10); avg[13] = 40;
    const p = peakOfHours(avg);
    expect(p.hour).toBe(13);
    expect(p.factor).toBeCloseTo(40 / (270 / 24), 5);
  });
  it("so hai khoảng: dưới 2% là gần như không đổi", () => {
    expect(compareTotals([{ total_requests: 1015 }], [{ total_requests: 1000 }]).word).toBe("gần như không đổi");
    expect(compareTotals([{ total_requests: 1100 }], [{ total_requests: 1000 }]).word).toBe("tăng");
    expect(compareTotals([{ total_requests: 1100 }], []).prevTotal).toBeNull();
  });
});
