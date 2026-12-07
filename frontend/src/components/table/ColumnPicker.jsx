/**
 * Nút "Thêm cột" và hook chọn cột (đề xuất mục 2.2; kế hoạch E3.06). Lựa chọn lưu theo bảng trong localStorage.
 *
 *   const { visible, picker } = useVisibleColumns("bang-canh-bao", columns);
 *   <Table columns={visible} />  …  {picker}
 */
import { Button, Checkbox, Popover } from "antd";
import { useMemo, useState } from "react";
import { keyOf, MAX_COLUMNS, pickColumns } from "./pickColumns.js";

const STORE = "lms.columns.";

function load(id) {
  try { return JSON.parse(localStorage.getItem(STORE + id)) ?? []; } catch { return []; }
}

export function useVisibleColumns(id, columns, { max = MAX_COLUMNS } = {}) {
  const [chosen, setChosen] = useState(() => load(id));
  const { visible, optional } = useMemo(() => pickColumns(columns, { max, chosen }), [columns, max, chosen]);
  const update = (next) => {
    setChosen(next);
    try { localStorage.setItem(STORE + id, JSON.stringify(next)); } catch { /* trình duyệt chặn lưu trữ */ }
  };
  const picker = optional.length ? (
    <Popover trigger="click" placement="bottomRight" title="Thêm cột" content={(
      <Checkbox.Group value={chosen} onChange={update} style={{ display: "grid", gap: 6 }}
        options={optional.map((c) => ({ value: keyOf(c), label: c.pickLabel ?? c.titleText ?? String(keyOf(c)) }))} />
    )}>
      <Button>Thêm cột ({optional.length})</Button>
    </Popover>
  ) : null;
  // Bỏ khóa riêng của công cụ trước khi đưa cho Table
  const clean = visible.map(({ applies, optional: _o, pickLabel, titleText, ...c }) => c);
  return { visible: clean, picker, optionalCount: optional.length };
}
