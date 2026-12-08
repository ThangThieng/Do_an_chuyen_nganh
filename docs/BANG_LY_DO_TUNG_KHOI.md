# BẢNG LÝ DO TỪNG KHỐI – WEB LMS ANALYTICS (sau khi sửa giao diện)

> Kế hoạch E8.03, E8.05 · đáp ứng đề xuất mục 6.3, 3.12 và mục 5 · lập ngày 08/12/2026, trên dữ liệu thật mốc 15:00 ngày
> 12/11/2026 (38 môn đang thống kê, 2.249 lượt sinh viên – môn).
> Mỗi khối một dòng: **câu hỏi** khối trả lời → **dữ liệu** dùng → **độ mạnh** của dữ liệu (đề xuất mục 1) → **vì sao chọn
> kiểu hiển thị này** → **nguyên lý** trích dẫn → **bài báo** căn cứ (đề xuất mục 3.12).
> Thứ tự khối và tiêu đề khớp kiểm thử `frontend/e2e/tests/blocks.spec.js` (kế hoạch Phần F3).

## Cách đọc

**Độ mạnh dữ liệu** (đề xuất mục 1):

| Ký hiệu | Nguồn | Vì sao |
|---|---|---|
| **Cao** | Bài tập, bài kiểm tra | Có hạn, lúc nộp, trạng thái; 34/38 môn có bài đã tới hạn |
| **TB** | Nhật ký hoạt động trong môn | Chỉ từ 13/09/2026, chỉ hoạt động trong môn, không có đăng nhập |
| **Thấp** | Chuyên cần | Chỉ % từ sổ điểm, chấm được ở 9/38 môn |
| **Thấp–TB** | Lưu lượng, người online | Ước tính từ nhật ký trong môn, thấp hơn thực tế; chỉ dùng số so sánh |
| **Luật** | Mức rủi ro | Kết hợp 3 nguồn trên theo luật cảnh báo; mỗi môn ghi rõ đang dùng 3/3, 2/3 hay 1/3 tiêu chí (H9) |
| **Danh mục** | Môn, giảng viên, nội dung môn | Bảng cấu hình Moodle, đầy đủ; chỉ lưu ngày **thêm** hoạt động, không lưu ngày sửa |

**Nguyên lý** (chi tiết và phần cần đối chiếu ở mục cuối):

| Mã | Nguyên lý | Nguồn |
|---|---|---|
| **CM** | Độ chính xác khi đọc giảm dần theo thứ tự: vị trí trên thang chung → vị trí trên thang không thẳng hàng → độ dài → góc, độ dốc → diện tích → thể tích, độ đậm màu | Cleveland & McGill (1984) |
| **F-1** | Dashboard: thông tin quan trọng nhất, gói trong một màn hình để theo dõi "trong một cái nhìn" | Few (2013), qua trích dẫn trong LAD-S |
| **F-2** | Thanh đo có nền vùng định tính (*bullet graph*) thay đồng hồ đo: một thanh, một vạch giá trị, nền chia vùng xấu / vừa / tốt | Few (2013) |
| **Mz-K** | Kênh mã hóa: đại lượng có thứ tự dùng kênh độ lớn (vị trí, độ dài, độ sáng); loại / nhóm dùng kênh nhận dạng (màu sắc, hình dạng); kênh mạnh nhất cho thuộc tính quan trọng nhất | Munzner (2014), chương 5 |
| **Mz-B** | Bố trí bảng: thanh, thanh chồng, bản đồ nhiệt (ma trận), biểu đồ phân tán, đường theo thời gian | Munzner (2014), chương 7 |
| **Mz-M** | Màu: thang tuần tự một sắc độ thay đổi độ sáng; số bậc màu phân biệt được là có hạn | Munzner (2014), chương 10 |
| **Mz-G** | Nhiều khung nhìn đặt cạnh nhau chung trục; tô sáng liên kết giữa các khung | Munzner (2014), chương 12 |
| **Mz-R** | Thu gọn: lọc và gộp để bớt số mục phải xem | Munzner (2014), chương 13 |
| **Mz-Q** | Quy tắc chung: mắt nhìn hơn trí nhớ (đặt cạnh nhau thay vì bắt nhớ), tổng quan trước rồi xem chi tiết khi cần | Munzner (2014), chương 6 |

