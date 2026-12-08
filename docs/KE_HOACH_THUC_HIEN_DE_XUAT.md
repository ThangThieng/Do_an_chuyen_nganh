# KẾ HOẠCH THỰC HIỆN ĐỀ XUẤT SỬA GIAO DIỆN TRỰC QUAN HÓA

> Hiện thực file [DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md](DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md) (bản 3, sửa ngày 08/12/2026).
> Lập ngày 08/12/2026. Mọi con số trong kế hoạch lấy từ truy vấn **chỉ đọc** trên `moodle_src_real` và `lms_analytics_real`
> chạy ngày 08/12/2026 (mốc dữ liệu 12/11/2026 15:00). Script kiểm tra: xem Phụ lục 1.
>
> Lượt này **không** sửa code, không chạy migration, không chạy backfill.

Quy ước mã việc: `E<giai đoạn>.<số>`. Quy ước loại việc theo ràng buộc 3:
**GD** = giao diện · **API** = API đọc trên dữ liệu phân tích đã có · **ETL-mới** = bước tính mới đọc từ dữ liệu gốc, ghi vào
`lms_analytics_real` · **ETL-sửa** = sửa nhỏ câu truy vấn lưu lượng (mục 5 của đề xuất) · **KT** = kiểm thử · **BC** = tài liệu cho
báo cáo.

---

## Phần A. Tóm tắt

**Mục tiêu.** Hiện thực toàn bộ đề xuất: quy tắc chung (mục 2), bản đồ 17 màn hình (mục 3), 34 mã thay đổi (H1–H10,
B1–B9, M1–M6, R1–R9), sửa nhỏ lưu lượng (mục 5), bộ chứng minh (mục 6) và tài liệu cho báo cáo (mục 3.12, tài liệu tham
khảo). Làm theo đúng thứ tự mục 7 của đề xuất, có đo "trước" trước mọi thay đổi giao diện.

**Phạm vi.** Frontend React (`frontend/src`), API FastAPI (`backend/app`), một bước ETL mới (`etl/jobs/job_course_content.py`
và migration `V018`), sửa câu truy vấn lưu lượng (`etl/extract/sql/traffic_hourly.sql`), công cụ đối chiếu và đo đạc
(`tools/doi_chieu/`, `frontend/e2e/`), tài liệu.

**Không làm:**

- Không ghi, xóa, sửa dòng nào trong `moodle_src_real`; không thay file CSV.
- Không đổi ngưỡng, trọng số, quy tắc xếp mức, không thêm hay sửa phiên bản trong `risk_rule_set` (hiện chỉ có 1 phiên bản:
  `GLOBAL`, `version_no = 1`, đang dùng cho cả 2.249 lượt ngày 12/11).
- Không đổi `LMS_AS_OF`, không bật `MESSAGING_ALLOW_LIVE`, không gửi tin thật.
- **Không chạy backfill toàn bộ** cho bảng rủi ro và tiến độ. Bước ETL mới (giai đoạn 7) ghi vào bảng **mới**, chỉ tính cho
  ngày mốc 12/11, nên không chạm tới 125.162 dòng rủi ro và 2.062 dòng tiến độ đã có (Phần B, mục B-17).

**Quy mô.**

| | Số việc | Giờ công |
|---|---:|---:|
| Giai đoạn 1 – Đối chiếu và sửa lưu lượng | 6 | 20,5 |
| Giai đoạn 2 – Đo "trước" | 6 | 19 |
| Giai đoạn 3 – Thành phần dùng chung, bớt / gộp, quy tắc chung | 16 | 58 |
| Giai đoạn 4 – Sửa hiển thị (H) | 10 | 24 |
| Giai đoạn 5 – Thay biểu đồ (B) | 9 | 40 |
| Giai đoạn 6 – Biểu đồ mới đã có dữ liệu (M5, M2, M1, M3) | 4 | 29 |
| Giai đoạn 7 – Biểu đồ mới cần ETL (M4, M6) | 7 | 26,5 |
| Giai đoạn 8 – Đo "sau" và tài liệu | 7 | 23 |
| **Tổng** | **65** | **240** |

Theo loại chính: **GD 27 việc · API 16 việc (đều kèm phần giao diện) · ETL 5 việc (2 ETL-sửa, 3 ETL-mới) · KT 6 việc ·
BC 11 việc.**

**Rủi ro lớn nhất và cách giảm.**

| Rủi ro | Cách giảm |
|---|---|
| Vô tình làm đổi mức rủi ro (vi phạm ràng buộc 2) khi chạy lại ETL | Không chạy lại `student_risk` / `backfill`; bước ETL mới ghi bảng riêng. Bộ kiểm tra bất biến (E1.01) chạy cuối **mỗi** giai đoạn: so 100% dòng rủi ro của 61 ngày với mốc |
| Sửa nhiều màn hình làm vỡ hành vi cũ | Chụp JSON API mốc (E2.05) và ảnh mốc (E2.04); Playwright kiểm từng màn hình (Phần F) |
| Câu kết luận sinh sai (lỗi kiểu 1.4 của góp ý) | Bộ sinh câu là hàm thuần, có bộ ca kiểm thử biên và ca số thật (Phần D2) |
| Dữ liệu thiếu làm một số biểu đồ mới không đạt "nhìn vào là hiểu" (M4 không có tên tài nguyên) | Đánh dấu cần người dùng quyết định trước giai đoạn 7 (Phần B, B-10) |

---

## Phần B. Phát hiện khi kiểm tra

Số liệu: Phụ lục 1. "Quyết định" = cần người dùng quyết định trước khi làm việc liên quan.

| # | Mã | Đề xuất nói | Thực tế trong code / dữ liệu | Ảnh hưởng | Cách xử lý | Quyết định |
|---|---|---|---|---|---|---|
| B-1 | H4, 2.4 | "Không có hiện tượng đường đỏ vọt lên: 28,5% (19/09) → 24,5% (26/09)…" | Đồ thị **theo tuần** mà web đang vẽ (`trends.risk_trend`, lấy ngày cuối của tuần cho mỗi môn) có điểm đầu **T2 (14–20/09) = 32,53%**, rồi **T3 (21–27/09) = 24,49%**. Tức là trên đồ thị **có** một điểm cao ở đầu. Số 28,5% / 24,5% của đề xuất là số theo **ngày thứ Bảy** | Lý do của H4 trong đề xuất cần sửa; cách làm (lùi mốc tới 27/09) vẫn đúng và chính là cách loại điểm T2 | Làm H4 như đề xuất. Sửa văn bản đề xuất ở giai đoạn 8 | Không |
| B-2 | 2.4 (mẫu "qua các tuần") | "Cao nhất 38% vào tuần 17/10; hiện 33,4%" | Đồ thị theo tuần: đỉnh là **T6 (12/10–18/10) = 37,82%**; hiện **T10 = 33,39%**. 38,0% là số của **ngày** 17/10 | Câu mẫu phải dùng đúng nhãn và số của chính biểu đồ | Câu sinh ra: "Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%." | **Có** (xác nhận đổi ví dụ) |
| B-3 | H7 | "Em đỏ chỉ vì không vào môn (điểm 30) luôn bị đẩy xuống cuối nhóm đỏ" | 285 em này có điểm **30 (12 em), 46 (210 em, môn không chấm chuyên cần), 100 (63 em, môn chỉ chấm được 1 tiêu chí)**. Không phải "luôn ở cuối"; điểm phụ thuộc số tiêu chí áp dụng được | Mâu thuẫn điểm – mức vẫn có thật (231 lượt đỏ có điểm < 54, đúng); cách làm H7 không đổi | Giữ H7. Sửa câu trong đề xuất ở giai đoạn 8 | Không |
| B-4 | H9, 1, 4.1 | "29/38 môn chỉ chấm 2/3 tiêu chí" | **8 môn chấm 3/3, 27 môn 2/3, 3 môn 1/3**. 29 môn không chấm được chuyên cần là đúng, nhưng còn **4 môn chưa có bài nào tới hạn** (không chấm được C3); 1 trong 4 môn đó có chuyên cần | Huy hiệu phải hỗ trợ cả "1/3" và lý do "chưa có bài đã tới hạn" | Huy hiệu tính số tiêu chí áp dụng theo từng môn (E3.04) | Không |
| B-5 | H9, H5 | Lý do theo môn: "16 không có mục điểm danh / 8 có mục nhưng chưa có điểm / 5 dưới 3 buổi" | Bảng phân tích **không lưu** môn nào có mục điểm danh trong sổ điểm: 8 môn "có mục chưa có điểm" và 16 môn "không có mục" trông giống hệt nhau (`total_sessions = 0`, `attendance_days = 0`). Phân biệt được "dưới 3 buổi" (cột `attendance_days`) | Lý do chi tiết cho 24 môn cần dữ liệu mới | (a) Giai đoạn 4 ghi chung "Không có dữ liệu chuyên cần"; (b) giai đoạn 7 thêm cột số mục điểm danh vào bảng mới (E7.07) để tách hai lý do | **Có** |
| B-6 | Mục 5 | Loại `userid = 0` (1.439) và `origin = 'cli'` (182) | Đúng số, không trùng nhau (tổng 1.621; trong khoảng tới mốc 12/11 15:00: 1.619). `cli` gồm 171 sự kiện của tài khoản quản trị (`userid = 2`) và 11 của `userid = -1`. **Còn 669 sự kiện `origin = 'restore'`** (khôi phục khóa học, 10 người, 15/09–12/11) đề xuất chưa nhắc | Nếu giữ `restore`, lượt hoạt động vẫn lẫn thao tác hệ thống | Tổng lượt hoạt động trước: 358.903 → sau: 357.284 (loại `userid = 0` + `cli`) hoặc 356.615 (loại thêm `restore`) | **Có** |
| B-7 | 2.4, R8 | "13h–14h, gấp 3,1 lần trung bình mỗi giờ" | Đúng: trung bình 765 lượt lúc 13h trên các ngày trọn (13/09–11/11), gấp **3,14** lần trung bình mọi giờ. Đề xuất chưa định nghĩa đại lượng (lượt hoạt động hay người online) | Số sẽ đổi nhẹ sau E1.04 | Định nghĩa: "lượt hoạt động trung bình theo giờ trong ngày, trên các ngày trọn của khoảng đang chọn, chia trung bình của mọi giờ". Tính lại sau E1.04 | Không |
| B-8 | B9 | "Tỷ lệ có ít nhất một hoạt động: trung vị theo môn 100%, thấp nhất 57%" | Trung vị **99,1%**, thấp nhất 57,1% (cùng số theo định nghĩa của API `total_active_students`). % hoạt động 14 ngày: trung vị **81,2%**, 0–100% | Kết luận "bão hòa" không đổi | Sửa số trong đề xuất ở giai đoạn 8 | Không |
| B-9 | Mục 5, M5 | "98/511 bài không đặt hạn, 86 có hạn thay thế" | Đúng với bảng gốc `mdl_assign` (38 môn). Nhưng ETL còn bỏ các mục đã tới hạn mà cả lớp không ai nộp (`effective_assignments`, dùng cho mục "Bài tập" đăng giáo trình) và cộng 17 bài kiểm tra có ngày đóng | Không ảnh hưởng cách làm | Ghi rõ phạm vi khi đưa số vào báo cáo | Không |
| B-10 | M4 | "Danh sách tài nguyên ít người mở", cột "% SV đã mở" | `moodle_src_real` **không có** `mdl_resource`, `mdl_url`, `mdl_folder`, `mdl_page` (37 bảng, xem Phụ lục 1). 38 môn có 440 tệp và 103 liên kết **không lấy được tên**. Có tên cho bài tập, bài kiểm tra, diễn đàn, điểm danh | Danh sách tài nguyên chỉ hiện được "Tệp – chương 3 – mục thứ 2" | Phương án ở Phần H, câu 5 | **Có** |
| B-11 | M5 | "Bài không đặt hạn ghi rõ đang dùng hạn khóa nộp hay hạn chấm bài" | `assignment_detail` chỉ lưu `duedate` đã chọn, **không lưu nguồn hạn** | Nhãn nguồn hạn cần dữ liệu mới | M5 làm ở giai đoạn 6; nhãn nguồn hạn bổ sung ở giai đoạn 7 (E7.06) từ bảng mới `dim_assignment` | Không |
| B-12 | 6.2 | Đếm thao tác trên "Moodle mặc định" | Dự án **không có** máy chủ Moodle 3.11 đang chạy, chỉ có CSV | Không đếm được cột "Moodle" nếu không có Moodle | Phương án ở Phần H, câu 6 | **Có** |
| B-13 | 6.4 | Chụp ảnh trước / sau từng màn hình | Ảnh chứa họ tên, MSSV sinh viên thật | Đưa ảnh vào repo hoặc báo cáo là lộ dữ liệu cá nhân | Lưu ảnh ở `var/anh_de_xuat/` (ngoài Git); che tên khi đưa vào báo cáo | **Có** |
| B-14 | Mục 7 | "Bớt và gộp (R1–R9) trước" | R1, R6, R7, R9 **thay** khối cũ bằng B1/B5, M1, M5, B6/B8 làm ở giai đoạn sau; làm R trước sẽ để trang thiếu thông tin trong lúc chờ | Đổi thứ tự trong cùng mạch | Giai đoạn 3 làm R2, R3, R4, R5, R8; R1 làm cùng E5.05, R9 cùng E5.08, R7 cùng E6.01, R6 cùng E6.03 | Không |
| B-15 | B6, 2.4 | "Thuộc nhóm 25% hoạt động ít nhất / giữa / nhiều nhất" | Nhiều em bằng 0 lượt (9/38 môn có trung vị 14 ngày bằng 0; 45,4% ô SV × tuần bằng 0). Chia phần tư khi nhiều em bằng nhau cho kết quả khó hiểu | Câu cho em 0 lượt phải riêng | Em 0 lượt: "Không có hoạt động nào trong 14 ngày qua (cùng {k}/{n} em)"; còn lại chia theo phân vị trên các em > 0 | **Có** (xác nhận câu) |
| B-16 | M1 | "ô xám = chưa có nhật ký" | `no_log` chỉ đánh dấu tuần **kết thúc trước** 13/09. 21 môn bắt đầu trước 13/09 nên tuần chứa 13/09 chỉ có nhật ký một phần, hiện như tuần ít hoạt động | Hiểu nhầm "em ít học tuần đó" | Tô xám cả tuần có nhật ký không trọn tuần (tính ở API M1) | **Có** |
| B-17 | 4 (cột ETL), mục 5 | "Thêm bước tính trong ETL rồi chạy lại `backfill`" | `backfill` tính lại **toàn bộ** rủi ro + tiến độ 61 ngày bằng luật đang hoạt động. Không cần cho M4 / M6 / nguồn hạn (chỉ cần số của ngày mốc) | Chạy backfill là rủi ro không cần thiết với ràng buộc 2 | Bước ETL mới là job riêng `course_content`, chạy cho 12/11; lưu lượng tính lại bằng tùy chọn mới `job_traffic --from` (E1.04), không qua `backfill` | **Có** (xác nhận không chạy backfill) |
| B-18 | B9 | Đổi "Tỷ lệ tương tác" | Báo cáo Excel/PDF "quy mô đào tạo" có 3 cột tương tác (`reports.py`, `ENROLLMENT_COLUMNS`); mục "Nguồn & cách tính" có chỉ số `active_rate` (`common/metrics_catalog.py`) | Phải quyết định báo cáo đổi hay thêm cột | Web: thay. Báo cáo: thêm cột "% hoạt động 14 ngày", giữ cột cũ | **Có** |
| B-19 | 3.1, 3.2 | Cấp "Bộ môn" | Dữ liệu có 3 nhóm: "Cơ sở ngành" (26 môn), "Chuyên ngành Kỹ thuật phần mềm" (8), "Chuyên ngành Mạng và Truyền thông" (4). "Cơ sở ngành" là nhóm môn, không phải bộ môn | Tên cấp | Giữ tên hiện tại của web "Bộ môn / chuyên ngành" | **Có** (xác nhận tên) |
| B-20 | Mục 5 | "Đổi nhãn sinh viên thành người dùng" ở lưu lượng | Giao diện lưu lượng **đã** dùng "người dùng", "người online" (không có chữ "sinh viên" trong `AdminTraffic.jsx`, `Traffic*.jsx`) | Việc chỉ là rà | E1.06 rà và giữ nguyên | Không |
| B-21 | 2.2 (H8) | "Đỏ vì: …" | Lý do lên mức đỏ (C2 = 2 / ≥ 2 tiêu chí đỏ / tổng ≥ ngưỡng / luật bổ sung) không lưu riêng; suy ra được từ 3 điểm tiêu chí + luật (`/meta/risk-rule`) | – | Hàm thuần `redCause()` ở frontend dùng đúng công thức của `risk_rules.score_student` (kể cả ngưỡng tổng co giãn khi ít tiêu chí) | Không |
| B-22 | Kiểm thử | Playwright | `e2e/tests/responsive.spec.js` chờ đúng tiêu đề cũ ("Bảng cảnh báo sinh viên", "Tiến độ theo chương / tuần"); `e2e/report_shots.mjs` dùng tài khoản dữ liệu mô phỏng (`gv.tranminhhung`) và **gửi một tin** | Phải sửa kiểm thử khi đổi tiêu đề; không dùng lại script chụp cũ | E3.16, E2.04 | Không |
| B-24 | Mục 5 (phát hiện khi làm E1.05) | Tổng lượt sau khi loại dự kiến 356.615 | Còn **1.301 sự kiện `userid = -1`** (1.290 `\core\event\user_graded` origin `web` do hệ thống chấm điểm + 11 `cli`) – không phải người dùng thật. Điều kiện `userid > 0` loại luôn nhóm này (cột `unique_users` vốn đã loại). Tổng bị loại: 1.437 (`userid = 0`) + 1.301 (`userid = -1`) + 171 (`cli` của quản trị) + 669 (`restore`) = 3.578 → còn **355.325** | Số "sau" khác dự kiến | Giữ `userid > 0` (đúng ý "chỉ người dùng thật" đã chốt) | Không |
| B-23 | Kiểm thử | vitest | `vite.config.js` chạy vitest ở môi trường `node`, chỉ `src/**/*.test.js` | Không kiểm thử component React bằng vitest | Đặt logic vào hàm thuần (`.js`) để vitest kiểm; giao diện kiểm bằng Playwright. Không thêm thư viện | Không |
| B-25 | M6 (phát hiện khi làm E7.02) | "2/38 môn không có bài tập hay bài kiểm tra" | Số 2/38 đếm cả bài **đang ẩn**. Môn 13433 có 4 bài tập nhưng cả 4 đều ẩn (`visible = 0`, thêm năm 2022–2023) – SV không thấy, luật cảnh báo cũng không tính. Đếm như luật (chỉ nội dung hiển thị): **3/38** môn (13433, 13696, 13739). Thêm: `mdl_forum`, `mdl_attendance` có trong dữ liệu nhưng **rỗng** → tên diễn đàn và mục điểm danh cũng là NULL (không chỉ resource / url) | Số trên giao diện khác đề xuất | Giữ cách đếm "chỉ nội dung hiển thị" (khớp `assignments.sql`); kết luận M6 dùng số tính từ dữ liệu (3/38); sửa số trong đề xuất ở E8.05 | Không |

