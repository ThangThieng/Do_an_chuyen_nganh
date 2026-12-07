/**
 * Chọn cột hiển thị (đề xuất mục 2.2, 2.5; kế hoạch E3.06). Hàm thuần để kiểm thử.
 *
 * columns: cột kiểu Ant Design, thêm các khóa:
 *   - applies: false  -> cột không áp dụng cho cả bảng (vd cột Vắng ở môn không có chuyên cần) -> ẩn hẳn, không cho thêm
 *   - optional: true  -> cột phụ, chỉ hiện khi người dùng chọn ở nút "Thêm cột"
 * Cột mặc định = cột không phụ, theo thứ tự khai báo, tối đa `max`; cột mặc định vượt quá `max` chuyển thành cột phụ.
 * chosen: khóa các cột phụ người dùng đã chọn (hiện thêm, giữ thứ tự khai báo).
 */
export const MAX_COLUMNS = 7;

export function pickColumns(columns, { max = MAX_COLUMNS, chosen = [] } = {}) {
  const usable = (columns ?? []).filter((c) => c.applies !== false);
  const defaults = usable.filter((c) => !c.optional).slice(0, max);
  const defaultKeys = new Set(defaults.map(keyOf));
  const optional = usable.filter((c) => !defaultKeys.has(keyOf(c)));
  const picked = new Set(chosen);
  const visible = usable.filter((c) => defaultKeys.has(keyOf(c)) || picked.has(keyOf(c)));
  return { visible, optional };
}

export const keyOf = (c) => c.key ?? c.dataIndex;
