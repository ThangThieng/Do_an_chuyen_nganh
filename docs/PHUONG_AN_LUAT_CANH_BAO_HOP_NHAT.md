# PHƯƠNG ÁN HỢP NHẤT LUẬT CẢNH BÁO ĐỎ / VÀNG / XANH

> So sánh hai đề xuất và chốt một phương án duy nhất.
> - **A**: [DANH_GIA_LUAT_CANH_BAO_VA_DE_XUAT.md](DANH_GIA_LUAT_CANH_BAO_VA_DE_XUAT.md).
> - **B**: `DE_XUAT_CAI_TIEN_LUAT_CANH_BAO_VA_ETL_MOODLE.md`, còn gọi là "V2".
>
> Ràng buộc của lần này:
> - Chỉ đổi **luật**, **cách ETL** và **cách dùng dữ liệu**.
> - Giao diện **không đổi kiểu biểu đồ, bố cục, thẻ, nút hay màu so sánh**. Giao diện chỉ hiển thị lại các con số đã tính theo luật mới.
>
> Dữ liệu dùng để kiểm chứng:
> - Ảnh dữ liệu thật ngày 12/11/2026 (`AS_OF = 2026-11-12 15:00 +07`).
> - 37 môn, 1.143 sinh viên, 2.228 cặp môn–sinh viên.
> - Nhật ký có từ 13/09/2026.
>
> Mọi con số dưới đây được tính lại trực tiếp từ CSDL nguồn. Phần mô phỏng chỉ đọc dữ liệu: chưa sửa mã nguồn và chưa ghi gì vào CSDL.

---

## 0. Kết luận ngắn

| | Luật hiện tại (V1) | Đề xuất A | Đề xuất B (V2) | **Phương án hợp nhất (P)** |
|---|---:|---:|---:|---:|
| Đỏ | 751 (33,7%) | 400 (18,0%) | **0** | **323 (14,5%)** |
| Vàng | 710 (31,9%) | 427 (19,2%) | 843 (37,8%) | **441 (19,8%)** |
| Xanh | 767 (34,4%) | 1.036 (46,5%) | **0** | **1.047 (47,0%)** |
| Xám – chưa đủ dữ liệu | – | 365 (16,4%) | 1.385 (62,2%) | **417 (18,7%)** |
| Số sinh viên (người) có ít nhất 1 môn Đỏ | 530 | 248 | 0 | **224** |
| Tỷ lệ Đỏ cao nhất của một lớp | 100% | 44% | 0% | **34%** |
| Trung vị tỷ lệ Đỏ của các lớp | 28% | 18% | 0% | **12%** |

- **B an toàn nhưng không dùng được để cảnh báo sớm** trên dữ liệu này.
  - B chỉ cho Đỏ khi bài tập đã được *xác nhận bắt buộc* hoặc khi có *điểm danh theo buổi*. Dữ liệu cố định không có cả hai, nên Đỏ = 0.
  - Xanh cũng = 0, vì B đòi "nguồn trực tiếp", nên mọi sinh viên chỉ có thể là Vàng hoặc Xám.
  - B tự thừa nhận điều này ở mục 9 của tài liệu B.
- **A dùng được nhưng còn báo nhầm ở hai chỗ:**
  - Vẫn cho "không vào Moodle" góp phần lên Đỏ (C2 + một tiêu chí khác, hoặc C2 ở mọi môn).
  - Coi điểm chuyên cần trong sổ điểm là tỷ lệ vắng chính xác.
  - A thiếu vài bước làm sạch mà B chỉ ra đúng: 24 giờ ân hạn, bỏ bài có hạn trước ngày sinh viên ghi danh, xét số *ngày hạn khác nhau*.
  - Phần V1–V11 của A còn có thay đổi giao diện, trái ràng buộc lần này.
- **P lấy khung "C2 không bao giờ làm Đỏ" và các bước làm sạch của B, cộng với danh mục bài hợp lệ dựa trên dữ liệu của A.** Nhờ đó:
  - vẫn có Đỏ khi bằng chứng đủ mạnh;
  - có Xám khi thiếu căn cứ;
  - giao diện chỉ thay giá trị.

Về việc giao diện chỉ hiển thị giá trị mới, có đúng **một điểm cần người dùng chốt**: hiển thị mức Xám trong biểu đồ (mục 5.3).

---

## 1. So sánh A và B

### 1.1. Theo từng tiêu chí đánh giá

| Tiêu chí | A | B | Bên tốt hơn |
|---|---|---|---|
| **Báo nhầm** (Đỏ oan) | Thấp hơn V1 nhiều. Còn 48 Đỏ có dính C2: 25 ca "C2 + tiêu chí khác" và 23 ca "C2 ở mọi môn". Còn 25 Đỏ chỉ do điểm chuyên cần sổ điểm ≤ 80 | Gần như không có | B |
| **Bỏ sót** (người cần hỗ trợ không được báo Đỏ) | Ít | Bỏ sót toàn bộ: 0 Đỏ. Cả 323 cặp mà P xếp Đỏ đều chỉ là Vàng trong B. Trong số này, 317 cặp thiếu nhiều bài mà ≥ 60% lớp đã nộp (trung vị thiếu 4 bài, tỷ lệ thiếu trung vị 100%) | A |
| **Phân biệt "ổn" với "không có dữ liệu"** | Có (Xanh / Xám) | Không: 0 Xanh. 889 cặp mà P xếp Xanh đều thành Xám | A |
| **Dễ giải thích cho giảng viên** | 4 mức, luật ngắn | Mỗi tiêu chí có 6 trạng thái, thêm `direct_ready`, `blocking_gap`, hai bộ đếm bài: khó giải thích trên giao diện hiện có | A |
| **Khả thi với dữ liệu cố định** | Khả thi | Nhánh Đỏ phụ thuộc cấu hình "bắt buộc / mốc quan trọng" mà dữ liệu không có. Nhánh điểm danh theo buổi không có dữ liệu | A |
| **Độ chặt về phương pháp** | Còn nhân đôi bằng chứng C2 với C3. Coi điểm proxy như số đo thật. Còn dùng hạn chấm bài làm hạn nộp | Chặt: tách proxy, không cộng tiêu chí, có ân hạn, xét ngày ghi danh, đủ cửa sổ quan sát | B |
| **Độ phức tạp cài đặt** | Trung bình | Cao (nhiều cột, nhiều trạng thái, đối chứng loại trừ từng sinh viên) | A |
| **Ảnh hưởng giao diện** | Có thay đổi giao diện (nút đánh dấu bài tùy chọn, biểu đồ mới) | Có thay đổi giao diện (cột chồng 4 mức, đổi màu so sánh, lọc theo lý do) | Cả hai đều phải lược bỏ phần giao diện |