Các số khớp đề xuất: 751 / 721 / 777; 285/751; 607/751 (C2 = 2; 749/751 có C2 > 0); 231 lượt đỏ có điểm < 54; mức vàng
15–54, đỏ 30–100; 9 / 5 / 8 / 16 môn chuyên cần (24 môn "không có dữ liệu" = 8 + 16); 25 mục ở 22/38 môn, 132 mục ở 112/173 môn;
254 lượt chưa có bài tới hạn; 34/38 môn có bài tới hạn; 9/38 môn trung vị 14 ngày bằng 0; 19.852 ô SV × tuần (45,4% bằng 0,
trung vị 2, P75 24, P90 49, max 1.783); sĩ số 7–124, trung vị 47, 4 môn < 20, 2 môn < 10; 2/38 môn không có bài tập hay bài
kiểm tra; online 11 người lúc 14:55.

---

## Phần C. Bảng ánh xạ yêu cầu → việc

### C1. Mục 2 – Quy tắc chung

| Yêu cầu | Việc |
|---|---|
| 2.1 Tiêu đề là câu hỏi | E3.01, E3.15 |
| 2.1 Dòng kết luận theo mẫu 2.4 | E3.01, E3.02 |
| 2.1 Nhãn lời thường | E3.15, E8.06 |
| 2.1 Ghi số trực tiếp trên cột / thanh | E3.08, E5.01–E5.05 |
| 2.1 Ghi mẫu số | E3.02 (mọi mẫu câu), E3.08 |
| 2.1 Không có dữ liệu thì nói rõ | E3.01 (trạng thái rỗng), E3.02 (câu thay thế) |
| 2.1 Màu kèm chữ / ký hiệu | E3.07, E3.08, E6.02 |
| 2.1 Bảng màu an toàn mù màu | E3.07, kiểm ở F4 |
| 2.1 Tô sáng liên kết | E3.10 |
| 2.2 Tiêu đề bảng là câu hỏi | E3.15 |
| 2.2 Cột đầu là thứ cần quyết định | E3.06, E4.07 |
| 2.2 Thứ tự sắp xếp nhìn thấy được + dòng "Xếp theo" | E3.05, E4.07 |
| 2.2 Tên cột lời thường, có đơn vị | E3.06 |
| 2.2 Tối đa 7 cột, nút "Thêm cột" | E3.06 |
| 2.2 Ẩn cột không áp dụng cho cả môn | E3.06, E4.05 |
| 2.2 Ô trống lẻ ghi "chưa có dữ liệu" | E3.06 |
| 2.2 Cột có dấu "?" | E3.06 |
| 2.3 Mỗi trang một câu hỏi chính | E3.15 |
| 2.3 Tối đa 5 khối | E3.11, E3.13, E3.15; kiểm ở F3 |
| 2.3 Dòng phạm vi dữ liệu | E3.03 |
| 2.3 Ma trận rút gọn + danh sách dưới 768 px | E3.09 |
| 2.4 Quy tắc dùng từ: "phần lớn", "tăng/giảm", "cao nhất/thấp nhất", "vì/do", mẫu số | E3.02 |
| 2.4 Mẫu: KPI Nguy cơ cao | E3.02, E3.11 (Tổng quan), E4.06 (Bộ môn) |
| 2.4 Mẫu: Tỷ lệ Nguy cơ cao qua các tuần | E3.02, E5.02 |
| 2.4 Mẫu: So sánh bộ môn / môn | E3.02, E5.04 |
| 2.4 Mẫu: Lý do bị cảnh báo | E3.02, E5.05 |
| 2.4 Mẫu: Bảng cảnh báo ("Xếp theo") | E3.05, E4.07 |
| 2.4 Mẫu: Ngưỡng của một em | E3.02, E5.07 |
| 2.4 Mẫu: Bài tập của một em | E3.02, E6.01 |
| 2.4 Mẫu: Hoạt động của một em | E3.02, E5.06 |
| 2.4 Mẫu: SV × bài tập | E3.02, E6.02 |
| 2.4 Mẫu: SV × tuần | E3.02, E6.03 |
| 2.4 Mẫu: Tài nguyên ít mở | E3.02, E7.04 |
| 2.4 Mẫu: Tỷ lệ nộp bài qua thời gian | E3.02, E3.15 (khối 5 trang Tiến độ) |
| 2.4 Mẫu: Giờ đông | E3.02, E3.14 |
| 2.4 Câu thay thế: không có dữ liệu | E3.02 |
| 2.4 Câu thay thế: giá trị bằng nhau | E3.02 |
| 2.4 Câu thay thế: lớp dưới 20 SV | E3.02 |
| 2.4 Câu thay thế: không em nào Nguy cơ cao | E3.02 |
| 2.4 Câu thay thế: chưa đủ 14 ngày nhật ký | E3.02, E4.04 |
| 2.5 Tối đa 5 khối | E3.15; kiểm F3 |
| 2.5 Tối đa 7 cột | E3.06 |
| 2.5 Ngưỡng lớp nhỏ 20 SV | E3.02 (hằng `SMALL_CLASS = 20`), E5.04 |
| 2.5 Ngưỡng 2 điểm % | E3.02 (hằng `MIN_CHANGE_PP = 2`) |
| 2.5 Mốc thang màu M1 | E3.07, E6.03 |
| 2.5 Đường chia M3 | E6.04 |

### C2. Mục 3 – Từng khối

| Màn hình | Khối | Việc |
|---|---|---|
| 3.1 Tổng quan | 0 thanh lọc + phạm vi | E3.03, E3.15 |
| 3.1 | 1 "Khoa có bao nhiêu sinh viên cần giúp?" | E3.11 (R3), E5.09 (B9) |
| 3.1 | 2 "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?" | E5.01 (B1), E5.02 (B2), E4.04 (H4) |
| 3.1 | 3 "Bộ môn nào cần chú ý?" | E5.04 (B4), E5.09 (B9) |
| 3.1 | liên kết Lưu lượng | E3.11 (R2) |
| 3.2 Bộ môn | 1 KPI bộ môn | E4.06 (H6), E3.15 |
| 3.2 | 2 "Môn nào nhiều SV Nguy cơ cao nhất?" | E5.04 (B4) |
| 3.2 | 3 "Môn nào ít hoạt động, ít nộp bài?" | E3.12 (R4), E5.09 (B9) |
| 3.2 | 4 Tỷ lệ Nguy cơ cao của bộ môn | E5.01, E5.02, E4.04 |
| 3.2 | 5 Danh sách môn | E4.09 (H9), E3.06 |
| 3.3 Môn học (quản trị) | Toàn trang giống 3.6, chỉ xem | E4.06, và mọi việc của 3.6 áp cả `AdminCourse.jsx` |
| 3.4 Lưu lượng | 0 thanh lọc | E4.03 (H3), E4.02 (H2) |
| 3.4 | 1 "Đông nhất và vắng nhất vào lúc nào?" | E3.14 (R8), E4.01 (H1) |
| 3.4 | 2 "Hệ thống bận theo giờ ra sao?" | E5.03 (B3) |
| 3.4 | 3 "Nên bảo trì vào giờ nào?" | E4.10 (H10), E3.15 |
| 3.4 | 4 Top 10 giờ | E3.15 |
| 3.5 | Báo cáo | E3.15, E4.09 (cột H9), E5.09 (B-18) |
| 3.5 | Danh mục | E7.05 (M6), E3.06 |
| 3.5 | Hệ thống (4 màn hình) | E3.15 (quy tắc bảng) |
| 3.6 Cảnh báo | 0 huy hiệu + phạm vi | E3.04, E4.09, E3.03 |
| 3.6 | 1 "Lớp có bao nhiêu em cần giúp?" | E5.01 (B1) |
| 3.6 | 2 "Các em bị cảnh báo vì lý do gì?" | E5.05 (B5, R1) |
| 3.6 | 3 "Em nào cần liên hệ trước?" | E4.05 (H5), E4.07 (H7), E4.08 (H8), E6.04 (M3) |
| 3.6 | 4 Tỷ lệ Nguy cơ cao của lớp | E5.02, E4.04 |
| 3.7 Chi tiết SV | 1 đầu cửa sổ | E4.08 (H8) |
| 3.7 | 2 "Em đang ở đâu so với ngưỡng?" | E5.07 (B7) |
| 3.7 | 3 "Em có nộp bài đúng hạn không?" | E6.01 (M5, R7), E7.06 |
| 3.7 | 4 "Em có học đều và so với lớp thế nào?" | E5.06 (B6), E5.08 (B8, R9) |
| 3.7 | 5 "Đã làm gì với em này?" | E3.15 |
| 3.8 Tiến độ lớp | 1 "Lớp đang học thế nào?" | E3.13 (R5) |
| 3.8 | 2 SV × bài tập | E6.02 (M2) |
| 3.8 | 3 SV × tuần | E6.03 (M1, R6) |
| 3.8 | 4 "Nội dung nào SV bỏ qua?" | E3.15, E7.04 (M4) |
| 3.8 | 5 "Tỷ lệ nộp bài thay đổi thế nào?" | E3.15, E4.04 |
| 3.9 | Thiết lập cảnh báo | E3.15, E4.09 |
| 3.9 | Can thiệp | E3.15 |
| 3.10 | Đăng nhập, Tài khoản, Trợ giúp | E8.06 (Trợ giúp) |
| 3.11 | Tổng hợp số khối | Kiểm ở F3 |
| 3.12 | Căn cứ 7 bài báo | E8.03 |

### C3. Mã thay đổi

| Mã | Việc | Mã | Việc | Mã | Việc |
|---|---|---|---|---|---|
| H1 | E4.01 | B1 | E3.08, E5.01 | M1 | E3.09, E6.03 |
| H2 | E3.03, E4.02 | B2 | E5.02 | M2 | E3.09, E6.02 |
| H3 | E4.03 | B3 | E5.03 | M3 | E6.04 |
| H4 | E4.04 | B4 | E5.04 | M4 | E7.01–E7.04 |
| H5 | E4.05 | B5 | E5.05 | M5 | E6.01, E7.06 |
| H6 | E4.06 | B6 | E5.06 | M6 | E7.01–E7.03, E7.05 |
| H7 | E3.05, E4.07 | B7 | E5.07 | R1 | E5.05 |
| H8 | E4.08 | B8 | E5.08 | R2 | E3.11 |
| H9 | E3.04, E4.09, E7.07 | B9 | E5.09 | R3 | E3.11 |
| H10 | E4.10 | | | R4 | E3.12 |
| | | | | R5 | E3.13 |
| | | | | R6 | E6.03 |
| | | | | R7 | E6.01 |
| | | | | R8 | E3.14 |
| | | | | R9 | E5.08 |

### C4. Mục 5 và mục 6

| Yêu cầu | Việc |
|---|---|
| 5 – sửa nhỏ lưu lượng (`userid = 0`, `cli`, nhãn) | E1.04, E1.05, E1.06 |
| 5 – các dòng "Đúng" (múi giờ, vai trò, ghi danh, bài nộp, hạn thay thế, quiz, hoạt động cuối, chuyên cần) | E1.02 (đối chiếu chứng minh), E8.03 (đưa vào báo cáo) |
| 5 – phụ lục 25 mục điểm danh | E1.03 |
| 6.1 Đối chiếu SQL | E1.02 |
| 6.2 Đếm thao tác | E2.01, E2.02, E2.03, E8.01 |
| 6.3 Bảng lý do từng khối | E8.03 |
| 6.4 Ảnh trước / sau | E2.04, E8.02 |
| 6.5 Heuristic Forsell & Johansson | E2.06 (trước), E8.04 (sau) |
| Tài liệu tham khảo: danh sách cần đối chiếu | E8.05 |
| Sửa số trong đề xuất theo Phần B (B-1, B-2, B-3, B-8) | E8.06 |

Không có mục nào quyết định bỏ. M4 có thể đổi hình thức tùy quyết định ở Phần H câu 5.

---

## Phần D. Thành phần dùng chung

Tất cả nằm trong `frontend/src`. Logic thuần tách ra file `.js` để vitest kiểm (B-23).

### D1. Khung khối câu hỏi – `components/QuestionBlock.jsx`

- **Đáp ứng:** 2.1, 2.3.
- **Props:** `question` (chuỗi, bắt buộc), `conclusion` (chuỗi hoặc `null`), `note` (chú thích phụ, ví dụ giới hạn dữ liệu),
  `table` (cấu hình bảng cho chế độ "Biểu đồ | Bảng", giống `ChartCard` hiện tại), `empty` (chuỗi câu thay thế khi không có
  dữ liệu), `loading`, `error`, `extra` (nút phụ), `info` (khóa chỉ số cho "Nguồn & cách tính"), `testId`.
- **Hành vi:** bọc `ChartCard` (`components/common.jsx`): `title = question`, dòng `conclusion` in đậm vừa ngay dưới tiêu đề,
  `note` chữ nhỏ màu `CHROME.muted` dưới cùng. Khi `empty` có giá trị: không vẽ biểu đồ, hiện câu thay thế (`role="status"`).
  Gắn `data-block="question"` và `data-question` để Playwright đếm khối.
- **Điện thoại:** tiêu đề xuống dòng, không cắt; kết luận tối đa 3 dòng, phần thừa mở bằng "Xem thêm".
- **Kiểm thử:** Playwright (F3) đếm `[data-block=question]` theo thứ tự trên từng trang.

### D2. Bộ sinh câu kết luận – `utils/conclusions.js`

- **Đáp ứng:** 2.4, 2.5.
- **Hằng số:** `MAJORITY = 50` (dùng `>`), `MIN_CHANGE_PP = 2` (dùng `>=`), `SMALL_CLASS = 20` (lớp `< 20` là nhỏ), `TIE_PP = 2`.
- **Hàm định dạng:** dùng `utils/format.js` sẵn có (`fmtPercent`, `fmtInt`) cho kiểu Việt Nam: dấu phẩy thập phân, dấu chấm
  ngăn nghìn ("33,4%", "1.783"). Tỷ lệ chính 1 chữ số thập phân; tỷ lệ trong vế "Phần lớn … ({p}%)" 0 chữ số.
- **Hàm** (mỗi hàm nhận số liệu, trả `{ text, kind }`, `kind` ∈ `normal | empty | tie | small | none | warmup`):

| Hàm | Mẫu 2.4 | Đầu vào |
|---|---|---|
| `changeWord(curPct, prevPct, n)` | quy tắc "tăng / giảm" | lớp `n < 20`: so số em |
| `extremeOf(items, key)` | quy tắc "cao nhất" | bỏ phần tử `n < 20` khi xét "cao nhất" |
| `kpiRed({red, total, prevRed, prevTotal})` | KPI Nguy cơ cao | |
| `trendPeak(series)` | Tỷ lệ Nguy cơ cao qua các tuần | `series` của `/risk-trend` (nhãn `period`, `period_start`, `period_end`) |
| `compareGroups(items, {unit})` | So sánh bộ môn / môn | `items[{label, rate, n}]` |
| `reasonCombos(combos, redTotal)` | Lý do bị cảnh báo | từ E5.05 |
| `sortLine(keys)` | Bảng cảnh báo | |
| `studentThresholds(row, rule)` | Ngưỡng của một em | |
| `studentAssignments(details)` | Bài tập của một em | `assignment_detail` |
| `studentActivityGroup({value, group, zeroCount, n})` | Hoạt động của một em | từ E5.06 |
| `matrixMissing(columns)` | SV × bài tập | |
| `inactiveSince(rows, minWeeks=2)` | SV × tuần | |
| `lowOpened(items, p)` | Tài nguyên ít mở | |
| `submissionChange(series)` | Tỷ lệ nộp bài qua thời gian | so điểm hiện tại với điểm 14 ngày trước |
| `peakHour(hourAvgs)` | Giờ đông | trung bình theo giờ trong ngày |
| `alt.noData(metric, scope)`, `alt.allEqual`, `alt.smallClass(n)`, `alt.noRed()`, `alt.warmup()` | Câu thay thế | |

- **Quy tắc chung trong mọi hàm:** luôn kèm mẫu số khi nêu tỷ lệ; không dùng "vì / do" trừ câu lý do của luật; "phần lớn"
  chỉ khi `> 50`; "cao nhất" chỉ khi chênh hạng kế `>= 2` điểm, nếu không trả câu "A và B cao nhất (chênh dưới 2 điểm)".
- **Ca kiểm thử** – `utils/conclusions.test.js`:

| # | Hàm | Đầu vào | Kỳ vọng |
|---|---|---|---|
| 1 | changeWord | 33,4 vs 31,4 (n = 47) | "tăng" |
| 2 | changeWord | 33,4 vs 31,5 (chênh 1,9) | "gần như không đổi" |
| 3 | changeWord | 33,5 vs 31,5 (chênh 2,0) | "tăng" |
| 4 | changeWord | lớp 19 SV, 5 → 7 em | "tăng 2 em" (không nói %) |
| 5 | changeWord | lớp 20 SV, 25% → 35% | "tăng" (so %) |
| 6 | reasonCombos – "phần lớn" | 499/1000 (49,9%) | không có vế "Phần lớn" |
| 7 | reasonCombos | 500/1000 (50%) | không có vế "Phần lớn" |
| 8 | reasonCombos | 501/1000 (50,1%) | có vế "Phần lớn em Nguy cơ cao (50%) …" |
| 9 | reasonCombos – **số thật 12/11 toàn khoa** | combos thật (285 chỉ C2; 607 có C2 = 2; tổng 751) | "Lý do gặp nhiều nhất: chỉ vì không vào môn (285/751 em). Phần lớn em Nguy cơ cao (81%) có lý do không vào môn." |
| 10 | trendPeak – **số thật** | 9 điểm T2–T10 ở Phụ lục 1 sau khi bỏ T2 (H4) | "Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%." (chờ xác nhận B-2) |
| 11 | trendPeak | hai tuần cùng đỉnh | "Cao nhất {p}% vào tuần {a} và tuần {b}; hiện …" |
| 12 | compareGroups | A 40,0%, B 38,1% (chênh 1,9) | "A và B cao nhất (chênh dưới 2 điểm)" |
| 13 | compareGroups | A 40,0% n = 7, B 35,0% n = 60 | chọn B, thêm "(không tính lớp dưới 20 SV)" |
| 14 | compareGroups | mọi tỷ lệ bằng 30% | câu thay thế "như nhau (30%)" |
| 15 | kpiRed | red = 0 | "Không có em nào Nguy cơ cao." |
| 16 | peakHour – **số thật** | trung bình theo giờ trước E1.04 (13h = 765; trung bình mọi giờ tính từ cùng bảng) | "Giờ đông nhất: 13h–14h, gấp 3,1 lần trung bình mỗi giờ." Ca này cập nhật số sau E1.05 |
| 17 | alt.noData | metric "chuyên cần", scope "môn" | "Chưa có dữ liệu chuyên cần cho môn này." |
| 18 | alt.smallClass | n = 7 | "Lớp có 7 SV: mỗi em bằng 14,3 điểm %, tỷ lệ dễ dao động." |
| 19 | alt.warmup | – | "Chưa đủ 14 ngày nhật ký để đánh giá." |
| 20 | studentAssignments | 13/13, 0 trễ | "Đã nộp 13/13 bài đã tới hạn, 0 bài trễ." |
| 21 | studentAssignments | 0 bài tới hạn | câu thay thế "chưa có bài đã tới hạn" |
| 22 | studentActivityGroup | 0 lượt, 12/47 em cùng 0 | "Không có hoạt động nào trong 14 ngày qua (cùng 12/47 em)." (chờ B-15) |
| 23 | inactiveSince | 1 tuần 0 lượt | không tính (cần ≥ 2 tuần liên tiếp) |
| 24 | matrixMissing | hai bài cùng số thiếu | nêu cả hai bài |
| 25 | định dạng | 1783 | "1.783"; 33.39 → "33,4%" |

