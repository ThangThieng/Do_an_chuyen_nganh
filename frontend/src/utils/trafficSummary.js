/**
 * Bảng tóm tắt lưu lượng trang Tổng quan (khu vực IV), tính từ các giờ của MỘT ngày trong
 * analytics.fact_server_traffic_hourly (API /admin/traffic/hourly), chỉ lấy các giờ đã qua tới thời điểm tham chiếu.
 *
 * Quy tắc (không suy đoán, chỉ dùng cột có trong bảng):
 *   - Giờ cao điểm nhất: giờ có total_requests lớn nhất; hòa thì lấy giờ sớm hơn (cùng quy tắc ORDER BY total_requests
 *     DESC, stat_hour của thẻ KPI "Giờ nhiều hoạt động nhất" ở backend) -> hai nơi luôn khớp nhau.
 *   - Giờ thấp điểm nhất: (các) giờ ĐÃ TRỌN có total_requests nhỏ nhất; các giờ liền nhau gộp thành khoảng
 *     "03:00 – 06:00" (06:00 là giờ kết thúc của giờ cuối cùng). Giờ đang chạy dở bị loại (vừa sang giờ mới thì số
 *     lượt gần 0, không phải thấp điểm thật).
 *   - Mức bình thường: trung vị lượt hoạt động / giờ và trung vị số người online trung bình / giờ của các giờ đã trọn.
 *   - Tổng lượt hoạt động: tổng total_requests của các giờ đã qua trong ngày.
 * Không có giờ nào -> null (giao diện hiện "Chưa có dữ liệu").
 */

const hourOf = (item) => new Date(item.stat_hour).getHours();
const pad = (h) => `${String(h).padStart(2, "0")}:00`;

export function median(values) {
  const v = values.filter((x) => x != null && !Number.isNaN(Number(x))).map(Number).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** Gộp các giờ (số nguyên 0–23, đã sắp xếp) thành khoảng liền nhau: [3,4,5,9] -> ["03:00 – 06:00", "09:00 – 10:00"]. */
export function hourRanges(hours) {
  const out = [];
  let start = null;
  let prev = null;
  for (const h of hours) {
    if (start == null) start = h;
    else if (h !== prev + 1) { out.push([start, prev]); start = h; }
    prev = h;
  }
  if (start != null) out.push([start, prev]);
  return out.map(([a, b]) => `${pad(a)} – ${pad((b + 1) % 24)}`);
}

/** Giờ đã qua (<= thời điểm tham chiếu, cùng cách lọc stat_hour <= giờ hiện tại của KPI). */
export function hoursUntil(items, asOf) {
  if (!asOf) return items ?? [];
  const limit = new Date(asOf);
  limit.setMinutes(0, 0, 0);
  return (items ?? []).filter((i) => new Date(i.stat_hour) <= limit);
}

/** asOf (tùy chọn): thời điểm tham chiếu – giờ có stat_hour + 1 giờ > asOf là giờ đang chạy dở. */
export function summarizeTraffic(items, asOf) {
  const rows = (items ?? []).filter((i) => i.total_requests != null);
  if (!rows.length) return null;
  const limit = asOf ? new Date(asOf).getTime() : Infinity;
  const done = rows.filter((r) => new Date(r.stat_hour).getTime() + 3_600_000 <= limit);
  const base = done.length ? done : rows;
  let peak = rows[0];
  for (const r of rows) {
    if (Number(r.total_requests) > Number(peak.total_requests)) peak = r;
  }
  const minValue = Math.min(...base.map((r) => Number(r.total_requests)));
  const lowRows = base.filter((r) => Number(r.total_requests) === minValue);
  const lowOnline = lowRows.map((r) => Number(r.avg_online_users ?? 0));
  return {
    hours: rows.length, completeHours: base.length,
    peak: {
      stat_hour: peak.stat_hour, requests: Number(peak.total_requests),
      avg_online: peak.avg_online_users == null ? null : Number(peak.avg_online_users),
      peak_online: peak.peak_online_users == null ? null : Number(peak.peak_online_users),
    },
    low: {
      ranges: hourRanges(lowRows.map(hourOf).sort((a, b) => a - b)), requests: minValue, hours: lowRows.length,
      avg_online: lowOnline.reduce((s, v) => s + v, 0) / lowOnline.length,
    },
    normal: {
      requests: median(base.map((r) => r.total_requests)),
      avg_online: median(base.map((r) => r.avg_online_users)),
    },
    total: rows.reduce((s, r) => s + Number(r.total_requests), 0),
  };
}
