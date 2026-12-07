/** E3.07 – bảng màu an toàn: mốc thang M1 và tương phản chữ / nền của các ô có chữ (WCAG >= 4,5:1). */
import { describe, expect, it } from "vitest";
import { ACTIVITY_BINS, ASSIGNMENT_STATUS, activityBin } from "./tokens.js";

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe("thang SV × tuần", () => {
  it("mốc 0 / 1–5 / 6–20 / 21–50 / trên 50", () => {
    expect([0, 1, 5, 6, 20, 21, 50, 51, 1783].map((v) => activityBin(v).label))
      .toEqual(["0 lượt", "1–5", "1–5", "6–20", "6–20", "21–50", "21–50", "trên 50", "trên 50"]);
  });
  it("độ đậm tăng dần (độ sáng giảm dần)", () => {
    const l = ACTIVITY_BINS.map((b) => lum(b.fill));
    expect(l).toEqual([...l].sort((a, b) => b - a));
  });
  it("chữ trên ô đủ tương phản", () => ACTIVITY_BINS.forEach((b) => expect(contrast(b.fill, b.ink)).toBeGreaterThanOrEqual(4.5)));
});

describe("ô bài tập", () => {
  it("mỗi trạng thái có ký hiệu riêng", () => {
    expect(new Set(Object.values(ASSIGNMENT_STATUS).map((s) => s.symbol)).size).toBe(4);
  });
  it("ký hiệu đủ tương phản trên nền ô", () => Object.values(ASSIGNMENT_STATUS)
    .forEach((s) => expect(contrast(s.fill, s.ink)).toBeGreaterThanOrEqual(4.5)));
});