**Quy tắc chung** áp cho mọi khối (đề xuất mục 2, không nhắc lại ở từng dòng): tiêu đề là câu hỏi; một dòng kết luận sinh theo
mẫu câu (`frontend/src/utils/conclusions.js`, kiểm bằng vitest); màu luôn kèm chữ hoặc ký hiệu (kiểm bằng
`e2e/colorblind_probe.mjs`); không có dữ liệu thì nói rõ, không vẽ thành 0; đầu trang ghi phạm vi dữ liệu.

**Bài báo** (đề xuất mục 3.12): **Pan** = Pan et al. (2024) · **MAD** = Einhardt et al. (2016) · **MAD2** = Cechinel et al. (2021) ·
**AF** = Alonso-Fernández et al. (2024) · **XS** = Xin & Singh (2021) · **SG** = Sigua et al. (2020) · **LAD-S** = Peraić & Grubišić.
"–" = khối không dựa trên bài báo nào, chỉ theo nguyên lý.

---

## 1. Quản trị viên – Tổng quan (cấp Khoa) · `/admin`

Câu hỏi chính: *Khoa đang có bao nhiêu sinh viên cần giúp, ở bộ môn nào?* · 3 khối + liên kết (trước: 5 khối)

| # | Câu hỏi | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| 1 | Khoa có bao nhiêu sinh viên cần giúp? | Số môn, lượt ghi danh, % hoạt động 14 ngày (B9), số em Nguy cơ cao và chênh với tuần trước | Luật + TB | **4 thẻ số**: câu hỏi cần một con số, không cần hình. "% hoạt động 14 ngày" thay "Tỷ lệ tương tác" vì chỉ số cũ đã bão hòa (trung vị theo môn 99,1%) nên không phân biệt được gì; chỉ số mới trải 0–100%, trung vị 81,2%. Bỏ thẻ "Online hiện tại" vì số đứng yên với dữ liệu cố định (H1, R3) | F-1 | – |
| 2 | Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần? | Phân bố 3 mức ngày 12/11; % Nguy cơ cao và % Cần lưu ý theo tuần từ 27/09 | Luật | **Thanh ngang chia 3 đoạn** có số và % thay biểu đồ tròn (B1): 33,4 / 32,1 / 34,5% gần bằng nhau, so độ dài chính xác hơn so góc. **Một đường chính** (% đỏ) + đường vàng nét mờ thay 3 đường cộng lại 100% (B2). Bắt đầu 27/09 vì tiêu chí "không vào môn" cần đủ 14 ngày nhật ký (H4); chú thích "số bài tới hạn tăng dần" để không đọc thành "sinh viên sa sút" | CM, Mz-K | – |
| 3 | Bộ môn nào cần chú ý? | Lượt ghi danh, % hoạt động 14 ngày, phân bố mức theo bộ môn; bảng tóm tắt | Luật + TB | **3 biểu đồ cột nhỏ** đặt cạnh nhau, cùng thứ tự bộ môn, sĩ số ghi dưới tên (B4); **cột chồng 100%** cho phân bố mức để so tỷ lệ giữa các nhóm khác sĩ số; đường nét đứt trung bình khoa. Bảng tóm tắt dưới để đọc số chính xác | CM, Mz-G, Mz-B | MAD (so sánh nhóm) |
| – | (liên kết Lưu lượng) | – | – | Thay 2 khối lưu lượng (R2): trùng trang Lưu lượng và là dữ liệu yếu, không phải câu hỏi chính của trang | F-1 | – |

## 2. Quản trị viên – Bộ môn · `/admin/faculties/:id?dept=…`

Câu hỏi chính: *Trong bộ môn này, môn nào cần chú ý?* · 5 khối (trước: 4)

