/** E4.08 – diễn giải "Đỏ vì" theo đúng thứ tự xét của luật xếp mức. */
import { describe, expect, it } from "vitest";
import { redCause } from "./redCause.js";

const row = (a, i, s, { sessions = 100, assignments = 6, level = "RED" } = {}) => ({
  risk_level: level, score_attendance: a, score_inactivity: i, score_assignment: s,
  total_sessions: sessions, total_assignments: assignments,
});

describe("redCause", () => {
  it("chỉ không vào môn", () => expect(redCause(row(0, 2, 0)).text).toBe("không vào môn"));
  it("hai tiêu chí ở mức 2", () => expect(redCause(row(2, 1, 2)).text).toBe("vắng học và thiếu bài"));
  it("tổng điểm >= 4 khi đủ 3 tiêu chí", () => expect(redCause(row(1, 1, 2)).kind).toBe("two_red".replace("two_red", "total")));
  it("môn 2 tiêu chí: ngưỡng tổng co về 3", () => {
    const c = redCause(row(0, 1, 2, { sessions: 0 }));
    expect(c.kind).toBe("total");
    expect(c.text).toBe("tổng điểm cao (không vào môn, thiếu bài)");
  });
  it("không phải mức đỏ thì không diễn giải", () => expect(redCause(row(1, 1, 0, { level: "YELLOW" }))).toBeNull());
  it("luật bổ sung của môn", () => expect(redCause(row(0, 1, 0)).kind).toBe("extra"));
  it("luật riêng tắt red_if_inactivity_red", () => {
    expect(redCause(row(0, 2, 2), { level_rules: { red_if_inactivity_red: false, red_min_red_criteria: 2, red_min_total: 4 } }).kind)
      .toBe("two_red");
  });
});