### 1.2. P lấy gì, bỏ gì

| Nội dung | Lấy từ | Lý do |
|---|---|---|
| C2 (không vào Moodle) **không bao giờ tự làm Đỏ**; tối đa Vàng ưu tiên cao | B | 220 Đỏ của V1 là sinh viên đã nộp đủ bài. 248/607 ca C2 = 2 vẫn hoạt động ở môn khác trong 7 ngày. Nghiên cứu: ít click không đồng nghĩa học kém (Wolff & Zdrahal; Conijn 2017) |
| C2 đo bằng **số ngày có hoạt động**, chỉ chấm khi lớp thật sự dùng Moodle đều và sinh viên đã được quan sát đủ 14 ngày | B | Số click bị thổi phồng bởi thao tác lặp. Lớp "ngủ" (9 lớp, chiếm 358 Đỏ V1) không được phạt từng sinh viên |
| **Ân hạn 24 giờ**; bỏ bài có hạn **trước ngày sinh viên ghi danh** | B | Kiểm tra trên dữ liệu thật: ngày ghi danh đáng tin, vì 0 ca nộp bài trước ngày ghi danh. 26 lượt "thiếu" oan của sinh viên vào lớp muộn được gỡ |
| Đỏ C3 cần thiếu **≥ 2 bài trên ≥ 2 ngày hạn khác nhau**, và (≥ 60% **hoặc** bỏ liền **3 mốc gần nhất**) | B | Nhiều quiz cùng ngày không đếm thành nhiều lần bỏ. "Bỏ liền 3 mốc gần nhất" bắt được người vừa bỏ học giữa chừng (thêm 19 Đỏ) |
| Điểm chuyên cần sổ điểm là **proxy**, không gọi là "tỷ lệ vắng" | B | Không biết thang trừ điểm của từng giảng viên |
| Điểm danh theo buổi: buổi không có bản ghi = **không rõ** (không coi là vắng); vắng có phép không tính | B | Hiện code đang coi "không có bản ghi" là vắng. Chưa có dữ liệu buổi nên chưa ảnh hưởng số liệu, nhưng cần sửa sẵn |
| **Một thứ tự quyết định duy nhất**, không cộng điểm các tiêu chí, không co ngưỡng theo số tiêu chí | B | Bỏ được lỗi "ngưỡng co" làm môn ít tiêu chí dễ Đỏ hơn |
| Luật riêng của môn **không được vượt rào chắn** (ví dụ `inactive_days` tối đa Vàng) | B | Tránh đưa C2-Đỏ trở lại qua cửa sau |
| Không gửi nhắc tự động chỉ vì **đổi luật** | B | Đổi luật không phải sinh viên thay đổi |
| **Danh mục bài hợp lệ dựa trên dữ liệu**: bỏ hạn cũ, bài nhóm một người nộp hộ, bài < 30% lớp nộp. Bài ≥ 60% lớp nộp được coi là bài **mạnh** và **được phép dẫn tới Đỏ** | A | Thay cho bước "xác nhận bắt buộc" của B, vốn không thể có với dữ liệu cố định. Đây là chỗ quyết định P có Đỏ hay không |
| Ngưỡng vắng theo quy chế Trường: **20%** (Đ.14.7, QĐ 600/QĐ-ĐHĐL) | A | Thay cho 30% (V1) / 30% (B) |
| **Xanh phải có căn cứ**: có C1, hoặc có ≥ 2 bài được tính | A | Không gọi "an toàn" khi không có gì để xét |
| **Không vào Moodle ở mọi môn** (≥ 2 môn, ≥ 15 ngày, ít nhất 1 môn lớp dùng Moodle đều) → C2 = 2 | A (hạ từ Đỏ xuống Vàng theo B) | Đây là dạng mạnh nhất của tín hiệu C2: 24 cặp |
| Giữ cột `risk_score`, đổi thành **điểm ưu tiên trong từng mức** | A | Giữ được cột, cách sắp xếp và nhãn "Điểm rủi ro" trên giao diện |
| Giữ đủ các ô ngưỡng trên trang "Luật cảnh báo" | A | Ràng buộc giao diện: không bỏ ô nào |
| **Không lấy** "bỏ hẳn hạn chấm bài" của B | – | Có 35 bài chỉ có hạn chấm, chiếm 1.173 lượt thiếu. Nhiều bài là bài thật (ví dụ "Bài thực hành 2" lớp CTDL&TG-CTK49C, 86% lớp nộp). P giữ chúng ở tầng **yếu**: chỉ góp Vàng, không góp Đỏ |
| **Không lấy** "thiếu 1 bài bất kỳ là Vàng" của B | – | Thiếu 1/10 bài thành Vàng làm Vàng tăng mạnh mà không giúp giảng viên. Giữ ngưỡng 20% (ô "Ngưỡng thiếu bài – cần lưu ý" đang có) |
| **Không lấy** C2 làm Đỏ (cả hai đường của A) | – | Xem dòng đầu |
| **Không lấy** các thay đổi giao diện của A (V1–V11, nút đánh dấu bài tùy chọn) và của B (mục 11) | – | Ràng buộc lần này |

---

## 2. Luật hợp nhất – đặc tả

Thứ tự tính mỗi lần chạy ETL:

> danh mục bài → C1, C2, C3 (mỗi tiêu chí có thể "không áp dụng") → xếp mức → điểm ưu tiên → lý do

### 2.1. Danh mục bài hợp lệ (tính lại mỗi lần chạy, riêng cho từng lớp)

**Nguồn:** giữ nguyên `assignments.sql`.

- Hạn hiệu lực theo Moodle: gia hạn > hạn riêng sinh viên > hạn nhóm > hạn chung > hạn khóa nộp > hạn chấm.
- Quiz dùng ngày đóng.
- Bài theo nhóm giao riêng được tính theo nhóm.
- Giữ quy tắc hiện có: bài đã tới hạn mà cả lớp không ai nộp thì bỏ.

**Với từng cặp (bài, sinh viên):**

- **Đã tới hạn** khi `hạn + 24 giờ ≤ AS_OF`. Bài vừa quá hạn dưới 24 giờ tính như "chưa tới hạn".
- **Không tính cho sinh viên này** nếu sinh viên ghi danh sau hạn (`timestart > 0` và `hạn < timestart`). Ghi danh không có `timestart` thì không lọc.
- Nộp trễ nhưng trước `AS_OF` vẫn là đã nộp (giữ nguyên).

