# NGHIỆM THU ĐỀ XUẤT SỬA GIAO DIỆN (kế hoạch E8.07, Phần F5)

> Ngày 08/12/2026, nhánh `de-xuat/gd8-do-sau`, dữ liệu thật mốc 15:00 ngày 12/11/2026. Kiểm thử ghi dữ liệu chạy trên các CSDL
> `*_test`; Playwright chỉ đọc CSDL thật qua API (các can thiệp thử do E2E tạo được xóa sau mỗi lượt).

## 1. Kết quả chạy kiểm thử

| Bộ | Lệnh | Kết quả |
|---|---|---|
| Bất biến (F1) | `python -m tools.kiem_tra_bat_bien so --moc gd0` | **ĐẠT** – mức ngày 12/11: 751 / 721 / 777; 125.162 dòng rủi ro, 2.062 dòng tiến độ, 37 bảng `mdl_*` trùng mốc (`var/bat_bien/gd8_so.txt`) |
| So JSON API với mốc gd2 (F2) | `python -m tools.chup_api --so gd2 --cho-phep …` | **ĐẠT có giải thích** – không trường nào bị mất; khác biệt chỉ gồm trường mới (`criteria`, `criteria_text`, `active_14d`, `active_14d_rate`, `avg_active_14d_rate`, `school_active_14d_rate`…), chuỗi xu hướng bắt đầu 27/09 (H4), cột mới của 2 báo cáo (quy mô +1 cột "% hoạt động 14 ngày" – B-18, cảnh báo +1 cột "Tiêu chí đánh giá" – H9) và danh mục "Nguồn & cách tính" thêm 1 chỉ số (13 → 14 mục, các mục sau lệch vị trí) (`var/api_so_gd8_loc.txt`) |
| pytest | `python -m pytest` (CSDL `*_test`) | **389 đạt, 3 bỏ qua** (môn kiểm thử không có trợ giảng / bài quá hạn trong 7 ngày / ≥ 100 SV có email), 272 s |
| vitest | `npm test` | **91/91 đạt** (13 tệp) |
| Playwright (F3) | `npx playwright test` | **81 đạt, 1 bỏ qua** (test token bị sửa cần khóa JWT) trong 2,7 phút; thêm test B4: đạt (tổng 83 test) |
| Mô phỏng mù màu (F4) | `node e2e/colorblind_probe.mjs` | **ĐẠT tất cả** – 266 ô M2 đều có ký hiệu; thang M1 giảm đều độ sáng (protanopia 1,000 > 0,765 > 0,483 > 0,169 > 0,045; deuteranopia 1,000 > 0,730 > 0,426 > 0,130 > 0,034); thanh 3 màu có chữ; chấm M3 có hình ▲ ■ ● |
| Build giao diện | `npm run build` | Đạt |

## 2. Bảng F5