### D3. Dòng phạm vi dữ liệu – `components/DataScopeLine.jsx` + API

- **Đáp ứng:** 2.3, H2.
- **API (loại API):** mở rộng `GET /api/v1/meta/freshness` (`backend/app/routers/meta.py`, hàm `freshness`) thêm 2 trường:
  `data_from` = `SELECT MIN(stat_hour)::date FROM analytics.fact_server_traffic_hourly WHERE total_requests > 0` (dùng lại
  logic `trends.log_warmup_end`, hiện ra 13/09/2026); `data_to` = `as_of()` (đã có). Trường `clock_frozen` đã có.
- **Component:** "Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026" (đọc từ API). `clock_frozen = false` thì ghi "đến hiện tại".
- **Hàm thuần** `scopeText(data_from, as_of, frozen)` trong `utils/conclusions.js`; vitest 2 ca (cố định / thời gian thực).

### D4. Huy hiệu độ phủ tiêu chí – `components/CoverageBadge.jsx` + API

- **Đáp ứng:** H9, H5.
- **API (loại API):** thêm trường `criteria` vào `RiskSummaryOut` (`backend/app/schemas/teacher.py`), tính trong
  `teacher_repo.risk_summary`:
  ```sql
  BOOL_OR(total_sessions > 0)     AS attendance_applicable,
  MAX(attendance_days)            AS attendance_days,
  BOOL_OR(attendance_source = 'GRADEBOOK') AS attendance_from_gradebook,
  BOOL_OR(total_assignments > 0)  AS assignment_applicable
  ```
  Trả `criteria = {applicable: 1..3, attendance: {applicable, reason: "ok"|"few_days"|"none", days}, assignment: {applicable,
  reason: "ok"|"none_due"}}`. Sau E7.07 thêm `reason = "item_no_grades"`.
- **Component:** "Đánh giá 3/3 tiêu chí" (nền trung tính) hoặc "Đánh giá 2/3 tiêu chí · Không có dữ liệu chuyên cần" /
  "· Môn mới điểm danh 2 buổi" / "· Chưa có bài đã tới hạn"; "1/3" thì nối cả hai lý do. Có `aria-label` đầy đủ.
- **Dùng ở:** đầu trang Cảnh báo, Môn học (quản trị), cột "Tiêu chí đánh giá" ở bảng môn (E4.09), báo cáo.
- **Kiểm thử:** pytest `test_risk_summary_criteria` (bản sao `*_test`): môn 13734 → 3/3; môn không chuyên cần → 2/3; môn
  không bài tới hạn và không chuyên cần → 1/3. Số môn theo loại khớp 8 / 27 / 3.

### D5. Dòng "Xếp theo" và sắp xếp theo cột hiển thị – `components/SortLine.jsx` + API

- **Đáp ứng:** 2.2, H7.
- **API (loại API):** thêm khóa `sort=visible` vào `teacher_repo.students` (`backend/app/repositories/teacher.py`):
  ```sql
  ORDER BY {LEVEL_RANK} ASC,
           jsonb_array_length(risk_reasons) DESC,
           COALESCE(days_since_last_access, 2147483647) DESC,
           student_code NULLS LAST, user_id
  ```
  `visible` thành mặc định của giao diện (giữ `risk` cho tương thích). Router `teacher.py` và `admin.py` chấp nhận giá trị mới.
- **Component:** dòng chữ "Xếp theo: mức → số lý do → số ngày chưa vào môn (nhiều trước)". Khi người dùng nhấn tiêu đề cột
  để sắp xếp khác, dòng đổi thành "Xếp theo: {tên cột} ({tăng/giảm})" và có nút "Về thứ tự mặc định".
- **Kiểm thử:** pytest `test_students_sort_visible` (thứ tự đúng 3 khóa); Playwright đọc dòng "Xếp theo".

### D6. Công cụ bảng – `components/table/` (`HeaderHelp.jsx`, `ColumnPicker.jsx`, `useVisibleColumns.js`)

- **Đáp ứng:** 2.2.
- `HeaderHelp({label, help})`: tiêu đề cột + dấu "?" có `Tooltip`, focus được bằng bàn phím (`tabIndex=0`, `aria-describedby`).
- `useVisibleColumns(columns, {max: 7, hideWhen})`: trả cột mặc định (tối đa 7, theo thứ tự ưu tiên khai báo), cột ẩn được vì
  không áp dụng (`hideWhen(courseCriteria)`, ví dụ cột Vắng khi `attendance.applicable = false`), và danh sách cột phụ.
- `ColumnPicker`: nút "Thêm cột" mở danh sách cột phụ; lưu lựa chọn theo bảng trong `localStorage`.
- Ô trống lẻ: hằng `NO_DATA` ("Chưa có dữ liệu", `utils/format.js`) — đã có, dùng lại.
- **Kiểm thử:** vitest cho `useVisibleColumns` dạng hàm thuần `pickColumns()` (9 cột → 7; ẩn cột không áp dụng); Playwright đếm
  `th` mặc định ≤ 7 ở mọi bảng của mục 3.

### D7. Bảng màu an toàn – `theme/tokens.js`

- **Đáp ứng:** 2.1.
- Giữ `RISK` (đỏ / vàng / xanh, luôn kèm chữ).
- Thêm `ACTIVITY_BINS` cho M1: 5 mức `[0, 1–5, 6–20, 21–50, > 50]` lấy từ `SEQUENTIAL_BLUE` (ô 0 = `#ffffff` viền `CHROME.grid`;
  các mức còn lại `#cde2fb`, `#86b6ef`, `#3987e5`, `#184f95`); chữ chú thích "0 lượt", "1–5", "6–20", "21–50", "trên 50";
  ô `no_log` = `CHROME.neutral` có gạch chéo.
- Thêm `ASSIGNMENT_STATUS`: `submitted` xanh dương `#2a78d6` + "✓"; `late` cam `#eb6834` + "!"; `missing` đỏ đậm `#9B2C2C` +
  "✗"; `not_due` xám `#c9c8c0` + "–". Ký hiệu in trong ô, đủ tương phản 4,5:1 với chữ.
- **Kiểm thử:** script `e2e/colorblind_probe.mjs` (Playwright, `page.emulateVisionDeficiency` qua CDP:
  `deuteranopia`, `protanopia`) chụp M1, M2, thanh 3 màu; tiêu chí ở Phần F4.

### D8. Thanh ngang 3 màu – `charts/RiskStackBar.jsx`

- **Đáp ứng:** B1.
- **Props:** `summary {red, yellow, green, total}`, `selected` (mảng mức), `onToggle(level)`, `showCounts = true`.
- **Hành vi:** một thanh ngang 100%, mỗi đoạn ghi "Nguy cơ cao 751 (33,4%)"; đoạn hẹp dưới 12% chuyển nhãn ra chú thích ngay dưới
  thanh. Nhấn đoạn → `onToggle` (lọc bảng). Phím Tab đi qua từng đoạn (mỗi đoạn là `button` có `aria-pressed`).
- **Rỗng:** `total = 0` → câu thay thế. **Điện thoại:** thanh giữ nguyên, nhãn luôn ở chú thích dưới.
- **Kiểm thử:** vitest `riskSegments()` (làm tròn tổng 100%); Playwright nhấn đoạn đỏ → bảng chỉ còn mức đỏ.

### D9. Ma trận rút gọn – `components/MatrixView.jsx`

- **Đáp ứng:** 2.3, M1, M2.
- **Props:** `rows` (mỗi hàng: `user_id`, `name`, `level`, `cells[]`), `columns` (nhãn cột), `renderCell`, `footer` (dòng tổng),
  `defaultLevels = ["RED", "YELLOW"]`, `onPick(user_id)`, `listRenderer` (cách hiện dạng danh sách).
- **Hành vi:** mặc định chỉ hàng mức đỏ và vàng; nút "Hiện cả lớp ({n} em)". Cột đầu (tên) dính khi cuộn ngang. Nhấn hàng →
  `onPick`. Rộng `< 768 px` (`Grid.useBreakpoint()` của antd, `md = false`) → danh sách: mỗi em một thẻ, liệt kê ô bất thường
  (M2: "Thiếu: Lab06, Lab07"; M1: "Không hoạt động từ tuần 6").
- **Kiểm thử:** Playwright ở 1366 px (số hàng mặc định = số em đỏ + vàng) và 390 px (không cuộn ngang trang, có danh sách).

### D10. Tô sáng liên kết – `utils/selectedStudent.jsx`

- **Đáp ứng:** 2.1.
- `SelectedStudentProvider` (React context) ở cấp trang Cảnh báo, Tiến độ lớp, Môn học; `useSelectedStudent()` trả
  `{selected, select, clear}`. Bảng cảnh báo, M3, M1, M2 đọc `selected` để tô viền đậm / làm mờ hàng khác. Phím Esc bỏ chọn.
- **Kiểm thử:** Playwright: chọn em ở bảng → hàng tương ứng ở M1 và chấm ở M3 có `aria-current="true"`.

---

## Phần E. Danh sách việc chi tiết

### Giai đoạn 1 – Đối chiếu số liệu và sửa nhỏ lưu lượng

### [E1.01] Bộ kiểm tra bất biến và mốc ban đầu
- Đáp ứng: ràng buộc 1, 2; Phần F1
- Loại: KT
- Phụ thuộc: –
- File sẽ sửa / tạo: `tools/__init__.py`, `tools/kiem_tra_bat_bien.py` (mới); kết quả ở `var/bat_bien/` (ngoài Git)
- Hiện trạng: chưa có công cụ so trước / sau
- Cách làm:
  1. Lệnh `python -m tools.kiem_tra_bat_bien moc --ten gd0` ghi:
     - `var/bat_bien/gd0_risk.csv.gz`: `snapshot_date, course_id, user_id, risk_level, risk_score, score_attendance,
       score_inactivity, score_assignment, rule_set_id` của **toàn bộ** `analytics.fact_student_risk_summary`, xếp theo khóa.
     - `var/bat_bien/gd0_progress.csv.gz`: `stat_date, course_id, red_count, yellow_count, green_count` của
       `fact_course_progress_daily`.
     - `var/bat_bien/gd0_moodle.json`: với từng bảng `mdl_*` trong `moodle_src_real`: `COUNT(*)` và
       `md5(string_agg(t::text, '|' ORDER BY id))` (bảng không có cột `id` thì sắp theo mọi cột). Kết nối bằng `moodle_engine()`
       (chỉ đọc, `statement_timeout` 60 giây; riêng lệnh này đặt 600 giây cho bảng nhật ký 362.904 dòng).
     - `var/bat_bien/gd0_rules.json`: toàn bộ `analytics.risk_rule_set`.
  2. Lệnh `python -m tools.kiem_tra_bat_bien so --moc gd0` so trạng thái hiện tại với mốc và in: số lượt theo mức ngày 12/11
     (phải 751 / 721 / 777), số dòng rủi ro khác mốc (phải 0), số dòng tiến độ khác (phải 0), bảng Moodle khác checksum (phải
     0), luật khác (phải 0). Mã thoát 0 khi đạt, 1 khi không.
- Dữ liệu dùng và độ mạnh: toàn bộ bảng fact và bảng gốc
- Tiêu chí hoàn thành: chạy `moc` rồi `so` ngay lập tức → mọi mục "0 khác", mã thoát 0
- Kiểm thử: pytest `tests/tools/test_kiem_tra_bat_bien.py` chạy trên `*_test`: sửa tạm một dòng trong bản sao → lệnh `so` báo
  đúng 1 dòng khác
- Kiểm tra không vi phạm ràng buộc: chỉ `SELECT`; ghi file vào `var/`
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: checksum bảng nhật ký chậm → cho phép tùy chọn `--bo-qua-checksum-log` chỉ so số dòng + `MAX(id)`

### [E1.02] Bộ đối chiếu số liệu bằng SQL
- Đáp ứng: 6.1; các dòng "Đúng" của mục 5
- Loại: KT (kết quả dùng cho BC)
- Phụ thuộc: E1.01
- File sẽ sửa / tạo: `tools/doi_chieu/__init__.py`, `tools/doi_chieu/__main__.py`, `tools/doi_chieu/sql/*.sql` (mỗi chỉ số
  một file); kết quả `var/doi_chieu/ket_qua_<ngày>.md` (ngoài Git vì có MSSV)
- Hiện trạng: các ca đối soát cũ chạy trên dữ liệu mô phỏng đã bị xóa
- Cách làm:
  1. Mẫu (chờ xác nhận ở Phần H câu 1):
     - Môn A **13734** (60 SV, có chuyên cần theo sổ điểm, điểm danh 5 buổi, 19 em đỏ).
     - Môn B **13566** (CT3108-CTK48, 37 SV, không chuyên cần, 27 bài nộp theo nhóm).
     - SV: 38001 (môn A, đỏ chỉ vì không vào môn, điểm 30); 37889 (môn A, vàng, C1 = 2, C2 = 1); 37864 (môn A, xanh);
       21623 (môn B, xanh, đã nộp 13/13 bài gồm bài nhóm); 25122 (môn B, đỏ, C2 = 2, C3 = 2).
  2. Mỗi chỉ số một câu SQL **độc lập với mã ETL** (viết lại từ định nghĩa, không gọi `etl/extract/sql`), chạy trên `mdl_*`
     với tham số `:course_id`, `:user_id`, `:as_of = 1794470400` (12/11/2026 15:00):
     | Chỉ số | Bảng `mdl_*` | Số web (API, trường) |
     |---|---|---|
     | Ghi danh hợp lệ | `user_enrolments`, `enrol`, `user`, `role_assignments`, `context`, `role` | `GET /api/v1/admin/courses/{c}/students/{u}` → tồn tại |
     | Lượt 14 ngày | `logstore_standard_log` (`anonymous = 0`, `timecreated` trong 14 ngày tới mốc) | `access_count_14d` |
     | Hoạt động cuối | `logstore_standard_log`, `assign_submission`, `quiz_attempts` (mốc muộn nhất) | `last_access_time`, `days_since_last_access` |
     | Bài đã tới hạn / đã nộp / trễ | `assign` (hạn hiệu lực: `duedate` → `cutoffdate` → `gradingduedate`), `assign_submission` (`latest = 1`, `status = 'submitted'`, bài nhóm theo `groups_members`), `course_modules.availability` (giới hạn nhóm), `quiz` (`timeclose`), `quiz_attempts` (`state = 'finished'`); bỏ mục đã tới hạn cả lớp không ai nộp | `total_assignments`, `submitted_assignments`, `late_submissions` |
     | % chuyên cần, số buổi | `grade_items` (`itemmodule = 'attendance'`), `grade_grades`; số ngày điểm danh từ nhật ký `mod_attendance` | `absence_rate`, `attendance_days` |
     | Trung vị lớp 14 ngày | như "Lượt 14 ngày" cho cả lớp | dùng để tính C2 |
     | C1, C2, C3, mức | tính bằng `CASE` theo luật mặc định (ngưỡng ở mục 8 `TONG_HOP_WEB.md`, ngưỡng tổng co giãn `ceil(4 × số tiêu chí / 3)`) | `score_attendance`, `score_inactivity`, `score_assignment`, `risk_level` |
  3. Lấy số web bằng `fastapi.testclient.TestClient(app)` gọi **GET** với token ký bằng `create_access_token` cho tài khoản
     quản trị (như `tests/backend/conftest.py`), trỏ tới CSDL thật. Chỉ gọi GET.
  4. Một lệnh: `python -m tools.doi_chieu --course 13734 --course 13566 --user 38001 --user 37889 --user 37864 --user 21623
     --user 25122`. Xuất bảng Markdown: `Môn · SV (mã nội bộ) · Chỉ số · SQL · Web · Khớp`, cuối bảng "Khớp x/y".
- Dữ liệu dùng và độ mạnh: bài tập (mạnh), nhật ký (trung bình), chuyên cần (yếu)
- Tiêu chí hoàn thành: 5 SV × 9 chỉ số = 45 dòng, mọi dòng có cả hai số; lệch nào cũng có ghi chú nguyên nhân. **Điểm dừng 1**:
  người dùng duyệt kết quả
- Kiểm thử: pytest `tests/tools/test_doi_chieu.py` chạy trên `*_test`, kiểm lệnh chạy hết và đúng định dạng
- Kiểm tra không vi phạm ràng buộc: chỉ `SELECT` và GET
- Ước lượng: 10 giờ
- Rủi ro và cách lùi lại: lệch do định nghĩa khác (ví dụ bài nhóm) → ghi vào báo cáo như phát hiện, không sửa ETL rủi ro

### [E1.03] Danh sách 25 mục điểm danh cho phụ lục
- Đáp ứng: mục 5 (phụ lục)
- Loại: BC
- Phụ thuộc: E1.02 (dùng chung khung chạy)
- File sẽ sửa / tạo: `tools/doi_chieu/sql/attendance_items.sql`; kết quả `var/doi_chieu/muc_diem_danh.md`
- Hiện trạng: chưa có
- Cách làm: với 38 môn đang thống kê (danh sách `course_id` lấy từ snapshot 12/11): `course.shortname`, `grade_items.itemname`,
  số `grade_grades` có `finalgrade` khác NULL, số ngày điểm danh (đếm ngày khác nhau trong nhật ký `component = 'mod_attendance'`),
  nhóm (được chấm / dưới 3 buổi / có mục chưa có điểm). Thêm dòng cuối: 16 môn không có mục
