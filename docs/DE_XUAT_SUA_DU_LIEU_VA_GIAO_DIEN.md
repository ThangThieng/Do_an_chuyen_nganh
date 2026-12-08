# ĐỀ XUẤT SỬA GIAO DIỆN TRỰC QUAN HÓA – WEB LMS ANALYTICS

> Đồ án: *Trực quan hóa dữ liệu hệ thống LMS Moodle phục vụ công tác quản lý và hỗ trợ giảng dạy* – Khoa CNTT, Trường ĐH Đà Lạt
> Dựa trên: `TONG_HOP_WEB.md` (phiên bản web 1.2) và 7 bài báo Learning Analytics do giảng viên cung cấp (thư mục `SPEC/`)
> Lập ngày 07/12/2026 · **bản 3, sửa ngày 08/12/2026** (đã sửa theo góp ý phản biện; số liệu chỉnh theo kết quả thực hiện,
> xem phụ lục "Sửa số theo kết quả thực hiện"). Mọi con số đã đối chiếu với mã nguồn và
> dữ liệu thật tại mốc 12/11/2026; phạm vi mặc định là **38 môn đang thống kê, 2.249 lượt sinh viên – môn**.

## Hai mục tiêu và một ràng buộc

| | Nội dung | Trả lời ở |
|---|---|---|
| **Mục tiêu 1** | Trực quan hóa **tối ưu** dữ liệu thật: biểu đồ đặt trên dữ liệu mạnh được ưu tiên, dữ liệu yếu được nói rõ hoặc hạ xuống, không trang nào bị quá tải | Mục 1, mục 4 |
| **Mục tiêu 2** | **Nhìn vào là biết** mỗi khối, mỗi bảng có chức năng gì: tiêu đề là câu hỏi, có dòng kết luận sinh theo quy tắc, thứ tự khối theo mức quan trọng | Mục 2, mục 3 |
| **Ràng buộc** | Dữ liệu Moodle là dữ liệu thật, cố định, **không sửa**; không đổi luật xếp mức rủi ro. Chỉ đổi cách hiển thị, và kiểm tra code có đọc đúng dữ liệu gốc | Mục 5 |

---

## Mục lục