| Mã | Tiêu chí | Cách kiểm | Đạt / Chưa |
|---|---|---|---|
| H1 | Không còn thẻ online; không tự làm mới khi đồng hồ cố định | Playwright `hien_thi.spec.js` "H1: đồng hồ cố định thì không tự gọi lại KPI" | Đạt |
| H2 | Không còn chữ "hôm nay" khi đồng hồ cố định | Playwright "H2" | Đạt |
| H3 | Không có mốc 90 ngày; có "Cả giai đoạn" | F3 + `AdminTraffic.jsx` (mốc: ngày 12/11 đến 15:00, 7, 30 ngày, Cả giai đoạn) | Đạt |
| H4 | Chuỗi tuần bắt đầu 27/09; tiêu đề và chú thích mới | pytest `test_risk_trend_hidden_before_14d` + F3 | Đạt |
| H5 | Môn không chuyên cần không có cột Vắng | Playwright "H5" | Đạt |
| H6 | Thanh cấp Khoa > Bộ môn > Môn học > Sinh viên | Playwright "H6" | Đạt |
| H7 | ≤ 7 cột, ẩn cột điểm, dòng "Xếp theo" | Playwright "H7" + pytest `test_students_sort_visible` | Đạt |
| H8 | 285 em đỏ chỉ C2 có "Đỏ vì: không vào môn" | vitest `conclusions.test.js` mục 9 (tổ hợp thật 12/11) + pytest `test_reason_combos_sum_and_filter` | Đạt |
| H9 | 8 / 27 / 3 môn hiện 3/3 / 2/3 / 1/3 | pytest `test_risk_summary_criteria_counts`, `test_report_and_course_list_have_criteria`, `test_criteria_reason_items`; Playwright "H9" | Đạt |
| H10 | Chú thích dưới kết luận khung bảo trì | F3 (ảnh `sau/04_luu_luong_1366.png`) | Đạt |
| B1 | Không còn biểu đồ tròn | `grep Doughnut/Pie` trong `frontend/src`: không còn (đã xóa `RiskDoughnut.jsx` và đăng ký `ArcElement`); F3 | Đạt |
| B2 | Đường đỏ chính, vàng mờ, không có xanh; kết luận đúng | vitest mục 10 ("Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%.") + F3 | Đạt |
| B3 | Hai biểu đồ nhỏ chung trục | F3 (`responsive.spec.js` đếm canvas trang Lưu lượng); đã xóa `TrafficDualAxisChart.jsx` | Đạt |
| B4 | Sĩ số, "◇", 2 công tắc | Playwright `hien_thi.spec.js` "B4" (thêm ở E8.07) | Đạt |
| B5 | Tổng hàng = đỏ + vàng; lọc bảng | pytest `test_reason_combos_sum_and_filter` + Playwright `blocks.spec.js` | Đạt |
| B6 | Câu nhóm hoạt động, ca 0 lượt | pytest `test_activity_group_and_class_weekly` + vitest mục 22 + Playwright "B6" (thêm ở E8.02, sau khi phát hiện lỗi "cùng –/60 em") | Đạt |
| B7 | Thanh 3 vùng theo luật | vitest `ThresholdBars.test.js`, `riskSegments.test.js` + F3 | Đạt |
| B8 | Đường trung bình lớp; cửa sổ 5 khối | pytest `test_activity_group_and_class_weekly` + F3 | Đạt |
| B9 | Trung vị theo môn 81,2% | pytest `test_active_14d_rate` | Đạt |
| M1 | Phân bố ô khớp Phụ lục 1; ô xám tuần thiếu nhật ký | pytest `test_activity_matrix_bins` + F3 + F4 | Đạt |
| M2 | Tổng ô thiếu = tổng thiếu của môn; ký hiệu trong ô | pytest `test_class_views_m1_m2_m3` + F4 | Đạt |
| M3 | Đường chia tối thiểu 1 lượt; ghi số em không hiển thị | pytest `test_quadrant_threshold_min_1` + vitest `classViews.test.js` + Playwright "M3" | Đạt |
| M4 | Tổng mục khớp bảng mới; nhãn theo B-10 | pytest `test_module_access_rows`, `test_module_access_endpoint` + Playwright "M4" | Đạt |
| M5 | Dòng thời gian; nhãn nguồn hạn | pytest `test_detail_due_source` + Playwright "M5" (3 test) | Đạt |
| M6 | Cột mức độ dùng; kết luận **3/38** (đề xuất ghi 2/38 – sửa theo B-25) | pytest `test_catalog_usage_columns`, `test_usage_and_assignment_rows` + vitest + Playwright "M6" | Đạt (số theo B-25) |
| R1–R9 | Khối đã bỏ / gộp không còn; số khối theo F3 | `blocks.spec.js` (11 màn hình × 2 cỡ) | Đạt |
| 2.1–2.5 | Theo bảng C1 | F3, vitest (36 test mẫu câu) | Đạt |
| 5 | Lượt hoạt động không gồm `userid = 0`, `cli` (± `restore`) | pytest `test_hourly_counts_only_real_users`, `test_online_excludes_cli_and_restore` + `var/doi_chieu/luu_luong_truoc_sau.md` | Đạt |
| 6.1 | Đối chiếu SQL | `var/doi_chieu/ket_qua_20261208.md`: khớp 1.326/1.326 | Đạt |
| 6.2 | Đếm thao tác | `docs/do_luong/ket_qua_dem.csv`: cột Web trước và Web sau đủ; **cột Moodle "chờ đo"** | Chưa đủ – xem mục 3 |
| 6.3 | Bảng lý do từng khối | `docs/BANG_LY_DO_TUNG_KHOI.md` | Đạt |
| 6.4 | Ảnh trước / sau | `var/anh_de_xuat/ghep/` 22 cặp, đã che tên sinh viên (B-13) | Đạt |
| 6.5 | Heuristic trước / sau | `docs/do_luong/HEURISTIC_TRUOC_SAU.md`: 25,4 → 31,4 / 40 (tự chấm) | Đạt |
| Ràng buộc | F1 đạt | `var/bat_bien/gd8_so.txt` | Đạt |

