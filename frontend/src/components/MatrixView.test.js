/** E3.09 – chế độ rút gọn ma trận: mặc định chỉ em đỏ + vàng, xếp theo mức. */
import { describe, expect, it } from "vitest";
import { visibleRows } from "./MatrixView.jsx";

const rows = [{ user_id: 1, name: "B", level: "GREEN" }, { user_id: 2, name: "A", level: "YELLOW" },
  { user_id: 3, name: "C", level: "RED" }];

describe("visibleRows", () => {
  it("mặc định chỉ đỏ và vàng, đỏ trước", () => expect(visibleRows(rows, false).map((r) => r.user_id)).toEqual([3, 2]));
  it("hiện cả lớp", () => expect(visibleRows(rows, true).map((r) => r.user_id)).toEqual([3, 2, 1]));
});
