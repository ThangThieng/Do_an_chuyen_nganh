/** E5.05 – gộp tổ hợp lý do. */
import { describe, expect, it } from "vitest";
import { groupCombos } from "./ClassRiskBlocks.jsx";

describe("groupCombos", () => {
  it("gộp đỏ + vàng của cùng tổ hợp, xếp nhiều -> ít, nhãn bằng lời", () => {
    const rows = groupCombos([
      { a: 0, i: 2, s: 0, level: "RED", n: 5 }, { a: 0, i: 1, s: 1, level: "YELLOW", n: 3 },
      { a: 0, i: 1, s: 1, level: "RED", n: 4 }, { a: 1, i: 0, s: 0, level: "YELLOW", n: 1 }]);
    expect(rows.map((r) => [r.label, r.red, r.yellow])).toEqual([
      ["ít vào môn + thiếu bài", 4, 3], ["chỉ vì không vào môn", 5, 0], ["chỉ vì vắng học", 0, 1]]);
  });
});