## 3. Việc chưa xong và lý do

| Việc | Vì sao chưa xong | Cần gì |
|---|---|---|
| Cột "Moodle" của đếm thao tác (6.2) | Dự án không có máy chủ Moodle đang chạy, chỉ có CSV (B-12) | Thầy cô đếm trên LMS của trường theo `docs/do_luong/QUY_TRINH_DEM_THAO_TAC.md` |
| Đối chiếu 5 trích dẫn (Cleveland & McGill, Few, Forsell & Johansson, Munzner, năm / nơi xuất bản LAD-S) | Chưa có bản gốc | Mở bản gốc, kiểm các chỗ ghi ở `BANG_LY_DO_TUNG_KHOI.md` mục 10 |
| Người chấm heuristic độc lập | Hiện là tự chấm | Nhờ một người chấm lại hai cột trên ảnh ghép |
| T5 "em không hoạt động từ 2 tuần" vẫn 6 thao tác, phải tự đếm | Bảng em × tuần đếm theo tuần, không theo mốc 14 ngày | Nếu cần: thêm lọc "không hoạt động ≥ 14 ngày" vào bảng cảnh báo (ngoài phạm vi đề xuất) |
| Ảnh minh họa trong README phần 4 | Ảnh trong `docs/images/report/` chụp trước đợt sửa; ảnh mới còn tên giảng viên thật, nên không đưa vào Git | Chọn ảnh trong `var/anh_de_xuat/sau_che_ten/` khi làm báo cáo |

## 4. Lỗi tìm thấy và sửa trong giai đoạn 8

| Lỗi | Nguyên nhân | Đã sửa |
|---|---|---|
| Cửa sổ chi tiết: "Không có hoạt động nào trong 14 ngày qua (cùng **–/60** em)" | API trả `zero_count`, giao diện đọc `zeroCount`; test đơn vị dùng dữ liệu tự đặt tên nên không bắt được | Đọc đúng `zero_count`; test dùng đúng dạng API; thêm Playwright "B6" |
| Biểu đồ "Quy mô" ở Tổng quan vẫn chia "Có / Không tương tác"; bảng môn còn 2 cột "Tương tác", mặc định xếp theo "Tỷ lệ tương tác" (gần như toàn 100% nên thực chất xếp theo tên) | Sót khi làm B9 | Quy mô chỉ còn lượt ghi danh; bỏ 2 cột; bảng môn mặc định xếp theo % Nguy cơ cao; bảng SV đổi nhãn "Đã vào môn", bỏ cột Điểm |
| `RiskDoughnut.jsx`, `TrafficDualAxisChart.jsx` còn trong mã nguồn | Không còn trang nào dùng | Xóa; phần chú thích / cột bảng lưu lượng tách ra `charts/trafficTable.jsx` |