- Dữ liệu dùng và độ mạnh: chuyên cần (yếu)
- Tiêu chí hoàn thành: 25 dòng ở 22 môn; tổng theo nhóm 9 / 5 / 8 (+16 không có mục)
- Kiểm thử: so tổng với truy vấn Phụ lục 1
- Kiểm tra không vi phạm ràng buộc: chỉ `SELECT`
- Ước lượng: 1,5 giờ
- Rủi ro và cách lùi lại: không đáng kể

### [E1.04] Sửa truy vấn lưu lượng và thêm tùy chọn tính lại riêng lưu lượng
- Đáp ứng: mục 5 (sửa nhỏ lưu lượng)
- Loại: ETL-sửa
- Phụ thuộc: E1.01; quyết định B-6 (`restore`)
- File sẽ sửa / tạo: `etl/extract/sql/traffic_hourly.sql`, `etl/extract/sql/online_logstore.sql`, `etl/jobs/job_traffic.py`
- Hiện trạng: `traffic_hourly.sql` đếm `COUNT(*)` mọi sự kiện (gồm `userid = 0`, `origin = 'cli'`); `online_logstore.sql` đã
  lọc `userid > 0` nhưng chưa lọc `origin`. `job_traffic.main` chỉ chạy chế độ tăng dần
- Cách làm:
  1. `traffic_hourly.sql`: thêm `AND l.userid > 0 AND l.origin NOT IN ('cli'{, 'restore'})` vào `WHERE` (đếm `login_count`,
     `failed_login_count` không bị ảnh hưởng vì nhật ký không có sự kiện đăng nhập).
  2. `online_logstore.sql`: thêm cùng điều kiện `origin`.
  3. `job_traffic.main`: thêm `--from YYYY-MM-DD`; khi có, gọi `compute(ctx, from_hour=..., to_hour=floor_hour(as_of)+1h,
     snapshot_sessions=True, advance_watermark=False)` rồi `mark_peak_hours(ctx, from, as_of.date())`.
- Dữ liệu dùng và độ mạnh: lưu lượng (thấp – trung bình)
- Tiêu chí hoàn thành: trên bản sao `*_test`: tổng `total_requests` từ 358.903 → 357.284 (hoặc 356.615 nếu loại `restore`);
  bảng rủi ro, tiến độ không đổi (E1.01 `so` đạt)
- Kiểm thử: pytest `tests/etl/test_traffic_filter.py` (dữ liệu nhỏ dựng trong bản sao: 1 sự kiện `userid = 0`, 1 sự kiện
  `cli`, 1 sự kiện thường → `total_requests = 1`)
- Kiểm tra không vi phạm ràng buộc: chỉ đọc `mdl_logstore_standard_log`; chỉ ghi `fact_server_traffic_hourly`,
  `etl_online_snapshot`; không chạm bảng rủi ro
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: `git revert` commit; chạy lại `job_traffic --from 2026-09-13` với truy vấn cũ

### [E1.05] Chạy lại lưu lượng và ghi số trước / sau
- Đáp ứng: mục 5
- Loại: ETL-sửa
- Phụ thuộc: E1.04, duyệt của người dùng
- File sẽ sửa / tạo: `var/doi_chieu/luu_luong_truoc_sau.md`
- Hiện trạng: –
- Cách làm: ghi số trước (tổng lượt, trung bình 13h, hệ số gấp, giờ vắng nhất); `python -m etl.jobs.job_traffic --from
  2026-09-13`; ghi số sau; chạy `tools.kiem_tra_bat_bien so --moc gd0`
- Dữ liệu dùng và độ mạnh: lưu lượng
- Tiêu chí hoàn thành: bảng trước / sau; kiểm bất biến đạt (rủi ro, tiến độ, Moodle không đổi)
- Kiểm thử: E1.01
- Kiểm tra không vi phạm ràng buộc: như E1.04
- Ước lượng: 1,5 giờ
- Rủi ro và cách lùi lại: như E1.04

### [E1.06] Rà nhãn "người dùng" ở khối lưu lượng
- Đáp ứng: mục 5 (nhãn)
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `frontend/src/pages/admin/AdminTraffic.jsx`, `charts/TrafficDualAxisChart.jsx`, `charts/TrafficHeatmap.jsx`,
  `pages/HelpPage.jsx`, `common/metrics_catalog.py` (nếu có chữ "sinh viên" cho lưu lượng)
- Hiện trạng: đã dùng "người dùng", "người online" (B-20)
- Cách làm: `grep -i "sinh viên\|SV"` trong các file trên; sửa nếu có
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: không còn chữ "sinh viên" mô tả lưu lượng
- Kiểm thử: Playwright F3 (trang Lưu lượng)
- Kiểm tra không vi phạm ràng buộc: chỉ chữ
- Ước lượng: 0,5 giờ
- Rủi ro và cách lùi lại: không đáng kể

**Điểm dừng 1:** gửi người dùng `var/doi_chieu/ket_qua_*.md`, `muc_diem_danh.md`, `luu_luong_truoc_sau.md`.

### Giai đoạn 2 – Đo "trước" (bắt buộc xong trước mọi thay đổi giao diện)

### [E2.01] Quy trình đếm thao tác T1–T6
- Đáp ứng: 6.2
- Loại: BC
- Phụ thuộc: –
- File sẽ sửa / tạo: `docs/do_luong/QUY_TRINH_DEM_THAO_TAC.md`, `docs/do_luong/ket_qua_dem.csv` (chỉ số đếm, không có dữ liệu cá nhân)
- Hiện trạng: chưa có
- Cách làm: với T1–T6 ghi: vai trò, trang xuất phát (web: trang sau đăng nhập; Moodle: trang chủ môn / trang quản trị),
  điều kiện dừng (thấy được câu trả lời trên màn hình), **một thao tác** = một lần nhấn chuột, một lần gõ xong một ô (Enter),
  một lần cuộn qua hết một màn hình, một lần mở trang mới; cột "phải tự tính" = Có nếu người dùng phải cộng / so / đếm bằng
  tay. Câu không trả lời được ghi "không làm được trong Moodle mặc định" + lý do (ví dụ Moodle không có báo cáo "ai thiếu nhiều
  bài nhất"). Mẫu môn và mẫu SV giống E1.02
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: hai người đếm cùng một câu theo quy trình ra cùng số
- Kiểm thử: tự đếm lại T1 hai lần
- Kiểm tra không vi phạm ràng buộc: không đụng dữ liệu
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E2.02] Đếm trên Moodle
- Đáp ứng: 6.2 (cột Moodle)
- Loại: BC
- Phụ thuộc: E2.01, quyết định B-12
- File sẽ sửa / tạo: `docs/do_luong/ket_qua_dem.csv`
- Hiện trạng: không có máy chủ Moodle (B-12)
- Cách làm: theo phương án được chọn ở Phần H câu 6
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: 6 dòng cột Moodle có số hoặc lý do
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: không đụng dữ liệu dự án
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: nếu không có Moodle, giữ cột với ghi chú "không đo được" và nêu trong báo cáo

### [E2.03] Đếm trên web hiện tại
- Đáp ứng: 6.2 (cột Web trước)
- Loại: BC
- Phụ thuộc: E2.01
- File sẽ sửa / tạo: `docs/do_luong/ket_qua_dem.csv`
- Hiện trạng: –
- Cách làm: đếm T1–T6 trên web đang chạy (`lms.ps1 api`, `lms.ps1 web`) theo quy trình
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: 6 dòng có số
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: chỉ xem
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E2.04] Script chụp ảnh và chụp ảnh "trước"
- Đáp ứng: 6.4
- Loại: KT
- Phụ thuộc: quyết định B-13
- File sẽ sửa / tạo: `frontend/e2e/de_xuat_shots.mjs` (mới, không dùng lại `report_shots.mjs` vì script đó gửi tin – B-22);
  ảnh ở `var/anh_de_xuat/truoc/`
- Hiện trạng: –
- Cách làm: Playwright đăng nhập quản trị và giảng viên của môn 13734 (tên đăng nhập lấy từ `app_user` có `user_id` trong
  `teacher_ids` của môn; đặt qua biến `SHOT_TEACHER`), mật khẩu từ `LMS_DEMO_PASSWORD`. Danh sách chụp, mỗi ảnh ở 1366 × 800 và
  390 × 844, toàn trang: Tổng quan; Bộ môn (lọc "Cơ sở ngành"); Môn học 13734; Lưu lượng (7 ngày); Báo cáo (loại cảnh báo,
  đã "Xem trước"); Danh mục; Cảnh báo 13734; Chi tiết SV 38001 (`?student=38001`); Tiến độ lớp 13734; Thiết lập cảnh báo 13734;
  Can thiệp 13734 (thẻ Cần liên hệ). Tên file `<màn hình>_<rộng>.png`. Chỉ đọc: không bấm nút gửi, lưu, khóa, sao lưu
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: 22 ảnh; script chạy lại cho ra cùng bố cục
- Kiểm thử: chạy hai lần, so số ảnh
- Kiểm tra không vi phạm ràng buộc: không có thao tác ghi
- Ước lượng: 5 giờ (4 viết + 1 chụp)
- Rủi ro và cách lùi lại: –

### [E2.05] Chụp JSON API mốc
- Đáp ứng: Phần F2
- Loại: KT
- Phụ thuộc: E1.05 (chụp sau khi sửa lưu lượng để mốc phản ánh số đúng)
- File sẽ sửa / tạo: `tools/chup_api.py`, `tools/chup_api_danh_sach.json`, kết quả `var/api_moc/<tên>/`
- Hiện trạng: –
- Cách làm: `python -m tools.chup_api --ten gd2` gọi GET (TestClient, token quản trị và giảng viên) các endpoint dùng ở mục 3
  với tham số cố định: `/admin/overview/kpis`, `/admin/compare/faculties`, `/admin/enrollment/faculties/{f}/courses`,
  `/admin/risk-trend`, `/admin/traffic/hourly`, `/admin/traffic/realtime`, `/admin/traffic/heatmap`,
  `/admin/courses/13734/risk-summary`, `/admin/courses/13734/risk-students`, `/teacher/courses/13734/risk-summary`,
  `/teacher/courses/13734/risk-trend`, `/teacher/courses/13734/students`, `/teacher/courses/13734/students/38001`,
  `/teacher/courses/13734/students/38001/compare`, `/teacher/courses/13734/progress`, `/admin/catalog/courses`,
  `/admin/reports/preview` (3 loại), `/meta/freshness`, `/meta/risk-rule?course_id=13734`. Bỏ các trường thời gian chạy
  (`generated_at`, `data_updated_at`). Lệnh `--so gd2` so JSON hiện tại với mốc, chỉ chấp nhận khác ở các trường có trong
  danh sách cho phép (Phần F2)
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: chạy `--ten` rồi `--so` ngay → 0 khác
- Kiểm thử: pytest `tests/tools/test_chup_api.py` (bản sao `*_test`)
- Kiểm tra không vi phạm ràng buộc: chỉ GET
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E2.06] Chấm 10 heuristic Forsell & Johansson "trước"
- Đáp ứng: 6.5
- Loại: BC
- Phụ thuộc: E2.04
- File sẽ sửa / tạo: `docs/do_luong/HEURISTIC_TRUOC_SAU.md`
- Hiện trạng: –
- Cách làm: liệt kê 10 heuristic (đối chiếu bản gốc, E8.05); chấm từng màn hình ở mục 3 theo thang 0–4, ghi bằng chứng (ảnh,
  khối cụ thể)
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: bảng 10 heuristic × 9 màn hình chính có điểm và bằng chứng
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: chưa có bản gốc → đánh dấu "tên heuristic chờ đối chiếu"

**Điểm dừng 2:** gửi số đo "trước", danh sách ảnh, mốc API.

### Giai đoạn 3 – Thành phần dùng chung, bớt / gộp, quy tắc chung

### [E3.01] Khung khối câu hỏi
- Đáp ứng: 2.1, 2.3 (Phần D1)
- Loại: GD
- Phụ thuộc: giai đoạn 2 xong
- File sẽ sửa / tạo: `frontend/src/components/QuestionBlock.jsx` (mới), `components/common.jsx` (`ChartCard` thêm prop `conclusion`, `note`, `empty`)
- Hiện trạng: `ChartCard({ title, subtitle, extra, table, ... })` – có chế độ "Biểu đồ | Bảng"
- Cách làm: như D1
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: một khối mẫu hiện câu hỏi, kết luận, chú thích, câu thay thế khi rỗng
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: chỉ giao diện
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: giữ `ChartCard` cũ nguyên giao diện khi không truyền prop mới

### [E3.02] Bộ sinh câu kết luận
- Đáp ứng: 2.4, 2.5 (Phần D2)
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `frontend/src/utils/conclusions.js`, `utils/conclusions.test.js`
- Hiện trạng: chưa có; `utils/format.js` có hàm định dạng kiểu Việt Nam
- Cách làm: như D2
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: 25 ca vitest đạt
- Kiểm thử: `npm test`
- Kiểm tra không vi phạm ràng buộc: hàm thuần
- Ước lượng: 8 giờ
- Rủi ro và cách lùi lại: –

### [E3.03] Dòng phạm vi dữ liệu
- Đáp ứng: 2.3, H2 (Phần D3)
- Loại: API + GD
- Phụ thuộc: E3.01
- File sẽ sửa / tạo: `backend/app/routers/meta.py` (`freshness`), `frontend/src/components/DataScopeLine.jsx`, `api/hooks.js`
  (`useFreshness` nếu chưa có), các trang ở mục 3
- Hiện trạng: `freshness` trả `as_of`, `clock_frozen`, `latest_snapshot_date`
- Cách làm: như D3
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: mọi trang ở mục 3.1–3.9 có dòng "Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026" dưới tên trang
- Kiểm thử: pytest `test_meta_freshness_has_data_from`; Playwright F3
- Kiểm tra không vi phạm ràng buộc: API chỉ đọc
- Ước lượng: 2,5 giờ
- Rủi ro và cách lùi lại: –

### [E3.04] Huy hiệu độ phủ tiêu chí
- Đáp ứng: H9, H5 (Phần D4)
- Loại: API + GD
- Phụ thuộc: E3.01
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`risk_summary`), `schemas/teacher.py` (`RiskSummaryOut.criteria`),
  `routers/teacher.py`, `routers/admin.py` (risk-summary), `frontend/src/components/CoverageBadge.jsx`
- Hiện trạng: `risk_summary` đếm theo tiêu chí, không trả độ phủ
- Cách làm: như D4
- Dữ liệu dùng và độ mạnh: chuyên cần (yếu), bài tập (mạnh)
- Tiêu chí hoàn thành: 8 môn hiện 3/3, 27 môn 2/3, 3 môn 1/3
- Kiểm thử: pytest `test_risk_summary_criteria`
- Kiểm tra không vi phạm ràng buộc: chỉ đọc bảng fact
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E3.05] Sắp xếp theo cột hiển thị
- Đáp ứng: 2.2, H7 (Phần D5)
- Loại: API + GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`students`), `routers/teacher.py`, `routers/admin.py` (kiểm giá trị
  `sort`), `frontend/src/components/SortLine.jsx`
- Hiện trạng: `sort == "risk"` xếp theo mức rồi `risk_score DESC`
- Cách làm: như D5
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: pytest đạt; API trả đúng thứ tự
- Kiểm thử: pytest `test_students_sort_visible`
- Kiểm tra không vi phạm ràng buộc: chỉ đổi `ORDER BY`
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: giữ `sort=risk`

### [E3.06] Công cụ bảng
- Đáp ứng: 2.2 (Phần D6)
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `frontend/src/components/table/HeaderHelp.jsx`, `ColumnPicker.jsx`, `useVisibleColumns.js`,
  `pickColumns.test.js`
- Hiện trạng: `RiskStudentTable` có 9 cột cố định (Mức, MSSV, Họ tên, Vắng, Hoạt động cuối, Bài tập, Điểm, Điểm tiêu chí, Lý do)
- Cách làm: như D6
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: vitest đạt
- Kiểm thử: vitest, Playwright F3
- Kiểm tra không vi phạm ràng buộc: chỉ giao diện
- Ước lượng: 5 giờ
- Rủi ro và cách lùi lại: –

### [E3.07] Bảng màu an toàn
- Đáp ứng: 2.1 (Phần D7)
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `frontend/src/theme/tokens.js`, `frontend/e2e/colorblind_probe.mjs`
- Hiện trạng: có `RISK`, `SEQUENTIAL_BLUE`, `SERIES`
- Cách làm: như D7
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: token mới có; script mô phỏng chạy được
- Kiểm thử: F4
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E3.08] Thanh ngang 3 màu (thành phần)
- Đáp ứng: B1 (Phần D8)
- Loại: GD
- Phụ thuộc: E3.07
- File sẽ sửa / tạo: `frontend/src/charts/RiskStackBar.jsx`, `charts/riskSegments.test.js`
- Hiện trạng: `charts/RiskDoughnut.jsx`
- Cách làm: như D8 (chưa thay vào trang – làm ở E5.01)
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: vitest đạt
- Kiểm thử: vitest
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E3.09] Ma trận rút gọn (thành phần)
- Đáp ứng: 2.3, M1, M2 (Phần D9)
- Loại: GD
- Phụ thuộc: E3.07
- File sẽ sửa / tạo: `frontend/src/components/MatrixView.jsx`
- Hiện trạng: `chartjs-chart-matrix` đã có trong `package.json` (dùng cho heatmap); ma trận SV dùng bảng HTML để có chữ và ký hiệu trong ô
- Cách làm: như D9
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: dùng được với dữ liệu giả lập trong trang thử
- Kiểm thử: Playwright (sau E6.02, E6.03)
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### [E3.10] Tô sáng liên kết
- Đáp ứng: 2.1 (Phần D10)
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `frontend/src/utils/selectedStudent.jsx`; `components/RiskStudentTable.jsx` (tô hàng đang chọn)
- Hiện trạng: `utils/useStudentParam.js` giữ SV mở cửa sổ trên URL
- Cách làm: như D10; khi mở cửa sổ chi tiết thì `select(user_id)`
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: chọn em ở bảng → hàng có `aria-current`
- Kiểm thử: Playwright (đủ sau E6)
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E3.11] R2, R3 – Gọn trang Tổng quan
- Đáp ứng: R2, R3; 3.1 khối 1 và liên kết
- Loại: GD
- Phụ thuộc: E3.01, E3.03
- File sẽ sửa / tạo: `frontend/src/pages/admin/AdminOverview.jsx`
- Hiện trạng: 6 thẻ KPI (gồm "Online hiện tại", "Giờ nhiều hoạt động nhất hôm nay"), khối "Lưu lượng truy cập", khối "Giờ
  đông / giờ vắng (4 tuần)"