**Với từng bài**, trên các sinh viên đã tới hạn và được tính:

- `bạn_cùng_lớp` = số sinh viên.
- `tỷ_lệ_nộp` = số đã nộp / `bạn_cùng_lớp`.

| Tầng | Điều kiện | Dùng thế nào |
|---|---|---|
| **Loại** | (a) hạn trước ngày bắt đầu môn hơn 7 ngày (hạn cũ khi sao chép môn); hoặc (b) tên có chữ "nhóm", nộp cá nhân (`teamsubmission = 0`) và `tỷ_lệ_nộp < 70%` (một người nộp hộ cả nhóm); hoặc (c) `tỷ_lệ_nộp < 30%` (tài liệu, bài tùy chọn) | Không tính, không hiện là "thiếu" |
| **Mạnh** | Không bị loại, `tỷ_lệ_nộp ≥ 60%`, `bạn_cùng_lớp ≥ 10`, và hạn **không** chỉ đến từ "hạn chấm bài" | Được tính; thiếu bài mạnh có thể dẫn tới Đỏ |
| **Yếu** | Các bài còn lại: 30–60% nộp, hoặc chỉ có hạn chấm, hoặc lớp dưới 10 người | Được tính; chỉ dẫn tới Vàng |

**Kết quả trên ảnh 12/11** (290 bài đã quá hạn + 24 giờ):

| Tầng | Số bài | Chi tiết |
|---|---:|---|
| Mạnh | 199 | |
| Yếu | 44 | 27 bài nộp 30–60%; 12 bài chỉ có hạn chấm; 5 bài ở lớp < 10 người |
| Loại | 47 | 18 bài hạn cũ; 17 bài nhóm nộp hộ; 12 bài < 30% nộp |

**Ghi chú:**

- Tầng là trạng thái **theo từng ảnh dữ liệu**: một bài có thể chuyển từ yếu sang mạnh khi nhiều người nộp thêm.
- Tỷ lệ nộp tính trên cả lớp, gồm cả sinh viên đang xét. Với lớp ≥ 10 người, chênh lệch so với cách "loại chính sinh viên đó" của B không đáng kể.

### 2.2. C1 – Chuyên cần

**Nguồn theo buổi** (`mod_attendance`). Ảnh hiện tại không có dữ liệu loại này; phần này được viết sẵn để dùng khi có.

- Mã P, L = có mặt; A = vắng; E = vắng có phép, không đưa vào mẫu số; buổi không có bản ghi = **không rõ** (U).
- Chỉ chấm khi số buổi biết rõ (P + L + A) ≥ 3 và chiếm ≥ 80% tổng số buổi (P + L + A + U).
- `tỷ_lệ_vắng = A / (P + L + A)`.
  - **C1 = 2** khi A ≥ 2 và tỷ lệ ≥ 20%.
  - **C1 = 1** khi tỷ lệ ≥ 10%.
  - **C1 = 0** khi thấp hơn.
- Chưa đủ mẫu: nếu đã có buổi A thì C1 = 1 tạm thời; nếu chưa có thì "không áp dụng".

**Nguồn sổ điểm** (9 môn, 513 cặp).

- Giữ điều kiện hiện có: môn phải điểm danh ít nhất 3 ngày.
- Gọi `g` là điểm chuyên cần quy về 0–100:
  - **C1 = 0** khi `g > 80`;
  - **C1 = 1** khi `50 < g ≤ 80`;
  - **C1 = 2** khi `g ≤ 50`.
- Lý do hiển thị: "Điểm chuyên cần trong sổ điểm g/100", **không** viết "vắng X%".
- Lý do chọn ngưỡng:
  - Mốc 80 tương ứng giới hạn vắng 20% của quy chế nếu giảng viên trừ tuyến tính.
  - Mốc 50 là mức mà gần như mọi cách trừ điểm phổ biến đều đã vượt giới hạn 20%.
- Trên dữ liệu thật, đường Đỏ từ sổ điểm chỉ thêm **6 Đỏ**: 50 ca có `g ≤ 50`, trong đó 44 ca đã Đỏ vì thiếu bài.
- Nếu muốn theo B tuyệt đối (sổ điểm không bao giờ Đỏ): Đỏ = 317.

### 2.3. C2 – Không hoạt động trên Moodle

**Ngày hoạt động:** ngày (giờ Việt Nam) có ít nhất một dòng nhật ký của sinh viên trong môn, hoặc một lần nộp bài, hoặc một lần hoàn thành quiz.

**Cửa sổ quan sát:** 14 ngày kết thúc tại `AS_OF`, chia hai tuần không chồng nhau.

**Áp dụng cho lớp** khi đồng thời:

- lớp ≥ 11 sinh viên;
- ≥ 60% sinh viên có hoạt động **trong từng tuần**;
- trung vị số ngày hoạt động trong 14 ngày ≥ 2.

Trên ảnh 12/11 chỉ **12/37 lớp** đạt điều kiện này (670 cặp được chấm C2; thêm 18 cặp ở lớp khác nhờ luật liên môn bên dưới). Các lớp còn lại không phạt sinh viên vì cả lớp ít dùng Moodle.

**Áp dụng cho sinh viên** khi đã quan sát đủ 14 ngày, tức là ngày muộn nhất trong ba mốc (bắt đầu môn, ghi danh, 13/09) cách `AS_OF` ít nhất 14 ngày.

**Chấm** (`s` = số ngày kể từ ngày hoạt động gần nhất):

- **C2 = 2** khi `s > 14`.
- **C2 = 1** khi `s > 7`, hoặc số ngày hoạt động 14 ngày < 50% trung vị lớp. Ô "Tỷ lệ so với trung vị lớp" trên trang luật được giữ nguyên, nhưng giờ so **số ngày hoạt động**, không so số click.
- **C2 = 0** khi thấp hơn.
- Không có hoạt động nào từ 13/09: lý do là "Không có hoạt động từ 13/09/2026 (ngày đầu của nhật ký)", không viết "chưa từng truy cập".

**Liên môn:** nếu sinh viên có ≥ 2 môn, không hoạt động > 14 ngày **ở mọi môn**, và ít nhất một môn của họ đạt điều kiện lớp, thì C2 = 2 ở các môn chưa Đỏ, kể cả môn mà lớp không đạt điều kiện. Có 24 cặp như vậy.

**C2 không bao giờ làm Đỏ.** C2 = 2 cho Vàng với điểm ưu tiên cao nhất trong nhóm Vàng.

### 2.4. C3 – Thiếu bài

