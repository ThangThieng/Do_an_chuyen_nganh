# TỔNG HỢP WEB LMS ANALYTICS – TRẠNG THÁI HIỆN TẠI

> Đồ án chuyên ngành: *Trực quan hóa dữ liệu hệ thống LMS Moodle phục vụ công tác quản lý và hỗ trợ giảng dạy*
> Khoa Công nghệ Thông tin – Trường Đại học Đà Lạt
> Phiên bản web **1.2**, chạy trên **dữ liệu Moodle 3.11 thật của Khoa CNTT** · Tài liệu lập ngày 01/12/2026, cập nhật
> 08/12/2026 theo đợt sửa giao diện ([DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md](DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md),
> lý do từng khối ở [BANG_LY_DO_TUNG_KHOI.md](BANG_LY_DO_TUNG_KHOI.md))

Tài liệu này gom toàn bộ web hiện tại vào một chỗ: web làm được gì, dùng dữ liệu nào, có những màn hình nào, các con số được
tính ra sao, chạy thế nào và còn hạn chế gì. Hướng dẫn thao tác chi tiết từng nút bấm có kèm ảnh chụp màn hình nằm ở
[README.md](../README.md) phần 4.

---

## Mục lục

1. [Web làm được gì](#1-web-làm-được-gì)
2. [Dữ liệu đang dùng](#2-dữ-liệu-đang-dùng)
3. [Kiến trúc và công nghệ](#3-kiến-trúc-và-công-nghệ)
4. [Vai trò và sơ đồ trang](#4-vai-trò-và-sơ-đồ-trang)
5. [Chức năng cho Quản trị viên](#5-chức-năng-cho-quản-trị-viên)
6. [Chức năng cho Giảng viên](#6-chức-năng-cho-giảng-viên)
7. [Chức năng dùng chung](#7-chức-năng-dùng-chung)
8. [Cách xếp mức cảnh báo rủi ro](#8-cách-xếp-mức-cảnh-báo-rủi-ro)
9. [Các chỉ số khác trên web](#9-các-chỉ-số-khác-trên-web)
10. [Gửi tin cho sinh viên và các chốt an toàn](#10-gửi-tin-cho-sinh-viên-và-các-chốt-an-toàn)
11. [Bảo mật và phân quyền](#11-bảo-mật-và-phân-quyền)
12. [Tiến trình ETL – số liệu được cập nhật thế nào](#12-tiến-trình-etl--số-liệu-được-cập-nhật-thế-nào)
13. [API](#13-api)
14. [Cách chạy](#14-cách-chạy)
15. [Kiểm thử](#15-kiểm-thử)
16. [Hạn chế hiện tại](#16-hạn-chế-hiện-tại)
17. [Tài liệu liên quan](#17-tài-liệu-liên-quan)

---

## 1. Web làm được gì

Web đọc dữ liệu thô của Moodle, tính sẵn các chỉ số, rồi hiển thị cho hai nhóm người dùng:

| Nhóm | Câu hỏi web trả lời | Nhóm chức năng |
|---|---|---|
| **Quản trị viên** (ban quản lý khoa / trường) | Tình hình học tập chung ra sao? Bộ môn, môn nào nhiều sinh viên có nguy cơ? Hệ thống đông vào giờ nào? | Tổng quan 4 cấp (Khoa → Bộ môn → Môn → Sinh viên), so sánh bộ môn / môn, lưu lượng truy cập, báo cáo Excel/PDF, danh mục môn – giảng viên, quản trị hệ thống |
| **Giảng viên** | Em nào trong lớp cần giúp ngay? Vì sao? Lớp đang học tới đâu? | Cảnh báo rủi ro ba mức, chi tiết từng sinh viên, tiến độ lớp, luật cảnh báo riêng cho môn, gửi tin nhắn Moodle / email và nhắc tự động |

Ba mức rủi ro luôn đi kèm chữ, không chỉ dùng màu: **Nguy cơ cao** (đỏ), **Cần lưu ý** (vàng), **An toàn** (xanh).

Các mốc phát triển:

| Mốc | Nội dung |
|---|---|
| v1.0 | Dashboard Quản trị viên và Giảng viên, ETL, báo cáo Excel/PDF |
| v1.1 | Quản lý người dùng, nhật ký ETL, sao lưu và phục hồi, trang Danh mục, Tài khoản, Trợ giúp |
| v1.2 | So sánh khoa / môn, xu hướng rủi ro theo tuần, điều hướng 4 cấp, "Nguồn & cách tính", luật cảnh báo theo môn, trung tâm can thiệp (tin nhắn Moodle, email, nhắc tự động) |
| 16/11/2026 | Chuyển sang dữ liệu Moodle thật của Khoa CNTT; xóa toàn bộ dữ liệu mô phỏng |
| 17/11/2026 | Chỉnh chức năng cho khớp dữ liệu thật: so sánh theo bộ môn, biểu đồ "Giờ đông / giờ vắng", không chấm chuyên cần khi môn điểm danh dưới 3 buổi, viết lại phần giải thích bằng lời thường |
| 08/12/2026 | Sửa giao diện trực quan hóa theo đề xuất (8 giai đoạn): tiêu đề khối là câu hỏi, dòng kết luận sinh theo mẫu câu, ≤ 5 khối mỗi trang; bỏ biểu đồ tròn, thẻ online, "Tỷ lệ tương tác"; thêm bảng em × bài, em × tuần, biểu đồ 4 ô, dòng thời gian bài tập, nội dung theo tài nguyên, mức dùng Moodle của từng môn; sửa truy vấn lưu lượng (chỉ người dùng thật). Luật xếp mức và dữ liệu gốc **không đổi** |

---

## 2. Dữ liệu đang dùng

### 2.1 Nguồn

Bản xuất CSV từ Moodle 3.11 của trường (thầy cô cung cấp, ngày 12/11/2026), gồm hai đợt. Dữ liệu chứa thông tin sinh viên
thật nên **không nằm trong repo**. Hệ thống "đóng băng đồng hồ" ở mốc **12/11/2026 15:00** (biến `LMS_AS_OF`) để mọi con số
khớp với thời điểm xuất dữ liệu.

### 2.2 Quy mô (số đếm thực tế trong CSDL)

| Hạng mục | Số lượng |
|---|---:|
| Bảng Moodle đã nạp (`mdl_*`) | 37 |
| Môn học của Khoa CNTT đã nạp | 173 |
| Môn được đưa vào thống kê (đang diễn ra trong HK1 2026–2027 và có giảng viên) | **38** |
| Tài khoản người dùng Moodle | 2.996 |
| Lượt ghi danh | 10.851 |
| Sự kiện trong nhật ký (`mdl_logstore_standard_log`, 13/09 → 12/11/2026) | 362.904 |
| Bài tập / bài nộp | 2.165 / 79.384 |
| Bài kiểm tra / lượt làm | 150 / 6.735 |
| Điểm trong sổ điểm | 163.913 |
| Ngày có số liệu cảnh báo (snapshot) | 61 ngày, 13/09 → 12/11/2026 |
| Tài khoản web | 25 (1 quản trị viên + 24 giảng viên) |

Kết quả cảnh báo ngày 12/11/2026: **2.249 lượt sinh viên – môn** (1.164 sinh viên khác nhau, 38 môn):

| Mức | Số lượt | Tỷ lệ |
|---|---:|---:|
| Nguy cơ cao | 751 | 33,4% |
| Cần lưu ý | 721 | 32,1% |
| An toàn | 777 | 34,5% |

Học kỳ đang dùng: HK1 2026–2027, 07/09 → 20/12/2026 (lịch tạm, chưa đối chiếu lịch chính thức của trường).

### 2.3 Những bảng không có (đã chốt là thiếu vĩnh viễn)

| Bảng thiếu | Ảnh hưởng và cách web xử lý |
|---|---|
| `course_modules_completion` (trạng thái hoàn thành hoạt động) | Tiến độ theo chương tính bằng **% sinh viên đã mở nội dung** của chương |
| Các bảng plugin Điểm danh (`attendance_*`) | Chuyên cần lấy từ **cột điểm chuyên cần trong sổ điểm** (quy về %). Hiện chỉ 9/38 môn có dữ liệu này; môn điểm danh dưới 3 buổi không chấm chuyên cần |
| `assign_overrides`, `quiz_overrides`, `assign_user_flags` | Không biết hạn nộp riêng / gia hạn của từng sinh viên, dùng hạn chung của bài |
| `groupings_groups` | Bài giao theo nhóm được xử lý theo dữ liệu nhóm hiện có |
| Sự kiện đăng nhập trong nhật ký | Số người online là ước tính từ hoạt động trong môn, thấp hơn thực tế |
| Danh mục khóa học cấp 1–2 | Chỉ có một khoa, nên web so sánh và lọc theo **bộ môn / chuyên ngành** |

Các file nhận thêm sau đó (`cohort`, `cohort_members`, `question`, `question_attempts`) đã được xem và không bù được bảng
nào ở trên: dữ liệu câu hỏi là năm 2020–2021, các nhóm cohort là tài khoản ôn thi / thử nghiệm không có trong môn nào.

---

## 3. Kiến trúc và công nghệ

```
CSV Moodle 3.11 ──ingest──> moodle_src_real ──ETL (Python)──> lms_analytics_real ──FastAPI──> React + Chart.js
(thầy cô cung cấp)          37 bảng mdl_*        5 phút / giờ /    3 bảng fact, luật      JWT, phân quyền
                            (chỉ đọc khi ETL)    đêm               cảnh báo, hàng đợi tin  Quản trị viên / Giảng viên
                                                                          │
                                         tin nhắn Moodle (Web Service) / email (SMTP) ──> sinh viên
```

| Tầng | Công nghệ | Vai trò |
|---|---|---|
| Cơ sở dữ liệu | PostgreSQL 18 | Hai CSDL tách biệt: nguồn (bản sao Moodle) và phân tích |
| Nạp dữ liệu | Python, gói `ingest/` | Đọc CSV không tiêu đề, lọc môn Khoa CNTT, ghi vào `moodle_src_real` |
| ETL | Python 3.11, pandas, SQLAlchemy, APScheduler | Tính sẵn chỉ số theo lịch, ghi vào `lms_analytics_real` |
| API | FastAPI + Uvicorn | 62 endpoint, xác thực JWT, xuất Excel (openpyxl) / PDF (ReportLab) |
| Giao diện | React 18, Vite, Chart.js | 17 màn hình, chạy được trên điện thoại từ 390 px |
| Đóng gói | Docker Compose | Chạy trọn gói bằng một lệnh |

CSDL phân tích có 3 bảng số liệu chính:

| Bảng | Một dòng là | Dùng cho |
|---|---|---|
| `fact_student_risk_summary` | Một sinh viên trong một môn, trong một ngày | Cảnh báo, chi tiết sinh viên, KPI, xu hướng, báo cáo |
| `fact_course_progress_daily` | Một môn trong một ngày | Tiến độ lớp |
| `fact_server_traffic_hourly` | Một giờ | Lưu lượng, giờ đông / giờ vắng |
| `fact_course_module_access`, `fact_course_usage`, `dim_assignment` (thêm 08/12/2026, V018) | Một nội dung của môn / một môn / một bài, ngày 12/11 | Nội dung theo tài nguyên, mức dùng Moodle ở Danh mục, nguồn hạn của bài |

Các bảng hỗ trợ: `risk_rule_set` (luật cảnh báo, có phiên bản), `app_user`, `intervention_log`, `outbound_message`,
`message_template`, `auto_prompt_rule`, `channel_check`, `etl_run_log`, `etl_watermark`, `etl_online_snapshot`,
`academic_term`.

---

## 4. Vai trò và sơ đồ trang

### 4.1 Quản trị viên

| Menu | Đường dẫn | Màn hình |
|---|---|---|
| Tổng quan | `/admin` | Cấp Khoa |
| (đi xuống) | `/admin/faculties/:id?dept=…` | Cấp Bộ môn |
| (đi xuống) | `/admin/courses/:id` | Cấp Môn học |
| (đi xuống) | `?student=:id` | Cửa sổ chi tiết sinh viên |
| Lưu lượng | `/admin/traffic` | Lưu lượng truy cập |
| Báo cáo | `/admin/reports` | Xem trước và xuất báo cáo |
| Danh mục | `/admin/catalog` | Môn học và giảng viên phụ trách |
| Hệ thống › Quản lý người dùng | `/admin/users` | Tài khoản web |
| Hệ thống › Nhật ký ETL | `/admin/etl` | Trạng thái và lịch sử các job |
| Hệ thống › Sao lưu và phục hồi | `/admin/backups` | Tạo / tải / phục hồi bản sao lưu |
| Hệ thống › Kênh gửi tin | `/admin/channels` | Cấu hình và kiểm tra Moodle / SMTP |
| Trợ giúp | `/admin/help` | Hướng dẫn theo vai trò |

### 4.2 Giảng viên

Chọn môn ở thanh tiêu đề (chỉ hiện môn mình dạy), sau đó:

| Menu | Đường dẫn | Màn hình |
|---|---|---|
| Cảnh báo | `/teacher/courses/:id/risk` | Danh sách cảnh báo của lớp |
| Tiến độ lớp | `/teacher/courses/:id/progress` | Tiến độ học tập |
| Thiết lập cảnh báo | `/teacher/courses/:id/rules` | Luật cảnh báo riêng của môn |
| Can thiệp | `/teacher/courses/:id/interventions` | Gửi tin, nhắc tự động, mẫu tin |
| Trợ giúp | `/teacher/help` | Hướng dẫn theo vai trò |

Cả hai vai trò có trang **Tài khoản** (`/…/account`) trong menu tên người dùng. Năm học, học kỳ và sinh viên đang xem nằm
trên URL, nên F5 và nút Back luôn giữ đúng chỗ.

---

## 5. Chức năng cho Quản trị viên

Mọi màn hình theo cùng quy tắc: **tiêu đề khối là câu hỏi**, ngay dưới là **một dòng kết luận** sinh từ số liệu theo mẫu câu
cố định; đầu trang ghi câu hỏi chính và phạm vi dữ liệu ("Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026"); tối đa 5 khối, khối dựa
trên dữ liệu mạnh (bài tập) đứng trước khối dựa trên dữ liệu yếu (nhật ký, lưu lượng); bảng tối đa 7 cột mặc định, cột phụ ở
nút "Thêm cột".

### 5.1 Tổng quan – cấp Khoa

*Khoa đang có bao nhiêu sinh viên cần giúp, ở bộ môn nào?*

- **Bộ lọc**: năm học, học kỳ, bộ môn; nút **Xuất báo cáo**.
- **Khoa có bao nhiêu sinh viên cần giúp?** 4 thẻ: Tổng môn học · SV đăng ký (lượt ghi danh và số sinh viên khác nhau) ·
  **SV hoạt động 14 ngày qua** · SV Nguy cơ cao (kèm chênh so với tuần trước).
- **Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?** Thanh ngang chia 3 màu (số và % trên từng đoạn) và đường % Nguy cơ cao
  theo tuần từ 27/09 (đường % Cần lưu ý nét mờ, đỉnh có nhãn số, vạch dọc đánh dấu ngày một môn đổi luật). Chú thích: số bài
  đã tới hạn tăng dần theo học kỳ nên tỷ lệ có thể tăng mà sinh viên không sa sút.
- **Bộ môn nào cần chú ý?** Ba biểu đồ cột: quy mô (lượt ghi danh), % hoạt động 14 ngày (đường nét đứt là trung bình khoa),
  phân bố mức rủi ro (cột 100%); bảng tóm tắt. Nhấn để mở trang Bộ môn.
- Liên kết sang trang Lưu lượng (khối lưu lượng không còn ở Tổng quan).

### 5.2 Cấp Bộ môn

*Trong bộ môn này, môn nào cần chú ý?* 5 khối: thẻ số của bộ môn · **Môn nào nhiều sinh viên Nguy cơ cao nhất?** (thanh ngang
3 màu, sĩ số cạnh tên môn, "◇" cho lớp dưới 20 SV, lựa chọn *Xếp theo tỷ lệ / theo số em* và *Ẩn lớp dưới 20 SV*) · **Môn nào
sinh viên ít hoạt động, ít nộp bài?** (Hoạt động 14 ngày / Nộp bài, xếp từ thấp lên, đường trung bình bộ môn, tìm môn) · xu
hướng của bộ môn · **Danh sách môn** (xếp theo % Nguy cơ cao; cột **Tiêu chí đánh giá** 3/3 · 2/3 · 1/3 kèm lý do, **Luật cảnh
báo** Mặc định / Riêng, nút **Xem SV**).

### 5.3 Cấp Môn học

Cùng bố cục và tiêu đề với trang Cảnh báo của giảng viên (mục 6.1), thêm thẻ *Tất cả sinh viên* (lọc đã vào / chưa vào môn,
tìm theo MSSV, họ tên, email). Quản trị viên **chỉ xem**: không gửi tin, không đổi luật của môn.

### 5.4 Lưu lượng

*Hệ thống đông vào lúc nào, nên bảo trì lúc nào?* Chọn khoảng ngày (ngày 12/11 tính đến 15:00, 7 / 30 ngày, cả giai đoạn).

- **Đông nhất và vắng nhất vào lúc nào?** 3 thẻ so sánh: giờ đông nhất trong ngày (gấp mấy lần trung bình mỗi giờ), khung
  vắng nhất trong tuần, lượt hoạt động so với khoảng liền trước.
- **Hệ thống bận theo giờ ra sao?** Hai biểu đồ nhỏ chung trục thời gian: lượt hoạt động / giờ và người online / giờ; vùng tô
  là giờ cao điểm.
- **Nên bảo trì vào giờ nào?** Bảng màu giờ × thứ (1–12 tuần), dòng "Đông nhất / Vắng nhất" và chú thích giới hạn dữ liệu.
- **10 giờ đông người nhất là khi nào?** Bảng Top 10.

Chỉ tính người dùng thật: bỏ sự kiện `userid ≤ 0`, tác vụ tự động (`origin = 'cli'`) và khôi phục khóa học
(`origin = 'restore'`) – 3.578 sự kiện, dưới 1%.

### 5.5 Báo cáo

Ba loại: **quy mô đào tạo** (có thêm cột % hoạt động 14 ngày, giữ cột tương tác cũ để so với các kỳ trước), **cảnh báo
sinh viên** (có cột Tiêu chí đánh giá), **lưu lượng truy cập**. Quy trình: chọn loại → đặt bộ lọc → **Xem trước**
(bảng có phân trang) → **Xuất Excel** (giữ kiểu số, kiểu ngày) hoặc **Xuất PDF** (A4 ngang, lặp tiêu đề, tô màu theo mức).

### 5.6 Danh mục

*Môn nào do ai dạy, và môn nào đang dùng Moodle chỉ như kho tài liệu?* Môn học và giảng viên phụ trách lấy từ Moodle, tìm
theo mã môn / tên môn / tên giảng viên; môn chưa có giảng viên ghi "Chưa phân công". Các cột **mức dùng Moodle**: số bài tập,
số bài kiểm tra, số tài nguyên (tệp), ngày thêm hoạt động cuối, số ngày giảng viên vào môn (từ 13/09); ô thuộc 25% môn thấp
nhất của cột tô nhạt. Chỉ đếm nội dung sinh viên nhìn thấy; kết luận ngày 12/11: 3/38 môn không có bài tập hay bài kiểm tra
nào trên Moodle.

### 5.7 Hệ thống

| Màn hình | Chức năng |
|---|---|
| **Quản lý người dùng** | Bảng tài khoản (vai trò, số môn phụ trách, trạng thái, lần đăng nhập / đổi mật khẩu gần nhất); **Khóa / Mở khóa** (bị khóa thì đăng xuất ngay); **Đặt lại mật khẩu** (mật khẩu tạm hiện một lần). Không thao tác được trên chính mình. Tài khoản không tạo tay mà đồng bộ từ Moodle |
| **Nhật ký ETL** | Thẻ trạng thái từng job (lịch chạy, lần thành công gần nhất) và bảng các lần chạy: thời gian, trạng thái, số dòng đọc / ghi, lỗi |
| **Sao lưu và phục hồi** | Tạo bản sao lưu CSDL phân tích ra file zip; tải về; phục hồi (phải gõ lại đúng tên file để xác nhận); xóa |
| **Kênh gửi tin** | Cấu hình Moodle Web Service và SMTP (mật khẩu, token luôn bị che), chế độ hiệu lực, nút **Kiểm tra Moodle** và **Gửi email thử**, thống kê tin 30 ngày |

---

## 6. Chức năng cho Giảng viên

### 6.1 Cảnh báo

*Em nào trong lớp cần giúp, vì sao?* Đầu trang có huy hiệu **Đánh giá 3/3 tiêu chí** (hoặc 2/3, 1/3 kèm lý do).

- **Lớp có bao nhiêu em cần giúp?** Ba thẻ mức kèm chênh so với tuần trước và thanh 3 màu; nhấn thẻ / đoạn màu để lọc bảng.
- **Các em bị cảnh báo vì lý do gì?** Thanh ngang theo tổ hợp lý do bằng lời ("chỉ vì không vào môn", "vắng học + không vào
  môn + thiếu bài"…), xếp nhiều → ít; nhấn hàng để lọc bảng.
- **Em nào cần liên hệ trước?** Hai thẻ:
  - *Danh sách*: Mức (kèm "Đỏ vì: …"), Họ tên, Lý do, Hoạt động cuối, Bài đã nộp / đã tới hạn, Vắng (chỉ môn có chuyên cần),
    MSSV. Xếp theo mức → số lý do → số ngày chưa vào môn, có dòng "Xếp theo" trên bảng; cột điểm 0–100 ẩn vào "Thêm cột".
    Tìm MSSV / họ tên, lọc mức và tiêu chí, **Xuất danh sách** Excel / PDF.
  - *Biểu đồ 4 ô*: mỗi em một chấm, ngang là lượt truy cập 14 ngày, dọc là % bài đã nộp; đường chia theo ngưỡng của luật (50%
    trung vị lớp, tối thiểu 1 lượt; 80% bài đã nộp); hình chấm khác nhau theo mức. Điện thoại: bảng 4 dòng.
- **Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?** Đường % Nguy cơ cao từ 27/09, đặt dưới bảng.

### 6.2 Cửa sổ chi tiết sinh viên

*Vì sao em này bị xếp mức này, và nên làm gì?*

| Phần | Nội dung |
|---|---|
| Đầu cửa sổ | Mức, "Đỏ vì: …", lý do bằng lời, hoạt động cuối |
| Em đang ở đâu so với ngưỡng cảnh báo? | Mỗi tiêu chí một thanh trên nền 3 vùng có chữ (An toàn / Cần lưu ý / Nguy cơ cao), vạch là vị trí của em; tiêu chí không áp dụng ghi lý do. Chế độ "Bảng" giữ bảng số |
| Em có nộp bài đúng hạn không? | Dòng thời gian: mỗi bài một hàng, ◆ hạn nộp · ● lúc nộp; bài không đặt hạn nộp ghi đang dùng hạn khóa nộp hay hạn chấm bài |
| Em có học đều và so với lớp thế nào? | Đường hoạt động theo tuần của em + đường nét đứt trung bình lớp; câu "em thuộc nhóm 25% hoạt động ít nhất / giữa / nhiều nhất lớp" (em 0 lượt: "cùng k/n em") |
| Đã làm gì với em này? | Lịch sử cảnh báo và can thiệp trước đây (thu gọn) |

Bốn nút: **Gửi tin nhắn Moodle**, **Gửi email**, **Ghi chú**, **Hẹn gặp**. Mỗi hành động được ghi nhật ký can thiệp kèm mức
rủi ro lúc đó.

### 6.3 Tiến độ lớp

*Lớp đang học tới đâu, phần nào bị bỏ lại?*

- **Lớp đang học thế nào?** Thẻ: SV đang học, SV hoạt động 7 ngày qua, Nộp bài x% (trên số bài đã tới hạn), Chuyên cần (chỉ
  khi môn có dữ liệu).
- **Bài nào cả lớp đang bỏ, em nào hay thiếu?** Bảng em × bài: ô có ký hiệu ✓ đúng hạn, ! trễ, ✗ thiếu, – chưa tới hạn; cuối
  cột "thiếu k/n"; mặc định chỉ em Nguy cơ cao và Cần lưu ý, nút "Hiện cả lớp"; điện thoại: danh sách "em – các bài thiếu".
- **Em nào không hoạt động từ tuần nào?** Bảng màu em × tuần, 5 bậc (0 / 1–5 / 6–20 / 21–50 / trên 50 lượt); ô xám là tuần
  chưa có hoặc chỉ có một phần nhật ký; dòng cuối là số em hoạt động mỗi tuần.
- **Nội dung nào sinh viên bỏ qua?** Thẻ *Theo chương* và *Theo tài nguyên* (% sinh viên đã mở, xếp từ thấp lên; tài nguyên
  ghi dạng "Tệp 2 – Chủ đề 4" vì dữ liệu không có tên tệp).
- **Tỷ lệ nộp bài thay đổi thế nào?** Đường tỷ lệ nộp bài (và chuyên cần nếu có) theo tuần / ngày.

Nhấn một hàng của hai bảng em × bài, em × tuần để mở cửa sổ chi tiết sinh viên.

### 6.4 Thiết lập cảnh báo

1. Chọn mẫu: Mặc định của trường, Lý thuyết, Thực hành, Đồ án, hoặc chỉnh tay (Tùy chỉnh).
2. Chỉnh **ngưỡng** 3 tiêu chí và **trọng số** (mỗi trọng số 10–60%, tổng 100%); thêm tối đa 5 **luật bổ sung** (ví dụ
   *"Bỏ nộp 2 bài liên tiếp thì Nguy cơ cao"*). Luật bổ sung chỉ **nâng** mức, không hạ.
3. Khối **Nếu lưu luật này, bao nhiêu em đổi mức?** cho biết bao nhiêu sinh viên đổi mức và vì luật nào, **trước khi lưu**.
4. **Lưu và áp dụng** (ghi lý do) tạo phiên bản mới, áp dụng cho số liệu của ngày mới nhất (12/11, tính đến 15:00); ngày trước giữ luật cũ. Có
   **Khôi phục mặc định** và lịch sử phiên bản.

Chỉ giảng viên chính (`editingteacher`) được lưu; trợ giảng chỉ xem và xem trước.

### 6.5 Can thiệp

*Em nào chưa được liên hệ, tin đã tới chưa?*

| Thẻ | Chức năng |
|---|---|
| **Cần liên hệ** | Sinh viên Nguy cơ cao / Cần lưu ý chưa được liên hệ trong 3 / 7 / 14 ngày; chọn nhiều em rồi **Soạn tin** |
| **Đã gửi** | Trạng thái từng tin (chờ duyệt, chờ gửi, đã gửi, lỗi, đã hủy), mã xác nhận; duyệt / hủy / gửi lại; **Xem như sinh viên** |
| **Nhắc tự động** | Quy tắc: không truy cập quá n ngày, vừa chuyển sang Nguy cơ cao, quá hạn nộp bài; tự gửi hoặc chờ duyệt; **Chạy thử** |
| **Mẫu tin nhắn** | 4 mẫu hệ thống và mẫu riêng, biến `{ten_sv}`, `{so_buoi_vang}`, `{bai_chua_nop}`, `{tinh_hinh}`… điền từ số liệu mới nhất |

Trình soạn tin hiện bản xem trước cho từng sinh viên (sửa được) và dải thông báo nói rõ chế độ gửi hiện hành.

---

## 7. Chức năng dùng chung

| Chức năng | Mô tả |
|---|---|
| Đăng nhập | Tự chuyển tới trang theo vai trò; sai chỉ báo chung "Sai tên đăng nhập hoặc mật khẩu"; sai nhiều lần bị khóa tạm vài phút |
| Tài khoản | Xem thông tin, tự đổi mật khẩu |
| Trợ giúp | Hướng dẫn từng màn hình theo vai trò đang đăng nhập |
| **Nguồn & cách tính** | Có trên mọi biểu đồ: chỉ số cho biết gì, tính thế nào, vì sao tính vậy, lấy từ bảng Moodle nào; với mức rủi ro thì giải thích 3 bước kèm con số của luật đang áp dụng và ví dụ tính tay. Nội dung đọc từ API, cùng nguồn với ETL |
| Biểu đồ \| Bảng | Mọi biểu đồ xem được dạng bảng số liệu |
| "Chưa có dữ liệu" | Phân biệt với 0%: môn chưa điểm danh thì ghi "chưa có dữ liệu", không ghi "vắng 0%" |
| "Cập nhật lúc…" | Thời điểm ETL chạy lần cuối |
| Điện thoại | Dùng được từ 390 px: thẻ xếp dọc, bảng cuộn ngang trong khung riêng |

---

## 8. Cách xếp mức cảnh báo rủi ro

Mỗi sinh viên trong mỗi môn được chấm 3 tiêu chí, mỗi tiêu chí 0 (xanh), 1 (vàng) hoặc 2 (đỏ). Luật mặc định của trường:

| Tiêu chí | 0 điểm | 1 điểm | 2 điểm | Trọng số |
|---|---|---|---|---:|
| **C1 Vắng học** | vắng < 15% | 15% – dưới 30% | từ 30% | 35% |
| **C2 Không tương tác** | vào môn trong 7 ngày và lượt truy cập 14 ngày ≥ 50% trung vị lớp | 8–14 ngày chưa vào, hoặc lượt truy cập 14 ngày < 50% trung vị lớp | chưa từng vào, hoặc quá 14 ngày chưa vào | 30% |
| **C3 Thiếu bài tập** | thiếu < 20% số bài đã tới hạn | 20% – dưới 60% | từ 60% | 35% |

**Xếp mức:**

- **Nguy cơ cao** khi có một trong ba điều: C2 = 2; hoặc ít nhất 2 tiêu chí bằng 2; hoặc tổng điểm ≥ 4 (môn chỉ áp dụng được
  2 tiêu chí thì ngưỡng tổng hạ về 3).
- **Cần lưu ý** khi tổng điểm ≥ 1.
- **An toàn** khi tổng điểm = 0.

**Điểm rủi ro 0–100** = 100 × (0,35·C1 + 0,30·C2 + 0,35·C3) / 2, làm tròn. Tiêu chí không có dữ liệu thì bỏ ra và chia cho
tổng trọng số còn lại. Điểm này dùng để sắp xếp trong cùng một mức.

**Trường hợp đặc biệt:**

- Môn không có dữ liệu chuyên cần, hoặc mới điểm danh dưới 3 buổi: không chấm C1 (giao diện ghi "môn mới điểm danh N buổi").
- Chưa có bài nào tới hạn: không chấm C3. Bài giao theo nhóm được tính đúng theo nhóm.
- So sánh với ngưỡng dùng phân số chính xác, nên "vắng đúng 30%" luôn được xếp đỏ.
- Môn có **luật riêng** thì ngưỡng và trọng số theo luật riêng; quy tắc xếp mức giữ nguyên để so sánh được giữa các môn.

---

## 9. Các chỉ số khác trên web

| Chỉ số | Cách hiểu |
|---|---|
| SV đăng ký | Lượt ghi danh còn hiệu lực (một sinh viên học 4 môn tính 4 lượt), kèm số sinh viên khác nhau |
| SV hoạt động 14 ngày qua | Lượt ghi danh có ít nhất một hoạt động trong môn trong 14 ngày gần nhất. Thay "Tỷ lệ tương tác" (có hoạt động từ đầu kỳ) vì chỉ số cũ gần như luôn 100% (trung vị theo môn 99,1%); chỉ số cũ chỉ còn trong báo cáo quy mô |
| Lượt hoạt động / giờ | Số sự kiện của người dùng thật trong nhật ký các môn trong giờ đó |
| Người online / giờ | Số người có hoạt động trong từng khung 5 phút, lấy trung bình theo giờ (ước tính) |
| Giờ đông nhất | Lượt hoạt động trung bình theo giờ trong ngày, trên các ngày trọn của khoảng đang chọn, chia trung bình của mọi giờ |
| Tiêu chí đánh giá (3/3, 2/3, 1/3) | Số tiêu chí cảnh báo chấm được ở môn: không có chuyên cần thì bỏ C1, chưa có bài tới hạn thì bỏ C3 |
| % SV đã mở (theo tài nguyên) | Số sinh viên có ít nhất một lần xem nội dung đó ÷ sĩ số; tính từ 13/09/2026 |
| Tỷ lệ nộp bài | Bài đã nộp / bài đã tới hạn |
| Tỷ lệ chuyên cần | Từ cột điểm chuyên cần trong sổ điểm, quy về % |
| Tiến độ chương | % sinh viên đã mở nội dung của chương |
| Thay đổi so với tuần trước | So số liệu ngày 12/11 với cùng ngày tuần trước (05/11) |

---

## 10. Gửi tin cho sinh viên và các chốt an toàn

- Hai kênh: **tin nhắn Moodle** (qua Web Service `core_message_send_instant_messages`) và **email** (SMTP).
- Chế độ demo hiện tại: email được ghi thành file `.eml` trong `var/mail_outbox/`; tin Moodle đi tới **máy chủ Moodle mô phỏng**
  (cổng 8091, ghi vào CSDL riêng `moodle_stub`, không động vào dữ liệu thật).
- **Chốt chặn gửi thật**: tin chỉ tới sinh viên thật khi đủ 3 điều kiện: `MESSAGING_ALLOW_LIVE=true`, hệ thống chạy dữ liệu
  thời gian thực (`LMS_AS_OF` để trống) và kênh đã được kiểm tra thành công ở trang Kênh gửi tin.
- Không gửi tự động trong khung 22:00–06:00; tin tạo trong khung này được hẹn gửi lúc 07:00.
- Nhắc tự động có thời gian chờ giữa hai lần nhắc, chế độ chờ duyệt và chạy thử.

---

## 11. Bảo mật và phân quyền

| Biện pháp | Chi tiết |
|---|---|
| Xác thực | JWT; mật khẩu lưu bằng bcrypt (không khôi phục được, chỉ đặt lại) |
| Chống dò mật khẩu | Thông báo lỗi chung; khóa tạm sau nhiều lần sai; nhật ký đăng nhập |
| Phân quyền theo dữ liệu | Giảng viên chỉ thấy môn mình dạy (mã tài khoản trùng mã người dùng Moodle); quản trị viên chỉ xem ở cấp môn |
| Khóa tài khoản | Có hiệu lực ngay, mọi phiên cũ mất hiệu lực |
| CSDL nguồn | ETL đọc ở chế độ chỉ đọc, có giới hạn thời gian mỗi câu truy vấn |
| Bí mật | `.env`, dữ liệu CSV, `var/` (email đã soạn, file sửa họ tên) và `backups/` không đưa lên Git; token / mật khẩu kênh gửi tin luôn bị che trên giao diện |

---

## 12. Tiến trình ETL – số liệu được cập nhật thế nào

| Job | Lịch | Việc làm |
|---|---|---|
| `traffic` | mỗi 5 phút | Lưu lượng các giờ mới, chụp số người online |
| `course_progress` | phút 05 mỗi giờ | Tiến độ trong ngày của các môn |
| `student_risk` | 07:15–21:15, 2 giờ một lần | Tính cảnh báo hôm nay |
| `nightly` | 01:00 | Chốt số liệu hôm qua, tính lại 24 giờ lưu lượng, đánh dấu giờ cao điểm |
| `course_content` | 01:30 | Nội dung môn: % sinh viên mở từng nội dung, mức dùng Moodle của môn, nguồn hạn của bài (chỉ ghi vào CSDL phân tích, không tính lại cảnh báo) |
| `maintenance` | Chủ nhật 03:00 | Gọn dữ liệu cũ, dọn dẹp CSDL |
| Gửi hàng đợi tin / nhắc tự động | mỗi phút | Gửi tin đến hạn, chạy quy tắc nhắc |
| `backfill` | chạy tay | Tính lại lịch sử từ một ngày cho trước (hiện từ 13/09/2026) |

Mỗi lần chạy có khóa chống chạy trùng, ghi nhật ký (xem ở Hệ thống › Nhật ký ETL), đọc toàn bộ dữ liệu trong một giao dịch
nhất quán và chỉ ghi những dòng thực sự thay đổi.

Với dữ liệu thật hiện tại, đồng hồ đứng ở 12/11/2026 nên chạy job theo lịch không làm thay đổi số liệu; muốn tính lại sau khi
sửa luật hoặc tên thì chạy `backfill`.

---

## 13. API

72 endpoint dưới tiền tố `/api`, tài liệu Swagger ở `http://localhost:8000/api/docs`.

| Nhóm | Tiền tố | Quyền |
|---|---|---|
| Xác thực | `/auth` | Mọi người |
| Quản trị (tổng quan, khoa, môn, lưu lượng, danh mục) | `/admin` | Quản trị viên |
| Báo cáo | `/admin/reports` | Quản trị viên |
| Hệ thống (người dùng, ETL, sao lưu) | `/admin` | Quản trị viên |
| Kênh gửi tin | `/admin/channels` | Quản trị viên |
| Giảng viên (cảnh báo, chi tiết sinh viên, tiến độ, bảng em × bài / em × tuần, biểu đồ 4 ô, nội dung theo tài nguyên) | `/teacher` | Giảng viên của môn |
| Luật cảnh báo theo môn | `/teacher/courses/{id}/risk-rules` | Giảng viên của môn (lưu: giảng viên chính) |
| Trung tâm can thiệp | `/teacher` | Giảng viên của môn |
| Minh bạch (Nguồn & cách tính) | `/meta` | Người đã đăng nhập |

---

## 14. Cách chạy

Máy này đã cài đặt và nạp dữ liệu xong. Mở 2 cửa sổ PowerShell tại thư mục dự án:

```powershell
.\scripts\lms.ps1 api     # cửa sổ 1: Backend, http://localhost:8000
.\scripts\lms.ps1 web     # cửa sổ 2: giao diện, http://localhost:5173
```

Tùy chọn: `.\scripts\lms.ps1 moodle-stub` (máy chủ Moodle mô phỏng để demo gửi tin) và `.\scripts\lms.ps1 etl` (ETL theo
lịch). Đặt lại mật khẩu: `python -m backend.app.cli set-password --username admin`.

Cài từ đầu trên máy khác: `setup` → `ingest` (đặt `$env:REAL_DATA_DIR`) → `etl-backfill` → `users`; hoặc dùng Docker
(`docker compose --env-file docker/.env up --build -d`, mở cổng 8080). Chi tiết: [README.md](../README.md) phần 3.

---

## 15. Kiểm thử

| Nhóm | Ghi chú |
|---|---|
| pytest (CSDL, ETL, API, gửi tin, bảo mật, sao lưu) | Chạy trên **bản sao** CSDL `*_test`, không ghi vào CSDL thật đang dùng |
| vitest | Hàm định dạng, gộp dữ liệu biểu đồ, mẫu câu kết luận |
| Playwright | Luồng Quản trị viên / Giảng viên, phân quyền, responsive, khả năng tiếp cận, số khối và tiêu đề câu hỏi từng màn hình, biểu đồ mới, mô phỏng mù màu |
| Đối chiếu SQL (`python -m tools.doi_chieu`) | Tính lại từng chỉ số bằng SQL thẳng trên `mdl_*`, so với số web: khớp 1.326/1.326 (08/12/2026) |

Kết quả đo hiệu năng chi tiết (thời gian truy vấn, API khi 50 người dùng đồng thời, tốc độ tải trang, xuất file) ở
[KET_QUA_KIEM_THU.md](KET_QUA_KIEM_THU.md). Lưu ý: các số đo trong tài liệu đó đo trên dữ liệu mô phỏng 5 khoa (10/2026),
trước khi chuyển sang dữ liệu thật; dữ liệu thật nhỏ hơn nhiều nên không làm chậm hơn.

---

## 16. Hạn chế hiện tại

1. **Dữ liệu là ảnh chụp ngày 12/11/2026**, không kết nối trực tiếp Moodle đang chạy, nên số liệu không tự cập nhật.
2. **Chỉ có một khoa** (CNTT): phần so sánh giữa các khoa chuyển thành so sánh bộ môn.
3. **Chuyên cần** chỉ có ở 9/38 môn và lấy từ sổ điểm (dạng %), không có số buổi vắng cụ thể vì thiếu plugin Điểm danh.
4. **Hoàn thành hoạt động** không có dữ liệu gốc, thay bằng % sinh viên đã mở nội dung.
5. **Không có hạn nộp riêng / gia hạn** của từng sinh viên: em được gia hạn vẫn có thể bị tính thiếu bài.
6. **Số người online là ước tính thấp hơn thực tế** vì nhật ký chỉ có hoạt động trong môn, không có đăng nhập, trang chủ,
   ứng dụng điện thoại.
7. **Nhật ký chỉ từ 13/09/2026**, các tuần đầu học kỳ không có số liệu.
8. **Lịch học kỳ là lịch tạm**, chưa đối chiếu lịch chính thức của trường.
9. **Tỷ lệ Nguy cơ cao khá lớn (33,4%)**: một phần do dữ liệu thiếu (gia hạn, hoạt động ngoài môn), nên dùng như danh sách
   cần xem xét, không phải kết luận.
10. **Gửi tin thật chưa bật**: mới chạy với máy chủ Moodle mô phỏng và file email; cần token Web Service và SMTP của trường.

---

## 17. Tài liệu liên quan

| Tài liệu | Nội dung |
|---|---|
| [README.md](../README.md) | Cài đặt, chạy, hướng dẫn sử dụng có ảnh chụp màn hình, xử lý sự cố |
| [SPEC/BAO_CAO_TIEN_DO.md](../SPEC/BAO_CAO_TIEN_DO.md) | Tiến độ và danh sách thay đổi so với kế hoạch (kèm lý do) |
| [SPEC/KE_HOACH_TRIEN_KHAI.md](../SPEC/KE_HOACH_TRIEN_KHAI.md) | Kế hoạch triển khai gốc |
| [docs/du_lieu_that/](du_lieu_that/) | Đặc tả bảng cần lấy từ Moodle, kế hoạch chuyển sang dữ liệu thật, lỗi và cách khắc phục |
| [docs/KET_QUA_KIEM_THU.md](KET_QUA_KIEM_THU.md) | Kết quả kiểm thử và đo hiệu năng |
| [docs/DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md](DE_XUAT_SUA_DU_LIEU_VA_GIAO_DIEN.md), [docs/KE_HOACH_THUC_HIEN_DE_XUAT.md](KE_HOACH_THUC_HIEN_DE_XUAT.md) | Đề xuất sửa giao diện và kế hoạch thực hiện |
| [docs/BANG_LY_DO_TUNG_KHOI.md](BANG_LY_DO_TUNG_KHOI.md), [docs/NGHIEM_THU_DE_XUAT.md](NGHIEM_THU_DE_XUAT.md), [docs/do_luong/](do_luong/) | Lý do từng khối, nghiệm thu, đếm thao tác và heuristic trước / sau |
| [docs/TAI_LIEU_HE_THONG.md](TAI_LIEU_HE_THONG.md) | Tài liệu hệ thống chi tiết (viết thời dữ liệu mô phỏng, một số số liệu đã cũ) |
| [docs/bao_cao/](bao_cao/) | Báo cáo Word phân tích thiết kế hướng đối tượng |