- Cách làm: bỏ 2 thẻ và 2 khối; thêm dòng liên kết "Lưu lượng hệ thống: xem trang Lưu lượng" (`/admin/traffic`). Khối 1 tiêu đề
  "Khoa có bao nhiêu sinh viên cần giúp?", kết luận `kpiRed`. Thẻ thứ 3 tạm giữ "SV tương tác" (đổi ở E5.09)
- Dữ liệu dùng và độ mạnh: rủi ro (bài tập + nhật ký)
- Tiêu chí hoàn thành: trang còn 3 khối + liên kết; không còn gọi `/admin/traffic/*` từ trang này
- Kiểm thử: Playwright F3 (Tổng quan)
- Kiểm tra không vi phạm ràng buộc: chỉ giao diện
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: `git revert`

### [E3.12] R4 – Bỏ lựa chọn Chuyên cần khỏi so sánh môn
- Đáp ứng: R4; 3.2 khối 3
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `frontend/src/pages/admin/AdminFaculty.jsx` (mảng chỉ số của `ComparisonColumns`)
- Hiện trạng: chọn được Tỷ lệ tương tác / Nộp bài / Chuyên cần
- Cách làm: bỏ "Chuyên cần"
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: còn 2 lựa chọn
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 0,5 giờ
- Rủi ro và cách lùi lại: –

### [E3.13] R5 – Gộp thẻ "Tiến độ lớp" vào hàng KPI
- Đáp ứng: R5; 3.8 khối 1
- Loại: GD
- Phụ thuộc: E3.01
- File sẽ sửa / tạo: `frontend/src/pages/teacher/TeacherProgress.jsx`
- Hiện trạng: hàng 3 thẻ (SV đang học, SV hoạt động 7 ngày, Bài tập đã tới hạn) + thẻ "Tiến độ lớp" có thanh Nộp bài, Chuyên cần
- Cách làm: hàng KPI: SV đang học · SV hoạt động 7 ngày qua · Nộp bài x% (a/b bài) · Chuyên cần (chỉ khi
  `criteria.attendance.applicable`). Bỏ thẻ "Tiến độ lớp". Tiêu đề khối "Lớp đang học thế nào?"
- Dữ liệu dùng và độ mạnh: bài tập (mạnh), nhật ký
- Tiêu chí hoàn thành: không còn thẻ "Tiến độ lớp"; môn không chuyên cần không có thẻ Chuyên cần
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E3.14] R8 – Thẻ so sánh ở trang Lưu lượng
- Đáp ứng: R8, H1 (phần trang Lưu lượng); 3.4 khối 1; mẫu "Giờ đông"
- Loại: GD
- Phụ thuộc: E3.02, E1.05
- File sẽ sửa / tạo: `frontend/src/pages/admin/AdminTraffic.jsx`
- Hiện trạng: 4 thẻ số tuyệt đối (Online hiện tại, Lượt hoạt động hôm nay, Giờ đông người nhất trong khoảng, Online trung bình)
- Cách làm: dùng dữ liệu `/admin/traffic/hourly` của khoảng đang chọn và của khoảng liền trước cùng độ dài (gọi thêm một lần):
  - Thẻ "Giờ đông nhất": giờ trong ngày có trung bình lượt cao nhất trên các ngày trọn; phụ đề "gấp {k} lần trung bình mỗi giờ" (`peakHour`).
  - Thẻ "Khung vắng nhất": 3 giờ liền nhau có trung bình thấp nhất (dùng lại `operationHints` ở `charts/TrafficHeatmap.jsx`).
  - Thẻ "So với khoảng trước": tổng lượt hai khoảng, `changeWord`.
  - Bỏ thẻ Online hiện tại, bỏ `useTrafficRealtime` khỏi trang.
- Dữ liệu dùng và độ mạnh: lưu lượng (thấp – trung bình) → chỉ số so sánh
- Tiêu chí hoàn thành: 3 thẻ so sánh; khoảng "7 ngày" hiện giờ đông có hệ số khớp truy vấn kiểm chứng
- Kiểm thử: vitest cho `peakHour` (D2 ca 16); Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E3.15] Tiêu đề câu hỏi, câu hỏi chính và quy tắc bảng cho các khối giữ nguyên
- Đáp ứng: 2.1, 2.2, 2.3; khối "Giữ" ở 3.1–3.9 (3.2 khối 1, 3.4 khối 3–4, 3.5, 3.7 khối 5, 3.8 khối 4–5, 3.9)
- Loại: GD
- Phụ thuộc: E3.01, E3.03, E3.06
- File sẽ sửa / tạo: `pages/admin/AdminFaculty.jsx`, `AdminTraffic.jsx`, `AdminReports.jsx`, `AdminCatalog.jsx`, `AdminUsers.jsx`,
  `AdminEtlLog.jsx`, `AdminBackups.jsx`, `AdminChannels.jsx`, `pages/teacher/TeacherProgress.jsx`, `TeacherRules.jsx`,
  `TeacherInterventions.jsx`, `components/StudentDetailModal.jsx`
- Hiện trạng: tiêu đề dạng danh từ ("Top 10 giờ đông người nhất", "Tác động nếu áp dụng"…)
- Cách làm: đặt câu hỏi chính dưới tên trang và tiêu đề câu hỏi đúng chữ ở mục 3 của đề xuất, ví dụ:
  "Nên bảo trì vào giờ nào?", "10 giờ đông người nhất là khi nào?", "Nội dung nào sinh viên bỏ qua?" (thẻ Theo chương),
  "Tỷ lệ nộp bài thay đổi thế nào?" (kết luận `submissionChange`), "Nếu lưu luật này, bao nhiêu em đổi mức?",
  "Em nào Nguy cơ cao chưa được liên hệ?", "Đã làm gì với em này?" (gộp Lịch sử cảnh báo + Can thiệp trước đây, thu gọn).
  Bảng của Báo cáo, Danh mục, 4 màn hình Hệ thống: tên cột lời thường, ≤ 7 cột mặc định, dấu "?" cho cột khó
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: mỗi trang có câu hỏi chính; mọi khối có tiêu đề câu hỏi (F3)
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### [E3.16] Cập nhật kiểm thử Playwright theo tiêu đề mới
- Đáp ứng: Phần F3
- Loại: KT
- Phụ thuộc: E3.11–E3.15
- File sẽ sửa / tạo: `frontend/e2e/tests/responsive.spec.js` (trường `ready`, `charts`), `a11y.spec.js`, `helpers.js`;
  tạo `frontend/e2e/tests/blocks.spec.js`
- Hiện trạng: chờ "Bảng cảnh báo sinh viên", "Tiến độ theo chương / tuần" (B-22)
- Cách làm: `blocks.spec.js` kiểm số khối, thứ tự, tiêu đề, dòng kết luận, dòng phạm vi của từng màn hình (Phần F3); cập nhật
  lại sau mỗi giai đoạn 4–7
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: `npx playwright test` đạt
- Kiểm thử: chính nó
- Kiểm tra không vi phạm ràng buộc: kiểm thử chỉ xem
- Ước lượng: 2 giờ (lần đầu)
- Rủi ro và cách lùi lại: –

### Giai đoạn 4 – Sửa cách hiển thị (H1–H10)

### [E4.01] H1 – Bỏ thẻ Online và tự làm mới khi đồng hồ cố định
- Đáp ứng: H1
- Loại: API + GD
- Phụ thuộc: E3.11, E3.14
- File sẽ sửa / tạo: `frontend/src/api/hooks.js` (`useKpis` dòng `refetchInterval: 60_000`, `useTrafficRealtime`, `useEtlRuns`
  giữ nguyên), `pages/HelpPage.jsx` (đoạn "Thẻ Online hiện tại tự làm mới")
- Hiện trạng: `useKpis` và `useTrafficRealtime` làm mới mỗi 60 giây
- Cách làm: đọc `clock_frozen` từ `/meta/freshness`; `refetchInterval: frozen ? false : 60_000`. Thẻ online đã bỏ ở E3.11, E3.14;
  số người online còn trong biểu đồ theo giờ (B3). Sửa Trợ giúp
- Dữ liệu dùng và độ mạnh: lưu lượng
- Tiêu chí hoàn thành: không có yêu cầu lặp lại tới `/admin/overview/kpis` sau 2 phút để yên trang (đếm bằng Playwright `page.on("request")`)
- Kiểm thử: Playwright `no_refetch_when_frozen`
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E4.02] H2 – "Hôm nay" thành "ngày 12/11 (tính đến 15:00)"
- Đáp ứng: H2
- Loại: GD
- Phụ thuộc: E3.03
- File sẽ sửa / tạo: `utils/conclusions.js` (`dayLabel(as_of, frozen)`), `pages/admin/AdminTraffic.jsx` (khoảng "Hôm nay"),
  `pages/teacher/TeacherRules.jsx` ("áp dụng cho số liệu hôm nay" → "số liệu ngày 12/11"), `components/MetricInfo.jsx`
- Hiện trạng: nhiều chỗ ghi "hôm nay"
- Cách làm: `grep -rn "hôm nay" frontend/src`; thay bằng `dayLabel(...)` khi `clock_frozen`
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: không còn chữ "hôm nay" hiển thị khi đồng hồ cố định
- Kiểm thử: vitest `dayLabel`; Playwright tìm chữ "hôm nay" trên các trang mục 3 → 0 kết quả
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E4.03] H3 – Mốc khoảng ngày ở trang Lưu lượng
- Đáp ứng: H3; 3.4 khối 0
- Loại: GD
- Phụ thuộc: E3.03
- File sẽ sửa / tạo: `pages/admin/AdminTraffic.jsx` (mảng mốc, dòng 45 có "90 ngày gần nhất")
- Hiện trạng: hôm nay, 7, 30, 90 ngày
- Cách làm: "Ngày 12/11 (đến 15:00)", "7 ngày", "30 ngày", "Cả giai đoạn" (từ `data_from`)
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: không có "90 ngày"; "Cả giai đoạn" = 13/09–12/11
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 1 giờ
- Rủi ro và cách lùi lại: –

### [E4.04] H4 – Mốc 14 ngày nhật ký và câu hỏi mới cho đồ thị tỷ lệ
- Đáp ứng: H4; 3.1 khối 2, 3.2 khối 4, 3.6 khối 4, 3.8 khối 5
- Loại: API + GD
- Phụ thuộc: quyết định Phần H câu 2
- File sẽ sửa / tạo: `backend/app/repositories/trends.py` (`LOG_WARMUP_DAYS = 7` → `14`), `routers/teacher.py` (tiến độ dùng
  cùng `log_warmup_end`, dòng 166), `components/RiskOverviewPanel.jsx` và `pages/teacher/TeacherRisk.jsx` (phụ đề "Bắt đầu từ…")
- Hiện trạng: `hidden_before = 20/09`, chuỗi tuần bắt đầu T2 (32,53%)
- Cách làm: đổi hằng số → `hidden_before = 27/09`, chuỗi bắt đầu T3 (24,49%). Tiêu đề "Tỷ lệ Nguy cơ cao thay đổi thế nào qua
  các tuần?" (lớp: "… của lớp …"), chú thích "Số bài tới hạn tăng dần theo học kỳ"; phụ đề "Bắt đầu từ 27/09: chưa đủ 14 ngày
  nhật ký trước ngày này"
- Dữ liệu dùng và độ mạnh: rủi ro
- Tiêu chí hoàn thành: `/admin/risk-trend` trả `hidden_before = 2026-09-27`, điểm đầu T3
- Kiểm thử: pytest `test_risk_trend_hidden_before_14d`; vitest D2 ca 10
- Kiểm tra không vi phạm ràng buộc: chỉ lọc hiển thị, không đổi dữ liệu
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: đổi lại hằng số

### [E4.05] H5 – Ẩn cột Vắng ở môn không có chuyên cần
- Đáp ứng: H5; 3.6 khối 3
- Loại: GD
- Phụ thuộc: E3.04, E3.06
- File sẽ sửa / tạo: `components/RiskStudentTable.jsx`, `components/CourseTables.jsx` (`CourseStudentsTable`)
- Hiện trạng: cột "Vắng" luôn hiện
- Cách làm: `hideWhen: (c) => !c.attendance.applicable`; bộ lọc tiêu chí bỏ "Vắng học" khi không áp dụng
- Dữ liệu dùng và độ mạnh: chuyên cần (yếu)
- Tiêu chí hoàn thành: môn 13566 không có cột Vắng; môn 13734 có
- Kiểm thử: Playwright `vang_column_hidden`
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 1,5 giờ
- Rủi ro và cách lùi lại: –

### [E4.06] H6 – Cấp Khoa → Bộ môn → Môn → Sinh viên
- Đáp ứng: H6; 3.1, 3.2 khối 1, 3.3
- Loại: GD
- Phụ thuộc: E3.11, quyết định Phần H câu 13
- File sẽ sửa / tạo: `components/LevelBreadcrumb.jsx`, `pages/admin/AdminOverview.jsx`, `AdminFaculty.jsx`, `AdminCourse.jsx`,
  `components/TermFilterBar.jsx` (`isSingleFaculty`)
- Hiện trạng: thanh cấp "Toàn trường > Khoa > Môn học > Sinh viên"; Tổng quan đã tự so sánh bộ môn khi một khoa
- Cách làm: khi `isSingleFaculty`: tên cấp "Khoa > Bộ môn > Môn học > Sinh viên"; Tổng quan đặt tên khoa làm tiêu đề; trang
  Khoa yêu cầu chọn bộ môn (đọc `?dept=`) và đặt tiêu đề theo bộ môn; KPI bộ môn kèm số toàn khoa, kết luận `kpiRed`. Nhiều
  khoa: giữ hành vi cũ
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: thanh cấp đúng 4 tên; F5 và Back giữ đúng cấp
- Kiểm thử: Playwright `level_breadcrumb_single_faculty`
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 5 giờ
- Rủi ro và cách lùi lại: –

### [E4.07] H7 – Ẩn cột điểm, xếp theo cột hiển thị
- Đáp ứng: H7; 2.2; 3.6 khối 3
- Loại: GD
- Phụ thuộc: E3.05, E3.06
- File sẽ sửa / tạo: `components/RiskStudentTable.jsx` (`INITIAL_TABLE_STATE.sort`, cột "Điểm", "Điểm tiêu chí")
- Hiện trạng: 9 cột, mặc định `sort=risk`
- Cách làm: cột mặc định theo thứ tự: Mức · Họ tên · Lý do · Hoạt động cuối · Bài đã nộp / đã tới hạn · Vắng (nếu áp dụng) · MSSV.
  "Điểm", "Điểm tiêu chí" vào "Thêm cột". Mặc định `sort=visible`, hiện `SortLine`. Tiêu đề bảng "Em nào cần liên hệ trước?"
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: ≤ 7 cột; dòng "Xếp theo: mức → số lý do → số ngày chưa vào môn (nhiều trước)"
- Kiểm thử: Playwright `risk_table_columns_and_sort`
- Kiểm tra không vi phạm ràng buộc: điểm vẫn tính và lưu như cũ
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E4.08] H8 – "Đỏ vì: …" và chú thích phạm vi nhật ký
- Đáp ứng: H8; 3.6 khối 3; 3.7 khối 1
- Loại: GD
- Phụ thuộc: –
- File sẽ sửa / tạo: `utils/redCause.js` (+ `redCause.test.js`), `components/common.jsx` (`RiskBadge` nhận `cause`),
  `RiskStudentTable.jsx`, `StudentDetailModal.jsx`
- Hiện trạng: chỉ có nhãn mức và lý do
- Cách làm: `redCause(row, rule)` theo đúng thứ tự trong `etl/transform/risk_rules.score_student`: (1) `red_if_inactivity_red`
  và C2 = 2 → "không vào môn"; (2) số tiêu chí = 2 ≥ `red_min_red_criteria` → liệt kê các tiêu chí đỏ; (3) tổng ≥ ngưỡng
  co giãn `ceil(red_min_total × số tiêu chí áp dụng / 3)` → "tổng điểm cao"; (4) luật bổ sung (lý do trong `risk_reasons`).
  Chú thích dưới bảng: "Nhật ký chỉ ghi hoạt động trong môn; bài đã nộp và bài kiểm tra đã làm vẫn được tính là có hoạt động"
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: 285 em đỏ chỉ C2 hiện "Đỏ vì: không vào môn" (đếm bằng API + `redCause` trong kiểm thử)
- Kiểm thử: vitest `redCause` (5 ca, gồm ca môn 2 tiêu chí: ngưỡng tổng 3); pytest không cần
- Kiểm tra không vi phạm ràng buộc: chỉ diễn giải, không chấm lại mức (mức vẫn lấy từ `risk_level`)
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: nếu `redCause` không khớp `risk_level` (ví dụ dữ liệu luật bổ sung) → hiện lý do gốc, ghi log console

### [E4.09] H9 – Huy hiệu ở trang môn, bảng môn, báo cáo, thiết lập cảnh báo
- Đáp ứng: H9; 3.2 khối 5, 3.5 Báo cáo, 3.6 khối 0, 3.9
- Loại: GD
- Phụ thuộc: E3.04, quyết định B-5
- File sẽ sửa / tạo: `pages/teacher/TeacherRisk.jsx`, `pages/admin/AdminCourse.jsx`, `components/CourseTables.jsx` (`CourseTable`),
  `pages/teacher/TeacherRules.jsx`; `backend/app/repositories/admin.py` (`faculty_courses` thêm `criteria_applicable`),
  `backend/app/repositories/reports.py` (cột "Tiêu chí đánh giá" ở báo cáo cảnh báo)
- Hiện trạng: không có
- Cách làm: dùng `CoverageBadge`; bảng môn thêm cột "Tiêu chí đánh giá" ("3/3", "2/3 · không có chuyên cần"…); báo cáo cảnh
  báo thêm cột cùng nội dung; trang Thiết lập cảnh báo ghi tiêu chí không áp dụng được
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: như E3.04 trên 4 vị trí
- Kiểm thử: pytest `test_report_has_criteria_column`; Playwright F3
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E4.10] H10 – Chú thích khung bảo trì
- Đáp ứng: H10; 3.4 khối 3
- Loại: GD
- Phụ thuộc: E3.01
- File sẽ sửa / tạo: `pages/admin/AdminTraffic.jsx`, `charts/TrafficHeatmap.jsx` (`OperationHints`)
- Hiện trạng: có `HEATMAP_SCOPE_NOTE`
- Cách làm: `note` của khối: "Tính từ hoạt động trong các môn học; hoạt động ngoài môn (đăng nhập, trang chủ, ứng dụng) không có trong dữ liệu"
- Dữ liệu dùng và độ mạnh: lưu lượng
- Tiêu chí hoàn thành: chú thích nằm ngay dưới dòng kết luận
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 0,5 giờ
- Rủi ro và cách lùi lại: –

