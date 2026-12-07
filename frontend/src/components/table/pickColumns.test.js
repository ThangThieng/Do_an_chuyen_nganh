/** E3.06 – chọn cột hiển thị: tối đa 7 cột mặc định, ẩn cột không áp dụng, cột phụ theo lựa chọn. */
import { describe, expect, it } from "vitest";
import { pickColumns } from "./pickColumns.js";

const cols = (n) => Array.from({ length: n }, (_, i) => ({ key: `c${i}` }));

describe("pickColumns", () => {
  it("9 cột -> 7 cột mặc định, 2 cột phụ", () => {
    const { visible, optional } = pickColumns(cols(9));
    expect(visible.map((c) => c.key)).toEqual(["c0", "c1", "c2", "c3", "c4", "c5", "c6"]);
    expect(optional.map((c) => c.key)).toEqual(["c7", "c8"]);
  });
  it("cột không áp dụng bị ẩn hẳn, không nằm trong cột phụ", () => {
    const c = [{ key: "muc" }, { key: "vang", applies: false }, { key: "diem", optional: true }];
    const { visible, optional } = pickColumns(c);
    expect(visible.map((x) => x.key)).toEqual(["muc"]);
    expect(optional.map((x) => x.key)).toEqual(["diem"]);
  });
  it("cột phụ được chọn hiện thêm, giữ thứ tự khai báo", () => {
    const c = [{ key: "a" }, { key: "x", optional: true }, { key: "b" }];
    expect(pickColumns(c, { chosen: ["x"] }).visible.map((v) => v.key)).toEqual(["a", "x", "b"]);
  });
});