Gọi N = số bài **được tính** (mạnh + yếu) đã tới hạn, M = số bài thiếu trong N. Với riêng bài mạnh: Ns = số bài mạnh, Ms = số bài mạnh thiếu.

- **Không áp dụng** khi N = 0.
- **C3 = 2** khi đủ cả ba điều kiện:
  - Ms ≥ 2;
  - các bài mạnh đang thiếu rơi vào ≥ 2 **ngày hạn khác nhau**;
  - Ms / Ns ≥ 60%, **hoặc** 3 ngày hạn gần nhất có bài mạnh đều thiếu hết.
- **C3 = 1** khi M ≥ 1 và M / N ≥ 20%.
- **C3 = 0** khi thấp hơn.

### 2.5. Xếp mức (một thứ tự duy nhất, không cộng điểm)

```text
1. ĐỎ   nếu C1 = 2 hoặc C3 = 2
2. VÀNG nếu còn lại có ít nhất một tiêu chí ≥ 1 (C1, C2 hoặc C3)
3. XANH nếu không tiêu chí nào ≥ 1 VÀ có căn cứ: C1 được chấm, hoặc N ≥ 2
4. XÁM  ("Chưa đủ dữ liệu") cho các trường hợp còn lại
```

Thứ tự sắp xếp danh sách mặc định: Đỏ → Vàng → Xám → Xanh, trong mỗi mức theo điểm ưu tiên giảm dần.

### 2.6. Điểm ưu tiên (giữ cột "Điểm rủi ro" 0–100)

Mỗi tiêu chí đang áp dụng có một giá trị liên tục từ 0 đến 1:

- `x1` = tỷ lệ vắng theo buổi, hoặc `(100 − g) / 100` với sổ điểm;
- `x2` = `min(s, 30) / 30`;
- `x3` = `M / N`.

Gọi `E = Σ w·x / Σ w`, chỉ tính trên các tiêu chí áp dụng, với trọng số giữ ô hiện có (0,35 / 0,30 / 0,35). Khi đó:

| Mức | Điểm | Kết quả trên ảnh 12/11 |
|---|---|---|
| Đỏ | `70 + round(30 × E)` | 75–100, 24 giá trị khác nhau |
| Vàng | `30 + round(39 × E)` | 30–69, 31 giá trị khác nhau |
| Xanh | `round(29 × E)` | 0–6; 402 cặp Xanh có điểm > 0 vì thiếu lẻ tẻ |
| Xám | không có điểm (NULL) | |

Điểm **luôn khớp với mức**: không còn chuyện Vàng có điểm cao hơn Đỏ. Điểm chỉ dùng để xếp thứ tự trong cùng mức, không phải xác suất.

### 2.7. Luật riêng của môn và mẫu luật

- Luật bổ sung vẫn **chỉ nâng mức** và chạy trên danh mục đã làm sạch:

  | Luật bổ sung | Giới hạn mới |
  |---|---|
  | `inactive_days` | Tối đa Vàng; chỉ chạy khi C2 được áp dụng |
  | `absence_rate`, `absent_sessions` | Không nâng Đỏ từ sổ điểm. `absent_sessions` chỉ dùng số buổi A thật |
  | `consecutive_missing`, `missing_count` | Nâng Đỏ chỉ khi các bài đếm được là bài mạnh |

- Mẫu luật (DEFAULT / THEORY / PRACTICE / PROJECT) giữ tên và các ô. Đổi giá trị cho khớp ngưỡng mới, ví dụ ngưỡng vắng Đỏ mặc định 0,20 thay vì 0,30, THEORY thôi nới lên 0,25.
- Hiện CSDL chỉ có 1 bộ luật (toàn trường v1.1) và **không môn nào có luật riêng**, nên không phải chuyển đổi dữ liệu luật riêng.

### 2.8. Nhắc nhở tự động

Hiện có 0 luật nhắc đang bật. Các điều kiện dưới đây là rào chắn cho sau này:

| Loại nhắc | Điều kiện mới |
|---|---|
| `BECAME_RED` | Chỉ khi ảnh hôm trước dùng **cùng bộ luật** (`rule_set_id`); không gửi vì đổi luật |
| `MISSED_DEADLINE` | Chỉ cho bài **mạnh**, sau 24 giờ ân hạn |
| `INACTIVE_DAYS` | Chỉ khi C2 được áp dụng |

Với ảnh dữ liệu cố định (`AS_OF` không đổi), không tạo nhắc mới khi chạy lại.

### 2.9. Bảng tham số (`etl/config.py`)

| Tham số | Giá trị | Có ô trên giao diện? |
|---|---|---|
| `absence_yellow` / `absence_red` | 0,10 / 0,20 | Có (giữ ô) |
| `missing_yellow` / `missing_red` | 0,20 / 0,60 | Có (giữ ô) |
| `inactive_yellow_days` / `inactive_red_days` | 7 / 14 | Có (giữ ô; ô "nguy cơ cao" đổi chữ thành "ưu tiên cao") |
| `low_access_ratio` | 0,5 (so số ngày hoạt động) | Có (giữ ô) |
| Trọng số | 0,35 / 0,30 / 0,35 (dùng cho điểm ưu tiên) | Có (giữ ô) |
| `ITEM_MIN_RATE` / `ITEM_STRONG_RATE` / `ITEM_MIN_PEERS` | 0,30 / 0,60 / 10 | Không (cấu hình trường) |
| `STALE_DAYS` / `GROUP_REP_MAX_RATE` / `GRACE_HOURS` | 7 / 0,70 / 24 | Không |
| `C2_MIN_CLASS` / `C2_WEEK_ACTIVE_SHARE` / `C2_MIN_MEDIAN_DAYS` / `C2_WINDOW_DAYS` | 11 / 0,60 / 2 / 14 | Không |
| `PROXY_YELLOW_MAX` / `PROXY_RED_MAX` | 80 / 50 | Không |
| `C3_RED_MIN_DATES` / `C3_RED_TRAILING` | 2 / 3 | Không |
| `MIN_ATTENDANCE_DAYS` | 3 (giữ) | Không |
| `level_rules` | thay `red_if_inactivity_red`, `red_min_red_criteria`, `red_min_total` bằng `c2_can_red = false`, `c3_red_min_dates = 2`, `c3_red_trailing = 3`, `proxy_red_max = 50` | Không (chỉ đọc để in lời giải thích) |

---

## 3. Kết quả mô phỏng trên ảnh 12/11/2026

### 3.1. Chuyển mức so với V1 và A