| # | Câu hỏi | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| 1 | Bộ môn có bao nhiêu sinh viên cần giúp? | Như khối 1 trang Tổng quan, của bộ môn, kèm nộp bài | Luật + Cao + TB | **5 thẻ số**, cùng kiểu trang Tổng quan để người xem không phải học cách đọc mới (H6) | F-1 | – |
| 2 | Môn nào nhiều sinh viên Nguy cơ cao nhất? | % và số em theo mức của từng môn; sĩ số | Luật | **Thanh ngang chồng 3 màu, xếp từ cao xuống**: tên môn dài đọc được theo chiều ngang; đoạn đỏ nằm sát trục chung nên so được chính xác. Sĩ số cạnh tên, "◇" cho lớp dưới 20 SV; công tắc **Xếp theo số em** và **Ẩn lớp dưới 20 SV** (B4) vì lớp nhỏ dao động mạnh (1 em > 5 điểm %). Tách thành khối riêng vì đây là câu hỏi chính của trang | CM, Mz-R | – |
| 3 | Môn nào sinh viên ít hoạt động, ít nộp bài? | % hoạt động 14 ngày / % nộp bài theo môn; trung bình bộ môn | TB / Cao | **Thanh ngang xếp từ thấp lên**, số ở đầu thanh, **đường nét đứt trung bình bộ môn**; 2 lựa chọn thay vì 2 biểu đồ. Bỏ lựa chọn "Chuyên cần" (R4): chỉ 9/38 môn có dữ liệu nên so sánh không có nghĩa | CM, Mz-K | MAD |
| 4 | Tỷ lệ Nguy cơ cao của bộ môn thay đổi thế nào qua các tuần? | Như khối 2 trang Tổng quan, của bộ môn | Luật | Như trang Tổng quan (B1, B2, H4); chuyển xuống dưới vì xu hướng ít quan trọng hơn "môn nào" | CM | – |
| 5 | Danh sách môn | Mã, tên, ghi danh, % Nguy cơ cao, **Tiêu chí đánh giá 3/3 · 2/3 · 1/3 kèm lý do** (H9) | Luật | **Bảng** vì người xem cần tra từng môn và đi tiếp tới trang môn; ≤ 7 cột mặc định, cột phụ trong "Thêm cột". Cột H9 cho biết mức rủi ro của môn dựa trên bao nhiêu tiêu chí (8 / 27 / 3 môn) | Mz-R | – |

## 3. Môn học (quản trị, chỉ xem) và Cảnh báo (giảng viên)

Câu hỏi chính: *Em nào trong lớp cần giúp, vì sao?* · 4 khối, hai trang cùng bố cục và tiêu đề

| # | Câu hỏi | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| 0 | (đầu trang) | Số tiêu chí áp dụng được ở môn và lý do | Luật | **Huy hiệu** "Đánh giá 3/3 tiêu chí" hoặc "2/3 · Không có dữ liệu chuyên cần" (H9): người xem biết mức dựa trên ít dữ liệu hơn | Mz-Q | – |
| 1 | Lớp có bao nhiêu em cần giúp? | Số em theo 3 mức, chênh với tuần trước | Luật | **3 thẻ + thanh 3 đoạn** (B1); nhấn thẻ / đoạn màu thì lọc bảng khối 3 | CM, Mz-G | Pan (dashboard đi kèm phát hiện) |
| 2 | Các em bị cảnh báo vì lý do gì? | Tổ hợp điểm 3 tiêu chí của em đỏ và vàng | Luật | **Thanh ngang theo tổ hợp lý do bằng lời**, xếp nhiều → ít (B5, R1). Biểu đồ tròn cũ và "số em theo tiêu chí" không cho biết em bị cảnh báo vì **tổ hợp** nào; toàn khoa 285/751 em đỏ chỉ vì không vào môn, 607/751 có lý do này | CM | MAD2 (cảnh báo từ số lượt tương tác) |
| 3a | Em nào cần liên hệ trước? – **Danh sách** | Mức, họ tên, lý do, hoạt động cuối, bài đã nộp / đã tới hạn, vắng (chỉ môn có chuyên cần), MSSV | Luật + Cao + TB | **Bảng ≤ 7 cột** vì việc tiếp theo là chọn từng em. Bỏ cột Điểm 0–100 vì mâu thuẫn với mức (231 lượt đỏ có điểm < 54); **xếp theo thứ nhìn thấy**: mức → số lý do → số ngày chưa vào môn, có dòng "Xếp theo" (H7); "Đỏ vì: …" dưới mức (H8); ẩn hẳn cột Vắng ở môn không có chuyên cần (H5) | Mz-R, Mz-Q | Pan (nối cảnh báo → can thiệp) |
| 3b | Em nào cần liên hệ trước? – **Biểu đồ 4 ô** (M3) | Lượt truy cập 14 ngày (ngang), % bài đã nộp (dọc) | TB × Cao | **Phân tán chia 4 ô** theo đúng ngưỡng của luật: ngang ở 50% trung vị lớp, tối thiểu 1 lượt (9/38 môn có trung vị 0); dọc ở 80% bài đã nộp. Vị trí trên hai trục chung là kênh chính xác nhất; chấm có **hình dạng** khác nhau theo mức (▲ ■ ●) để không phụ thuộc màu; trục ngang căn bậc hai vì vài em có rất nhiều lượt. Em chưa có bài tới hạn không vẽ, ghi số em bị bỏ ra. Điện thoại: bảng 4 dòng | CM, Mz-K | MAD (phân tán hai chỉ số); chia 4 ô và đặt tên là đề xuất của đồ án |
| 4 | Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần? | % đỏ (+ % vàng nét mờ) theo tuần từ 27/09; vạch đổi luật | Luật | Đường theo thời gian (B2, H4); **chuyển xuống dưới bảng** vì giảng viên cần "em nào" trước "xu hướng" | CM | – |

