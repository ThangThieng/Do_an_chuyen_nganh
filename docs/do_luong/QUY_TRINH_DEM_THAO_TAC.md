# Quy trình đếm thao tác T1–T6 (kế hoạch E2.01, đề xuất mục 6.2)

Mục đích: một thước đo khách quan, ai đếm lại cũng ra cùng số, so sánh **Moodle mặc định**, **web trước khi sửa** và
**web sau khi sửa** trên cùng 6 câu hỏi.

## 1. Định nghĩa

| Khái niệm | Quy ước |
|---|---|
| **Một thao tác** | Một lần nhấn chuột (nút, liên kết, dòng bảng, ô chọn, lựa chọn trong danh sách) · một lần gõ xong một ô rồi nhấn Enter (gõ cả chuỗi = 1) · một lần cuộn qua trọn một màn hình (cuộn ít hơn một màn hình vẫn tính 1) · một lần mở trang mới bằng địa chỉ |
| **Không tính** | Đăng nhập; chờ tải; đọc màn hình; di chuột để xem chú thích (tooltip) |
| **Điểm xuất phát** | Trang ngay sau khi đăng nhập của vai trò đó (web: giảng viên vào môn đầu tiên trong danh sách, quản trị viên vào Tổng quan; Moodle: Trang chủ của tôi / Dashboard) |
| **Điều kiện dừng** | Câu trả lời **nhìn thấy được** trên màn hình (không cần cuộn thêm) |
| **Phải tự tính** | "Có" khi người dùng phải tự cộng, trừ, so sánh nhiều số, đếm, hoặc đối chiếu từng dòng với một ngưỡng để ra câu trả lời. "Không" khi màn hình nêu thẳng câu trả lời |
| **Không làm được** | Không có màn hình nào cho câu trả lời; ghi cách gần nhất (nếu có) kèm số thao tác ước tính và lý do |
| **Khung nhìn** | 1366 × 800 px, thu phóng 100% |

## 2. Mẫu

Giống bộ đối chiếu (E1.02): môn **13734** (60 SV, có chuyên cần), sinh viên mẫu **38001** (đỏ vì không vào môn). Giảng
viên: tài khoản dạy môn 13734 (`khanhtnn`, dạy 4 môn; web mở môn 13667 đầu tiên). Quản trị viên: `admin`.

## 3. Câu hỏi

| # | Vai trò | Câu hỏi | Câu trả lời đúng (để biết đã dừng đúng chỗ) |
|---|---|---|---|
| T1 | Giảng viên | 5 em nào trong môn 13734 cần liên hệ trước? | 5 em đầu danh sách theo thứ tự ưu tiên của hệ thống |
| T2 | Giảng viên | Vì sao em 38001 bị cảnh báo? | Lý do "15 ngày chưa truy cập" (không vào môn) |
| T3 | Giảng viên | Bài nào trong môn 13734 có nhiều em thiếu nhất? | Tên bài + số em thiếu |
| T4 | Quản trị viên | Bộ môn / chuyên ngành nào có tỷ lệ Nguy cơ cao cao nhất? | Tên bộ môn + tỷ lệ |
| T5 | Giảng viên | Em nào trong môn 13734 không hoạt động từ 14 ngày trở lên? | Danh sách em có "số ngày chưa vào môn" ≥ 14 hoặc chưa có hoạt động |
| T6 | Quản trị viên | Nên bảo trì hệ thống vào khung giờ nào? | Khung giờ vắng nhất |

## 4. Cách đếm

- **Web**: chạy `node e2e/dem_thao_tac.mjs <nhãn>` (nhãn `truoc` / `sau`) khi API và web đang chạy và đã có phiên đăng
  nhập (`python -m tools.phien_dang_nhap admin khanhtnn`). Script làm đúng các bước ở mục 5, tự đếm số lần nhấn / gõ và
  tính số lần cuộn bằng vị trí của phần tử chứa câu trả lời (`ceil((đáy phần tử − chiều cao khung nhìn) / chiều cao khung nhìn)`).
  Kết quả ghi `docs/do_luong/ket_qua_dem_<nhãn>.csv` (chỉ số đếm, không có dữ liệu cá nhân).
- **Moodle**: một giảng viên / quản trị viên dùng LMS của trường (Moodle 3.11), làm theo mục 1 và ghi tay vào cột "Moodle"
  của `docs/do_luong/ket_qua_dem.csv`. Mỗi câu ghi đường đi (các trang đã mở). Nếu không trả lời được, ghi lý do.

## 5. Đường đi trên web hiện tại (trước khi sửa)

| # | Các bước |
|---|---|
| T1 | Ô chọn môn ở thanh tiêu đề (1) → chọn môn 13734 (1) → bảng cảnh báo đã xếp sẵn, đọc 5 dòng đầu (cuộn nếu dòng thứ 5 chưa thấy) |
| T2 | Đổi môn (2) → gõ MSSV vào ô tìm + Enter (1) → nhấn dòng của em (1) → đọc dòng "Lý do" |
| T3 | Đổi môn (2) → **không có màn hình nào** liệt kê theo từng bài. Cách gần nhất: mở cửa sổ chi tiết từng em (60 em × 2 thao tác mở / đóng) và tự đếm |
| T4 | Tổng quan → cuộn tới bảng "So sánh giữa các bộ môn / chuyên ngành" → so 3 số ở cột "% Nguy cơ cao" |
| T5 | Đổi môn (2) → nhấn tiêu đề cột "Hoạt động cuối" để xếp (đến khi lâu nhất lên đầu) → đọc từng dòng, dừng ở dòng cuối có ≥ 14 ngày |
| T6 | Tổng quan → cuộn tới khối "Giờ đông / giờ vắng (4 tuần)" → đọc dòng "Vắng nhất" |