| V1 → P | Đỏ | Vàng | Xanh | Xám |
|---|---:|---:|---:|---:|
| Đỏ (751) | 267 | 146 | 162 | 176 |
| Vàng (710) | 56 | 274 | 271 | 109 |
| Xanh (767) | **0** | 21 | 614 | 132 |

Giải thích các luồng chính:

- **Đỏ → Xanh (162):**
  - 161/162 ca là Đỏ vì C2 = 2 trong V1;
  - 117 ca không thiếu bài nào.
- **Đỏ → Xám (176):** tập trung ở môn không có bài hay điểm danh để xét:

  | Môn | Số ca |
  |---|---:|
  | DATN-K46 | 75 |
  | ai_blc_avk49 | 28 |
  | HSK49-AI-BC | 19 |
  | LTG-CTK47 | 15 |
  | TKW | 14 |
  | nlltctctk49b | 13 |

- **Vàng → Đỏ (56):**
  - 34 ca đã thiếu ≥ 60% trong V1, nhưng luật cũ đòi thêm tiêu chí thứ hai;
  - 22 ca có tỷ lệ thiếu bài mạnh vượt 60% sau khi danh mục được làm sạch.
- **Xanh → Đỏ = 0.**

| A → P | Đỏ | Vàng | Xanh | Xám |
|---|---:|---:|---:|---:|
| Đỏ (400) | 302 | 80 | 7 | 11 |
| Vàng (427) | 21 | 322 | 44 | 40 |
| Xanh (1.036) | 0 | 21 | 996 | 19 |
| Xám (365) | 0 | 18 | 0 | 347 |

80 ca Đỏ của A xuống Vàng ở P chủ yếu là Đỏ do C2 hoặc do điểm chuyên cần sổ điểm 50–80.

### 3.2. Đỏ và Vàng của P gồm những ai

**Đỏ (323):**

| Nguyên nhân | Số ca |
|---|---:|
| Chỉ C3 = 2 | 273 |
| Chỉ C1 = 2 (sổ điểm ≤ 50) | 6 |
| Cả hai | 44 |
| *Trong đó Đỏ nhờ điều kiện "bỏ liền 3 mốc gần nhất"* | *19* |
| *Trong đó vẫn vào Moodle trong 7 ngày qua* | *98* |

98 ca vẫn vào Moodle cho thấy truy cập nhiều không che được việc bỏ bài.

**Vàng (441):**

| Thành phần | Số ca |
|---|---:|
| Chỉ thiếu bài (C3 = 1) | 349 |
| Chỉ không hoạt động (C2) | 43 |
| C2 + C3 | 32 |
| Chỉ điểm chuyên cần (C1) | 11 |
| C1 + C3 | 4 |
| Cả ba | 2 |

### 3.3. Độ nhạy khi đổi một tham số

Phép đo trên lõi luật, trước hai bổ sung nhỏ của C2.

| Thay đổi | Đỏ | Ghi chú |
|---|---:|---|
| **Mặc định P** | **323** | |
| Bài mạnh từ 50% lớp nộp | 330 | |
| Bài mạnh từ 70% lớp nộp | 270 | |
| Ngưỡng Đỏ C3 = 50% | 362 | |
| Ngưỡng Đỏ C3 = 67% | 288 | |
| Bỏ điều kiện "3 mốc gần nhất" | 304 | |
| Bỏ điều kiện "≥ 2 ngày hạn khác nhau" | 323 | Không đổi trên dữ liệu này; giữ để phòng nhiều quiz cùng ngày |
| Sổ điểm không bao giờ Đỏ (như B) | 317 | |
| Thêm "C1 ≥ 1 và C3 ≥ 1 → Đỏ" (kiểu A) | 329 | Không dùng: cộng hai dấu hiệu yếu |
| Coi bài chỉ có hạn chấm là bài mạnh | 320 | |
| Điều kiện lớp cho C2 kiểu A (≥ 50% lớp có hoạt động 14 ngày) | 323 | Vàng **+172**: chủ yếu là Vàng chỉ vì ít vào Moodle |
| C2 = 1 chỉ khi > 14 ngày | 323 | Vàng −15 |
| Sổ điểm Vàng từ ≤ 85 (như B) | 323 | Vàng +16 |

Kết quả khá ổn định: các phương án hợp lý cho 270–362 Đỏ. Không có tham số nào làm số Đỏ nhảy lên gấp đôi.

### 3.4. Theo từng lớp

| Lớp | SV | Đỏ V1 | Đỏ A | **Đỏ P** | Vàng P | Xanh P | Xám P | C2 áp dụng |
|---|---:|---:|---:|---:|---:|---:|---:|:-:|
| DPctk47 | 124 | 25 | 34 | 38 | 12 | 74 | 0 | |
| PTUDD-K48 | 123 | 35 | 44 | 35 | 22 | 66 | 0 | |
| PTUDWebNC-K47 | 118 | 28 | 30 | 27 | 21 | 70 | 0 | |
| Kiểm thử phần mềm CTK47-PM | 109 | 84 | 13 | 13 | 10 | 86 | 0 | |
| TKW | 107 | 24 | 10 | 0 | 8 | 42 | 57 | |
| LTG - CTK47 | 99 | 15 | 7 | 0 | 0 | 0 | 99 | |
| DATN-K46 | 93 | 77 | 0 | 0 | 2 | 0 | 91 | |
| CSLT-DKK50 | 91 | 13 | 19 | 19 | 19 | 53 | 0 | |
| CT110205 | 90 | 14 | 16 | 16 | 54 | 20 | 0 | ✓ |
| CTDLTG_CTK49BTHK49SP | 90 | 48 | 19 | 15 | 26 | 49 | 0 | |
| Nhập môn ngành CNTT | 90 | 17 | 16 | 15 | 24 | 51 | 0 | ✓ |
| Nhập môn ngành CNTT - CTK50B | 88 | 17 | 17 | 19 | 9 | 60 | 0 | ✓ |
| nlltctctk49b | 86 | 37 | 3 | 0 | 24 | 0 | 62 | ✓ |
| CTDLTG_CTK49A | 73 | 50 | 15 | 16 | 15 | 42 | 0 | |
| 26120CT3107D | 68 | 12 | 13 | 13 | 12 | 43 | 0 | ✓ |
| 26120CT210202 | 64 | 24 | 28 | 22 | 14 | 28 | 0 | ✓ |
| 26120CT210201 | 60 | 19 | 22 | 19 | 3 | 38 | 0 | |
| CTDL&TG - CTK49C | 58 | 35 | 9 | 10 | 12 | 36 | 0 | |
| qtmlinux_ctk47mmt | 47 | 20 | 15 | 0 | 29 | 18 | 0 | |
| tkm-ctk47mmt | 47 | 14 | 17 | 12 | 23 | 12 | 0 | |
| CNTT - AVK49B | 43 | 5 | 5 | 4 | 18 | 21 | 0 | |
| AI | 43 | 1 | 1 | 1 | 13 | 29 | 0 | ✓ |
| HSK49-AI-BC | 41 | 19 | 0 | 0 | 0 | 0 | 41 | |
| AI, Blockchain, & Apps - AVK49SP | 40 | 0 | 0 | 0 | 0 | 40 | 0 | |
| ỨNG DỤNG CNTT AVK49C,G | 39 | 1 | 3 | 3 | 11 | 25 | 0 | |
| 21CT0001_AVK49 | 38 | 3 | 7 | 3 | 7 | 28 | 0 | ✓ |
| CT3108-CTK48 | 37 | 5 | 5 | 9 | 10 | 18 | 0 | ✓ |
| ai_blc_avk49 | 36 | 28 | 0 | 0 | 0 | 0 | 36 | |
| virtualization_ctk47mmt | 34 | 14 | 5 | 0 | 13 | 0 | 21 | ✓ |
| NLLTCT_49SP | 33 | 14 | 12 | 1 | 7 | 23 | 2 | |
| iot2026 | 30 | 19 | 0 | 0 | 12 | 17 | 1 | |
| javanc2026 | 24 | 11 | 8 | 5 | 8 | 11 | 0 | |
| CPPHM-THK48SP | 20 | 4 | 4 | 5 | 1 | 14 | 0 | ✓ |
| 26120CT2102 | 17 | 10 | 0 | 0 | 1 | 16 | 0 | |
| CT3133_THK47SP | 12 | 2 | 3 | 3 | 1 | 8 | 0 | ✓ |
| CT3209 | 9 | 0 | 0 | 0 | 0 | 9 | 0 | |
| TTNT-THK47SP | 7 | 7 | 0 | 0 | 0 | 0 | 7 | |

