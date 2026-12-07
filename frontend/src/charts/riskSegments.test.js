/** E3.08 – số liệu thanh 3 màu. */
import { describe, expect, it } from "vitest";
import { riskSegments } from "./riskSegments.js";

describe("riskSegments", () => {
  it("số thật toàn khoa 12/11: 751 / 721 / 777 -> 33,4 / 32,1 / 34,5", () => {
    const { total, segments } = riskSegments({ red: 751, yellow: 721, green: 777 });
    expect(total).toBe(2249);
    expect(segments.map((s) => s.pct)).toEqual([33.4, 32.1, 34.5]);
  });
  it("luôn cộng đúng 100,0%", () => {
    const { segments } = riskSegments({ red: 1, yellow: 1, green: 1 });
    expect(Math.round(segments.reduce((s, x) => s + x.pct, 0) * 10)).toBe(1000);
  });
  it("bỏ đoạn 0 em, đánh dấu đoạn hẹp", () => {
    const { segments } = riskSegments({ red: 0, yellow: 5, green: 95 });
    expect(segments.map((s) => [s.level, s.narrow])).toEqual([["YELLOW", true], ["GREEN", false]]);
  });
  it("không có dữ liệu", () => expect(riskSegments({ red: 0, yellow: 0, green: 0 }).segments).toEqual([]));
});