### Giai đoạn 5 – Thay biểu đồ (B1–B9; kèm R1, R9)

### [E5.01] B1 – Thay biểu đồ tròn bằng thanh 3 màu ở mọi cấp
- Đáp ứng: B1; 3.1 khối 2, 3.2 khối 4, 3.6 khối 1
- Loại: GD
- Phụ thuộc: E3.08
- File sẽ sửa / tạo: `components/RiskOverviewPanel.jsx` (đang dùng `RiskDoughnut`), `pages/teacher/TeacherRisk.jsx`, `pages/admin/AdminCourse.jsx`
- Hiện trạng: `RiskDoughnut` ở Tổng quan, Khoa, Môn học, Cảnh báo
- Cách làm: thay bằng `RiskStackBar`; ở Cảnh báo / Môn học, thanh đặt ngay dưới 3 thẻ mức trong cùng khối 1; nhấn đoạn → lọc
  bảng như cũ
- Dữ liệu dùng và độ mạnh: rủi ro
- Tiêu chí hoàn thành: không còn `RiskDoughnut` trên các trang mục 3 (`grep` không còn import ngoài file gốc)
- Kiểm thử: Playwright `stackbar_filters_table`
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E5.02] B2 – Đường % Nguy cơ cao là chính
- Đáp ứng: B2; mẫu "qua các tuần"
- Loại: GD
- Phụ thuộc: E4.04, E3.02
- File sẽ sửa / tạo: `charts/RiskTrendChart.jsx`, `components/RiskOverviewPanel.jsx`
- Hiện trạng: 3 đường (đỏ, vàng nét đứt, xanh chấm)
- Cách làm: bỏ đường xanh; đường đỏ đậm có nhãn số ở đỉnh; đường vàng mờ (độ mờ 40%); chế độ "Bảng" giữ đủ 3 cột (`trendTableColumns`).
  Kết luận `trendPeak`
- Dữ liệu dùng và độ mạnh: rủi ro
- Tiêu chí hoàn thành: kết luận toàn khoa đúng chuỗi ở D2 ca 10 (theo quyết định B-2)
- Kiểm thử: vitest; Playwright đọc kết luận
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E5.03] B3 – Hai biểu đồ nhỏ thay biểu đồ 2 trục
- Đáp ứng: B3; 3.4 khối 2
- Loại: GD
- Phụ thuộc: E3.01
- File sẽ sửa / tạo: `charts/TrafficSmallMultiples.jsx` (mới), `pages/admin/AdminTraffic.jsx`; `TrafficDualAxisChart.jsx` giữ `trafficTableColumns`, `PeakLegend`
- Hiện trạng: `TrafficDualAxisChart` 2 trục
- Cách làm: hai `Line` chồng dọc, cùng nhãn trục thời gian, trục Y riêng bắt đầu từ 0; vùng tô giờ cao điểm ở cả hai; tiêu đề
  phụ "Lượt hoạt động mỗi giờ", "Người online trung bình mỗi giờ (ước tính)"
- Dữ liệu dùng và độ mạnh: lưu lượng
- Tiêu chí hoàn thành: 2 canvas, có `aria-label` riêng
- Kiểm thử: Playwright F3
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E5.04] B4 – Sĩ số, lớp nhỏ, lựa chọn ẩn / cách xếp
- Đáp ứng: B4; 3.1 khối 3, 3.2 khối 2; mẫu "So sánh bộ môn / môn"
- Loại: GD
- Phụ thuộc: E3.02
- File sẽ sửa / tạo: `charts/ComparisonCharts.jsx` (`RiskShareBars`, `axisLabel`), `pages/admin/AdminFaculty.jsx`, `AdminOverview.jsx`
- Hiện trạng: `RiskShareBars` xếp theo `red_rate`, chỉ 10 môn đầu khi nhiều môn; nhãn không có sĩ số. `CourseEnrollment.enrolled` đã có trong API
- Cách làm: nhãn "{tên} – {n} SV"; lớp `n < 20` thêm "◇" và chú thích "◇ lớp dưới 20 SV: tỷ lệ dễ dao động"; hai công tắc
  "Ẩn lớp dưới 20 SV", "Xếp theo: tỷ lệ / số em". Khối 2 trang Bộ môn tách khỏi khối so sánh chung. Kết luận `compareGroups`
- Dữ liệu dùng và độ mạnh: rủi ro
- Tiêu chí hoàn thành: 4 môn có "◇"; bật "Ẩn lớp dưới 20 SV" còn 34 môn
- Kiểm thử: vitest `compareGroups`; Playwright `small_class_toggle`
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 4 giờ
- Rủi ro và cách lùi lại: –

### [E5.05] B5 + R1 – "Các em bị cảnh báo vì lý do gì?"
- Đáp ứng: B5, R1; 3.6 khối 2; mẫu "Lý do bị cảnh báo"
- Loại: API + GD
- Phụ thuộc: E3.02, E5.01
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`risk_summary` thêm `reason_combos`), `schemas/teacher.py`,
  `frontend/src/charts/ReasonCombosChart.jsx` (mới), `pages/teacher/TeacherRisk.jsx`, `pages/admin/AdminCourse.jsx`
- Hiện trạng: `RiskDoughnut` + khối đếm theo tiêu chí (`by_criterion`, `by_criterion_red`)
- Cách làm:
  - SQL thêm vào `risk_summary`:
    ```sql
    SELECT score_attendance AS a, score_inactivity AS i, score_assignment AS s, risk_level, COUNT(*) AS n
    FROM analytics.fact_student_risk_summary
    WHERE course_id = :course_id AND snapshot_date = :snapshot_date AND {tf}
      AND risk_level IN ('RED', 'YELLOW')
    GROUP BY 1, 2, 3, 4
    ```
  - Nhãn lời: C1 > 0 "vắng học"; C2 = 2 "không vào môn"; C2 = 1 "ít vào môn"; C3 > 0 "thiếu bài". Tổ hợp một lý do: "Chỉ vì …".
  - Biểu đồ cột ngang, mỗi hàng một tổ hợp, cột chồng đỏ / vàng có nhãn số, xếp nhiều → ít; nhấn hàng → lọc bảng theo tổ hợp
    (thêm tham số `combo` cho `/students`, lọc bằng 3 điều kiện điểm).
  - Bỏ `RiskDoughnut` và khối đếm theo tiêu chí trên trang (R1).
- Dữ liệu dùng và độ mạnh: rủi ro
- Tiêu chí hoàn thành: tổng các hàng = số em đỏ + vàng của môn; kết luận đúng mẫu
- Kiểm thử: pytest `test_reason_combos_sum`; vitest D2 ca 9; Playwright `reason_combo_filters_table`
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### [E5.06] B6 – Nhóm hoạt động của một em
- Đáp ứng: B6; 3.7 khối 4; mẫu "Hoạt động của một em"
- Loại: API + GD
- Phụ thuộc: quyết định B-15
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`compare`), `schemas/teacher.py` (`CompareOut.activity_group`), `components/StudentDetailModal.jsx`
- Hiện trạng: `compare` trả trung bình lớp, không có vị trí
- Cách làm:
  ```sql
  WITH cls AS (SELECT user_id, access_count_14d,
                      CUME_DIST() OVER (ORDER BY access_count_14d) FILTER (WHERE access_count_14d > 0) ...)
  ```
  (cài đặt: tính `zero_count`, `n`; với em > 0 lượt, `cume_dist` trên tập > 0: ≤ 0,25 → "ít", ≥ 0,75 → "nhiều", còn lại "giữa").
  Trả `activity_group = {group: "zero"|"low"|"mid"|"high", zero_count, n}`
- Dữ liệu dùng và độ mạnh: nhật ký (trung bình) → nói theo nhóm, không nói thứ hạng
- Tiêu chí hoàn thành: SV 38001 (0 lượt) hiện câu "Không có hoạt động nào trong 14 ngày qua (cùng {k}/{n} em)."
- Kiểm thử: pytest `test_compare_activity_group`; vitest D2 ca 22
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E5.07] B7 – Thanh ngưỡng 3 vùng
- Đáp ứng: B7; 3.7 khối 2; mẫu "Ngưỡng của một em"
- Loại: GD
- Phụ thuộc: E3.02, E3.07
- File sẽ sửa / tạo: `components/ThresholdBars.jsx` (mới), `components/StudentDetailModal.jsx`; `ScoreBreakdown.jsx` chuyển thành chế độ "Bảng"
- Hiện trạng: `ScoreBreakdown` là bảng số
- Cách làm: mỗi tiêu chí một thanh: C1 trục % vắng 0–100, vùng 0–15 / 15–30 / 30–100 theo `rule.thresholds`; C2 trục số ngày
  chưa vào môn 0–30+, vùng 0–7 / 8–14 / > 14, ghi thêm "lượt 14 ngày: x (trung vị lớp y)"; C3 trục % thiếu bài 0–100, vùng
  0–20 / 20–60 / 60–100. Vạch đánh dấu vị trí em; tiêu chí không áp dụng hiện chữ lý do (từ `criteria`)
- Dữ liệu dùng và độ mạnh: theo từng tiêu chí
- Tiêu chí hoàn thành: em 37889 hiện vạch C1 ở 50% trong vùng đỏ
- Kiểm thử: vitest `thresholdZones`; Playwright F3
- Kiểm tra không vi phạm ràng buộc: ngưỡng đọc từ luật, không sửa
- Ước lượng: 5 giờ
- Rủi ro và cách lùi lại: –

### [E5.08] B8 + R9 – Đường trung bình lớp, gộp khối hoạt động
- Đáp ứng: B8, R9; 3.7 khối 4
- Loại: API + GD
- Phụ thuộc: E5.06
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (thêm `class_weekly`), `schemas/teacher.py` (`StudentDetailOut.class_weekly`), `charts/StudentCharts.jsx`, `components/StudentDetailModal.jsx`
- Hiện trạng: `WeeklyActivityChart` chỉ có đường của em; `StudentCompareChart` là khối riêng
- Cách làm:
  ```sql
  SELECT (w->>'week')::int AS week,
         ROUND(AVG((w->>'views')::int + (w->>'actions')::int), 1) AS avg_total
  FROM analytics.fact_student_risk_summary f, jsonb_array_elements(f.weekly_activity) w
  WHERE f.course_id = :c AND f.snapshot_date = :d AND NOT (w->>'no_log')::boolean
  GROUP BY 1 ORDER BY 1
  ```
  Đường nét đứt "Trung bình lớp"; gộp `StudentCompareChart` vào chế độ "Bảng" của khối; tiêu đề "Em có học đều và so với lớp thế nào?"
- Dữ liệu dùng và độ mạnh: nhật ký
- Tiêu chí hoàn thành: cửa sổ còn 5 khối
- Kiểm thử: pytest `test_student_detail_class_weekly`; Playwright F3 (5 khối)
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 5 giờ
- Rủi ro và cách lùi lại: –

### [E5.09] B9 – "% SV hoạt động trong 14 ngày qua"
- Đáp ứng: B9; 3.1 khối 1, 3; 3.2 khối 3; B-18
- Loại: API + GD
- Phụ thuộc: quyết định B-18
- File sẽ sửa / tạo: `backend/app/repositories/admin.py` (`overview_kpis`, `_group_agg`/`compare_faculties`, `faculty_courses`,
  `faculty_summary`), `schemas/admin.py` (`active_14d`, `active_14d_rate`), `repositories/reports.py` (`ENROLLMENT_COLUMNS`),
  `common/metrics_catalog.py` (chỉ số `active_14d_rate`), `components/MetricInfo.jsx`, `AdminOverview.jsx`, `AdminFaculty.jsx`
- Hiện trạng: `total_active_students` (có hoạt động từ đầu môn) – trung vị theo môn 99,1%
- Cách làm: dùng snapshot rủi ro mới nhất của từng môn (`latest_risk_snapshots_cte` đã có) và
  `COUNT(*) FILTER (WHERE access_count_14d > 0)`; tỷ lệ = / số lượt ghi danh. Thẻ KPI "SV hoạt động 14 ngày qua"; so sánh bộ
  môn / môn dùng chỉ số mới. Báo cáo: thêm cột (theo B-18). "Nguồn & cách tính": cho biết gì / tính thế nào / vì sao / từ bảng nào (`mdl_logstore_standard_log`)
- Dữ liệu dùng và độ mạnh: nhật ký (trung bình)
- Tiêu chí hoàn thành: trung vị theo môn 81,2% (khớp Phụ lục 1)
- Kiểm thử: pytest `test_active_14d_rate_matches_fact`
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### Giai đoạn 6 – Biểu đồ mới đã có dữ liệu (M5 → M2 → M1 → M3)

### [E6.01] M5 + R7 – Dòng thời gian bài tập
- Đáp ứng: M5, R7; 3.7 khối 3; mẫu "Bài tập của một em"
- Loại: GD
- Phụ thuộc: E3.02, E3.07
- File sẽ sửa / tạo: `charts/AssignmentTimeline.jsx` (mới), `components/StudentDetailModal.jsx`
- Hiện trạng: danh sách chip có tooltip hạn / lúc nộp. Dữ liệu `assignment_detail`: `assign_id, name, kind (assign|quiz),
  duedate, status (submitted|missing|not_due), submitted_at, late`. Tối đa 22 bài / môn
- Cách làm: mỗi bài một hàng xếp theo hạn; trục thời gian từ ngày bắt đầu môn tới mốc; "◆" tại hạn, "●" tại lúc nộp (màu theo
  `ASSIGNMENT_STATUS`), bài thiếu ghi "Chưa nộp", chưa tới hạn ghi "Chưa tới hạn". Điện thoại: danh sách "Tên – hạn – nộp lúc /
  Chưa nộp". Nhãn nguồn hạn bổ sung ở E7.06
- Dữ liệu dùng và độ mạnh: bài tập (mạnh)
- Tiêu chí hoàn thành: em 21623 hiện 13 hàng, kết luận "Đã nộp 13/13 bài đã tới hạn, …"
- Kiểm thử: vitest `timelineRows`; Playwright F3 ở 390 px
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### [E6.02] M2 – Bảng SV × bài tập
- Đáp ứng: M2; 3.8 khối 2; mẫu "SV × bài tập"
- Loại: API + GD
- Phụ thuộc: E3.09, E3.02
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`assignment_matrix`), `routers/teacher.py`
  (`GET /teacher/courses/{course_id}/assignment-matrix?levels=RED,YELLOW|all`), `routers/admin.py` (bản chỉ xem), `schemas/teacher.py`,
  `pages/teacher/TeacherProgress.jsx`
- Hiện trạng: dữ liệu có trong `assignment_detail` của snapshot mới nhất
- Cách làm:
  ```sql
  SELECT f.user_id, f.student_name, f.risk_level, x->>'assign_id' AS assign_id, x->>'name' AS name, x->>'kind' AS kind,
         x->>'duedate' AS duedate, x->>'status' AS status, (x->>'late')::boolean AS late
  FROM analytics.fact_student_risk_summary f, jsonb_array_elements(f.assignment_detail) x
  WHERE f.course_id = :c AND f.snapshot_date = :d AND {tf}
  ```
  Trả `columns` (bài, xếp theo hạn, kèm `missing`/`due_total`), `rows` (em, mức, ô). Ô: ✓ / ! / ✗ / –. Mặc định mức đỏ + vàng
- Dữ liệu dùng và độ mạnh: bài tập (mạnh)
- Tiêu chí hoàn thành: môn 13566: 13 cột bài đã tới hạn (+ cột chưa tới hạn); cuối cột "thiếu x/y"
- Kiểm thử: pytest `test_assignment_matrix_counts` (tổng ô `missing` = tổng `missing_assignments_count` của môn); Playwright 1366 / 390 px
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 8 giờ
- Rủi ro và cách lùi lại: –

### [E6.03] M1 + R6 – Bảng màu SV × tuần
- Đáp ứng: M1, R6; 3.8 khối 3; mẫu "SV × tuần"
- Loại: API + GD
- Phụ thuộc: E3.09, quyết định Phần H câu 3, B-16
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`activity_matrix`), `routers/teacher.py`
  (`GET /teacher/courses/{course_id}/activity-matrix`), `routers/admin.py`, `pages/teacher/TeacherProgress.jsx`
- Hiện trạng: `weekly_activity` (tối đa 15 tuần): `week, views, actions, sessions, present, attended, no_log`; biểu đồ "Sinh viên hoạt động"
- Cách làm: mỗi ô = `views + actions`, tô theo `ACTIVITY_BINS`. Ô `no_log` xám; thêm cờ `partial_log` cho tuần chứa ngày đầu
  nhật ký (13/09) khi môn bắt đầu trước đó (21 môn) – tô xám nhạt, chú thích "nhật ký chưa đủ tuần". Dòng cuối: số em có
  hoạt động mỗi tuần. Bỏ biểu đồ "Sinh viên hoạt động" (R6)
- Dữ liệu dùng và độ mạnh: nhật ký (trung bình)
- Tiêu chí hoàn thành: phân bố ô theo mức khớp Phụ lục 1 (0: 9.007; 1–5: 2.254; 6–20: 2.967; 21–50: 3.751; > 50: 1.873) khi tính cho cả 38 môn
- Kiểm thử: pytest `test_activity_matrix_bins`; Playwright 1366 / 390 px
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 8 giờ
- Rủi ro và cách lùi lại: –

### [E6.04] M3 – Biểu đồ 4 ô
- Đáp ứng: M3; 3.6 khối 3 (thẻ chuyển)
- Loại: API + GD
- Phụ thuộc: E3.10
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`quadrant`), `routers/teacher.py`
  (`GET /teacher/courses/{course_id}/quadrant`), `routers/admin.py`, `charts/QuadrantChart.jsx` (mới), `pages/teacher/TeacherRisk.jsx`
- Hiện trạng: dữ liệu `access_count_14d`, `submitted_assignments`, `total_assignments` có sẵn
- Cách làm: trục ngang: lượt 14 ngày (thang căn bậc hai để giãn phần gần 0, ghi rõ trên trục); trục dọc % bài đã nộp. Đường
  chia ngang tại `max(0,5 × trung vị lớp, 1)`; dọc tại 80%. 4 ô có tên chữ ở góc. Em `total_assignments = 0` không vẽ, ghi
  "{N} em chưa có bài tới hạn, không hiển thị". Chấm màu theo mức + hình dạng khác nhau (tròn / tam giác / vuông) để không chỉ
  dựa vào màu. Nhấn chấm → cửa sổ chi tiết. Điện thoại: bảng 4 dòng (tên ô, số em, danh sách em)
