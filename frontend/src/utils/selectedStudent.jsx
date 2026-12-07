/**
 * Tô sáng liên kết trong một trang (đề xuất mục 2.1, Xin & Singh 2021; kế hoạch D10): sinh viên đang chọn dùng chung
 * giữa bảng cảnh báo, biểu đồ 4 ô, ma trận SV × tuần / SV × bài. Phím Esc bỏ chọn.
 * Ngoài Provider: select / clear không làm gì, selected = null (thành phần vẫn chạy bình thường).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const Ctx = createContext({ selected: null, select: () => {}, clear: () => {} });

export function SelectedStudentProvider({ children }) {
  const [selected, setSelected] = useState(null);
  const clear = useCallback(() => setSelected(null), []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const value = useMemo(() => ({ selected, select: setSelected, clear }), [selected, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSelectedStudent = () => useContext(Ctx);
