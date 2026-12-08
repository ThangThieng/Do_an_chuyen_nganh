/** Kế hoạch Phần D2 – bộ sinh câu kết luận: ca thường, ca biên và ca số thật ngày 12/11/2026. */
import { describe, expect, it } from "vitest";
import {
  alt, changeWord, compareGroups, dayLabel, inactiveSince, kpiRed, lowOpened, matrixMissing, peakHour, reasonCombos,
  scopeText, sortLine, studentActivityGroup, studentAssignments, studentThresholds, submissionChange, trendPeak,
} from "./conclusions.js";

// Số thật toàn khoa 12/11/2026 (Phụ lục 1 của kế hoạch): tổ hợp (C1, C2, C3) của 751 em Nguy cơ cao
const RED_COMBOS = [[0, 2, 0, 285], [0, 2, 2, 187], [0, 1, 2, 117], [0, 2, 1, 93], [2, 2, 2, 38], [2, 1, 2, 15],
  [2, 1, 1, 7], [1, 2, 1, 4], [1, 1, 2, 3], [2, 0, 2, 2]].map(([a, i, s, n]) => ({ a, i, s, n, level: "RED" }));
// Đồ thị tuần toàn khoa sau khi lùi mốc tới 27/09 (H4)
const WEEKS = [["T3", "2026-09-21", "2026-09-27", 24.49], ["T4", "2026-09-28", "2026-10-04", 28.04],
  ["T5", "2026-10-05", "2026-10-11", 31.92], ["T6", "2026-10-12", "2026-10-18", 37.82],
  ["T7", "2026-10-19", "2026-10-25", 35.84], ["T8", "2026-10-26", "2026-11-01", 35.85],
  ["T9", "2026-11-02", "2026-11-08", 33.53], ["T10", "2026-11-09", "2026-11-15", 33.39]]
  .map(([period, period_start, period_end, red_rate]) => ({ period, period_start, period_end, red_rate }));
// Lượt hoạt động trung bình theo giờ trong ngày (ngày trọn 13/09–11/11, sau khi sửa lưu lượng E1.05)
const HOURS = [90.1, 29.8, 12.8, 34.9, 8.4, 10.1, 53.3, 282.6, 291.4, 272.2, 397.6, 171.8, 121.1, 757.7, 433.9, 537.8,
  611.1, 316.6, 374.5, 305.3, 153.1, 222.1, 180.4, 127.0];

// k em "chỉ vì không vào môn", phần còn lại chia đều cho "chỉ vì vắng học" và "chỉ vì thiếu bài" (không lý do nào khác > 50%)
const combosWithShare = (k, total) => [
  { a: 0, i: 2, s: 0, n: k, level: "RED" },
  { a: 2, i: 0, s: 0, n: Math.floor((total - k) / 2), level: "RED" },
  { a: 0, i: 0, s: 2, n: Math.ceil((total - k) / 2), level: "RED" }];

describe("quy tắc tăng / giảm", () => {
  it("1. chênh 2,0 điểm trở lên là tăng", () => expect(changeWord(33.4, 31.4, 47)).toBe("tăng 2,0 điểm %"));
  it("2. chênh 1,9 điểm là gần như không đổi", () => expect(changeWord(33.4, 31.5, 47)).toBe("gần như không đổi"));
  it("3. chênh đúng 2,0 sau làm tròn", () => expect(changeWord(33.5, 31.5, 47)).toBe("tăng 2,0 điểm %"));
  it("4. lớp 19 SV so bằng số em", () => expect(changeWord(36.8, 26.3, 19, { curCount: 7, prevCount: 5 })).toBe("tăng 2 em"));
  it("5. lớp 20 SV so bằng %", () => expect(changeWord(35, 25, 20, { curCount: 7, prevCount: 5 })).toBe("tăng 10,0 điểm %"));
});

describe("quy tắc phần lớn", () => {
  it("6. 49,9% không phải phần lớn", () => expect(reasonCombos(combosWithShare(499, 1000))).not.toContain("Phần lớn"));
  it("7. 50% không phải phần lớn", () => expect(reasonCombos(combosWithShare(500, 1000))).not.toContain("Phần lớn"));
  it("8. 50,1% là phần lớn", () => expect(reasonCombos(combosWithShare(501, 1000))).toContain("Phần lớn em Nguy cơ cao (50,1%) có lý do không vào môn"));
  it("9. số thật 12/11 toàn khoa", () => expect(reasonCombos(RED_COMBOS)).toBe(
    "Lý do gặp nhiều nhất: chỉ vì không vào môn (285/751 em Nguy cơ cao). "
    + "Phần lớn em Nguy cơ cao (81%) có lý do không vào môn."));
});