- Dữ liệu dùng và độ mạnh: bài tập (mạnh) + nhật ký (trung bình)
- Tiêu chí hoàn thành: môn có trung vị 0 vẫn có đường chia tại 1 lượt
- Kiểm thử: pytest `test_quadrant_threshold_min_1`; vitest `quadrantOf`; Playwright F3
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 7 giờ
- Rủi ro và cách lùi lại: –

### Giai đoạn 7 – Biểu đồ mới cần ETL (M4, M6)

**Điểm dừng trước khi chạy job trên CSDL thật.**

### [E7.01] Migration V018 – bảng mới cho nội dung môn
- Đáp ứng: M4, M6, B-5, B-11
- Loại: ETL-mới
- Phụ thuộc: quyết định B-10, B-17
- File sẽ sửa / tạo: `database/migrations/analytics/V018__course_content_usage.sql`
- Hiện trạng: 17 migration analytics
- Cách làm: tạo 3 bảng trong schema `analytics` (không sửa bảng cũ):
  - `fact_course_module_access(stat_date date, course_id int, cmid int, module text, name text NULL, section_no int,
    section_name text, position int, added_at timestamp, enrolled int, students_opened int, etl_run_id bigint,
    PRIMARY KEY (course_id, stat_date, cmid))`, chỉ mục `(stat_date, course_id)`.
  - `fact_course_usage(stat_date date, course_id int, assignments int, quizzes int, resources int, urls int, forums int,
    other_modules int, last_module_added timestamp, teacher_active_days int, attendance_items int, attendance_graded int,
    etl_run_id bigint, PRIMARY KEY (course_id, stat_date))`.
  - `dim_assignment(assign_id int PRIMARY KEY, course_id int, kind text, name text, duedate_general bigint, cutoffdate bigint,
    gradingduedate bigint, due_source text CHECK (due_source IN ('duedate','cutoffdate','gradingduedate','timeclose','none')),
    teamsubmission boolean, etl_run_id bigint)` (quiz dùng `assign_id` âm như `assignments.sql`).
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: `python -m database.migrate up` trên `*_test` tạo đủ 3 bảng
- Kiểm thử: `tests/database/test_analytics_schema.py` thêm ca cho 3 bảng (khóa, CHECK)
- Kiểm tra không vi phạm ràng buộc: chỉ tạo bảng mới trong `lms_analytics_real`
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: `DROP TABLE` 3 bảng (ghi kèm trong file `V018` dạng chú thích)

### [E7.02] Job `course_content`
- Đáp ứng: M4, M6, B-5, B-11
- Loại: ETL-mới
- Phụ thuộc: E7.01
- File sẽ sửa / tạo: `etl/extract/sql/module_access.sql`, `course_usage.sql`, `assignment_dim.sql`; `etl/transform/course_content.py`;
  `etl/jobs/job_course_content.py`; `etl/scheduler.py` (chạy lúc 01:30 sau `nightly`); `scripts/lms.ps1` (lệnh `etl-content`)
- Hiện trạng: `section_access.sql` đã tính "đã mở" theo chương (cùng định nghĩa: có dòng nhật ký `contextlevel = 70` của SV ghi danh hợp lệ)
- Cách làm:
  - `module_access.sql`: như `section_access.sql` nhưng nhóm theo `cm.id`; tên: `mdl_assign.name`, `mdl_quiz.name`,
    `mdl_forum.name`, `mdl_attendance.name` theo `mdl_modules.name`; `resource`, `url`, `folder`, `page` … **không có bảng tên**
    → `name = NULL` (B-10); `position` = thứ tự trong `mdl_course_sections.sequence`.
  - `course_usage.sql`: đếm `course_modules` theo loại (`visible = 1`, `deletioninprogress = 0`, `added <= :as_of`);
    `MAX(added)`; `teacher_active_days` = số ngày khác nhau có nhật ký của người có vai trò `editingteacher`/`teacher` trong môn
    từ ngày đầu nhật ký; `attendance_items` = số `grade_items` `itemmodule = 'attendance'`; `attendance_graded` = số điểm khác NULL.
  - `assignment_dim.sql`: từ `mdl_assign` (nguồn hạn theo thứ tự `duedate` → `cutoffdate` → `gradingduedate`) và `mdl_quiz` (`timeclose`).
  - Đọc qua `moodle_engine()` (chỉ đọc, REPEATABLE READ), ghi bằng `upsert` (`etl/load/upsert.py`), ghi `etl_run_log` qua `run_job`.
  - Lệnh: `python -m etl.jobs.job_course_content [--as-of …]` – mặc định tính cho ngày của `LMS_AS_OF`. **Không** gọi
    `student_risk`, `course_progress`, `backfill`.
- Dữ liệu dùng và độ mạnh: nhật ký, cấu trúc môn
- Tiêu chí hoàn thành: trên `*_test`: `fact_course_usage` 38 dòng; ~~2~~ 3 môn có `assignments + quizzes = 0` (B-25); `attendance_items` tổng
  25 ở 22 môn; `fact_course_module_access` có dòng cho 440 `resource` với `name` NULL
- Kiểm thử: pytest `tests/etl/test_course_content.py` (transform với dữ liệu nhỏ; job chạy trên `*_test`)
- Kiểm tra không vi phạm ràng buộc: chỉ `SELECT` trên `mdl_*`; chỉ ghi 3 bảng mới; không đụng rủi ro / tiến độ / luật
- Ước lượng: 8 giờ
- Rủi ro và cách lùi lại: `TRUNCATE` 3 bảng mới

### [E7.03] Chạy job trên CSDL thật và kiểm bất biến
- Đáp ứng: M4, M6; ràng buộc 1, 2
- Loại: ETL-mới
- Phụ thuộc: E7.02, duyệt của người dùng
- File sẽ sửa / tạo: `var/bat_bien/gd7_so.txt`
- Hiện trạng: –
- Cách làm: `tools.kiem_tra_bat_bien so --moc gd0` (trước) → `python -m database.migrate up` → `python -m etl.jobs.job_course_content`
  → `tools.kiem_tra_bat_bien so --moc gd0` (sau). Thời gian chạy: đo và ghi (truy vấn chính quét 241.408 dòng nhật ký
  `contextlevel = 70` của 38 môn; ước tính dưới vài phút, **chưa đo**)
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: bất biến đạt; 751 / 721 / 777 giữ nguyên
- Kiểm thử: E1.01
- Kiểm tra không vi phạm ràng buộc: như E7.02
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: như E7.01, E7.02

### [E7.04] M4 – "Theo tài nguyên"
- Đáp ứng: M4; 3.8 khối 4; mẫu "Tài nguyên ít mở"
- Loại: API + GD
- Phụ thuộc: E7.03, quyết định B-10
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`module_access`), `routers/teacher.py`
  (`GET /teacher/courses/{course_id}/module-access`), `pages/teacher/TeacherProgress.jsx`
- Hiện trạng: khối theo chương (`section_progress.access_rate`)
- Cách làm: thẻ chuyển "Theo chương | Theo tài nguyên"; cột ngang "% SV đã mở" xếp từ thấp lên; nhãn = `name` hoặc theo phương án
  B-10; ghi chú "tính từ 13/09/2026"; kết luận `lowOpened`
- Dữ liệu dùng và độ mạnh: nhật ký (trung bình)
- Tiêu chí hoàn thành: tổng số mục = số dòng `fact_course_module_access` của môn
- Kiểm thử: pytest `test_module_access_endpoint`; Playwright F3
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 5 giờ
- Rủi ro và cách lùi lại: –

### [E7.05] M6 – Mức độ dùng Moodle ở trang Danh mục
- Đáp ứng: M6; 3.5 Danh mục
- Loại: API + GD
- Phụ thuộc: E7.03
- File sẽ sửa / tạo: `backend/app/repositories/system.py` (`course_catalog`), `schemas/system.py`, `pages/admin/AdminCatalog.jsx`
- Hiện trạng: bảng môn + giảng viên
- Cách làm: thêm cột (≤ 7 mặc định): Môn · Giảng viên · Bài tập · Bài kiểm tra · Tài nguyên · Ngày thêm hoạt động gần nhất ·
  Ngày GV vào môn (từ 13/09); cột phụ: liên kết, diễn đàn. Ô thấp tô nhạt kèm số. Kết luận "2/38 môn không có bài tập hay bài
  kiểm tra nào trên Moodle." Ghi chú giới hạn (ngày thêm, không có ngày sửa; nhật ký từ 13/09)
- Dữ liệu dùng và độ mạnh: cấu trúc môn (mạnh), nhật ký GV (trung bình)
- Tiêu chí hoàn thành: kết luận đúng số
- Kiểm thử: pytest `test_catalog_usage_columns`
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 5 giờ
- Rủi ro và cách lùi lại: –

### [E7.06] M5 – Nhãn nguồn hạn
- Đáp ứng: M5 (phần nguồn hạn); B-11
- Loại: API + GD
- Phụ thuộc: E7.03, E6.01
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`student_detail` nối `dim_assignment`), `charts/AssignmentTimeline.jsx`
- Hiện trạng: –
- Cách làm: bài có `due_source = 'cutoffdate'` ghi "(hạn khóa nộp)", `'gradingduedate'` ghi "(hạn chấm bài)"
- Dữ liệu dùng và độ mạnh: bài tập
- Tiêu chí hoàn thành: bài không đặt hạn hiện đúng nhãn
- Kiểm thử: pytest `test_detail_due_source`
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E7.07] H9 – Tách lý do "có mục chưa có điểm" / "không có mục"
- Đáp ứng: H9, H5; B-5 (nếu chọn phương án b)
- Loại: API + GD
- Phụ thuộc: E7.03
- File sẽ sửa / tạo: `backend/app/repositories/teacher.py` (`risk_summary` nối `fact_course_usage`), `components/CoverageBadge.jsx`
- Hiện trạng: E3.04 chỉ phân biệt "dưới 3 buổi" và "không có"
- Cách làm: `attendance_items > 0 AND attendance_graded = 0` → "Có mục điểm danh nhưng chưa có điểm"; `attendance_items = 0` → "Môn không dùng điểm danh trên Moodle"
- Dữ liệu dùng và độ mạnh: chuyên cần
- Tiêu chí hoàn thành: 8 / 16 môn tách đúng
- Kiểm thử: pytest `test_criteria_reason_items`
- Kiểm tra không vi phạm ràng buộc: chỉ đọc
- Ước lượng: 1,5 giờ
- Rủi ro và cách lùi lại: –

### Giai đoạn 8 – Đo "sau" và tài liệu cho báo cáo

### [E8.01] Đếm thao tác "web sau"
- Đáp ứng: 6.2
- Loại: BC
- Phụ thuộc: giai đoạn 7 xong
- File sẽ sửa / tạo: `docs/do_luong/ket_qua_dem.csv`
- Hiện trạng: –
- Cách làm: đúng quy trình E2.01
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: đủ 3 cột Moodle / Web trước / Web sau
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: chỉ xem
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E8.02] Ảnh sau và ghép trước / sau
- Đáp ứng: 6.4
- Loại: BC
- Phụ thuộc: E2.04
- File sẽ sửa / tạo: `var/anh_de_xuat/sau/`, `var/anh_de_xuat/ghep/`; script ghép `frontend/e2e/ghep_anh.mjs`
- Hiện trạng: –
- Cách làm: chạy lại `de_xuat_shots.mjs` → `sau/`; ghép từng cặp cạnh nhau (Playwright mở trang HTML tạm chứa 2 ảnh rồi chụp);
  che tên theo quyết định B-13
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: 22 cặp
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

### [E8.03] Bảng lý do từng khối
- Đáp ứng: 6.3, 3.12, mục 5 (điểm mạnh)
- Loại: BC
- Phụ thuộc: giai đoạn 7 xong
- File sẽ sửa / tạo: `docs/BANG_LY_DO_TUNG_KHOI.md`
- Hiện trạng: –
- Cách làm: mỗi khối ở mục 3 một dòng: câu hỏi, dữ liệu, độ mạnh (mục 1), vì sao chọn kiểu biểu đồ, nguyên lý (Cleveland &
  McGill; Few; Munzner), bài báo căn cứ (mục 3.12). Thêm mục "Kết quả kiểm tra code" lấy từ mục 5 + kết quả E1.02
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: đủ mọi khối ở F3
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### [E8.04] Heuristic "sau"
- Đáp ứng: 6.5
- Loại: BC
- Phụ thuộc: E2.06, E8.02
- File sẽ sửa / tạo: `docs/do_luong/HEURISTIC_TRUOC_SAU.md`
- Hiện trạng: có cột "trước"
- Cách làm: chấm lại, ghi chênh lệch và bằng chứng
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: bảng đủ hai cột
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 2 giờ
- Rủi ro và cách lùi lại: –

### [E8.05] Danh sách trích dẫn cần đối chiếu
- Đáp ứng: tài liệu tham khảo
- Loại: BC
- Phụ thuộc: –
- File sẽ sửa / tạo: mục "Tài liệu tham khảo" trong `docs/BANG_LY_DO_TUNG_KHOI.md`
- Hiện trạng: đề xuất ghi 4 tài liệu cần đối chiếu (Cleveland & McGill, Few, Forsell & Johansson, Munzner) + năm, nơi xuất bản LAD-S
- Cách làm: liệt kê, ghi trang / phần cần kiểm
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: danh sách đủ 5 mục
- Kiểm thử: –
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 1 giờ
- Rủi ro và cách lùi lại: –

### [E8.06] Cập nhật tài liệu, Trợ giúp, "Nguồn & cách tính"
- Đáp ứng: 2.1 (nhãn), B9, H4, Phần B (B-1, B-2, B-3, B-8)
- Loại: BC (kèm GD)
- Phụ thuộc: giai đoạn 7 xong
- File sẽ sửa / tạo: `docs/TONG_HOP_WEB.md`, `README.md` phần 4, `frontend/src/pages/HelpPage.jsx`, `common/metrics_catalog.py`,
  `docs/DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md` (sửa số theo Phần B, ghi vào phụ lục của chính file đó)
- Hiện trạng: mô tả giao diện cũ
- Cách làm: theo tiêu đề, khối và chỉ số mới
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: không còn mô tả khối đã bỏ (biểu đồ tròn, thẻ online, "Tỷ lệ tương tác" ở web)
- Kiểm thử: Playwright trang Trợ giúp
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 6 giờ
- Rủi ro và cách lùi lại: –

### [E8.07] Nghiệm thu cuối
- Đáp ứng: Phần F5
- Loại: KT
- Phụ thuộc: tất cả
- File sẽ sửa / tạo: `docs/NGHIEM_THU_DE_XUAT.md`
- Hiện trạng: –
- Cách làm: chạy F1–F4, điền bảng F5
- Dữ liệu dùng và độ mạnh: –
- Tiêu chí hoàn thành: mọi dòng "Đạt" hoặc có lý do
- Kiểm thử: pytest, vitest, Playwright toàn bộ
- Kiểm tra không vi phạm ràng buộc: –
- Ước lượng: 3 giờ
- Rủi ro và cách lùi lại: –

---

## Phần F. Kiểm tra hồi quy và nghiệm thu

### F1. Bất biến (chạy cuối mỗi giai đoạn: `python -m tools.kiem_tra_bat_bien so --moc gd0`)

| Kiểm tra | Kỳ vọng |
|---|---|
| Số lượt theo mức ngày 12/11 | 751 / 721 / 777 |
| Mức, điểm, điểm tiêu chí, `rule_set_id` của 125.162 dòng rủi ro (61 ngày) | trùng 100% mốc |
| `red/yellow/green_count` của 2.062 dòng tiến độ | trùng 100% |
| `risk_rule_set` | trùng 100% (1 dòng GLOBAL v1) |
| 37 bảng `mdl_*` | số dòng và checksum trùng 100% |
| `.env` | `LMS_AS_OF=2026-11-12T15:00:00+07:00`, không có `MESSAGING_ALLOW_LIVE=true` |

### F2. So JSON API với mốc gd2 (`python -m tools.chup_api --so gd2`)

Chỉ chấp nhận khác ở: trường **mới** (`criteria`, `reason_combos`, `activity_group`, `class_weekly`, `active_14d`,
`active_14d_rate`, `data_from`, các endpoint mới); `hidden_before` và chuỗi `series` của risk-trend (H4); thứ tự `items` của
`/students` khi `sort=visible`; các trường lưu lượng nếu chụp mốc trước E1.05. Mọi khác biệt khác là lỗi.

### F3. Playwright từng màn hình (`frontend/e2e/tests/blocks.spec.js`, chạy ở 1366 px và 390 px)

| Màn hình | Số khối | Thứ tự tiêu đề câu hỏi |
|---|---:|---|
| Tổng quan | 3 (+ liên kết) | Khoa có bao nhiêu sinh viên cần giúp? → Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần? → Bộ môn nào cần chú ý? |
| Bộ môn | 5 | Bộ môn có bao nhiêu sinh viên cần giúp? → Môn nào nhiều sinh viên Nguy cơ cao nhất? → Môn nào sinh viên ít hoạt động, ít nộp bài? → Tỷ lệ Nguy cơ cao của bộ môn thay đổi thế nào qua các tuần? → Danh sách môn |
| Môn học (quản trị) và Cảnh báo | 4 | Lớp có bao nhiêu em cần giúp? → Các em bị cảnh báo vì lý do gì? → Em nào cần liên hệ trước? → Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần? |
| Lưu lượng | 4 | Đông nhất và vắng nhất vào lúc nào? → Hệ thống bận theo giờ ra sao? → Nên bảo trì vào giờ nào? → 10 giờ đông người nhất là khi nào? |
| Chi tiết sinh viên | 5 | (đầu) → Em đang ở đâu so với ngưỡng cảnh báo? → Em có nộp bài đúng hạn không? → Em có học đều và so với lớp thế nào? → Đã làm gì với em này? |
| Tiến độ lớp | 5 | Lớp đang học thế nào? → Bài nào cả lớp đang bỏ, em nào hay thiếu? → Em nào không hoạt động từ tuần nào? → Nội dung nào sinh viên bỏ qua? → Tỷ lệ nộp bài thay đổi thế nào? |
| Báo cáo, Danh mục, Thiết lập cảnh báo, Can thiệp, 4 màn hình Hệ thống | theo trang | có câu hỏi chính; bảng ≤ 7 cột mặc định |

Mỗi màn hình kiểm thêm: có dòng kết luận ở mọi khối biểu đồ; có dòng phạm vi dữ liệu; ở 390 px không cuộn ngang trang
(`horizontalOverflow` trong `helpers.js`); điều hướng Tab tới được mọi nút lọc, đoạn thanh 3 màu, hàng bảng; axe-core không có
vi phạm "serious"/"critical" (`a11y.spec.js` mở rộng cho trang mới); biểu đồ canvas có `role="img"` + `aria-label`.