---

## 4. Thay đổi ETL và CSDL (theo tệp)

Không thêm bảng Moodle mới. Mọi trường dùng đến đều đã được ETL đọc:

- `mdl_user_enrolments.timestart`;
- `mdl_course.startdate`;
- `mdl_assign.teamsubmission`, `cutoffdate`, `gradingduedate`;
- nhật ký, bài nộp, lượt làm quiz, sổ điểm.

| Tệp | Thay đổi |
|---|---|
| `etl/config.py` | Tham số mục 2.9. `RISK_LEVEL_RULES` mới. Bỏ ngưỡng co (`red_min_total`) |
| `etl/extract/sql/assignments.sql` | Trả thêm `due_source` của từng dòng (gia hạn / hạn riêng / hạn chung / khóa nộp / hạn chấm / quiz) và `enrol_start` (`MIN(timestart) > 0` của ghi danh hợp lệ). Giữ nguyên chuỗi hạn hiệu lực |
| `etl/extract/sql/interaction.sql` (hoặc truy vấn mới cùng nguồn) | Trả `active_days_14d`, có hoạt động tuần 1 / tuần 2, ngày hoạt động gần nhất. Gộp nhật ký + nộp bài + quiz theo (môn, SV, ngày giờ Việt Nam) |
| `etl/extract/sql/attendance.sql` | Không đổi truy vấn; phần biến đổi đọc thêm buổi không có bản ghi là U |
| `etl/transform/student_risk.py` | `effective_assignments()` → danh mục có tầng (mục 2.1) và giữ quy tắc "cả lớp không nộp". `student_metrics()` đếm N, M, Ns, Ms, số ngày hạn thiếu, chuỗi mốc gần nhất. Điểm danh theo buổi: U không còn là vắng, E không vào mẫu số. Đặc trưng C2 và điều kiện lớp. Cờ "không hoạt động ở mọi môn". `assignment_detail` thêm khóa `tier` (MẠNH/YẾU); bài bị loại không đưa vào danh sách, như cách đang làm với bài không ai nộp |
| `etl/transform/risk_rules.py` | Viết lại `score_student()` theo mục 2.2–2.6: tiêu chí có thể "không áp dụng", một thứ tự xếp mức, điểm ưu tiên theo dải. Lý do bằng câu chữ mới, ví dụ "Thiếu 4/6 bài mạnh (trên 3 ngày hạn)", "Điểm chuyên cần trong sổ điểm 40/100", "28 ngày không hoạt động (lớp dùng Moodle đều)". Luật bổ sung đi qua rào chắn mục 2.7 |
| `etl/rules.py` | `default_params()` và mẫu luật theo giá trị mới. Kiểm tra luật bổ sung theo mục 2.7. Tạo bộ luật toàn trường **v2.0**, thay thế v1.1 (bảng `risk_rule_set` đã có `version_no` và `superseded_at`) |
| `etl/transform/course_progress.py`, `etl/load/sql/risk_level_counts.sql`, `etl/jobs/job_course_progress.py` | Thêm `gray_count`. Tỷ lệ nộp bài của môn tự động dùng danh mục đã làm sạch, vì đang gọi `effective_assignments()` |
| `etl/jobs/job_messaging.py` | Rào chắn mục 2.8 |
| `database/migrations/analytics/V020__risk_rule_v2.sql` | (1) Miền `risk_level_t` thêm `'GRAY'`. (2) `score_attendance`, `score_inactivity`, `score_assignment` cho phép NULL (= không áp dụng); kiểm tra đổi thành "NULL hoặc 0–2". (3) `risk_score` cho phép NULL (Xám). (4) `fact_course_progress_daily.gray_count INTEGER NOT NULL DEFAULT 0` |
| Chạy lại lịch sử | Sau khi đổi luật, chạy lại `etl/jobs/backfill.py` cho 13/09–12/11 để biểu đồ xu hướng dùng một luật duy nhất. Trước đó xuất ảnh V1 ra CSV để đối chiếu. Mỗi dòng đã có `rule_set_id` nên phân biệt được luật nào đã chấm |
| `etl/transform/course_engagement.py` (hồ sơ tương tác, chưa commit) | **Không đổi**: đây là thống kê mô tả, không phải cảnh báo |

**Kiểm thử** (chạy trên bản sao `*_test`, không chạm CSDL thật):