## 4. Cửa sổ Chi tiết sinh viên (dùng chung)

Câu hỏi chính: *Vì sao em này bị xếp mức này, và nên làm gì?* · 5 khối (trước: 7)

| # | Câu hỏi | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| 1 | (đầu cửa sổ) | Mức, lý do lên đỏ, hoạt động cuối | Luật | **Chữ**: "Đỏ vì: không vào môn" (H8) suy ra bằng đúng công thức luật (`redCause()`, B-21) | Mz-Q | – |
| 2 | Em đang ở đâu so với ngưỡng cảnh báo? | Số liệu của em và ngưỡng từng tiêu chí; tiêu chí không áp dụng ghi lý do | Luật | **Mỗi tiêu chí một thanh trên nền 3 vùng có chữ** "An toàn / Cần lưu ý / Nguy cơ cao", vạch đánh dấu vị trí của em (B7) thay bảng điểm 6 cột phải tự so với ngưỡng. Chế độ "Bảng" giữ số chính xác | F-2, CM | MAD2 (so em với ngưỡng chung của lớp) |
| 3 | Em có nộp bài đúng hạn không? | Từng bài: hạn, lúc nộp, trạng thái, **nguồn hạn** (hạn nộp / hạn khóa nộp / hạn chấm bài) | **Cao** | **Dòng thời gian**: mỗi bài một hàng, "◆ hạn nộp · ● lúc nộp" trên cùng trục ngày (M5, R7) – thấy khoảng cách giữa hạn và lúc nộp, điều danh sách chip cũ không cho thấy. Đặt **trước** khối nhật ký vì dữ liệu mạnh hơn. Điện thoại: danh sách | CM, Mz-B | XS (dashboard theo bài tập) |
| 4 | Em có học đều và so với lớp thế nào? | Lượt hoạt động theo tuần của em và trung bình lớp; nhóm hoạt động 14 ngày | TB | **Đường của em + đường nét đứt "Trung bình lớp"** chung trục (B8); câu **theo nhóm** "thuộc nhóm 25% hoạt động ít nhất" thay thứ hạng cụ thể vì nhiều em bằng nhau (B6); em 0 lượt có câu riêng "cùng k/n em" (B-15). Gộp 2 khối cũ (R9) | Mz-G, Mz-Q | SG (hành vi theo thời gian); MAD2 |
| 5 | Đã làm gì với em này? | Lịch sử cảnh báo, can thiệp trước đây; 4 nút hành động | – | **Danh sách thu gọn** mặc định + nút: khối hành động, không phải biểu đồ | Mz-R | Pan (can thiệp đa chức năng) |

## 5. Giảng viên – Tiến độ lớp · `/teacher/courses/:id/progress`

