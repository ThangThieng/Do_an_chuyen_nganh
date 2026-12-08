/** E5.07 – vùng ngưỡng và vị trí của em (ngưỡng mặc định của trường). */
import { describe, expect, it } from "vitest";
import { thresholdZones } from "./ThresholdBars.jsx";

const T = { absence_yellow: 0.15, absence_red: 0.3, missing_yellow: 0.2, missing_red: 0.6,
  inactive_yellow_days: 7, inactive_red_days: 14, low_access_ratio: 0.5 };

describe("thresholdZones", () => {
  it("vắng 50% nằm trong vùng đỏ (30–100)", () => {
    const z = thresholdZones("attendance", { total_sessions: 100, absent_sessions: 50 }, T);
    expect(z.value).toBe(50);
    expect(z.zones[2]).toEqual([30, 100]);
  });
  it("môn không có chuyên cần: không vẽ", () => expect(thresholdZones("attendance", { total_sessions: 0 }, T)).toBeNull());
  it("chưa có hoạt động: vạch ở cuối thang", () => {
    const z = thresholdZones("inactivity", { days_since_last_access: null }, T);
    expect(z.never).toBe(true);
    expect(z.value).toBe(z.max);
  });
  it("thiếu 3/6 bài = 50% trong vùng vàng (20–60)", () => {
    const z = thresholdZones("assignment", { total_assignments: 6, missing_assignments_count: 3 }, T);
    expect(z.value).toBe(50);
    expect(z.zones[1]).toEqual([20, 60]);
  });
});