### F4. Mô phỏng mù màu (`frontend/e2e/colorblind_probe.mjs`)

Chụp M1, M2, thanh 3 màu, M3 với `deuteranopia` và `protanopia`. Đạt khi: mọi trạng thái vẫn phân biệt được nhờ chữ hoặc ký hiệu
(kiểm tra DOM: ô M2 có ký tự ✓ ! ✗ –; đoạn thanh 3 màu có chữ; chấm M3 có hình dạng khác nhau); thang M1 tăng đều độ đậm (so độ
sáng trung bình 5 mẫu màu sau mô phỏng: đơn điệu giảm).

### F5. Bảng nghiệm thu cuối (điền ở E8.07)

| Mã | Tiêu chí | Cách kiểm | Đạt / Chưa |
|---|---|---|---|
| H1 | Không còn thẻ online; không tự làm mới khi đồng hồ cố định | Playwright `no_refetch_when_frozen` | |
| H2 | Không còn chữ "hôm nay" khi đồng hồ cố định | Playwright tìm chữ | |
| H3 | Không có mốc 90 ngày; có "Cả giai đoạn" | F3 | |
| H4 | Chuỗi tuần bắt đầu 27/09; tiêu đề và chú thích mới | pytest + F3 | |
| H5 | Môn không chuyên cần không có cột Vắng | Playwright | |
| H6 | Thanh cấp Khoa > Bộ môn > Môn học > Sinh viên | Playwright | |
| H7 | ≤ 7 cột, ẩn cột điểm, dòng "Xếp theo" | Playwright + pytest | |
| H8 | 285 em đỏ chỉ C2 có "Đỏ vì: không vào môn" | vitest + API | |
| H9 | 8 / 27 / 3 môn hiện 3/3 / 2/3 / 1/3 | pytest | |
| H10 | Chú thích dưới kết luận khung bảo trì | F3 | |
| B1 | Không còn biểu đồ tròn | grep + F3 | |
| B2 | Đường đỏ chính, vàng mờ, không có xanh; kết luận đúng | vitest + F3 | |
| B3 | Hai biểu đồ nhỏ chung trục | F3 | |
| B4 | Sĩ số, "◇", 2 công tắc | Playwright | |
| B5 | Tổng hàng = đỏ + vàng; lọc bảng | pytest + Playwright | |
| B6 | Câu nhóm hoạt động, ca 0 lượt | pytest + vitest | |
| B7 | Thanh 3 vùng theo luật | vitest + F3 | |
| B8 | Đường trung bình lớp; cửa sổ 5 khối | pytest + F3 | |
| B9 | Trung vị theo môn 81,2% | pytest | |
| M1 | Phân bố ô khớp Phụ lục 1; ô xám tuần thiếu nhật ký | pytest + F3 + F4 | |
| M2 | Tổng ô thiếu = tổng thiếu của môn; ký hiệu trong ô | pytest + F4 | |
| M3 | Đường chia tối thiểu 1 lượt; ghi số em không hiển thị | pytest + vitest | |
| M4 | Tổng mục khớp bảng mới; nhãn theo B-10 | pytest + F3 | |
| M5 | Dòng thời gian; nhãn nguồn hạn | pytest + F3 | |
| M6 | Cột mức độ dùng; kết luận 2/38 | pytest | |
| R1–R9 | Khối đã bỏ / gộp không còn; số khối theo F3 | F3 | |
| 2.1–2.5 | Theo bảng C1 | F3, vitest | |
| 5 | Lượt hoạt động không gồm `userid = 0`, `cli` (± `restore`) | pytest + E1.05 | |
| 6.1–6.5 | Có file kết quả | kiểm file | |
| Ràng buộc | F1 đạt | E1.01 | |

---

## Phần G. Lịch và cách làm việc

### G1. Phụ thuộc

```mermaid
graph TD
  E101[E1.01 bất biến] --> E102[E1.02 đối chiếu] --> E103[E1.03 mục điểm danh]
  E101 --> E104[E1.04 sửa lưu lượng] --> E105[E1.05 chạy lại lưu lượng]
  E105 --> S1{{Điểm dừng 1}}
  E102 --> S1
  S1 --> GD2[E2.01–E2.06 đo trước] --> S2{{Điểm dừng 2}}
  S2 --> GD3[Giai đoạn 3: D1–D10, R2 R3 R4 R5 R8, E3.15, E3.16]
  GD3 --> GD4[Giai đoạn 4: H1–H10]
  GD4 --> GD5[Giai đoạn 5: B1–B9 + R1, R9]
  GD5 --> GD6[Giai đoạn 6: M5+R7 → M2 → M1+R6 → M3]
  GD6 --> S3{{Điểm dừng trước chạy job ETL}}
  S3 --> GD7[Giai đoạn 7: V018, course_content, M4, M6, nhãn M5, H9 chi tiết]
  GD7 --> GD8[Giai đoạn 8: đo sau, tài liệu, nghiệm thu]
```

Phụ thuộc chi tiết trong từng thẻ việc (trường "Phụ thuộc").

### G2. Commit và nhánh

- Mỗi giai đoạn một nhánh từ `main`: `de-xuat/gd1-doi-chieu`, `de-xuat/gd2-do-truoc`, `de-xuat/gd3-dung-chung`,
  `de-xuat/gd4-hien-thi`, `de-xuat/gd5-bieu-do`, `de-xuat/gd6-bieu-do-moi`, `de-xuat/gd7-etl`, `de-xuat/gd8-tai-lieu`.
- Mỗi việc một commit, thông điệp `E<mã> <mã đề xuất>: <mô tả>`, ví dụ `E4.07 H7: xếp bảng cảnh báo theo cột hiển thị`.
- Trước khi gộp nhánh: pytest (trên `*_test`), `npm test`, Playwright, `tools.kiem_tra_bat_bien so`.
- Không commit `.env`, CSV, `var/`, `backups/`, ảnh có tên sinh viên.

### G3. Điểm dừng xin duyệt

1. Cuối giai đoạn 1: kết quả đối chiếu, số lưu lượng trước / sau.
2. Cuối giai đoạn 2: số đo "trước", ảnh, mốc API.
3. Trước E7.03 (chạy migration và job mới trên CSDL thật).
4. Trước các việc phụ thuộc quyết định ở Phần B: B-2 (E5.02), B-5 (E4.09, E7.07), B-6 (E1.04), B-10 (E7.04), B-12 (E2.02),
   B-13 (E2.04), B-15 (E5.06), B-16 (E6.03), B-17 (E7.03), B-18 (E5.09), B-19 (E4.06).

### G4. Giờ công theo giai đoạn

| Giai đoạn | Giờ |
|---|---:|
| 1 | 20,5 |
| 2 | 19 |
| 3 | 58 |
| 4 | 24 |
| 5 | 40 |
| 6 | 29 |
| 7 | 26,5 |
| 8 | 23 |
| **Tổng** | **240** |

---

## Phần H. Câu hỏi cần người dùng trả lời

> **Đã chốt ngày 09/12/2026:** người dùng đồng ý **toàn bộ phương án đề xuất** ở cột phải cho cả 14 câu, đồng thời duyệt các
> quyết định tương ứng ở Phần B (B-2, B-5 chọn (b), B-6 loại cả `restore`, B-10 chọn (a), B-12 chọn (a) rồi (b), B-13, B-15,
> B-16, B-17, B-18, B-19). Câu 5: địa chỉ LMS cho liên kết chưa được cung cấp – để trống cấu hình `LMS_MOODLE_BASE_URL`, khi
> trống thì không hiện liên kết.

| # | Câu hỏi | Phương án đề xuất |
|---|---|---|
| 1 | Mẫu đối chiếu: môn 13734 (có chuyên cần) và 13566 (không chuyên cần, có bài nhóm); SV 38001, 37889, 37864, 21623, 25122 – đồng ý không? | Đồng ý mẫu này (đủ các ca: đỏ chỉ vì không vào môn, vàng có C1 = 2, xanh, bài nhóm, đỏ hai tiêu chí) |
| 2 | Mốc 27/09 áp cho những biểu đồ nào? | Áp cho đồ thị tỷ lệ Nguy cơ cao (mọi cấp) và đường tỷ lệ nộp bài (cùng dùng `log_warmup_end`). M1 không ẩn tuần mà tô xám tuần thiếu nhật ký |
| 3 | M1 tô theo số lượt (không cần ETL) hay số ngày vào môn (cần ETL)? | Số lượt |
| 4 | Loại thêm 669 sự kiện `origin = 'restore'` khỏi lượt hoạt động? (B-6) | Có loại: đây là thao tác khôi phục khóa học, không phải hoạt động học |
| 5 | M4: 440 tệp, 103 liên kết không có tên (B-10). Chọn: (a) hiện "loại + chương + vị trí", (b) bỏ M4, giữ "Theo chương", (c) xin thêm bảng `mdl_resource`, `mdl_url` (trái với quyết định "thiếu vĩnh viễn" ngày 16/11) | (a), kèm liên kết mở đúng mục trên LMS của trường (`/mod/<loại>/view.php?id=<cmid>`) nếu bạn cho địa chỉ LMS |
| 6 | Đếm thao tác trên Moodle khi không có máy Moodle (B-12): (a) nhờ một thầy cô dùng tài khoản giảng viên trên LMS trường đếm theo quy trình, (b) dựng Moodle 3.11 bằng Docker với dữ liệu mẫu và đếm (thao tác không phụ thuộc dữ liệu), (c) bỏ cột Moodle | (a) nếu được; không thì (b) |
| 7 | Ảnh chụp có tên sinh viên thật (B-13): lưu ở `var/` và che tên khi đưa vào báo cáo? | Có |
| 8 | Lý do huy hiệu cho 24 môn không chuyên cần (B-5): (a) ghi chung "Không có dữ liệu chuyên cần", (b) thêm ETL để tách "có mục chưa có điểm" / "không dùng điểm danh" | (b), vì job giai đoạn 7 đã đọc sẵn `grade_items` |
| 9 | Không chạy `backfill` toàn bộ; job mới chỉ tính ngày 12/11 (B-17) – đồng ý? | Đồng ý |
| 10 | B9 trong báo cáo Excel/PDF: thay cột "Tỷ lệ tương tác" hay thêm cột "% hoạt động 14 ngày"? (B-18) | Web: thay. Báo cáo: thêm cột, giữ cột cũ |
| 11 | Câu cho em 0 lượt trong 14 ngày (B-15): "Không có hoạt động nào trong 14 ngày qua (cùng {k}/{n} em)." – đồng ý? | Đồng ý |
| 12 | Câu mẫu xu hướng dùng nhãn tuần của biểu đồ: "Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%." thay cho "38% vào tuần 17/10" (B-2)? | Đồng ý |
| 13 | Tên cấp khi nhóm môn là "Cơ sở ngành" (B-19): giữ "Bộ môn / chuyên ngành"? | Giữ |
| 14 | M1: tô xám nhạt tuần có nhật ký không trọn tuần (21 môn bắt đầu trước 13/09) (B-16)? | Có |

---

## Tự kiểm tra trước khi nộp

1. **Phần C có phủ mọi mục không?** Có. Đủ H1–H10, B1–B9, M1–M6, R1–R9 (bảng C3); mọi khối 3.1–3.10 và 3.11, 3.12 (C2);
   mọi quy tắc 2.1–2.3, đủ 5 quy tắc dùng từ, 13 mẫu câu và 5 câu thay thế của 2.4, 6 con số của 2.5 (C1); mục 5 và 6.1–6.5,
   tài liệu tham khảo (C4). Mục còn thiếu: **không có**.
2. **Có việc nào ghi vào `moodle_src_real`, đổi luật / ngưỡng, đổi `LMS_AS_OF`, gửi tin thật không?** Không. Mọi đọc Moodle
   qua `moodle_engine()` chỉ đọc; ghi chỉ vào `fact_server_traffic_hourly`, `etl_online_snapshot` (E1.05) và 3 bảng mới (E7.03);
   `risk_rule_set` không đổi; script chụp ảnh mới không gửi tin (khác `report_shots.mjs`).
3. **Có con số nào không có truy vấn đứng sau không?** Số liệu đều từ Phụ lục 1, trừ: giờ công (ước lượng), và thời gian chạy
   job ở E7.03 (ghi rõ "chưa đo"). Các số sau E1.05 (tổng lượt 357.284 / 356.615) là phép trừ từ số đã truy vấn (358.903 −
   1.619 − 669).
4. **Trang nào vượt 5 khối, bảng nào vượt 7 cột mặc định không?** Không. Theo F3: tối đa 5 khối (Bộ môn, Chi tiết SV, Tiến độ);
   bảng cảnh báo 7 cột (E4.07), Danh mục 7 cột (E7.05); các bảng khác áp `useVisibleColumns` giới hạn 7.
5. **Biểu đồ mới có đủ tiêu đề câu hỏi, mẫu câu, chú thích màu, trạng thái rỗng, bản điện thoại không?**
   | Biểu đồ | Câu hỏi | Mẫu câu | Màu kèm chữ / ký hiệu | Rỗng | Điện thoại |
   |---|---|---|---|---|---|
   | M1 | có | `inactiveSince` | thang 5 mức có chữ | `alt.noData` | danh sách (D9) |
   | M2 | có | `matrixMissing` | ✓ ! ✗ – | `alt.noData` / "chưa có bài đã tới hạn" | danh sách (D9) |
   | M3 | có | tên 4 ô + số em không hiển thị | hình dạng chấm khác nhau | "chưa có bài tới hạn" | bảng 4 dòng |
   | M4 | có | `lowOpened` | một màu, có số | `alt.noData` | cột ngang dọc theo trang |
   | M5 | có | `studentAssignments` | ◆ ● + chữ "Chưa nộp" | "chưa có bài đã tới hạn" | danh sách |
   | M6 | có | "2/38 môn …" | ô tô nhạt kèm số | `alt.noData` | cuộn ngang trong khung bảng, cột tên dính |
   | B1, B2, B3, B5, B7, B8 | có | có (D2) | có chữ | có | có |
6. **Giai đoạn 2 có nằm trước mọi việc sửa giao diện không?** Có. Giai đoạn 1 chỉ có E1.06 chạm file giao diện, và đó là rà
   chữ không đổi hiển thị (B-20: hiện không có chữ cần sửa); nếu tìm thấy chữ cần sửa thì dời sang giai đoạn 3. Mọi việc GD
   khác bắt đầu từ giai đoạn 3, sau Điểm dừng 2.

---

## Phụ lục 1. Truy vấn kiểm tra (chỉ đọc) và kết quả

Script: `C:\Users\THIEN\AppData\Local\Temp\claude\a1d48307f94e55d9\559bdef7-ed52-4151-bfe7-e64c51a3cc03\scratchpad\verify_numbers.py`
(sẽ chép vào `tools/doi_chieu/kiem_tra_de_xuat.py` ở E1.02 để chạy lại được). Kết quả ngày 08/12/2026:

```
levels                    GREEN 777, RED 751, YELLOW 721; 2.249 lượt, 38 môn
RED chỉ C2                285   | RED có C2>0: 749 | RED có C2=2: 607
Điểm theo mức             GREEN 0–0, YELLOW 15–54, RED 30–100 | RED có điểm < 54: 231
Điểm của 285 em chỉ C2    30: 12 em, 46: 210 em, 100: 63 em
Số lý do của em đỏ        1: 285, 2: 399, 3: 67
Lượt chưa có bài tới hạn  254 | môn có bài tới hạn: 34
Chuyên cần theo môn       scored 9, lt3 5, none 24 (= 8 có mục chưa có điểm + 16 không có mục)
Mục điểm danh             25 mục / 22 môn (38 môn); 132 mục / 112 môn (toàn bộ đã nạp)
Tiêu chí áp dụng / môn    3/3: 8, 2/3: 27, 1/3: 3 | môn không có bài tới hạn: 4
Sĩ số                     7–124, trung vị 47; < 20: 4 môn; < 10: 2 môn
Trung vị lượt 14 ngày = 0 9 môn
% hoạt động 14 ngày       theo môn: 0 – 81,2 (trung vị) – 100
% có ít nhất 1 hoạt động  theo môn: 57,1 – 99,1 (trung vị) – 100 (trùng định nghĩa API total_active_students)
Ô SV × tuần               19.852 ô (ngoài 3.313 ô no_log); 0 lượt 45,4%; P25 0, P50 2, P75 24, P90 49, max 1.783
Mức M1                    0: 9.007 | 1–5: 2.254 | 6–20: 2.967 | 21–50: 3.751 | >50: 1.873
Giờ đông (ngày trọn)      13h: 765 lượt TB, gấp 3,14 lần TB mọi giờ; 16h ×2,53; 15h ×2,22; vắng nhất 4h (8,9), 5h (11,2), 2h (13,7)
Lưu lượng                 1.456 giờ, 13/09 00:00 – 12/11 15:00, tổng 358.903 lượt
Online cuối               12/11 14:55: 11 người (LOGSTORE)
Luật                      1 phiên bản GLOBAL v1, đang dùng cho 2.249/2.249 lượt ngày 12/11
Snapshot rủi ro           61 ngày, 125.162 dòng | tiến độ: 2.062 dòng (13/09–12/11)
Xu hướng theo tuần (web)  hidden_before 20/09, tuần 1 = 07/09
                          T2 14–20/09 32,53% | T3 21–27/09 24,49% | T4 28,04% | T5 31,92% | T6 12–18/10 37,82%
                          T7 35,84% | T8 35,85% | T9 33,53% | T10 09–15/11 33,39%
assignment_detail         assign: submitted 11.024, missing 5.415, not_due 1.003; quiz: submitted 371, missing 169
                          tối đa 22 bài / môn; tối đa 15 tuần / SV
mdl_assign (38 môn)       511 bài; duedate = 0: 98; trong đó có cutoffdate/gradingduedate: 86 | quiz có timeclose: 17/24
Môn không bài tập, không bài kiểm tra: 2
Nhật ký                   362.904 dòng; origin web 362.053, restore 669, cli 182
                          userid = 0: 1.439 (đều origin web); cli: userid 2 → 171, userid -1 → 11
                          loại userid = 0 hoặc cli, tới mốc 12/11 15:00: 1.619 | restore tới mốc: 669
Bảng mdl_* (37)           không có mdl_resource, mdl_url, mdl_folder, mdl_page
Hoạt động 38 môn          resource 440, assign 348, url 103, label 82, forum 42, attendance 24, quiz 17, googlemeet 12, …
Nhật ký contextlevel 70   241.408 dòng (38 môn)
Nhóm môn                  Cơ sở ngành 26, CN Kỹ thuật phần mềm 8, CN Mạng và Truyền thông 4
Môn bắt đầu trước 13/09   21
```
