import { describe, expect, it } from "vitest";
import { ACTIVITY_LEGEND, activityCell, assignmentCell, inactiveRows, lastWeekIndex, quadrantGroups, quadrantOf,
  sqrtScale, timelineRows } from "./classViews.js";
import { inactiveSince } from "../utils/conclusions.js";

describe("timelineRows (M5)", () => {
  const details = [
    { assign_id: 2, name: "B", status: "submitted", late: true, duedate: "2026-10-10T17:00:00+07:00", submitted_at: "2026-10-12T08:00:00+07:00" },
    { assign_id: 1, name: "A", status: "submitted", late: false, duedate: "2026-09-20T17:00:00+07:00", submitted_at: "2026-09-19T10:00:00+07:00" },
    { assign_id: 3, name: "C", status: "missing", duedate: "2026-11-01T17:00:00+07:00", submitted_at: null },
    { assign_id: 4, name: "D", status: "not_due", duedate: "2026-11-20T17:00:00+07:00", submitted_at: null },
  ];
  it("xếp theo hạn, đánh trạng thái và số ngày trễ", () => {
    const t = timelineRows(details, "2026-09-01", "2026-11-12T15:00:00+07:00");
    expect(t.rows.map((r) => r.name)).toEqual(["A", "B", "C", "D"]);
    expect(t.rows.map((r) => r.status)).toEqual(["submitted", "late", "missing", "not_due"]);
    expect(t.rows[1].lateDays).toBe(2);
    expect(t.rows[2].posSubmit).toBeNull();
  });
  it("vị trí nằm trong 0–100; hạn sau mốc kéo dài trục", () => {
    const t = timelineRows(details, "2026-09-01", "2026-11-12T15:00:00+07:00");
    for (const r of t.rows) expect(r.posDue).toBeGreaterThanOrEqual(0);
    expect(t.rows[3].posDue).toBe(100);
    expect(t.rows[0].posDue).toBeGreaterThan(0);
  });
  it("không có bài: rỗng", () => {
    expect(timelineRows([], null, null).rows).toEqual([]);
  });
});

describe("assignmentCell / activityCell", () => {
  it("ô bài tập luôn có ký hiệu", () => {
    expect(assignmentCell("missing", "X", { name: "B1" }).text).toBe("✗");
    expect(assignmentCell("late", "X", { name: "B1" }).text).toBe("!");
    expect(assignmentCell(null, "X", { name: "B1" }).title).toMatch(/không giao/);
  });
  it("tuần chưa có nhật ký xám, tuần nhật ký chưa trọn có dấu", () => {
    expect(activityCell(null, { week: 1, no_log: true }, "X").title).toMatch(/chưa có nhật ký/);
    expect(activityCell(5, { week: 2, partial_log: true }, "X").text).toBe("·");
    expect(activityCell(60, { week: 3 }, "X").fill).toBe("#0d366b");
    expect(ACTIVITY_LEGEND).toHaveLength(7);
  });
});

describe("inactiveRows + inactiveSince (M1)", () => {
  const m = {
    weeks: [{ week: 1, no_log: true }, { week: 2, partial_log: true }, { week: 3 }, { week: 4 }, { week: 5 }],
    rows: [
      { user_id: 1, cells: [null, 0, 4, 0, 0] },
      { user_id: 2, cells: [null, 3, 0, 0, 0] },
      { user_id: 3, cells: [null, 0, 4, 2, 9] },
    ],
  };
  it("bỏ tuần nhật ký không trọn khi kết luận", () => {
    expect(inactiveSince(inactiveRows(m))).toBe("2 em không có hoạt động nào từ tuần 4 đến nay.");
  });
  it("tuần cuối có số liệu", () => {
    expect(lastWeekIndex(m)).toBe(4);
  });
});

describe("quadrantOf (M3)", () => {
  it("đường chia: x dưới đường chia là ít vào; y từ đường chia là nộp đủ", () => {
    expect(quadrantOf({ x: 0, y: 50 }, 1, 80)).toBe("neither");
    expect(quadrantOf({ x: 1, y: 80 }, 1, 80)).toBe("ok");
    expect(quadrantOf({ x: 10, y: 79.9 }, 1, 80)).toBe("no_submit");
    expect(quadrantOf({ x: 0, y: 100 }, 1, 80)).toBe("low_access");
  });
  it("gom nhóm đủ 4 ô", () => {
    const g = quadrantGroups([{ x: 0, y: 0 }, { x: 5, y: 100 }], 1, 80);
    expect(Object.keys(g)).toHaveLength(4);
    expect(g.neither).toHaveLength(1);
    expect(g.ok).toHaveLength(1);
  });
  it("thang căn bậc hai đảo ngược được", () => {
    expect(sqrtScale.from(sqrtScale.to(49))).toBe(49);
  });
});

describe("stackPoints (M3)", () => {
  it("gom em trùng điểm cùng mức", async () => {
    const { stackPoints } = await import("./classViews.js");
    const s = stackPoints([{ x: 0, y: 0, level: "RED", user_id: 1 }, { x: 0, y: 0, level: "RED", user_id: 2 },
      { x: 0, y: 0, level: "YELLOW", user_id: 3 }]);
    expect(s).toHaveLength(2);
    expect(s.find((g) => g.level === "RED").members).toHaveLength(2);
  });
});

describe("timelineRows – nguồn hạn (E7.06)", () => {
  it("giữ due_source của bài", async () => {
    const { timelineRows } = await import("./classViews.js");
    const t = timelineRows([{ assign_id: 9, name: "X", status: "missing", duedate: "2026-10-01T00:00:00+07:00", due_source: "cutoffdate" }], null, null);
    expect(t.rows[0].dueSource).toBe("cutoffdate");
  });
});