1. [Độ mạnh của dữ liệu thật và thứ tự ưu tiên](#1-độ-mạnh-của-dữ-liệu-thật-và-thứ-tự-ưu-tiên)
2. [Quy tắc chung](#2-quy-tắc-chung)
3. [Bản đồ từng màn hình](#3-bản-đồ-từng-màn-hình)
4. [Chi tiết các thay đổi](#4-chi-tiết-các-thay-đổi)
5. [Kết quả kiểm tra code đọc dữ liệu gốc](#5-kết-quả-kiểm-tra-code-đọc-dữ-liệu-gốc)
6. [Cách chứng minh khi không có người dùng đánh giá](#6-cách-chứng-minh-khi-không-có-người-dùng-đánh-giá)
7. [Thứ tự thực hiện](#7-thứ-tự-thực-hiện)

---

## 1. Độ mạnh của dữ liệu thật và thứ tự ưu tiên

| Nguồn dữ liệu | Độ phủ (38 môn) | Độ tin cậy | Cách dùng trên giao diện |
|---|---|---|---|
| **Bài tập và bài kiểm tra** | 34/38 môn; 1.995/2.249 lượt (89%) có bài đã tới hạn | **Cao**: có hạn, lúc nộp, trạng thái đúng hạn / trễ / thiếu. Thiếu gia hạn riêng từng SV | **Ưu tiên 1.** Đứng đầu trang Tiến độ lớp và cửa sổ Chi tiết sinh viên |
| **Nhật ký hoạt động trong môn** | 38/38 môn; 2.057/2.249 lượt (91%) có ít nhất một dòng | **Trung bình**: chỉ từ 13/09/2026, chỉ hoạt động trong môn, không có đăng nhập | **Ưu tiên 2.** Dùng cho "không vào môn", hoạt động theo tuần; luôn kèm chú thích phạm vi. Chỉ số "có ít nhất một hoạt động" đã **bão hòa** (trung vị theo môn 99,1%) nên thay bằng **% hoạt động trong 14 ngày** (trung vị theo môn 81,2%, dao động 0–100%) |
| **Chuyên cần** | Chấm được ở 9/38 môn (513 lượt, 23%). 29 môn còn lại: 16 môn không có mục điểm danh, 8 môn có mục nhưng chưa có điểm, 5 môn điểm danh dưới 3 buổi | **Thấp**: chỉ có % từ sổ điểm, không có từng buổi | **Hạ xuống.** Không đưa vào so sánh giữa các môn; chỉ hiện trong môn có dữ liệu; môn không có thì ghi "đánh giá 2/3 tiêu chí" |
| **Hoàn thành hoạt động** | 0 | Không có bảng gốc | Không hiển thị (web đã tự ẩn) |
| **Lưu lượng, người online** | Cả hệ thống, từ 13/09 | **Thấp – trung bình**: ước tính từ nhật ký trong môn, thấp hơn thực tế | Chỉ dùng **số so sánh** (giờ đông gấp mấy lần trung bình, khung vắng nhất); **không** dùng con số tuyệt đối làm thẻ KPI |

**Hệ quả cho thiết kế:**

- Trên mỗi trang, khối dựa trên dữ liệu mạnh đứng trước khối dựa trên dữ liệu yếu.
- Mỗi biểu đồ mới phải **thay** một khối cũ hoặc nằm trong một khối có sẵn (dạng thẻ chuyển). Số khối: Tổng quan giảm 5 → 3, Chi tiết sinh viên giảm 7 → 5, **chỉ trang Bộ môn tăng 4 → 5** vì tách khối "Môn nào nhiều SV Nguy cơ cao nhất?" ra khỏi khối so sánh chung (câu hỏi quan trọng nhất của trang phải có khối riêng ở trên cùng). Mọi trang đều trong giới hạn 5 khối (mục 2.3).

---

## 2. Quy tắc chung

### 2.1 Biểu đồ

| Quy tắc | Ví dụ |
|---|---|
| **Tiêu đề là câu hỏi** khối đó trả lời; câu hỏi chỉ hỏi điều dữ liệu trả lời được, không hỏi nguyên nhân | "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?" thay cho "Diễn biến mức rủi ro theo tuần" |
| **Một dòng kết luận** sinh theo mẫu câu ở mục 2.4, ngay dưới tiêu đề | "Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%." |
| **Nhãn bằng lời thường** | "Không vào môn" thay cho "C2"; mã C1/C2/C3 chỉ để trong ngoặc nếu cần |
| **Ghi số trực tiếp** trên cột / thanh | "34%" ở đầu thanh (biểu đồ so sánh đã làm; áp dụng cho các biểu đồ còn lại) |
| **Ghi mẫu số** | "38/52 bài đã tới hạn" |
| **Không có dữ liệu thì nói rõ**, tô xám, không vẽ thành 0 | "Môn này không có dữ liệu chuyên cần" |
| **Màu luôn đi kèm chữ hoặc ký hiệu**; ô màu không có chữ thì phải có ký hiệu bên trong | Mức rủi ro: "Nguy cơ cao / Cần lưu ý / An toàn" (đã có). Ô bài tập: ✓ đúng hạn, ! trễ, ✗ thiếu, – chưa tới hạn |
| **Bảng màu an toàn cho người mù màu đỏ–lục**: không để hai màu đỏ và xanh lá phân biệt hai trạng thái mà không có ký hiệu; thang màu một chiều dùng một sắc độ (xanh dương nhạt → đậm) | Bảng SV × tuần (M1) dùng một sắc xanh dương; bảng SV × bài tập (M2) dùng xanh dương / cam / đỏ đậm kèm ký hiệu |
| **Tô sáng liên kết** | Chọn một sinh viên thì sinh viên đó sáng lên ở mọi biểu đồ trong trang (Xin & Singh 2021) |

### 2.2 Bảng

| Quy tắc | Ví dụ |
|---|---|
| **Tiêu đề bảng là câu hỏi** | "Em nào cần liên hệ trước?" thay cho "Bảng cảnh báo sinh viên" |
| **Cột đầu là thứ người xem cần quyết định** | Bảng cảnh báo: Mức → Họ tên → Lý do → Hoạt động cuối |
| **Thứ tự sắp xếp phải nhìn thấy được**: chỉ xếp theo cột đang hiển thị và ghi dòng "Xếp theo: …" trên bảng | "Xếp theo: mức → số lý do → số ngày chưa vào môn (nhiều trước)" |
| **Tên cột bằng lời thường, có đơn vị** | "Bài đã nộp / đã tới hạn" thay cho "Bài tập (đã nộp)" |
| **Tối đa 7 cột hiển thị mặc định**; cột phụ cho vào nút "Thêm cột" | Ẩn cột Điểm và Điểm tiêu chí khỏi bảng cảnh báo |
| **Cột không áp dụng cho cả môn thì ẩn hẳn**, không lấp đầy bằng "chưa có dữ liệu" | Môn không có chuyên cần thì ẩn cột Vắng; huy hiệu "2/3 tiêu chí" ở đầu trang đã báo cho người xem |
| **Ô trống lẻ ghi "chưa có dữ liệu"** (chỉ khi cột vẫn có ý nghĩa với các dòng khác) | Một em chưa có bài tới hạn trong môn có bài tập |
| **Cột khó hiểu có dấu "?"** giải thích ngắn khi rê chuột | "Hoạt động cuối (?): lần muộn nhất trong nhật ký, nộp bài hoặc làm bài kiểm tra" |

### 2.3 Trang

| Quy tắc | Ví dụ |
|---|---|
| **Mỗi trang trả lời một câu hỏi chính**, ghi ngay dưới tên trang | Trang Cảnh báo: "Em nào trong lớp cần giúp, vì sao?" |
| **Tối đa 5 khối**; khối quan trọng nhất ở trên cùng | Xu hướng chuyển xuống dưới bảng cảnh báo |
| **Đầu trang ghi phạm vi dữ liệu** | "Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026" |
| **Bảng ma trận lớn có chế độ rút gọn**: mặc định chỉ hiện em Nguy cơ cao và Cần lưu ý, có nút "Hiện cả lớp"; màn hình dưới 768 px thay bằng danh sách | Bảng SV × tuần và SV × bài tập với lớp 124 SV |

### 2.4 Mẫu câu kết luận

Dòng kết luận **không viết tay** mà sinh từ số liệu theo mẫu cố định của từng khối, theo quy tắc dùng từ chung, và có câu thay thế cho ca đặc biệt.

**Quy tắc dùng từ:**

| Từ | Chỉ dùng khi |
|---|---|
| "phần lớn" | Trên 50%. Từ 50% trở xuống thì ghi số dạng "x/y (z%)" |
| "tăng", "giảm" | Chênh từ 2 điểm % trở lên; dưới 2 điểm ghi "gần như không đổi". Lớp dưới 20 SV thì so bằng số em ("tăng 2 em"), không so % |
| "cao nhất", "thấp nhất" | Chênh với hạng kế tiếp từ 2 điểm % trở lên; nếu không thì "A và B cao nhất (chênh dưới 2 điểm)" |
| "vì", "do" | Chỉ khi nói lý do của luật cảnh báo ("đỏ vì không vào môn"); không dùng để suy diễn nguyên nhân ngoài dữ liệu |
| Mẫu số | Luôn ghi kèm khi nêu tỷ lệ |

**Mẫu câu từng khối** (ví dụ trong ngoặc là số thật ngày 12/11 ở cấp toàn khoa, nếu có):

| Khối | Mẫu câu |
|---|---|
| KPI Nguy cơ cao (Tổng quan, Bộ môn) | "{n} lượt SV Nguy cơ cao ({p}%), {tăng / giảm / gần như không đổi} so với tuần trước." |
| Tỷ lệ Nguy cơ cao qua các tuần | "Cao nhất {max}% vào tuần {k} ({từ ngày}–{đến ngày}); hiện {p}%." (*"Cao nhất 37,8% vào tuần 6 (12/10–18/10); hiện 33,4%."*) |
| So sánh bộ môn / môn | "{Tên} có tỷ lệ Nguy cơ cao cao nhất ({p}%, {n} SV)." Môn dưới 20 SV không được chọn làm "cao nhất"; câu ghi thêm "(không tính lớp dưới 20 SV)" |
| Lý do bị cảnh báo | "Lý do gặp nhiều nhất: {tổ hợp} ({k}/{n} em Nguy cơ cao)." Nếu một lý do xuất hiện ở trên 50% số em Nguy cơ cao thì thêm: "Phần lớn em Nguy cơ cao ({p}%) có lý do {lý do}." (*"Lý do gặp nhiều nhất: chỉ vì không vào môn (285/751 em). Phần lớn em Nguy cơ cao (81%) có lý do không vào môn."*) |
| Bảng cảnh báo | "Xếp theo: mức → số lý do → số ngày chưa vào môn." |
| Ngưỡng của một em (Chi tiết SV) | "Em vượt ngưỡng {k}/{m} tiêu chí đang áp dụng: {danh sách}." |
| Bài tập của một em | "Đã nộp {a}/{b} bài đã tới hạn, {l} bài trễ." |
| Hoạt động của một em | "Trong 14 ngày qua, em thuộc nhóm {25% hoạt động ít nhất / giữa / 25% hoạt động nhiều nhất} lớp." |
| SV × bài tập (M2) | "Bài {tên} có nhiều em thiếu nhất ({k}/{n})." |
| SV × tuần (M1) | "{k} em không có hoạt động nào từ tuần {w} đến nay." (chỉ tính từ 2 tuần liên tiếp) |
| Tài nguyên ít mở (M4) | "{k} tài nguyên có dưới {p}% SV mở." |
| Tỷ lệ nộp bài qua thời gian | "Tỷ lệ nộp bài hiện {x}%, {tăng / giảm / gần như không đổi} so với 2 tuần trước." |
| Giờ đông (Lưu lượng) | "Giờ đông nhất: {h}h–{h+1}h, gấp {k} lần trung bình mỗi giờ." (*"13h–14h, gấp 3,1 lần trung bình mỗi giờ."*) |

**Câu thay thế cho ca đặc biệt:**

| Ca | Câu thay thế |
|---|---|
| Không có dữ liệu | "Chưa có dữ liệu {chỉ số} cho {môn / bộ môn} này." và ẩn biểu đồ |
| Các giá trị bằng nhau | "Các {bộ môn / môn} có tỷ lệ như nhau ({p}%)." |
| Lớp dưới 20 SV | "Lớp có {n} SV: mỗi em bằng {100/n} điểm %, tỷ lệ dễ dao động." |
| Không em nào Nguy cơ cao | "Không có em nào Nguy cơ cao." |
| Chưa đủ dữ liệu nhật ký (đầu kỳ) | "Chưa đủ 14 ngày nhật ký để đánh giá." |

### 2.5 Lý do các con số thiết kế

| Con số | Lý do |
|---|---|
| **Tối đa 5 khối mỗi trang** | Few định nghĩa dashboard là thông tin quan trọng nhất "trên một màn hình để theo dõi trong một cái nhìn"; Peraić & Grubišić (LAD-S) ghi nhận khái niệm này đã mở rộng từ một màn hình sang nhiều khung nhìn vì giới hạn không gian, nên giới hạn số khối là cách giữ tinh thần "một cái nhìn". Trên màn hình laptop 1366 × 768, một lần cuộn chứa khoảng 2 khối biểu đồ; 5 khối là khoảng 2–3 lần cuộn. Các trang hiện tại có 4–7 khối; 5 là mức các trang chính đạt được sau khi bớt / gộp mà không bỏ câu hỏi nào |
| **Tối đa 7 cột mỗi bảng** | Bảng cảnh báo hiện có 9 cột; bỏ 2 cột điểm (H7) còn đúng 7 cột thông tin người xem dùng. Với tên tiếng Việt, 7 cột vừa màn hình 1280 px không phải cuộn ngang |
| **Ngưỡng lớp nhỏ 20 SV** | Lớp dưới 20 SV thì một em đã bằng hơn 5 điểm %, lớn hơn ngưỡng 2 điểm dùng để nói "tăng / giảm" (mục 2.4): một em thay đổi là đủ làm lớp đó "nhảy hạng" |
| **Ngưỡng 2 điểm % cho "tăng / giảm"** | Ở lớp có sĩ số trung vị (47 SV), một em bằng khoảng 2,1 điểm %: chênh dưới 2 điểm là chưa tới một em |
| **Mốc thang màu M1: 0 / 1–5 / 6–20 / 21–50 / trên 50 lượt mỗi tuần** | Theo phân bố thật của 19.852 ô SV × tuần: 45% ô bằng 0, trung vị 2, phân vị 75 là 24, phân vị 90 là 49, lớn nhất 1.783. Thang liên tục sẽ bị vài em hoạt động rất nhiều kéo nhạt cả bảng |
| **Đường chia của biểu đồ 4 ô (M3)** | Lấy đúng ngưỡng của luật cảnh báo để biểu đồ khớp với mức: trục ngang chia ở 50% trung vị lớp (ngưỡng "tương tác thấp" của tiêu chí không vào môn), tối thiểu 1 lượt; trục dọc chia ở 80% bài đã nộp (ngưỡng "thiếu từ 20%" của tiêu chí bài tập) |

---

## 3. Bản đồ từng màn hình

Mỗi bảng dưới đây là **thứ tự khối mới từ trên xuống**. Mã ở cột "Thay đổi" tra ở mục 4: **H** = sửa hiển thị, **B** = thay biểu đồ, **M** = biểu đồ mới, **R** = bớt / gộp. "Giữ" là giữ nguyên chức năng, chỉ áp quy tắc mục 2. Mẫu câu kết luận của từng khối ở mục 2.4; căn cứ từ tài liệu ở mục 3.12.

### 3.1 Quản trị viên – Tổng quan (cấp Khoa) · `/admin`

**Câu hỏi chính:** *Khoa đang có bao nhiêu sinh viên cần giúp, ở bộ môn nào?*

| # | Tiêu đề mới (câu hỏi) | Nội dung | Bấm vào thì | Thay đổi |
|---|---|---|---|---|
| 0 | (thanh lọc) | Năm học, học kỳ, bộ môn; dòng phạm vi dữ liệu | – | Giữ, thêm dòng phạm vi |
| 1 | "Khoa có bao nhiêu sinh viên cần giúp?" | 4 thẻ: Tổng môn, SV đăng ký, **SV hoạt động 14 ngày qua**, SV Nguy cơ cao (kèm so với tuần trước) | Thẻ Nguy cơ cao → khối 3 lọc sẵn mức đỏ | **R3, B9** |
| 2 | "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?" | Thanh 3 màu của toàn khoa + đường % Nguy cơ cao theo tuần từ 27/09; chú thích "số bài tới hạn tăng dần theo học kỳ" | Nhấn đoạn màu → khối 3 tô nổi bộ môn cao hơn trung bình | **B1, B2, H4** |
| 3 | "Bộ môn nào cần chú ý?" | Quy mô, **% hoạt động 14 ngày**, phân bố mức rủi ro theo bộ môn, bảng tóm tắt; ghi số SV cạnh tên bộ môn | Nhấn bộ môn → trang Bộ môn | **B4, B9** |
| – | (liên kết) | "Lưu lượng hệ thống: xem trang Lưu lượng" | → trang Lưu lượng | **R2** |

### 3.2 Quản trị viên – Bộ môn (trang Khoa hiện tại) · `/admin/faculties/:id`

**Câu hỏi chính:** *Trong bộ môn này, môn nào cần chú ý?*

| # | Tiêu đề mới (câu hỏi) | Nội dung | Bấm vào thì | Thay đổi |
|---|---|---|---|---|
| 1 | "Bộ môn có bao nhiêu sinh viên cần giúp?" | Thẻ KPI của bộ môn kèm số toàn khoa | – | Giữ (trang này thành cấp Bộ môn: **H6**) |
| 2 | "Môn nào nhiều sinh viên Nguy cơ cao nhất?" | Thanh ngang, ghi sĩ số cạnh tên môn, ký hiệu lớp dưới 20 SV; hai lựa chọn: **Xếp theo tỷ lệ / theo số em**, **Ẩn lớp dưới 20 SV** | Nhấn môn → trang Môn học | **B4**, tách thành khối riêng |
| 3 | "Môn nào sinh viên ít hoạt động, ít nộp bài?" | So sánh các môn theo **% hoạt động 14 ngày** / Nộp bài, đường trung bình bộ môn | Nhấn môn → trang Môn học | **B9, R4** |
| 4 | "Tỷ lệ Nguy cơ cao của bộ môn thay đổi thế nào qua các tuần?" | Thanh 3 màu + đường % Nguy cơ cao | – | **B1, B2, H4**, chuyển xuống |
| 5 | "Danh sách môn" | Bảng: Môn (sĩ số), % Nguy cơ cao, **Tiêu chí đánh giá (3/3 hay 2/3)**, Luật cảnh báo, nút Xem SV | Xem SV → trang Môn học | Giữ, thêm cột **H9** |

### 3.3 Quản trị viên – Môn học · `/admin/courses/:id` (chỉ xem)

Bố cục **giống trang Cảnh báo của giảng viên** (mục 3.6), bỏ các nút gửi tin và đổi luật. Hai trang dùng chung tiêu đề và thứ tự khối để người xem không phải học hai cách đọc.

### 3.4 Quản trị viên – Lưu lượng · `/admin/traffic`

**Câu hỏi chính:** *Hệ thống đông vào lúc nào, nên bảo trì lúc nào?*

| # | Tiêu đề mới (câu hỏi) | Nội dung | Bấm vào thì | Thay đổi |
|---|---|---|---|---|
| 0 | (thanh lọc) | Khoảng ngày: ngày 12/11 (đến 15:00), 7 ngày, 30 ngày, cả giai đoạn; dòng phạm vi dữ liệu | – | **H2, H3** |
| 1 | "Đông nhất và vắng nhất vào lúc nào?" | 3 thẻ **so sánh**: Giờ đông nhất (gấp mấy lần trung bình mỗi giờ) · Khung vắng nhất · Lượt hoạt động trong khoảng so với khoảng trước đó | – | **R8, H1** (bỏ thẻ Online hiện tại và các thẻ số tuyệt đối) |
| 2 | "Hệ thống bận theo giờ ra sao?" | Hai biểu đồ nhỏ chung trục thời gian: lượt hoạt động / giờ và người online / giờ; vùng tô giờ cao điểm | – | **B3** |
| 3 | "Nên bảo trì vào giờ nào?" | Bảng màu giờ × thứ; kết luận giờ đông nhất / khung vắng nhất kèm chú thích giới hạn dữ liệu | – | **H10** |
| 4 | "10 giờ đông người nhất là khi nào?" | Bảng Top 10 | – | Giữ, chuyển xuống |

### 3.5 Quản trị viên – Báo cáo, Danh mục, Hệ thống

| Màn hình | Câu hỏi chính | Thay đổi |
|---|---|---|
| **Báo cáo** | "Tôi cần xuất số liệu gì, cho ai?" | Giữ quy trình 4 bước. Thêm dòng phạm vi dữ liệu; báo cáo cảnh báo thêm cột "Tiêu chí đánh giá (3/3 hay 2/3)" (**H9**) |
| **Danh mục** | "Môn nào do ai dạy, và môn nào đang dùng Moodle chỉ như kho tài liệu?" | Thêm các cột mức độ dùng Moodle vào bảng môn đang có (**M6**), không thêm trang |
| **Quản lý người dùng, Nhật ký ETL, Sao lưu và phục hồi, Kênh gửi tin** | Quản trị kỹ thuật, không phải trực quan hóa | Giữ; chỉ áp quy tắc bảng (mục 2.2) |

### 3.6 Giảng viên – Cảnh báo · `/teacher/courses/:id/risk`

**Câu hỏi chính:** *Em nào trong lớp cần giúp, vì sao?*

| # | Tiêu đề mới (câu hỏi) | Nội dung | Bấm vào thì | Thay đổi |
|---|---|---|---|---|
| 0 | (đầu trang) | Huy hiệu "Đánh giá 3/3 tiêu chí" hoặc "2/3 tiêu chí · Không có dữ liệu chuyên cần"; dòng phạm vi dữ liệu | – | **H9** |
| 1 | "Lớp có bao nhiêu em cần giúp?" | 3 thẻ mức kèm so với tuần trước + thanh 3 màu | Nhấn thẻ / đoạn màu → lọc bảng khối 3 | **B1** |
| 2 | "Các em bị cảnh báo vì lý do gì?" | Cột ngang theo tổ hợp lý do bằng lời, xếp từ nhiều xuống ít | Nhấn hàng → lọc bảng khối 3 | **B5, R1** |
| 3 | "Em nào cần liên hệ trước?" | Hai thẻ chuyển: **Danh sách** (Mức, Họ tên, Lý do, Hoạt động cuối, Bài đã nộp / đã tới hạn, Vắng nếu môn có chuyên cần; dòng "Xếp theo: …") và **Biểu đồ 4 ô** (không vào môn hay vào mà không nộp). Chú thích về phạm vi nhật ký | Nhấn dòng / chấm → cửa sổ Chi tiết sinh viên | **H5, H7, H8, M3** |
| 4 | "Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?" | Đường % Nguy cơ cao (+ % Cần lưu ý nét mờ) từ 27/09; vạch đổi luật; chú thích "số bài tới hạn tăng dần theo học kỳ" | – | **B2, H4**, chuyển xuống dưới bảng |

### 3.7 Cửa sổ Chi tiết sinh viên (dùng chung cho cả hai vai trò)

**Câu hỏi chính:** *Vì sao em này bị xếp mức này, và nên làm gì?*

| # | Tiêu đề mới (câu hỏi) | Nội dung | Thay đổi |
|---|---|---|---|
| 1 | (đầu cửa sổ) | Mức + "Đỏ vì: …" + lý do bằng lời; hoạt động cuối | **H8** |
| 2 | "Em đang ở đâu so với ngưỡng cảnh báo?" | Mỗi tiêu chí một thanh trên nền 3 vùng màu có chữ; tiêu chí không áp dụng ghi rõ lý do. Bảng số ở chế độ "Bảng" | **B7** |
| 3 | "Em có nộp bài đúng hạn không?" | Dòng thời gian bài tập: hạn nộp, lúc nộp, "Chưa nộp" | **M5, R7** |
| 4 | "Em có học đều và so với lớp thế nào?" | Đường hoạt động theo tuần + đường "Trung bình lớp" nét đứt; câu nhóm hoạt động ("thuộc nhóm 25% hoạt động ít nhất lớp"); cột em cạnh cột trung bình lớp ở chế độ "Bảng" | **B6, B8, R9** (gộp hai khối) |
| 5 | "Đã làm gì với em này?" | Lịch sử cảnh báo và Can thiệp trước đây, thu gọn mặc định; 4 nút hành động | Giữ, gộp hai mục thành một |

Khối dữ liệu mạnh (bài tập, khối 3) đứng trước khối nhật ký (khối 4).

### 3.8 Giảng viên – Tiến độ lớp · `/teacher/courses/:id/progress`

**Câu hỏi chính:** *Lớp đang học tới đâu, phần nào bị bỏ lại?*

| # | Tiêu đề mới (câu hỏi) | Nội dung | Bấm vào thì | Thay đổi |
|---|---|---|---|---|
| 1 | "Lớp đang học thế nào?" | Thẻ: SV đang học · SV hoạt động 7 ngày qua · Nộp bài x% (a/b bài) · Chuyên cần (chỉ khi môn có dữ liệu) | – | **R5** |
| 2 | "Bài nào cả lớp đang bỏ, em nào hay thiếu?" | Bảng SV × bài tập, ô có ký hiệu ✓ ! ✗ –; cuối cột "thiếu 15/60"; mặc định chỉ em Nguy cơ cao và Cần lưu ý, nút "Hiện cả lớp"; điện thoại: danh sách "em – các bài thiếu" | Nhấn hàng → Chi tiết sinh viên | **M2** |
| 3 | "Em nào không hoạt động từ tuần nào?" | Bảng màu SV × tuần, thang 5 mức có chú thích chữ; dòng cuối là tổng số em hoạt động mỗi tuần; rút gọn như khối 2 | Nhấn hàng → Chi tiết sinh viên | **M1, R6** |
| 4 | "Nội dung nào sinh viên bỏ qua?" | Hai thẻ chuyển: **Theo chương** (đang có) và **Theo tài nguyên** (% SV đã mở, xếp từ thấp lên) | – | Giữ + **M4** |
| 5 | "Tỷ lệ nộp bài thay đổi thế nào?" | Đường tỷ lệ nộp bài (và chuyên cần nếu có) theo thời gian | – | Giữ, đổi tiêu đề |

### 3.9 Giảng viên – Thiết lập cảnh báo, Can thiệp

| Màn hình | Câu hỏi chính | Thay đổi |
|---|---|---|
| **Thiết lập cảnh báo** | "Luật cảnh báo của môn nên chặt hay lỏng đến đâu?" | Giữ. Khối "Tác động nếu áp dụng" đổi tiêu đề thành "Nếu lưu luật này, bao nhiêu em đổi mức?"; ghi rõ tiêu chí nào không áp dụng được ở môn này (**H9**) |
| **Can thiệp** | "Em nào chưa được liên hệ, tin đã tới chưa?" | Giữ 4 thẻ. Thẻ "Cần liên hệ" đặt tiêu đề "Em nào Nguy cơ cao chưa được liên hệ?"; áp quy tắc bảng |

### 3.10 Dùng chung – Đăng nhập, Tài khoản, Trợ giúp

Giữ nguyên. Trang Trợ giúp cập nhật theo tiêu đề mới của các khối.

### 3.11 Tổng hợp số khối mỗi trang

| Trang | Trước | Sau |
|---|---:|---:|
| Tổng quan | 5 | 3 (+ liên kết) |
| Bộ môn | 4 | 5 (tách khối "Môn nào nhiều SV Nguy cơ cao nhất?") |
| Môn học / Cảnh báo | 4 | 4 |
| Lưu lượng | 4 | 4 |
| Chi tiết sinh viên | 7 | 5 |
| Tiến độ lớp | 5 | 5 |

### 3.12 Căn cứ từ 7 bài báo

| Khối / thay đổi | Bài báo | Phát hiện hoặc khuyến nghị được hiện thực |
|---|---|---|
| Trang Cảnh báo (3.6) nối với Can thiệp (3.9) | Pan et al. (2024), tổng quan 27 nghiên cứu | Dashboard là loại can thiệp phổ biến nhất; nên làm can thiệp **đa chức năng**: hệ thống phát hiện đi kèm dashboard hoặc hệ thống nhắc. Web nối cảnh báo → soạn tin → nhắc tự động |
| Nhắc tự động theo giờ cố định (Can thiệp) | Pan et al. (2024) | Gửi thông báo vào giờ cố định mỗi ngày có thể tác động tốt đến quản lý thời gian. Web không gửi 22:00–06:00, hẹn lại 07:00 |
| Phân tán 4 ô (M3), thứ hạng theo nhóm (B6) | Einhardt et al. (2016) – MAD; Cechinel et al. (2021) – MAD2 | MAD có biểu đồ phân tán chọn được hai chỉ số; MAD2 mô tả MAD tính độ lệch chuẩn để phát hiện em dưới ngưỡng chung của lớp. Web so em với trung vị lớp |
| Giờ đông / giờ vắng (3.4), bảng màu SV × tuần (M1) | Einhardt et al. (2016) – MAD | MAD có "truy cập theo các giờ trong các ngày trong tuần" và "truy cập theo ngày" |
| Tài nguyên ít mở (M4) | Einhardt et al. (2016) – MAD | MAD nhằm tìm tài nguyên, hoạt động được truy cập nhiều hoặc ít |
| Cảnh báo sớm dựa trên số lượt tương tác (3.6) | Cechinel et al. (2021) – MAD2 | Chỉ số lượt tương tác đã đủ cho dự đoán chấp nhận được. Web dùng luật minh bạch thay mô hình học máy để giải thích được từng em (khác biệt có chủ ý) |
| Tiến độ lớp (3.8) | Alonso-Fernández et al. (2024) | Plugin trực quan hóa tiến độ cho giảng viên theo thời gian thực trên dữ liệu Moodle |
| Bảng SV × bài tập (M2), tô sáng liên kết (2.1) | Xin & Singh (2021) | Dashboard chia theo bài tập / bài kiểm tra / dự án / chuyên cần; chọn em ở bảng thì em đó được tô sáng ở các biểu đồ |
| Hành vi theo thời gian (M1, khối 4 của 3.7) | Sigua et al. (2020) | Đề xuất dashboard theo dõi hành vi trước, trong và sau buổi học để phát hiện sớm em có nguy cơ bỏ học |
| Cách chứng minh (mục 6) | Peraić & Grubišić – LAD-S | LAD-S được đánh giá bằng khảo sát người dùng (SUS, dễ dùng, độ rõ của dữ liệu). Đồ án không có người dùng nên thay bằng thước đo khách quan ở mục 6.2 |

---

## 4. Chi tiết các thay đổi

Cột "Cần làm": **Giao diện** = chỉ sửa giao diện, số liệu đã có trong API · **API** = thêm truy vấn ở backend trên dữ liệu phân tích đã có · **ETL** = thêm bước tính trong ETL từ dữ liệu Moodle gốc rồi chạy lại `backfill`.

### 4.1 Sửa cách hiển thị (H)

| Mã | Chức năng | Vấn đề (đã kiểm chứng) | Cách sửa | Hiện trạng | Cần làm |
|---|---|---|---|---|---|
| **H1** | Online hiện tại | Dữ liệu cố định nên con số đứng yên (11 người, khung 14:55–15:00 ngày 12/11) dù tự làm mới mỗi 60 giây; số này đếm **mọi người dùng**. Con số của một khung 5 phút không trả lời được hệ thống bận đến đâu | Bỏ thẻ ở cả Tổng quan và Lưu lượng (R3, R8); số người online chỉ còn trong biểu đồ theo giờ; bỏ tự làm mới khi đồng hồ hệ thống cố định | Chưa có | Giao diện |
| **H2** | Chỉ số "hôm nay" | Ngày 12/11 chỉ có dữ liệu tới 15:00 | "Ngày 12/11 (tính đến 15:00)" | Chưa có | Giao diện |
| **H3** | Lọc 90 ngày | Dữ liệu chỉ có 61 ngày (13/09 → 12/11/2026) | Bỏ 90 ngày, thêm "Cả giai đoạn" và dòng phạm vi | Chưa có | Giao diện |
| **H4** | Đồ thị tỷ lệ theo tuần | (1) Đã ẩn trước 20/09 (7 ngày nhật ký) nhưng tiêu chí "không vào môn" xét **14 ngày**, nên tuần 20–26/09 vẫn thiếu: tỷ lệ "chưa từng vào" 12,3% ngày 26/09 so với 4,3% ngày 12/11. (2) Số bài đã tới hạn tăng dần theo học kỳ nên tỷ lệ đỏ có thể tăng mà sinh viên không sa sút; câu hỏi "tốt lên hay xấu đi" dẫn tới kết luận nhân quả dữ liệu không chứng minh được | Lùi mốc tới **27/09**; đổi tiêu đề thành "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?"; chú thích "số bài tới hạn tăng dần theo học kỳ" | Có một phần | API (số ngày khởi động 7 → 14) + Giao diện |
| **H5** | Môn không có chuyên cần | 29/38 môn không chấm được (16 không có mục điểm danh, 8 có mục nhưng chưa có điểm, 5 điểm danh dưới 3 buổi). Áp quy tắc ô trống thì cột Vắng sẽ toàn chữ "chưa có dữ liệu" | **Ẩn hẳn cột Vắng** ở môn không có chuyên cần; ghi lý do theo môn trong huy hiệu (H9) | Có một phần (trang Tiến độ đã ghi "môn mới điểm danh N buổi") | Giao diện |
| **H6** | Cấp Toàn trường và cấp Khoa | Một khoa nên hai cấp gần trùng | Tổng quan thành cấp **Khoa**; trang Khoa thành cấp **Bộ môn**: Khoa → Bộ môn → Môn → Sinh viên | Có một phần (Tổng quan đã tự so sánh bộ môn) | Giao diện |
| **H7** | Cột Điểm 0–100 và thứ tự bảng cảnh báo | Điểm mâu thuẫn với mức: Cần lưu ý có điểm 15–54, Nguy cơ cao có điểm 30–100; **231 lượt Nguy cơ cao có điểm thấp hơn 54**. Bảng đang xếp mức → điểm, nên thứ tự trong nhóm đỏ phụ thuộc số tiêu chí áp dụng được chứ không theo mức độ cần giúp: 285 em đỏ chỉ vì không vào môn có điểm 30 (12 em), 46 (210 em, môn không chấm chuyên cần) hoặc 100 (63 em, môn chỉ chấm được 1 tiêu chí) | Ẩn cột Điểm và Điểm tiêu chí. **Xếp theo thứ nhìn thấy được**: mức → số lý do → số ngày chưa vào môn (nhiều trước); ghi dòng "Xếp theo: …" | Có một phần (đã có cột Lý do) | API (đổi thứ tự sắp xếp) + Giao diện |
| **H8** | Đỏ chỉ vì một tiêu chí | 285/751 lượt Nguy cơ cao (38%) chỉ vì không vào môn; 607/751 (81%) có lý do không vào môn | Ghi "Đỏ vì: không vào môn" cạnh mức; chú thích: "Nhật ký chỉ ghi hoạt động trong môn; bài đã nộp và bài kiểm tra đã làm vẫn được tính là có hoạt động" | Có một phần (lý do đã hiện) | Giao diện |
| **H9** | Môn không chấm đủ 3 tiêu chí | 30/38 môn: 27 môn chấm 2/3, 3 môn chấm 1/3 (8 môn chấm đủ 3/3). 29 môn không chấm được chuyên cần, 4 môn chưa có bài tới hạn; người xem không biết mức rủi ro dựa trên ít dữ liệu hơn | Huy hiệu "Đánh giá 2/3 tiêu chí · {lý do}" ở đầu trang môn, cột tương ứng ở bảng môn và báo cáo | Chưa có | Giao diện |
| **H10** | Kết luận khung giờ bảo trì | Rút từ nhật ký trong môn, không gồm đăng nhập, trang chủ, ứng dụng điện thoại | Chú thích ngay dưới kết luận: "Tính từ hoạt động trong các môn học; hoạt động ngoài môn (đăng nhập, trang chủ, ứng dụng) không có trong dữ liệu" | Chưa có | Giao diện |

### 4.2 Thay biểu đồ khó đọc (B)

| Mã | Hiện tại | Vấn đề | Thay bằng | Hiện trạng | Cần làm |
|---|---|---|---|---|---|
| **B1** | Biểu đồ tròn mức rủi ro (mọi cấp) | Toàn khoa 33,4 / 32,1 / 34,5% gần bằng nhau; mắt so góc kém hơn so độ dài (Cleveland & McGill 1984) | Một thanh ngang chia 3 màu, ghi số và % trên từng đoạn; cùng kiểu ở mọi cấp | Chưa có | Giao diện |
| **B2** | Xu hướng 3 đường % | Ba đường luôn cộng lại 100% nên thừa một đường | Đường % Nguy cơ cao là chính, đỉnh có nhãn số; giữ % Cần lưu ý nét mờ | Chưa có | Giao diện |
| **B3** | Biểu đồ 2 trục (lượt hoạt động + người online) | Hai trục co giãn tùy ý, dễ tạo cảm giác hai đại lượng liên quan | Hai biểu đồ nhỏ trên dưới, chung trục thời gian | Chưa có | Giao diện |
| **B4** | % Nguy cơ cao theo môn / bộ môn | Đã nằm ngang và xếp từ cao xuống nhưng không ghi sĩ số. Sĩ số 7–124 SV (trung vị 47); 4 môn dưới 20 SV, 2 môn dưới 10 SV. Khi nhiều môn chỉ hiện 10 môn đầu; ký hiệu "lớp nhỏ" chỉ cảnh báo, không ngăn lớp nhỏ chiếm chỗ | Ghi sĩ số cạnh tên; ký hiệu lớp dưới 20 SV; thêm lựa chọn **"Ẩn lớp dưới 20 SV"** và **"Xếp theo số em Nguy cơ cao"**. Lý do ngưỡng 20 ở mục 2.5 | Có một phần | Giao diện |
| **B5** | Biểu đồ tròn + số SV theo tiêu chí (trang Cảnh báo) | Không cho biết em bị cảnh báo vì tổ hợp lý do nào | Cột ngang "Lý do bị cảnh báo", mỗi hàng một tổ hợp bằng lời, xếp từ nhiều xuống ít. Toàn khoa: chỉ không vào môn 285, không vào môn + thiếu bài 187, tương tác thấp + thiếu bài 117, … | Chưa có | Giao diện (điểm từng tiêu chí đã có trong API) |
| **B6** | So sánh SV với trung bình lớp | Đã có cột "Trung bình lớp" cạnh cột em, nhưng không biết em đứng ở đâu. Thứ hạng cụ thể ("45/60") dựa trên số lượt (độ tin cậy trung bình) và có nhiều em bằng nhau | **Nói theo nhóm**: "thuộc nhóm 25% hoạt động ít nhất / giữa / 25% nhiều nhất lớp trong 14 ngày qua"; đặt sau khối bài tập | Có một phần | API |
| **B7** | Bảng phân tích điểm C1 / C2 / C3 | Phải đọc số và tự so với ngưỡng | Thanh ngang trên nền 3 vùng màu có chữ, đánh dấu vị trí của em; giữ bảng số ở chế độ "Bảng" | Chưa có | Giao diện |
| **B8** | Đường hoạt động theo tuần | Không biết mức đó cao hay thấp so với lớp | Thêm đường nét đứt "Trung bình lớp" | Chưa có | API |
| **B9** | "SV tương tác" / "Tỷ lệ tương tác" (Tổng quan, Bộ môn) | Đã bão hòa: tỷ lệ có ít nhất một hoạt động có trung vị theo môn 99,1% (thấp nhất 57,1%), nên gần như không phân biệt được bộ môn hay môn | Thay bằng **"% SV hoạt động trong 14 ngày qua"** (trung vị theo môn 81,2%, dao động 0–100%). Số lượt 14 ngày đã được tính sẵn cho tiêu chí không vào môn | Chưa có | API |

### 4.3 Biểu đồ mới (M)

Tất cả lấy từ dữ liệu Moodle đã có, không cần xin thêm bảng. Mỗi biểu đồ **thay** một khối cũ hoặc nằm trong khối có sẵn (vị trí ở mục 3).

| Mã | Biểu đồ | Đặt ở | Cách làm cho dễ đọc | Cần làm |
|---|---|---|---|---|
| **M1** | Bảng màu SV × tuần: mỗi hàng một em, mỗi cột một tuần | Tiến độ lớp, thay "Sinh viên hoạt động" | Thang **5 mức cố định**: 0 / 1–5 / 6–20 / 21–50 / trên 50 lượt, một sắc xanh dương, chú thích bằng chữ; "ô xám = chưa có nhật ký"; hàng xếp theo mức rủi ro; rút gọn và hiển thị điện thoại theo mục 2.3 | **Giao diện / API** khi tô theo số lượt xem / thao tác mỗi tuần (đã lưu cho từng SV, có cờ tuần chưa có nhật ký). **ETL** nếu muốn tô theo số ngày vào môn |
| **M2** | Bảng SV × bài tập | Tiến độ lớp, khối thứ 2 | Ô có ký hiệu ✓ đúng hạn, ! trễ, ✗ thiếu, – chưa tới hạn, màu xanh dương / cam / đỏ đậm / xám; cuối cột "thiếu 15/60"; rút gọn và hiển thị điện thoại theo mục 2.3 | **API**: chi tiết từng bài đã lưu cho từng SV, cần API gộp cả lớp |
| **M3** | Phân tán chia 4 ô: ngang là số lượt truy cập 14 ngày, dọc là % bài đã nộp | Cảnh báo, thẻ chuyển cạnh bảng | Đường chia theo ngưỡng của luật (mục 2.5): ngang ở 50% trung vị lớp, **tối thiểu 1 lượt** (9/38 môn có trung vị bằng 0); dọc ở 80% bài đã nộp. Tên ô: "Ổn", "Vào nhiều nhưng không nộp", "Ít vào nhưng vẫn nộp", "Không vào, không nộp". Em chưa có bài tới hạn (254 lượt toàn khoa) không vẽ, ghi "{N} em chưa có bài tới hạn, không hiển thị". Ý tưởng phân tán hai chỉ số từ MAD; chia 4 ô và đặt tên là đề xuất của đồ án | **Giao diện / API** |
| **M4** | Tài nguyên ít người mở nhất | Tiến độ lớp, thẻ chuyển "Theo tài nguyên" | Cột ngang "% SV đã mở", xếp từ thấp lên; ghi chú "tính từ 13/09/2026" | **ETL** (hiện chỉ tính theo chương) |
| **M5** | Dòng thời gian bài tập: mỗi bài một hàng, chấm hạn nộp và chấm lúc nộp | Chi tiết sinh viên, thay danh sách bài tập | "◆ hạn nộp · ● lúc nộp"; bài thiếu ghi "Chưa nộp"; bài không đặt hạn ghi rõ đang dùng hạn khóa nộp hay hạn chấm bài (mục 5) | **Giao diện**: dữ liệu đã có |
| **M6** | Mức độ dùng Moodle của từng môn: số bài tập, số bài kiểm tra, số tài nguyên, ngày thêm hoạt động gần nhất, số ngày giảng viên vào môn | Danh mục, thêm cột vào bảng môn | Ô giá trị thấp tô nhạt kèm số; kết luận "3/38 môn không có bài tập hay bài kiểm tra nào trên Moodle" (đếm nội dung sinh viên nhìn thấy). Giới hạn: Moodle chỉ lưu ngày **thêm** hoạt động, không lưu ngày sửa; số ngày giảng viên vào môn chỉ tính từ 13/09 | **ETL** |

### 4.4 Bớt và gộp (R)

| Mã | Bớt / gộp | Lý do |
|---|---|---|
| **R1** | Bỏ biểu đồ tròn và khối "số SV theo tiêu chí" ở trang Cảnh báo, thay bằng B1 + B5 | Hai khối cùng trả lời "bao nhiêu em, vì sao" nhưng không cho biết tổ hợp lý do |
| **R2** | Bỏ khối Lưu lượng và Giờ đông / giờ vắng khỏi trang Tổng quan, thay bằng một liên kết | Trùng trang Lưu lượng; dữ liệu lưu lượng yếu, không phải câu hỏi chính của trang Tổng quan |
| **R3** | Bỏ thẻ "Online hiện tại" và "Giờ nhiều hoạt động nhất hôm nay" khỏi Tổng quan | Thuộc về trang Lưu lượng; số online đứng yên với dữ liệu cố định |
| **R4** | Bỏ lựa chọn "Chuyên cần" khỏi so sánh các môn | Chỉ 9/38 môn có dữ liệu, so sánh không có nghĩa |
| **R5** | Gộp thẻ "Tiến độ lớp" (các thanh tỷ lệ) vào hàng thẻ KPI của trang Tiến độ | Hai khối cùng nói về tỷ lệ của lớp |
| **R6** | Thay biểu đồ "Sinh viên hoạt động" bằng M1 (dòng tổng ở cuối giữ đúng thông tin cũ) | M1 cho biết cả tổng lẫn từng em |
| **R7** | Thay danh sách bài tập dạng chip trong Chi tiết sinh viên bằng M5 | Cùng dữ liệu, M5 cho thấy thêm khoảng cách giữa hạn và lúc nộp |
| **R8** | Bỏ thẻ "Online hiện tại" và các thẻ số tuyệt đối ở trang Lưu lượng, thay bằng thẻ so sánh | Lưu lượng là dữ liệu yếu (mục 1); số tuyệt đối của một khung 5 phút đã cố định không trả lời được câu hỏi của trang |
| **R9** | Gộp "Đường hoạt động theo tuần" và "So sánh với trung bình lớp" trong Chi tiết sinh viên thành một khối | Cùng trả lời "em hoạt động thế nào so với lớp"; đưa cửa sổ về 5 khối |

---

## 5. Kết quả kiểm tra code đọc dữ liệu gốc

Phần này **không sửa dữ liệu**. Chỗ đã đúng ghi vào báo cáo như một điểm mạnh; chỗ cần sửa chỉ sửa câu truy vấn rồi chạy lại `backfill`, dữ liệu gốc giữ nguyên.

| Chỗ kiểm tra | Code hiện tại | Kết luận |
|---|---|---|
| Múi giờ khi gom theo giờ / thứ | Đổi Unix time sang giờ Việt Nam (`Asia/Ho_Chi_Minh`) trong mọi câu gom theo giờ, ngày | **Đúng** |
| Chỉ đếm sinh viên (cảnh báo, tiến độ) | Chỉ lấy người có vai trò `student` trong môn; bỏ sự kiện ẩn danh | **Đúng** |
| Lưu lượng và số người online | Cố ý đếm **mọi người dùng** (lưu lượng là của cả hệ thống). Nhưng "lượt hoạt động / giờ" đang tính cả 1.439 sự kiện không gắn người dùng (`userid = 0`) và 182 sự kiện do tác vụ tự động sinh ra (`origin = 'cli'`), dưới 0,5% | **Nên sửa nhỏ**: loại hai loại sự kiện này; nhãn ghi "người dùng", không ghi "sinh viên" |
| Ghi danh còn hiệu lực | `user_enrolments.status = 0`, `enrol.status = 0`, trong khoảng `timestart`–`timeend`; loại thêm tài khoản đã xóa hoặc bị khóa | **Đúng** (chặt hơn yêu cầu) |
| Bài đã nộp | `assign_submission.latest = 1` và `status = 'submitted'`, nộp trước mốc 12/11; bài nhóm lấy bài nộp của nhóm; bài giới hạn theo nhóm chỉ tính cho SV trong nhóm | **Đúng** |
| Bài không đặt hạn nộp (`duedate = 0`) | 98/511 bài (38 môn). Code **cố ý** dùng hạn khóa nộp (`cutoffdate`), không có thì hạn chấm bài (`gradingduedate`); không có cả ba thì không tính. 86 bài có hạn thay thế | **Đúng, có chủ ý**: hạn chấm luôn sau hạn nộp dự kiến nên không tính thiếu oan sớm; bỏ hẳn sẽ mất 86 bài. Ghi quy tắc và lý do vào báo cáo |
| Bài kiểm tra (quiz) | Quiz có ngày đóng là một bài cần làm; "đã nộp" là có lượt làm hoàn thành trước mốc 12/11 | **Đúng** |
| Lần hoạt động cuối | Mốc muộn nhất giữa nhật ký, bài nộp và lượt làm bài kiểm tra (vì nhật ký chỉ có từ 13/09) | **Đúng**: SV có nộp bài nhưng không có dòng nhật ký không bị coi là "chưa từng vào" |
| Chuyên cần từ sổ điểm | Không đoán cột theo tên: lấy mục điểm do plugin Điểm danh tạo (`grade_items.itemmodule = 'attendance'`), tỷ lệ = (điểm − tối thiểu) / (tối đa − tối thiểu). Trong **38 môn**: 25 mục ở 22 môn, gồm 9 môn được chấm, 5 môn điểm danh dưới 3 buổi, 8 môn có mục nhưng chưa có điểm nào; 16 môn không có mục. (Trên cả 173 môn đã nạp: 132 mục ở 112 môn) | **Đúng**. Đưa danh sách 25 mục (môn, tên mục, số điểm đã nhập, số buổi đã điểm danh) vào phụ lục để chứng minh |

---

## 6. Cách chứng minh khi không có người dùng đánh giá

Thứ tự từ bằng chứng mạnh nhất (ai kiểm lại cũng ra cùng kết quả) đến yếu nhất (tự chấm).

1. **Đối chiếu số liệu bằng SQL.** Chọn 3–5 sinh viên và 2 môn, tính tay từng chỉ số bằng câu SQL viết thẳng trên các bảng `mdl_*`, đặt cạnh số web hiển thị. **Bắt buộc làm lại**: các ca đối soát tự động trước đây chạy trên dữ liệu mô phỏng và đã bị xóa cùng dữ liệu đó, nên hiện chưa có lần đối chiếu nào trên dữ liệu thật.
2. **Đếm thao tác để trả lời câu hỏi** (thước đo khách quan). Với mỗi câu hỏi dưới đây, đếm số lần nhấn, số trang phải mở và việc người dùng có phải tự tính hay không, trên ba môi trường: Moodle mặc định (vai trò giảng viên / quản trị), web trước khi sửa, web sau khi sửa. Câu Moodle không trả lời được thì ghi "không làm được trong Moodle mặc định" và nêu lý do. Ghi lại cách đếm (từ trang nào, dừng khi nào) để người khác đếm lại được.

   | # | Câu hỏi | Moodle | Web trước | Web sau |
   |---|---|---|---|---|
   | T1 | Tìm 5 em cần liên hệ trước trong một môn | đo khi làm | đo khi làm | đo khi làm |
   | T2 | Biết vì sao một em bị cảnh báo | đo khi làm | đo khi làm | đo khi làm |
   | T3 | Biết bài nào cả lớp thiếu nhiều nhất | đo khi làm | đo khi làm | đo khi làm |
   | T4 | Biết bộ môn nào có tỷ lệ Nguy cơ cao cao nhất | đo khi làm | đo khi làm | đo khi làm |
   | T5 | Biết em nào không hoạt động từ 2 tuần trở lên | đo khi làm | đo khi làm | đo khi làm |
   | T6 | Chọn khung giờ bảo trì | đo khi làm | đo khi làm | đo khi làm |

3. **Bảng lý do cho từng khối.** Mục 3 đã có câu hỏi, nội dung và căn cứ tài liệu (3.12) của từng khối; mục 2.5 đã có lý do của các con số thiết kế. Bổ sung cho mỗi khối: vì sao chọn kiểu biểu đồ này, nguyên lý trích dẫn (Cleveland & McGill; Few; Munzner).
4. **Ảnh chụp trước / sau** cho từng màn hình ở mục 3, đặt cạnh nhau trong báo cáo.
5. **Tự đánh giá theo bộ heuristic trực quan hóa đã công bố** (10 heuristic của Forsell & Johansson 2010), chấm trước và sau khi sửa. Đây là tự chấm nên chỉ dùng làm bằng chứng bổ sung cho mục 6.1 và 6.2.

---

## 7. Thứ tự thực hiện

1. **Đối chiếu SQL** (mục 6.1) và **sửa nhỏ phần lưu lượng** (mục 5), để mọi con số đúng trước khi sửa giao diện.
2. **Đếm thao tác trên web hiện tại và trên Moodle** (cột "Moodle" và "Web trước" của mục 6.2), **chụp ảnh "trước"**: phải làm trước khi sửa giao diện.
3. **Bớt và gộp** (R1–R9) cùng **quy tắc chung và mẫu câu kết luận** (mục 2): làm trang gọn lại trước khi thêm gì.
4. **Sửa cách hiển thị** (H1–H10).
5. **Thay biểu đồ** (B1–B9).
6. **Biểu đồ mới đã có sẵn dữ liệu** (M5, M2, M1 và M3 theo số lượt), xếp theo độ mạnh dữ liệu: bài tập trước, nhật ký sau.
7. **Biểu đồ mới cần ETL** (M4, M6).
8. **Đếm thao tác "Web sau", chụp ảnh "sau", tự đánh giá heuristic** (mục 6.2–6.5).

---

## Tài liệu tham khảo

| Trích dẫn | Dùng cho | Trạng thái |
|---|---|---|
| Pan, Z., Biegley, L., Taylor, A. & Zheng, H. (2024). *A Systematic Review of Learning Analytics–Incorporated Instructional Interventions on Learning Management Systems*. Journal of Learning Analytics 11(2), 52–72. doi:10.18608/jla.2023.8093 | Can thiệp đa chức năng, nhắc theo giờ cố định | Đã đối chiếu bản gốc trong `SPEC/` |
| Cechinel, C. et al. (2021). *A Learning Analytics Dashboard for Moodle: Implementing Machine Learning Techniques to Early Detect Students at Risk of Failure* (MAD2) | So em với ngưỡng chung của lớp; cảnh báo sớm từ số lượt tương tác | Đã đối chiếu bản gốc trong `SPEC/` |
| Einhardt, L., Tavares, T. A. & Cechinel, C. (2016). *Moodle Analytics Dashboard: A Learning Analytics tool to visualize users interactions in Moodle* (MAD). IEEE | Phân tán hai chỉ số; truy cập theo giờ trong tuần; tài nguyên được truy cập nhiều / ít | Đã đối chiếu bản gốc trong `SPEC/` |
| Alonso-Fernández, C., Jorro-Aragoneses, J. L. et al. (2024). *Learning Analytics Tools to Analyze Progress and Results With Moodle LMS Data*. IEEE EDUCON 2024 | Trực quan hóa tiến độ cho giảng viên | Đã đối chiếu bản gốc trong `SPEC/` |
| Xin, O. K. & Singh, D. (2021). *Development of Learning Analytics Dashboard based on Moodle Learning Management System*. IJACSA 12(7) | Tô sáng liên kết; dashboard theo bài tập | Đã đối chiếu bản gốc trong `SPEC/` |
| Sigua, E., Pesántez-Cabrera, P. et al. (2020). *Proposal for the Design and Evaluation of a Dashboard for the Analysis of Learner Behavior and Dropout Prediction in Moodle*. LACLO 2020 | Theo dõi hành vi theo thời gian | Đã đối chiếu bản gốc trong `SPEC/` |
| Peraić, I. & Grubišić, A. *Development and Evaluation of a Learning Analytics Dashboard for Moodle Learning Management System* (LAD-S) | Đối chiếu cách đánh giá | Đã đối chiếu nội dung trong `SPEC/`; **cần bổ sung năm và nơi xuất bản** |
| Cleveland, W. S. & McGill, R. (1984). *Graphical Perception*. Journal of the American Statistical Association 79(387) | So độ dài chính xác hơn so góc (B1) | Cần đối chiếu bản gốc |
| Few, S. (2013). *Information Dashboard Design: Displaying Data for At-a-Glance Monitoring*. Analytics Press | Định nghĩa dashboard "trên một màn hình" (mục 2.5) | Định nghĩa và thông tin xuất bản lấy từ trích dẫn trong bài LAD-S; cần đối chiếu bản gốc |
| Forsell, C. & Johansson, J. (2010). *An heuristic set for evaluation in information visualization*. AVI 2010 | 10 heuristic tự đánh giá | Cần đối chiếu bản gốc |
| Munzner, T. (2014). *Visualization Analysis and Design*. CRC Press | Lý do chọn kiểu biểu đồ | Cần đối chiếu bản gốc |

---

## Phụ lục: những điểm đã sửa

### Sửa so với bản 2 (07/12/2026)

| # | Bản 2 | Bản 3 |
|---|---|---|
| 1 | Xu hướng: hai tuần đầu đường đỏ "vọt lên giả" | Không có hiện tượng này; vấn đề thật là tiêu chí "không vào môn" cần 14 ngày nhật ký (H4) |
| 2 | Đổi nhãn thanh "Hoàn thành hoạt động" | Bỏ: thanh này đã tự ẩn, khối theo chương đã ghi "đã mở nội dung" |
| 3 | Nhãn "SV có hoạt động…" cho số online | Số này đếm cả giảng viên; nay bỏ hẳn thẻ (H1) |
| 4 | "Bài có `duedate = 0` không tính" | Ghi đúng quy tắc của code và lý do; bổ sung bài kiểm tra (mục 5) |
| 5 | "Liệt kê 9 cột chuyên cần đã nhận ra" | Code lấy mục điểm của plugin Điểm danh; số liệu đầy đủ ở mục 5 |
| 6 | "Chỉ đếm sinh viên" cho mọi chỉ số | Cảnh báo / tiến độ đã đúng; lưu lượng cố ý đếm mọi người dùng; chỉ loại sự kiện `userid = 0` và `cli` |
| 7 | "8 môn không có bài tập nào" | 2/38 môn không có bài tập hay bài kiểm tra (sửa thành 3/38 khi thực hiện, xem B-25 dưới đây) |
| 8 | Dùng "số ngày vào môn", "không cần dữ liệu mới" | Số ngày chưa được lưu; thêm cột "Cần làm" (Giao diện / API / ETL) |
| 9 | Trích Sigua et al. 2020 cho bảng mức độ dùng Moodle; "MAD v1" | Ghi đúng nội dung từng bài (mục 3.12) |
| 10 | Xếp theo loại thay đổi, chỉ thêm biểu đồ | Thêm độ mạnh dữ liệu, quy tắc bảng và trang, bản đồ từng màn hình, bớt và gộp |

### Sửa theo góp ý phản biện (08/12/2026)

| Góp ý | Kết quả kiểm tra | Đã sửa |
|---|---|---|
| 1.1 Số khối tự mâu thuẫn | Đúng | Mục 1 ghi rõ chỉ trang Bộ môn tăng 1 khối và lý do; Chi tiết sinh viên gộp còn 5 khối (R9) |
| 1.2 Số môn có chuyên cần không khớp | Đúng là không khớp, nhưng cả hai số đều tính trong 38 môn: H5 cũ gộp nhầm 8 môn "có mục nhưng chưa có điểm" vào nhóm "không có mục" | H5, mục 1, mục 5 ghi đủ 4 nhóm (9 / 5 / 8 / 16) và phạm vi từng con số |
| 1.3 Thẻ KPI lưu lượng là số tuyệt đối | Đúng | Thay bằng thẻ so sánh (R8); giờ đông nhất thật là 13h–14h, gấp 3,1 lần trung bình |
| 1.4 "Phần lớn em đỏ chỉ vì không vào môn" sai | Đúng: 285/751 (38%). Nhưng 607/751 (81%) có lý do không vào môn | Mẫu câu B5 ở mục 2.4 |
| 2.1 Chưa có quy tắc sinh câu kết luận | Đúng | Thêm mục 2.4 |
| 2.2 Sắp xếp ngầm theo điểm | Đúng | H7: xếp theo thứ nhìn thấy được, có dòng "Xếp theo" |
| 2.3 Cột Vắng toàn "chưa có dữ liệu" | Đúng | Quy tắc 2.2 và H5: ẩn hẳn cột |
| 2.4 Màu M1, M2 với người mù màu | Đúng | Quy tắc 2.1; M2 có ký hiệu ✓ ! ✗ – |
| 2.5 Lớp 124 SV và điện thoại | Đúng | Quy tắc 2.3: rút gọn mặc định, danh sách trên điện thoại |
| 2.6 Thang màu M1 bị lệch | Đúng: 45% ô bằng 0, phân vị 90 là 49, lớn nhất 1.783 | M1 dùng 5 mức cố định theo phân bố thật (mục 2.5) |
| 3.1 Trung vị bằng 0, em chưa có bài tới hạn | Đúng: 9/38 môn trung vị bằng 0; 254 lượt chưa có bài tới hạn | M3: đường chia theo ngưỡng luật, tối thiểu 1 lượt; ghi riêng em chưa có bài |
| 3.2 Câu hỏi "tốt lên hay xấu đi" dễ hiểu sai | Đúng | H4: đổi câu hỏi, thêm chú thích |
| 3.3 Thứ hạng cụ thể ở B6 | Đúng | B6: nói theo nhóm phần tư, đặt sau khối bài tập |
| 3.4 Lớp nhỏ vẫn chen top 10 | Đúng | B4: lựa chọn ẩn lớp nhỏ, xếp theo số em; lý do ngưỡng 20 ở mục 2.5 |
| 3.5 Tỷ lệ tương tác đã bão hòa | Ý đúng (trung vị theo môn 99,1%). Phần nói bản 2 có đề xuất này **không đúng**: bản 2 không nhắc tới chỉ số này | Thêm B9 |
| 3.6 Khung giờ bảo trì | Đúng | Thêm H10 |
| 4.1 Tự chấm heuristic yếu | Đúng | Mục 6.2: đếm thao tác trên Moodle và web; heuristic chuyển xuống bằng chứng bổ sung. Không ghi số mẫu cho Moodle khi chưa đo |
| 4.2 Con số thiết kế chưa có lý do | Đúng | Thêm mục 2.5 |
| 4.3 Chưa nối với 7 bài báo | Đúng | Thêm mục 3.12 (bảng riêng thay vì thêm cột, để bảng mục 3 không quá rộng); danh mục tham khảo đủ 7 bài |

### Sửa số theo kết quả thực hiện (08/12/2026)

Khi thực hiện (kế hoạch `KE_HOACH_THUC_HIEN_DE_XUAT.md`, Phần B) một số con số của bản 3 được kiểm lại trên dữ liệu và code.
Cách làm của các mục không đổi; chỉ sửa số và câu mô tả.

| Mã | Bản 3 ghi | Kết quả kiểm tra | Đã sửa ở |
|---|---|---|---|
| B-1 | Phụ lục "Sửa so với bản 2", dòng 1: không có hiện tượng đường đỏ vọt lên ở đầu (28,5% ngày 19/09 → 24,5% ngày 26/09) | Đó là số **theo ngày thứ Bảy**. Đồ thị **theo tuần** mà web vẽ có điểm đầu tuần 2 (14–20/09) = 32,53%, rồi tuần 3 (21–27/09) = 24,49%: có một điểm cao ở đầu. Cách làm của H4 (lùi mốc tới 27/09) vẫn đúng và chính là cách loại điểm này | Ghi ở đây; H4 giữ nguyên |
| B-2 | Mẫu câu xu hướng: "Cao nhất 38% vào tuần 17/10; hiện 33,4%" | 38,0% là số của **ngày** 17/10. Đồ thị theo tuần: đỉnh tuần 6 (12/10–18/10) = 37,82%; hiện tuần 10 = 33,39% | Mục 2.1, 2.4 |
| B-3 | H7: em đỏ chỉ vì không vào môn (điểm 30) "luôn bị đẩy xuống cuối nhóm đỏ" | 285 em này có điểm 30 (12 em), 46 (210 em), 100 (63 em) – không phải luôn ở cuối; điểm phụ thuộc số tiêu chí áp dụng được. Mâu thuẫn điểm – mức vẫn có thật (231 lượt đỏ điểm < 54) | Mục 4.1, H7 |
| B-4 | H9: 29/38 môn chỉ chấm 2/3 tiêu chí | 8 môn 3/3, 27 môn 2/3, 3 môn 1/3 (có 4 môn chưa có bài tới hạn) | Mục 4.1, H9 |
| B-8 | B9: trung vị theo môn 100%, thấp nhất 57% | Trung vị 99,1%, thấp nhất 57,1%; % hoạt động 14 ngày: trung vị 81,2% | Mục 1, 4.2 |
| B-24 | Mục 5: lượt hoạt động sau khi loại `userid = 0` và `cli` | Còn 1.301 sự kiện `userid = -1` (hệ thống chấm điểm) và 669 sự kiện `restore`; điều kiện `userid > 0` + bỏ `restore` loại tổng 3.578 sự kiện, tổng lượt 358.903 → 355.325. Giờ đông nhất vẫn 13h, gấp 3,14 lần trung bình | Ghi ở đây; số chi tiết trong `BANG_LY_DO_TUNG_KHOI.md` mục 9 |
| B-25 | M6: 2/38 môn không có bài tập hay bài kiểm tra | Số 2/38 đếm cả bài **đang ẩn**; đếm như luật cảnh báo (chỉ nội dung sinh viên nhìn thấy) là **3/38** môn | Mục 4.3, M6 |
