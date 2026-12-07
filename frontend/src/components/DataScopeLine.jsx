/**
 * Dòng phạm vi dữ liệu (đề xuất mục 2.3, H2; kế hoạch E3.03): "Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026".
 * Lấy từ /meta/freshness (data_from, as_of, clock_frozen) – không viết cứng ngày.
 */
import { useFreshness } from "../api/hooks.js";
import { scopeText } from "../utils/conclusions.js";

export function useDataScope() {
  const { data } = useFreshness();
  return data ? { text: scopeText(data.data_from, data.as_of, data.clock_frozen), asOf: data.as_of,
    frozen: data.clock_frozen, dataFrom: data.data_from } : null;
}

export default function DataScopeLine() {
  const scope = useDataScope();
  if (!scope?.text) return null;
  return <span className="data-scope" data-role="data-scope">{scope.text}</span>;
}
