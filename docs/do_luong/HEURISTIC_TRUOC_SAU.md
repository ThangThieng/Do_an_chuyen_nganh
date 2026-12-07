# Tự đánh giá theo 10 heuristic trực quan hóa – trước / sau (kế hoạch E2.06, E8.04; đề xuất mục 6.5)

> **Lưu ý:** đây là **tự chấm**, chỉ dùng làm bằng chứng bổ sung cho đối chiếu số liệu (6.1) và đếm thao tác (6.2).
> Tên và mã heuristic theo Forsell & Johansson (2010), *An heuristic set for evaluation in information visualization*,
> AVI 2010 – **cần đối chiếu bản gốc** (E8.05) trước khi đưa vào báo cáo.
> Người chấm "trước": người thực hiện kế hoạch, ngày 08/12/2026, dựa trên ảnh `var/anh_de_xuat/truoc/` (1366 px và 390 px).
> Nên nhờ thêm một người chấm độc lập.

## Thang điểm

| Điểm | Nghĩa |
|---:|---|
| 0 | Vi phạm rõ, cản trở việc trả lời câu hỏi của màn hình |
| 1 | Vi phạm ở nhiều khối |
| 2 | Đáp ứng một phần, có vấn đề đáng kể |
| 3 | Đáp ứng tốt, còn vấn đề nhỏ |
| 4 | Đáp ứng đầy đủ |

## 10 heuristic

| Mã | Heuristic | Hỏi gì |
|---|---|---|
| H1 (B5) | Information coding | Màu, hình, kích thước mã hóa dữ liệu có đúng và dễ đọc không |
| H2 (E7) | Minimal actions | Số thao tác để có câu trả lời có tối thiểu không |
| H3 (E11) | Flexibility | Có nhiều cách xem (lọc, đổi chế độ) cho các nhu cầu khác nhau không |
| H4 (B7) | Orientation and help | Người xem có biết mình đang ở đâu, chỉ số nghĩa là gì không |
| H5 (B3) | Spatial organization | Bố cục, thứ tự khối có hợp lý, không chồng chéo / cắt chữ không |
| H6 (E16) | Consistency | Cùng một khái niệm có cùng cách thể hiện ở mọi nơi không |
| H7 (C6) | Recognition rather than recall | Có phải nhớ thông tin từ màn hình khác không |
| H8 (E1) | Prompting | Có gợi ý cách thao tác / bước tiếp theo không |
| H9 (D10) | Remove the extraneous | Có khối, cột, số thừa gây nhiễu không |
| H10 (B2) | Data set reduction | Có cách thu gọn tập dữ liệu (lọc, tìm, nhóm) không |

## Điểm "trước" (08/12/2026)

| Màn hình | H1 | H2 | H3 | H4 | H5 | H6 | H7 | H8 | H9 | H10 | Tổng /40 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Tổng quan | 2 | 3 | 3 | 3 | 2 | 3 | 3 | 2 | 1 | 3 | 25 |
| Bộ môn (trang Khoa) | 2 | 3 | 3 | 3 | 1 | 3 | 3 | 2 | 1 | 3 | 24 |
| Môn học (quản trị) | 2 | 3 | 3 | 3 | 2 | 3 | 3 | 2 | 2 | 3 | 26 |
| Lưu lượng | 2 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 1 | 3 | 25 |
| Báo cáo | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 4 | 29 |
| Danh mục | 3 | 3 | 2 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 28 |
| Cảnh báo | 2 | 3 | 3 | 3 | 2 | 3 | 3 | 2 | 1 | 3 | 25 |
| Chi tiết sinh viên | 2 | 3 | 2 | 3 | 1 | 2 | 3 | 2 | 2 | 2 | 22 |
| Tiến độ lớp | 2 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 2 | 2 | 25 |
| **Trung bình** | 2,2 | 3,0 | 2,8 | 2,8 | 2,1 | 2,9 | 3,0 | 2,1 | 1,7 | 2,9 | **25,4** |

## Bằng chứng chính (trước)

| Heuristic | Bằng chứng (ảnh `truoc/`) |
|---|---|
| H1 | Biểu đồ tròn ba lát gần bằng nhau (33 / 32 / 35%) ở Tổng quan, Bộ môn, Cảnh báo – khó so góc; ba đường xu hướng cộng lại 100% chồng chéo nhau quanh 30–35%; biểu đồ 2 trục ở Tổng quan và Lưu lượng |
| H2 | T1 3 thao tác, T2 4, T4 1, T5 6, T6 3; **T3 không có màn hình trả lời (ước tính 122 thao tác)** – `ket_qua_dem_truoc.csv` |
| H3 | Có "Biểu đồ \| Bảng", "Theo tuần \| Theo ngày", lọc mức / tiêu chí; cửa sổ chi tiết không có chế độ khác |
| H4 | Có thanh cấp, "Nguồn & cách tính", "Dữ liệu: 12/11/2026 15:00"; nhưng thẻ "Online hiện tại", "Giờ nhiều hoạt động nhất hôm nay" không nói rõ dữ liệu đã cố định; trang Lưu lượng ghi "Lượt hoạt động hôm nay … giờ này 0" |
| H5 | Bộ môn: tên môn ở hai biểu đồ thanh ngang **bị cắt đầu** ("c_avk49 [AVK49]-Trí tuệ…", "ành CNTT - CTK50B…"); Cảnh báo 1366 px: cột "Lý do" bị cắt phải; cửa sổ chi tiết 390 px: bảng phân tích điểm 6 cột, chữ xuống dòng từng từ |
| H6 | Mức rủi ro nhất quán màu + chữ; nhưng điểm 0–100 mâu thuẫn với mức (em đỏ điểm 30, em vàng điểm 50 trên cùng bảng) |
| H7 | Đa số thông tin cần có trên cùng trang |
| H8 | Không có dòng kết luận dưới biểu đồ; tiêu đề dạng danh từ ("Tỷ lệ rủi ro", "Sinh viên hoạt động") không nói khối trả lời câu hỏi gì |
| H9 | Tổng quan có 5 khối (2 khối lưu lượng trùng trang Lưu lượng); cột "Tỷ lệ tương tác" gần như toàn 100% (bảng môn Cơ sở ngành: 15/26 môn 100%); bảng cảnh báo 9 cột gồm 2 cột điểm |
| H10 | Lọc học kỳ, bộ môn, mức, tiêu chí, tìm MSSV có sẵn; chi tiết SV và tiến độ lớp không lọc được |

## Điểm "sau"

Chấm ở E8.04, cùng người chấm, cùng thang, trên ảnh `var/anh_de_xuat/sau/`.