- cập nhật `tests/etl/test_risk_rules.py` và `tests/etl/test_rule_sets.py` theo bảng tình huống mục 6;
- thêm ca biên: đúng 24 giờ sau hạn; đúng 60% lớp nộp; 2 bài thiếu cùng một ngày; sinh viên ghi danh sau hạn; lớp 10 và 11 người; `g` = 50 và 80;
- thêm kiểm tra bất biến: Xanh → điểm < 30; Đỏ → điểm ≥ 70; Xám → điểm NULL; C2 không bao giờ là lý do duy nhất của Đỏ.

---

## 5. Phía hiển thị: chỉ thay giá trị

### 5.1. Cam kết

- Không thêm, bỏ hay đổi kiểu biểu đồ.
- Không đổi bố cục, thẻ, nút, bộ lọc, cột bảng.
- Không đổi màu so sánh trên trang khoa.

Các biểu đồ đang có (vòng tròn mức rủi ro, xu hướng theo ngày, so sánh môn, bảng sinh viên) **tự nhận số mới** từ API.

### 5.2. Những chỗ phải sửa để con số và lời giải thích đúng luật mới

| Vị trí | Sửa gì | Loại thay đổi |
|---|---|---|
| `backend/app/repositories/_sql.py` (`LEVEL_RANK`) | Đỏ 0, Vàng 1, Xám 2, Xanh 3; `risk_score DESC NULLS LAST` | Thứ tự dữ liệu |
| `backend/app/repositories/{teacher,admin,reports,trends,rules}.py`, `schemas/*`, `services/formatting.py` | Trả thêm `gray_count` / `gray` ở mọi chỗ đang trả số Đỏ / Vàng / Xanh. Nhãn xuất báo cáo "Chưa đủ dữ liệu" | Giá trị |
| `frontend/src/components/ScoreBreakdown.jsx` | Công thức tính lại và câu "vì sao Đỏ / Vàng" theo mục 2.5–2.6. Tiêu chí NULL hiện "Không áp dụng" kèm lý do (lớp ít dùng Moodle / chưa có bài tới hạn / không có điểm danh). Giữ nguyên khung | Chữ và công thức |
| `frontend/src/components/MetricInfo.jsx`, `pages/HelpPage.jsx` | Câu mô tả luật đọc từ `level_rules` mới. Bỏ câu "ngưỡng co theo số tiêu chí" | Chữ |
| `frontend/src/pages/teacher/TeacherRules.jsx` | Giữ đủ ô. Đổi chữ nhãn: "Số ngày chưa vào (ưu tiên cao)"; "Số ngày hoạt động so với trung vị lớp" | Chữ |
| `StudentDetailModal.jsx`, `CourseTables.jsx`, `RiskStudentTable.jsx` | `risk_score` NULL hiện "—" | Định dạng giá trị |
| Lời giải thích nguồn C1 | "Điểm chuyên cần trong sổ điểm g/100" thay cho "vắng X% theo sổ điểm" | Chữ |

### 5.3. Điểm duy nhất cần chốt: mức Xám trên biểu đồ

Xám là kết quả mới của luật, nên phải hiển thị ở đâu đó. Có hai cách.

**(a) Khuyến nghị:** thêm `GRAY` vào từ điển mức có sẵn.

- `theme/tokens.js` thêm 1 mục trong `RISK`: màu xám trung tính, nhãn "Chưa đủ dữ liệu", nhãn ngắn "Xám". Thêm `"GRAY"` vào `RISK_LEVELS`. Thêm `GRAY: "gray_count"` vào bảng ánh xạ của `CourseCompareRows.jsx`.
- Các biểu đồ và bộ lọc đang **lặp theo `RISK_LEVELS`**, nên tự có thêm một phần Xám **cùng kiểu biểu đồ**. Không viết thêm biểu đồ nào.
- Tổng các phần khớp với sĩ số lớp.

**(b) Không đụng từ điển mức:** biểu đồ chỉ vẽ Đỏ / Vàng / Xanh; Xám chỉ hiện ở thẻ mức trong bảng sinh viên.

- Không cần sửa `tokens.js`.
- Nhưng tổng các phần trong biểu đồ **nhỏ hơn sĩ số**. Ví dụ LTG-CTK47 99 sinh viên Xám sẽ cho một biểu đồ trống.
- Dễ gây hiểu nhầm hơn.

Cũng nên cân nhắc đổi chữ nhãn Xanh "An toàn" → "Chưa thấy rủi ro" (chỉ đổi chữ), vì luật mới chỉ nói "chưa thấy dấu hiệu", không khẳng định an toàn.

---

## 6. Tự kiểm tra theo loại học phần

| Loại học phần (ví dụ thật) | Kết quả P | Đánh giá |
|---|---|---|
| Lý thuyết chỉ có tài liệu: LTG-CTK47, HSK49-AI-BC, ai_blc | Xám (99, 41, 36) | Đúng tinh thần "chưa đủ dữ liệu". V1 cho 15 / 19 / 28 Đỏ |
| Thực hành làm ngoài LMS, bài sao chép từ năm trước: nlltctctk49b (hạn 2025) | 0 Đỏ, 24 Vàng, 62 Xám | Bài hạn cũ bị loại; còn lại bài yếu chỉ cho Vàng. V1: 37 Đỏ |
| Thực hành nộp lab nhưng hạn chỉ là "hạn chấm": qtmlinux | 0 Đỏ, 29 Vàng | Bài yếu không dẫn tới Đỏ. Đánh đổi: có thể bỏ sót người bỏ lab thật |
| Nhiều quiz, cho làm lại: AI, CT110205 | Quiz tính "đã làm" khi có một lượt hoàn thành; số lần làm lại không ảnh hưởng | Không dùng điểm quiz (chỉ 5 môn có) nên không phạt điểm thấp |
| Đồ án / làm nhóm, đánh giá cuối kỳ: DATN-K46, KTPM | DATN 91 Xám; KTPM 13 Đỏ (V1: 84) | Bài nhóm nộp hộ và "Hướng dẫn thực hiện đề tài" (5/109 nộp) bị loại |
| Cùng môn, nhiều lớp / giảng viên: CTDL&TG CTK49A / B / C | 22% / 17% / 17% Đỏ (V1: 68% / 53% / 60%) | Danh mục tính riêng từng lớp, nên chênh lệch phản ánh bài của chính lớp đó, không phản ánh việc giảng viên dùng Moodle nhiều hay ít |
| Giảng viên không nhập điểm | Không ảnh hưởng | Luật không dùng điểm bài, chỉ dùng điểm chuyên cần khi có |
| Lớp "ngủ" trên Moodle: DATN, KTPM | C2 không áp dụng | Không phạt cả lớp. Đánh đổi: bỏ sót gián đoạn chung của cả lớp |
| Sinh viên vào lớp muộn | Bài có hạn trước ngày ghi danh không tính | Gỡ 26 lượt "thiếu" oan |