Câu hỏi chính: *Lớp đang học tới đâu, phần nào bị bỏ lại?* · 5 khối

| # | Câu hỏi | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| 1 | Lớp đang học thế nào? | SV đang học, hoạt động 7 ngày, % nộp bài (a/b bài), chuyên cần (chỉ khi có) | Cao + TB + Thấp | **Thẻ số**; gộp các thanh "Tiến độ lớp" cũ vào đây (R5) vì cùng nói về tỷ lệ của lớp | F-1 | AF (tiến độ cho giảng viên) |
| 2 | Bài nào cả lớp đang bỏ, em nào hay thiếu? | Trạng thái từng em × từng bài | **Cao** | **Ma trận SV × bài** (M2): ô có **ký hiệu** ✓ ! ✗ – kèm màu xanh dương / cam / đỏ đậm / xám (an toàn với người mù màu đỏ – lục); cuối cột "thiếu k/n". Mặc định chỉ em đỏ + vàng, nút "Hiện cả lớp" (lớp đến 124 em); điện thoại: danh sách "em – các bài thiếu". Đứng đầu vì dữ liệu mạnh nhất | Mz-B, Mz-M, Mz-R | XS |
| 3 | Em nào không hoạt động từ tuần nào? | Lượt xem + thao tác mỗi em mỗi tuần; cờ tuần thiếu / thiếu một phần nhật ký | TB | **Bản đồ nhiệt SV × tuần** (M1, thay "Sinh viên hoạt động" – R6): thang **5 bậc cố định** 0 / 1–5 / 6–20 / 21–50 / > 50 một sắc xanh dương theo phân bố thật (45% ô bằng 0, P90 = 49, lớn nhất 1.783 – thang liên tục sẽ làm nhạt cả bảng); ô xám = tuần chưa có hoặc chỉ có một phần nhật ký (B-16); dòng cuối là số em hoạt động mỗi tuần (giữ thông tin biểu đồ cũ) | Mz-M, Mz-B, Mz-R | MAD (truy cập theo ngày); SG |
| 4 | Nội dung nào sinh viên bỏ qua? | % SV đã mở theo chương; % SV đã mở từng tài nguyên | TB | **Thanh ngang xếp từ thấp lên**, hai thẻ "Theo chương / Theo tài nguyên" (M4). Tài nguyên không có tên trong dữ liệu (thiếu `mdl_resource`, `mdl_url`, B-10) nên ghi "Tệp 2 – Chủ đề 4" | CM, Mz-R | MAD (tài nguyên được truy cập nhiều / ít) |
| 5 | Tỷ lệ nộp bài thay đổi thế nào? | % nộp bài (và chuyên cần nếu có) theo thời gian | Cao | **Đường theo thời gian**: câu hỏi về thay đổi | CM | AF |

## 6. Quản trị viên – Lưu lượng · `/admin/traffic`

Câu hỏi chính: *Hệ thống đông vào lúc nào, nên bảo trì lúc nào?* · 4 khối

| # | Câu hỏi | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| 1 | Đông nhất và vắng nhất vào lúc nào? | Lượt hoạt động theo giờ, người online ước tính | Thấp–TB | **3 thẻ so sánh** (giờ đông nhất gấp mấy lần trung bình, khung vắng nhất, so với khoảng trước) thay thẻ số tuyệt đối và "Online hiện tại" (R8, H1): dữ liệu yếu chỉ nên dùng để so sánh | F-1 | – |
| 2 | Hệ thống bận theo giờ ra sao? | Lượt hoạt động / giờ; người online / giờ | Thấp–TB | **Hai biểu đồ nhỏ trên dưới, chung trục thời gian** thay biểu đồ 2 trục tung (B3): hai trục co giãn tùy ý dễ tạo cảm giác hai đại lượng liên quan. Vùng tô = giờ cao điểm (vượt P90) | Mz-G, CM | MAD |
| 3 | Nên bảo trì vào giờ nào? | Người online trung bình theo giờ × thứ | Thấp–TB | **Bản đồ nhiệt 24 giờ × 7 thứ**, một sắc độ; kết luận "Đông nhất / Vắng nhất" kèm chú thích giới hạn dữ liệu ngay dưới (H10) | Mz-M, Mz-B | MAD (truy cập theo giờ trong tuần) |
| 4 | 10 giờ đông người nhất là khi nào? | Top 10 giờ | Thấp–TB | **Bảng** vì cần đọc ngày giờ cụ thể; chuyển xuống cuối | – | – |

