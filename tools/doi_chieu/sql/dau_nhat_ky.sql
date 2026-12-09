-- Đối chiếu (luật v2, C2) – thời điểm dòng nhật ký đầu tiên (dữ liệu thật: 13/09/2026). Trước mốc này không quan sát
-- được hoạt động nên SV chỉ được xét C2 khi mốc đã cách ngày tính >= 14 ngày.
SELECT MIN(timecreated) FROM mdl_logstore_standard_log
