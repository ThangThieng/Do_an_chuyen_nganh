import { describe, expect, it } from "vitest";
import { hourRanges, hoursUntil, median, summarizeTraffic } from "./trafficSummary.js";

const h = (hour, requests, online = 0) => ({
  stat_hour: `2026-11-12T${String(hour).padStart(2, "0")}:00:00`, total_requests: requests, avg_online_users: online,
  peak_online_users: online,
});

describe("trafficSummary", () => {
  it("median chẵn/lẻ, bỏ null", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([null, 5])).toBe(5);
    expect(median([])).toBeNull();
  });

  it("gộp giờ liền nhau thành khoảng", () => {
    expect(hourRanges([3, 4, 5, 9])).toEqual(["03:00 – 06:00", "09:00 – 10:00"]);
    expect(hourRanges([23])).toEqual(["23:00 – 00:00"]);
  });

  it("cao điểm = lượt lớn nhất, hòa lấy giờ sớm hơn; thấp điểm gộp khoảng; tổng = tổng lượt", () => {
    const s = summarizeTraffic([h(0, 5), h(1, 0), h(2, 0), h(8, 900, 40), h(9, 900, 50), h(10, 100)]);
    expect(s.peak.requests).toBe(900);
    expect(s.peak.stat_hour).toContain("T08:00");
    expect(s.low.ranges).toEqual(["01:00 – 03:00"]);
    expect(s.low.requests).toBe(0);
    expect(s.total).toBe(1905);
    expect(s.normal.requests).toBe(52.5);
  });

  it("giờ đang chạy dở không bị coi là thấp điểm; tổng vẫn gồm giờ đó", () => {
    const s = summarizeTraffic([h(13, 50), h(14, 40), h(15, 0)], "2026-11-12T15:00:00");
    expect(s.low.ranges).toEqual(["14:00 – 15:00"]);
    expect(s.completeHours).toBe(2);
    expect(s.normal.requests).toBe(45);
    expect(s.total).toBe(90);
  });

  it("không có dữ liệu -> null; chỉ lấy giờ đã qua", () => {
    expect(summarizeTraffic([])).toBeNull();
    const items = [h(14, 10), h(15, 20), h(16, 30)];
    expect(hoursUntil(items, "2026-11-12T15:40:00").map((i) => i.total_requests)).toEqual([10, 20]);
  });
});