## 7. Các màn hình còn lại

| Màn hình | Câu hỏi chính | Dữ liệu | Độ mạnh | Kiểu hiển thị và vì sao | Nguyên lý | Bài báo |
|---|---|---|---|---|---|---|
| **Danh mục** | Môn nào do ai dạy, và môn nào đang dùng Moodle chỉ như kho tài liệu? | Giảng viên; số bài tập, bài kiểm tra, tài nguyên; ngày thêm hoạt động cuối; số ngày GV vào môn (M6) | Danh mục + TB | **Bảng ≤ 7 cột**, ô thuộc nhóm 25% thấp nhất của cột **tô nhạt kèm số** (không tô khi hơn nửa số môn cùng giá trị thấp, để không tô cả cột). Kết luận "3/38 môn không có bài tập hay bài kiểm tra nào" – đếm nội dung sinh viên nhìn thấy, khớp luật cảnh báo (B-25) | Mz-R, Mz-K | – |
| **Báo cáo** | Tôi cần xuất số liệu gì, cho ai? | Như các trang trên, theo loại báo cáo | theo loại | Giữ quy trình 4 bước; bảng xem trước là **bản xem trước của tệp xuất** nên giữ đủ cột của tệp (không áp giới hạn 7 cột); thêm cột tiêu chí đánh giá (H9) và "% hoạt động 14 ngày" (B-18) | – | – |
| **Thiết lập cảnh báo** | Luật cảnh báo của môn nên chặt hay lỏng đến đâu? | Luật, kết quả chạy thử luật | Luật | Biểu mẫu ngưỡng; khối "Nếu lưu luật này, bao nhiêu em đổi mức?" dùng **hai thanh 3 đoạn trên dưới** (hiện tại / sau thay đổi) + danh sách em đổi mức | CM, Mz-G | – |
| **Can thiệp** | Em nào chưa được liên hệ, tin đã tới chưa? | Em đỏ / vàng, lịch sử liên hệ, tin đã gửi | Luật | 4 thẻ; bảng "Em nào Nguy cơ cao chưa được liên hệ?" | Mz-R | Pan (nhắc theo giờ cố định, can thiệp đa chức năng) |
| **Hệ thống** (người dùng, nhật ký ETL, sao lưu, kênh gửi tin) | Quản trị kỹ thuật | – | – | Bảng; chỉ áp quy tắc bảng (đề xuất mục 2.2) | – | – |

## 8. Số khối mỗi trang (đề xuất mục 3.11)

| Trang | Trước | Sau | Kiểm bằng |
|---|---:|---:|---|
| Tổng quan | 5 | 3 (+ liên kết) | `blocks.spec.js` |
| Bộ môn | 4 | 5 | `blocks.spec.js` |
| Môn học / Cảnh báo | 4 | 4 | `blocks.spec.js` |
| Lưu lượng | 4 | 4 | `blocks.spec.js` |
| Chi tiết sinh viên | 7 | 5 | `blocks.spec.js` (4 khối có tiêu đề + phần đầu cửa sổ) |
| Tiến độ lớp | 5 | 5 | `blocks.spec.js` |

---

## 9. Kết quả kiểm tra code đọc dữ liệu gốc (điểm mạnh đưa vào báo cáo)

Phần này **không sửa dữ liệu Moodle**. Kiểm tra lại code đọc 37 bảng `mdl_*` của bản sao dữ liệu thật; chỗ cần sửa chỉ sửa câu truy vấn.

### 9.1 Đối chiếu số liệu bằng SQL độc lập (E1.02, đề xuất 6.1)

Công cụ `python -m tools.doi_chieu` viết lại từng chỉ số bằng câu SQL **thẳng trên các bảng `mdl_*`** (`tools/doi_chieu/sql/`,
không dùng chung code với ETL), rồi so với số web trả về qua API.

