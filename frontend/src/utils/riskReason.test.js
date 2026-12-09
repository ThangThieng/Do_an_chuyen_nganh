import { describe, expect, it } from "vitest";
import { shortReason } from "./riskReason.js";

// Mẫu câu lấy đúng từ ETL: etl/transform/risk_rules.py và common/attendance_text.py
describe("shortReason", () => {
  it("rút gọn đúng từng mẫu lý do của ETL", () => {
    expect(shortReason("Chuyên cần 0% theo sổ điểm (vắng 100%)")).toBe("Vắng 100%");
    expect(shortReason("Điểm chuyên cần trong sổ điểm 75/100")).toBe("Chuyên cần 75/100");
    expect(shortReason("Vắng 3/15 buổi (20%)")).toBe("Vắng 3/15 buổi");
    expect(shortReason("Không có hoạt động nào trong môn từ 13/09/2026 (ngày đầu của nhật ký)")).toBe("Chưa vào từ 13/09");
    expect(shortReason("Không có hoạt động nào được ghi nhận trong môn")).toBe("Chưa vào môn");
    expect(shortReason("24 ngày chưa truy cập")).toBe("24 ngày chưa vào");
    expect(shortReason("Tương tác thấp hơn 50% trung vị lớp")).toBe("Tương tác thấp");
    expect(shortReason("Thiếu 5/6 bài tập")).toBe("Thiếu 5/6 bài");
  });
  it("luật riêng của môn giữ nhãn và câu lạ giữ nguyên", () => {
    expect(shortReason("12 ngày chưa truy cập (luật của môn)")).toBe("12 ngày chưa vào (luật môn)");
    expect(shortReason("Bỏ nộp 3 bài liên tiếp (luật của môn)")).toBe("Bỏ nộp 3 bài liên tiếp (luật môn)");
    expect(shortReason("Vắng 4 buổi")).toBe("Vắng 4 buổi");
    expect(shortReason("Câu khác")).toBe("Câu khác");
  });
});
