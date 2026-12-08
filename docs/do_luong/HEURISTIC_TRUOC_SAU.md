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

## Điểm "sau" (08/12/2026)

Chấm ở E8.04, cùng người chấm, cùng thang, trên ảnh `var/anh_de_xuat/sau/` (1366 px và 390 px) và cặp ảnh ghép
`var/anh_de_xuat/ghep/`. Đây vẫn là **tự chấm** của chính người sửa giao diện, nên dễ chấm cao cho phần mình làm; đọc kèm số
đo khách quan ở mục cuối.

| Màn hình | H1 | H2 | H3 | H4 | H5 | H6 | H7 | H8 | H9 | H10 | Tổng /40 | Trước | Chênh |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Tổng quan | 3 | 3 | 3 | 4 | 3 | 4 | 3 | 3 | 3 | 3 | 32 | 25 | +7 |
| Bộ môn (trang Khoa) | 3 | 3 | 4 | 4 | 3 | 4 | 3 | 3 | 3 | 4 | 34 | 24 | +10 |
| Môn học (quản trị) | 3 | 3 | 3 | 4 | 3 | 4 | 4 | 3 | 3 | 3 | 33 | 26 | +7 |
| Lưu lượng | 3 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 31 | 25 | +6 |
| Báo cáo | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 4 | 29 | 29 | 0 |
| Danh mục | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 30 | 28 | +2 |
| Cảnh báo | 3 | 3 | 3 | 4 | 3 | 4 | 4 | 3 | 3 | 3 | 33 | 25 | +8 |
| Chi tiết sinh viên | 3 | 3 | 3 | 3 | 3 | 3 | 4 | 3 | 3 | 2 | 30 | 22 | +8 |
| Tiến độ lớp | 3 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 31 | 25 | +6 |
| **Trung bình** | 3,0 | 3,2 | 3,1 | 3,4 | 2,9 | 3,4 | 3,3 | 3,0 | 2,9 | 3,1 | **31,4** | **25,4** | **+6,0** |

## Bằng chứng chính (sau)

| Heuristic | Trước → sau (trung bình) | Bằng chứng (ảnh `sau/`) | Còn thiếu |
|---|---|---|---|
| H1 Information coding | 2,2 → 3,0 | Không còn biểu đồ tròn (thanh 3 đoạn có số và %); xu hướng một đường đỏ chính; lưu lượng hai biểu đồ nhỏ chung trục thay 2 trục; ô ma trận có ký hiệu ✓ ! ✗ –; chấm biểu đồ 4 ô khác hình theo mức; `colorblind_probe.mjs` đạt (deuteranopia, protanopia) | Biểu đồ "Phân bố mức rủi ro" theo bộ môn vẫn là cột chồng 100% đứng – so đoạn giữa (vàng) khó hơn đoạn sát trục |
| H2 Minimal actions | 3,0 → 3,2 | `ket_qua_dem.csv`: T3 từ ước tính 122 thao tác xuống 3; T6 từ 3 xuống 2; T1 3, T2 4, T4 1 không đổi | T5 (em không hoạt động từ 2 tuần) vẫn 6 thao tác và phải tự đếm: bảng em × tuần đếm theo tuần, không theo mốc 14 ngày |
| H3 Flexibility | 2,8 → 3,1 | Bộ môn: xếp theo tỷ lệ / số em, ẩn lớp dưới 20 SV, Hoạt động 14 ngày / Nộp bài, tìm môn; Cảnh báo: Danh sách / Biểu đồ 4 ô; Chi tiết SV: Thanh / Bảng, Theo tuần / So với lớp; Tiến độ: Theo chương / Theo tài nguyên, Hiện cả lớp | – |
| H4 Orientation and help | 2,8 → 3,4 | Mọi trang có câu hỏi chính và dòng "Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026"; thanh cấp Khoa › Bộ môn › Môn học › Sinh viên; huy hiệu "Đánh giá 3/3 tiêu chí"; không còn "hôm nay" và thẻ online đứng yên | Lưu lượng, Báo cáo, Danh mục, Chi tiết SV, Tiến độ chưa có thanh cấp |
| H5 Spatial organization | 2,1 → 2,9 | Tên môn ở thanh ngang không còn bị cắt (sĩ số ghi sau tên); bảng cảnh báo 1366 px đủ 7 cột; cửa sổ chi tiết 390 px thay bảng 6 cột bằng thanh ngưỡng; ma trận chuyển thành danh sách ở 390 px; không trang nào cuộn ngang (`blocks.spec.js`) | Báo cáo: bảng xem trước 12 cột, cột cuối bị cắt (cuộn trong khung); bảng cảnh báo ở 390 px cuộn ngang trong khung, cột Lý do bị che một phần |
| H6 Consistency | 2,9 → 3,4 | Cột Điểm 0–100 ẩn khỏi mọi bảng trên web nên không còn mâu thuẫn điểm – mức; cùng thanh 3 màu và cùng tiêu đề ở Tổng quan, Bộ môn, Môn học, Cảnh báo; trang Môn học của quản trị và trang Cảnh báo cùng bố cục | Báo cáo xuất vẫn có cột Điểm (giữ cho tệp Excel / PDF) |
| H7 Recognition rather than recall | 3,0 → 3,3 | "Đỏ vì: …" cạnh mức; thanh ngưỡng có chữ 3 vùng nên không phải nhớ luật; nhãn nguồn hạn trên dòng thời gian | – |
| H8 Prompting | 2,1 → 3,0 | Tiêu đề khối là câu hỏi; mỗi khối biểu đồ có dòng kết luận (kiểm `bieu_do_moi.spec.js`, vitest `conclusions.test.js`); chú thích "Nhấn một hàng để lọc bảng", dòng "Xếp theo" | Kết luận nói "điều gì đang xảy ra", chưa gợi ý bước tiếp theo |
| H9 Remove the extraneous | 1,7 → 2,9 | Tổng quan 5 → 3 khối, Chi tiết SV 7 → 5; bỏ 2 khối lưu lượng trùng, thẻ online, chỉ số tương tác bão hòa, 2 cột điểm | Báo cáo vẫn nhiều cột |
| H10 Data set reduction | 2,9 → 3,1 | Ma trận mặc định chỉ em đỏ + vàng (nút "Hiện cả lớp"); ẩn lớp dưới 20 SV; "Xem tất cả 26 môn"; nội dung theo tài nguyên 15 mục đầu | Chi tiết SV không lọc được (giữ 2) |

## Kết luận

Điểm tự chấm trung bình tăng **25,4 → 31,4 / 40** (+6,0). Tăng nhiều nhất ở H9 (bớt thừa, +1,2), H8 (gợi ý, +0,9) và H5 (bố cục,
+0,8) – đúng các nhóm thay đổi R (bớt, gộp), tiêu đề câu hỏi + dòng kết luận, và sửa cắt chữ. Báo cáo không đổi (29) vì màn
hình này chỉ thêm dòng phạm vi và cột tiêu chí. Vì là tự chấm, kết quả này chỉ **bổ sung** cho hai bằng chứng khách quan: đối
chiếu SQL khớp 1.326/1.326 dòng (`docs/BANG_LY_DO_TUNG_KHOI.md` mục 9) và đếm thao tác (`ket_qua_dem.csv`). Nên nhờ một người
chấm độc lập chấm lại cả hai cột trên cặp ảnh ghép.