| Phạm vi | Số dòng so | Khớp |
|---|---:|---:|
| 5 sinh viên × 13 chỉ số (ghi danh, lượt 14 ngày, hoạt động cuối, số ngày chưa vào, bài tới hạn / đã nộp / trễ, số ngày điểm danh, % vắng, C1, C2, C3, mức) ở 2 môn: 13734 (có chuyên cần) và 13566 (không có chuyên cần) | 65 | 65 |
| Cả lớp 13734 (60 SV) | 780 | 780 |
| Cả lớp 13566 (37 SV) | 481 | 481 |
| **Tổng** | **1.326** | **1.326** |

Kết quả chi tiết: `var/doi_chieu/ket_qua_20261208.md` (ngoài Git vì có mã sinh viên).

### 9.2 Các chỗ đã kiểm (đề xuất mục 5)

| Chỗ kiểm tra | Code làm gì | Kết luận |
|---|---|---|
| Múi giờ khi gom theo giờ / thứ | Đổi Unix time sang giờ Việt Nam (`Asia/Ho_Chi_Minh`) trong mọi câu gom theo giờ, ngày | **Đúng** |
| Chỉ đếm sinh viên (cảnh báo, tiến độ) | Chỉ lấy người có vai trò `student` trong môn; bỏ sự kiện ẩn danh | **Đúng** |
| Ghi danh còn hiệu lực | `user_enrolments.status = 0`, `enrol.status = 0`, trong khoảng `timestart`–`timeend`; loại thêm tài khoản đã xóa hoặc bị khóa | **Đúng** (chặt hơn yêu cầu) |
| Bài đã nộp | `assign_submission.latest = 1`, `status = 'submitted'`, nộp trước mốc; bài nhóm lấy bài nộp của nhóm; bài giới hạn theo nhóm chỉ tính cho SV trong nhóm | **Đúng** |
| Bài không đặt hạn nộp (`duedate = 0`) | 98/511 bài (38 môn). Dùng hạn khóa nộp (`cutoffdate`), không có thì hạn chấm bài (`gradingduedate`); không có cả ba thì không tính; 86 bài có hạn thay thế | **Đúng, có chủ ý**: không tính thiếu oan sớm, không mất 86 bài. Nay ghi rõ nguồn hạn trên dòng thời gian (M5, bảng `dim_assignment`) |
| Bài kiểm tra | Quiz có ngày đóng là một bài cần làm; "đã nộp" là có lượt làm hoàn thành trước mốc | **Đúng** |
| Lần hoạt động cuối | Mốc muộn nhất giữa nhật ký, bài nộp và lượt làm bài kiểm tra | **Đúng**: em có nộp bài nhưng không có dòng nhật ký không bị coi là "chưa từng vào" |
| Chuyên cần từ sổ điểm | Lấy mục điểm do plugin Điểm danh tạo (`grade_items.itemmodule = 'attendance'`), không đoán theo tên cột. 38 môn: 25 mục ở 22 môn – 9 môn được chấm, 5 môn điểm danh dưới 3 buổi, 8 môn có mục chưa có điểm; 16 môn không có mục | **Đúng**. Danh sách 25 mục: `var/doi_chieu/muc_diem_danh.md` |
| Lưu lượng | Cố ý đếm **mọi người dùng** (lưu lượng của cả hệ thống) nhưng đã lẫn sự kiện không phải người dùng thật | **Đã sửa câu truy vấn** (E1.04, E1.05): bỏ `userid <= 0`, `origin = 'cli'`, `origin = 'restore'` → loại 3.578 sự kiện (1.437 `userid = 0`, 1.301 `userid = -1`, 171 `cli` của quản trị, 669 `restore`); tổng lượt 358.903 → 355.325. Giờ đông nhất vẫn 13h (gấp 3,14 lần trung bình), 3 giờ vắng nhất vẫn 2h, 5h, 4h. Chỉ chạy lại job lưu lượng, không chạy `backfill` |
| Nội dung môn (M6) | Chỉ đếm nội dung **hiển thị** cho sinh viên (`visible = 1`), như luật cảnh báo | **Đúng**; vì vậy số môn không có bài tập hay bài kiểm tra là **3/38**, không phải 2/38 như đề xuất (môn 13433 có 4 bài nhưng cả 4 đều ẩn – B-25) |