describe("mẫu câu theo tuần", () => {
  it("10. số thật 12/11 toàn khoa", () => expect(trendPeak(WEEKS)).toBe("Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%."));
  it("11. hai tuần cùng đỉnh", () => {
    const s = [{ period: "T1", red_rate: 30 }, { period: "T2", red_rate: 40 }, { period: "T3", red_rate: 40 }, { period: "T4", red_rate: 35 }];
    expect(trendPeak(s)).toBe("Cao nhất 40,0% vào tuần 2 và tuần 3; hiện 35,0%.");
  });
});

describe("so sánh nhóm", () => {
  it("12. chênh 1,9 điểm là đồng hạng", () => expect(compareGroups([{ label: "A", rate: 40, n: 50 }, { label: "B", rate: 38.1, n: 50 }]))
    .toBe("A và B có tỷ lệ Nguy cơ cao cao nhất (chênh dưới 2 điểm)."));
  it("13. bỏ lớp dưới 20 SV", () => expect(compareGroups([{ label: "A", rate: 40, n: 7 }, { label: "B", rate: 35, n: 60 }]))
    .toBe("B có tỷ lệ Nguy cơ cao cao nhất (35,0%, 60 SV) (không tính lớp dưới 20 SV)."));
  it("14. mọi giá trị bằng nhau", () => expect(compareGroups([{ label: "A", rate: 30, n: 50 }, { label: "B", rate: 30, n: 40 }]))
    .toBe("Các bộ môn có tỷ lệ như nhau (30,0%)."));
});

describe("KPI và câu thay thế", () => {
  it("15. không em nào Nguy cơ cao", () => expect(kpiRed({ red: 0, total: 60 })).toBe("Không có em nào Nguy cơ cao."));
  // Tuần trước (05/11): 798/2.249 lượt đỏ – fact_course_progress_daily, khớp red_rate_prev_week = 35,48 của API
  it("15b. KPI số thật toàn khoa (tuần trước 35,5%)", () => expect(kpiRed({ red: 751, total: 2249, prevRed: 798, prevTotal: 2249 }))
    .toBe("751/2.249 lượt SV Nguy cơ cao (33,4%), giảm 2,1 điểm % so với tuần trước."));
  it("15c. KPI với tỷ lệ tuần trước do API trả", () => expect(kpiRed({ red: 751, total: 2249, prevRate: 35.48 }))
    .toBe("751/2.249 lượt SV Nguy cơ cao (33,4%), giảm 2,1 điểm % so với tuần trước."));
  it("16. giờ đông – số thật", () => expect(peakHour(HOURS)).toBe("Giờ đông nhất: 13h–14h, gấp 3,1 lần trung bình mỗi giờ."));
  it("17. không có dữ liệu", () => expect(alt.noData("chuyên cần", "môn")).toBe("Chưa có dữ liệu chuyên cần cho môn này."));
  it("18. lớp nhỏ", () => expect(alt.smallClass(7)).toBe("Lớp có 7 SV: mỗi em bằng 14,3 điểm %, tỷ lệ dễ dao động."));
  it("19. chưa đủ nhật ký", () => expect(alt.warmup()).toBe("Chưa đủ 14 ngày nhật ký để đánh giá."));
});

describe("một sinh viên", () => {
  const ok = Array.from({ length: 13 }, (_, i) => ({ status: "submitted", late: i < 5 }));
  it("20. bài tập", () => expect(studentAssignments(ok)).toBe("Đã nộp 13/13 bài đã tới hạn, 5 bài trễ."));
  it("21. chưa có bài tới hạn", () => expect(studentAssignments([{ status: "not_due" }])).toBe("Chưa có bài đã tới hạn."));
  it("22. em 0 lượt", () => expect(studentActivityGroup({ group: "zero", zero_count: 12, n: 47 }))
    .toBe("Không có hoạt động nào trong 14 ngày qua (cùng 12/47 em)."));
  it("22b. ngưỡng: môn 2 tiêu chí", () => expect(studentThresholds({ total_sessions: 0, total_assignments: 6, score_inactivity: 2, score_assignment: 0 }))
    .toBe("Em vượt ngưỡng 1/2 tiêu chí đang áp dụng: không vào môn."));
});

