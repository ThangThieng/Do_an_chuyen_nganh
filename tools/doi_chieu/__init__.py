"""
Đối chiếu số liệu web với SQL viết thẳng trên bảng mdl_* (kế hoạch E1.02, đề xuất mục 6.1).

Mỗi chỉ số của một sinh viên được tính hai cách:
  - "SQL": câu truy vấn độc lập trong tools/doi_chieu/sql/ (không dùng etl/extract/sql) + luật mặc định viết lại ở đây;
  - "Web": số API trả về (GET /api/v1/admin/courses/{c}/students/{u}), đúng số giao diện hiển thị.
Chỉ đọc: Moodle mở ở chế độ read-only, API chỉ gọi GET.
"""