---

## 7. Giới hạn không khắc phục được với dữ liệu cố định

1. **Không có điểm danh theo buổi.** C1 chỉ là proxy sổ điểm ở 9 môn. Quy chế còn đòi dự 100% buổi thực hành, nhưng không có dữ liệu để kiểm.
2. **Không biết bài nào bắt buộc.** "Bài mạnh" là suy luận từ tỷ lệ nộp của chính lớp. Nếu cả lớp cùng bỏ một bài bắt buộc, bài đó thành yếu hoặc bị loại: vấn đề chung của lớp sẽ không thành cảnh báo cá nhân.
3. **Học ngoài Moodle** (Zalo, Google Classroom, nộp giấy) không thấy được, nên những môn này nhiều Xám.
4. **Nhật ký chỉ có từ 13/09/2026.** "Không hoạt động" của các môn bắt đầu trước đó là cận dưới.
5. **Thang điểm chuyên cần của từng giảng viên không rõ.** Ngưỡng 80 / 50 là quy ước.
6. **Chưa kiểm chứng được độ chính xác** (Precision / Recall), vì không có kết quả cuối kỳ hay danh sách bị cấm thi. Các ngưỡng là điểm khởi đầu hợp lý theo quy chế và nghiên cứu, không phải kết quả hiệu chỉnh. Không nên chỉnh ngưỡng trên chính ảnh này để "đạt" một số Đỏ mong muốn.
7. **Tái dựng lịch sử** khi chạy lại backfill dùng nhóm, gia hạn và ghi danh hiện tại cho các ngày cũ, nên biểu đồ xu hướng là "tái dựng có giới hạn".

---

## 8. Thứ tự làm gợi ý

1. Migration V020 và tham số mới; viết lại `risk_rules.py` và `student_risk.py`; kiểm thử đơn vị trên `*_test`.
2. Chạy luật mới **song song** (xuất CSV, không ghi đè) và đối chiếu với bảng mục 3. Lệch quá ±2% thì dừng lại tìm nguyên nhân.
3. Kích hoạt bộ luật v2.0, chạy lại backfill 13/09–12/11.
4. Sửa phía hiển thị theo mục 5.2 và lựa chọn ở mục 5.3; kiểm thử Playwright các trang đang có (không thêm trang).
5. Cập nhật tài liệu: `DU_LIEU_VA_LUAT_CANH_BAO.md`, trang Trợ giúp, báo cáo Word (phần luật).

---

## 9. Nguồn

**Đề xuất được so sánh**

- A: [docs/DANH_GIA_LUAT_CANH_BAO_VA_DE_XUAT.md](DANH_GIA_LUAT_CANH_BAO_VA_DE_XUAT.md).
- B: `DE_XUAT_CAI_TIEN_LUAT_CANH_BAO_VA_ETL_MOODLE.md` (tệp do người dùng cung cấp), các mục 5–8 và 11.

**Nghiên cứu**

1. Gašević, D., Dawson, S., Rogers, T., & Gašević, D. (2016). Learning analytics should not promote one size fits all. *The Internet and Higher Education, 28*, 68–84. https://doi.org/10.1016/j.iheduc.2015.10.002
2. Conijn, R., Snijders, C., Kleingeld, A., & Matzat, U. (2017). Predicting student performance from LMS data: A comparison of 17 blended courses using Moodle LMS. *IEEE Transactions on Learning Technologies, 10*(1), 17–29.
3. Wolff, A., Zdrahal, Z., Nikolov, A., & Pantucek, M. (2013). Improving retention: Predicting at-risk students by analysing clicking behaviour in a virtual learning environment. *LAK '13*. https://doi.org/10.1145/2460296.2460324
4. Boroujeni, M. S., Sharma, K., Kidziński, Ł., Lucignano, L., & Dillenbourg, P. (2016). How to quantify student's regularity? *EC-TEL 2016*, 277–291. https://doi.org/10.1007/978-3-319-45153-4_21
5. Arnold, K. E., & Pistilli, M. D. (2012). Course Signals at Purdue. *LAK '12*. https://doi.org/10.1145/2330601.2330666
6. Caulfield, M. (2013). Why the Course Signals math does not add up. https://hapgood.us/2013/09/26/why-the-course-signals-math-does-not-add-up
7. Jayaprakash, S. M., và cộng sự (2014). Early alert of academically at-risk students: An open source analytics initiative. *Journal of Learning Analytics, 1*(1), 6–47. https://doi.org/10.18608/jla.2014.11.3
8. Akçapınar, G., Altun, A., & Aşkar, P. (2019). Using learning analytics to develop early-warning system for at-risk students. *IJETHE, 16*. https://doi.org/10.1186/s41239-019-0172-z
9. Wise, A. F., & Jung, Y. (2019). Teaching with analytics: Towards a situated model of instructional decision-making. *Journal of Learning Analytics, 6*(2), 53–69. https://doi.org/10.18608/jla.2019.62.4
10. Slade, S., & Prinsloo, P. (2013). Learning analytics: Ethical issues and dilemmas. *American Behavioral Scientist, 57*(10). https://doi.org/10.1177/0002764213479366
11. Baker, R. S., & Hawn, A. (2022). Algorithmic bias in education. *IJAIED, 32*(4), 1052–1092. https://doi.org/10.1007/s40593-021-00285-9

**Tài liệu Moodle**

12. Assignment settings: due date, cut-off date, "Remind me to grade by" (hạn chấm chỉ để nhắc giảng viên, sinh viên không thấy). https://docs.moodle.org/311/en/Assignment_settings
13. Quiz settings. https://docs.moodle.org/311/en/Quiz_settings
14. Attendance activity: các trạng thái P / L / E / A. https://docs.moodle.org/en/Attendance_activity

**Văn bản của Trường Đại học Đà Lạt**

15. Quyết định 600/QĐ-ĐHĐL ngày 31/8/2021 – Quy chế đào tạo trình độ đại học, Điều 14 khoản 7 (vắng quá 20% số tiết lý thuyết, dự đủ 100% thực hành). https://sp.dlu.edu.vn/vi/thong-tin-danh-cho-sinh-vien/quy-che-dao-tao-trinh-do-dai-hoc-cua-truong-dai-hoc-da-lat-3151
16. Chương trình đào tạo Kỹ sư CNTT khóa 44 (2020). https://cntt.dlu.edu.vn/wp-content/uploads/2023/03/2020_CTDT-CNTT-K44.pdf
