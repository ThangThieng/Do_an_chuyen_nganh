/**
 * Lý do rút gọn cho bảng Cảnh báo và Cần liên hệ của giảng viên. Đối chiếu đúng mẫu câu ETL sinh ra
 * (etl/transform/risk_rules.py, common/attendance_text.py – cả mẫu cũ và mẫu luật v2); câu đầy đủ hiện khi rê chuột.
 * Câu không khớp mẫu nào thì giữ nguyên (không đoán nghĩa).
 */
export function shortReason(text) {
  const extra = text.endsWith(" (luật của môn)");
  const base = extra ? text.slice(0, -" (luật của môn)".length) : text;
  let m;
  let short = base;
  if ((m = base.match(/^Chuyên cần \d+% theo sổ điểm \(vắng (\d+)%\)$/))) short = `Vắng ${m[1]}%`;
  else if ((m = base.match(/^Điểm chuyên cần trong sổ điểm (\d+)\/100$/))) short = `Chuyên cần ${m[1]}/100`;
  else if ((m = base.match(/^Vắng (\d+)\/(\d+) buổi \((\d+)%\)$/))) short = `Vắng ${m[1]}/${m[2]} buổi`;
  else if ((m = base.match(/^Không có hoạt động nào trong môn từ (\d{2})\/(\d{2})\/\d{4}/))) short = `Chưa vào từ ${m[1]}/${m[2]}`;
  else if (base.startsWith("Không có hoạt động nào")) short = "Chưa vào môn";
  else if ((m = base.match(/^(\d+) ngày chưa truy cập$/))) short = `${m[1]} ngày chưa vào`;
  else if (base === "Tương tác thấp hơn 50% trung vị lớp") short = "Tương tác thấp";
  else if ((m = base.match(/^Thiếu (\d+)\/(\d+) bài tập$/))) short = `Thiếu ${m[1]}/${m[2]} bài`;
  return extra ? `${short} (luật môn)` : short;
}