describe("ma trận và danh sách", () => {
  it("23. một tuần 0 lượt chưa tính", () => {
    const rows = [{ weeks: [{ week: 1, total: 5 }, { week: 2, total: 0 }] }];
    expect(inactiveSince(rows)).toBe("Không có em nào ngừng hoạt động từ 2 tuần trở lên.");
  });
  it("23b. tuần muộn nhất chung", () => {
    const w = (arr) => ({ weeks: arr.map((total, i) => ({ week: i + 1, total })) });
    expect(inactiveSince([w([5, 0, 0, 0]), w([5, 5, 0, 0]), w([0, 0, 0, 5])])).toBe("2 em không có hoạt động nào từ tuần 3 đến nay.");
  });
  it("24. hai bài cùng số thiếu", () => expect(matrixMissing([{ name: "Lab06", missing: 15, due_total: 60 },
    { name: "Lab07", missing: 15, due_total: 60 }, { name: "Lab01", missing: 2, due_total: 60 }]))
    .toBe("Bài Lab06 và Lab07 có nhiều em thiếu nhất (15/60 mỗi bài)."));
  it("24b. tài nguyên ít mở", () => expect(lowOpened([{ rate: 20 }, { rate: 60 }, { rate: 49.9 }])).toBe("2/3 tài nguyên có dưới 50% SV mở."));
  it("24c. tỷ lệ nộp bài so 2 tuần trước", () => expect(submissionChange([{ date: "2026-10-29", rate: 68 },
    { date: "2026-11-05", rate: 69 }, { date: "2026-11-12", rate: 71.4 }])).toBe("Tỷ lệ nộp bài hiện 71,4%, tăng 3,4 điểm % so với 2 tuần trước."));
});

describe("định dạng và phạm vi", () => {
  it("25. số kiểu Việt Nam", () => {
    expect(kpiRed({ red: 1783, total: 5000 })).toBe("1.783/5.000 lượt SV Nguy cơ cao (35,7%).");
    expect(sortLine(["mức", "số lý do"])).toBe("Xếp theo: mức → số lý do.");
  });
  it("25b. dòng phạm vi khi đồng hồ cố định", () => expect(scopeText("2026-09-13", "2026-11-12T15:00:00+07:00", true))
    .toBe("Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026"));
  it("25c. dòng phạm vi thời gian thực", () => expect(scopeText("2026-09-13", null, false)).toBe("Dữ liệu từ 13/09/2026 đến hiện tại"));
  it("25d. nhãn ngày", () => {
    expect(dayLabel("2026-11-12T15:00:00+07:00", true)).toBe("ngày 12/11 (tính đến 15:00)");
    expect(dayLabel(null, false)).toBe("hôm nay");
  });
});

describe("quadrantSummary (M3)", () => {
  it("số liệu môn 13734 ngày 12/11", async () => {
    const { quadrantSummary } = await import("./conclusions.js");
    const g = (n) => Array.from({ length: n }, (_, i) => ({ user_id: i }));
    expect(quadrantSummary({ neither: g(15), no_submit: g(4), low_access: g(6), ok: g(35) }))
      .toBe("15/60 em không vào, không nộp; 4 em vào nhiều nhưng không nộp.");
    expect(quadrantSummary({ neither: [], no_submit: [], low_access: [], ok: [] }, 5))
      .toBe("5 em chưa có bài tới hạn, chưa vẽ được biểu đồ.");
  });
});

describe("catalogUsage / lowQuartile (M6)", () => {
  it("đếm môn không có bài tập hay bài kiểm tra", async () => {
    const { catalogUsage, lowQuartile } = await import("./conclusions.js");
    const u = (a, q) => ({ usage: { assignments: a, quizzes: q } });
    expect(catalogUsage([u(0, 0), u(3, 0), u(0, 1), { usage: null }])).toBe("1/3 môn không có bài tập hay bài kiểm tra nào trên Moodle.");
    expect(catalogUsage([u(1, 0)])).toBe("Mọi môn (1) đều có bài tập hoặc bài kiểm tra trên Moodle.");
    expect(lowQuartile([0, 4, 8, 12, 16])).toBe(4);
    expect(lowQuartile([])).toBeNull();
    expect(lowQuartile([0, 0, 0, 1, 2])).toBeNull();          // quá nửa bằng 0: không tô
  });
});