### 9.3 Ràng buộc được giữ suốt 8 giai đoạn

Chạy `python -m tools.kiem_tra_bat_bien so --moc gd0` cuối mỗi giai đoạn: số lượt theo mức ngày 12/11 vẫn **751 / 721 / 777**;
mức, điểm, `rule_set_id` của 125.162 dòng rủi ro (61 ngày) và 2.062 dòng tiến độ trùng 100% mốc; số dòng và checksum của 37
bảng `mdl_*` trùng 100%; `LMS_AS_OF` không đổi, không bật gửi tin thật. Kết quả từng giai đoạn: `var/bat_bien/`.

---

## 10. Tài liệu tham khảo cần đối chiếu bản gốc (E8.05)

7 bài báo trong `SPEC/` đã đối chiếu nội dung (đề xuất, mục Tài liệu tham khảo). Các mục dưới đây **chưa** đối chiếu bản gốc;
phải kiểm trước khi đưa vào báo cáo. Số trang / chương ghi ở cột "Cần kiểm" là chỗ cần mở ra xem, **chưa được xác nhận**.

| # | Trích dẫn | Dùng cho | Cần kiểm |
|---|---|---|---|
| 1 | Cleveland, W. S. & McGill, R. (1984). *Graphical Perception: Theory, Experimentation, and Application to the Development of Graphical Methods*. Journal of the American Statistical Association 79(387) | **CM**: thứ bậc độ chính xác (B1 thanh thay tròn, B4, M3, nhiều khối) | Tên đầy đủ của bài, số trang trong tập 79(387); bảng / hình xếp hạng các tác vụ cảm nhận cơ bản (vị trí → độ dài → góc → diện tích → độ đậm màu); kết quả thí nghiệm so góc với so độ dài |
| 2 | Few, S. (2013). *Information Dashboard Design: Displaying Data for At-a-Glance Monitoring* (bản 2). Analytics Press, Burlingame, CA | **F-1** định nghĩa dashboard (giới hạn 5 khối); **F-2** bullet graph (B7) | Thông tin xuất bản hiện lấy từ tài liệu tham khảo [8] của bài LAD-S (trang 17 của bản PDF). Cần: câu định nghĩa dashboard gốc và trang; phần mô tả *bullet graph* (thanh + vạch + nền vùng định tính) và trang |
| 3 | Forsell, C. & Johansson, J. (2010). *An heuristic set for evaluation in information visualization*. Proceedings of AVI 2010 (ACM) | 10 heuristic tự chấm (`docs/do_luong/HEURISTIC_TRUOC_SAU.md`) | Tên tiếng Anh và **mã gốc** của 10 heuristic (B5, E7, E11, B7, B3, E16, C6, E1, D10, B2 – đang ghi theo trí nhớ); số trang trong kỷ yếu; nhà xuất bản |
| 4 | Munzner, T. (2014). *Visualization Analysis and Design*. CRC Press (A K Peters Visualization Series) | **Mz-K, Mz-B, Mz-M, Mz-G, Mz-R, Mz-Q** | Số chương đang ghi: 5 (kênh mã hóa), 6 (quy tắc chung), 7 (bố trí bảng), 10 (màu), 12 (nhiều khung nhìn), 13 (lọc, gộp) – kiểm từng số chương và tên mục; trang của bảng xếp hạng kênh mã hóa |
| 5 | Peraić, I. & Grubišić, A. *Development and Evaluation of a Learning Analytics Dashboard for Moodle Learning Management System* (LAD-S) | Cách đánh giá bằng khảo sát (đề xuất mục 6); trích dẫn Few | Bản PDF trong `SPEC/` **không ghi năm và nơi xuất bản** (chỉ có tên tác giả, đơn vị: Đại học Zadar và Đại học Split, Croatia). Bài dùng dữ liệu học kỳ 2 năm 2020/2021 và học kỳ 1 năm 2021/2022, tệp PDF tạo ngày 27/05/2022 → năm xuất bản **không sớm hơn 2022 (suy luận, chưa xác nhận)**. Cần tìm kỷ yếu / tạp chí đã đăng |
