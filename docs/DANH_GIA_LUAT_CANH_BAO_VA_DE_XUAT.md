# Đánh giá luật cảnh báo, ETL và trực quan hóa – đề xuất tối ưu

> Ngày lập: 09/12/2026. Phạm vi: bộ luật Đỏ – Vàng – Xanh, các bước ETL và biểu đồ của website, xét trên **dữ liệu Moodle thật của Khoa CNTT – Trường Đại học Đà Lạt** (snapshot 12/11/2026: 37 môn, 1.143 sinh viên, 2.228 cặp môn – sinh viên).
> Tài liệu này **chỉ đánh giá và đề xuất**, chưa sửa mã nguồn. Mô tả luật hiện tại: xem [DU_LIEU_VA_LUAT_CANH_BAO.md](DU_LIEU_VA_LUAT_CANH_BAO.md).

---

## 0. Tóm tắt

**Vấn đề lớn nhất:** luật hiện tại coi *"ít vào Moodle"* gần như đồng nghĩa với *"có nguy cơ"*. Trên dữ liệu thật, điều này tạo ra nhiều cảnh báo đỏ sai:

- **607/751 ca đỏ (81%)** đỏ chỉ vì quá 14 ngày không có hoạt động trong môn. Trong số đó:
  - **220 sinh viên đã nộp đủ mọi bài đến hạn**;
  - **248 sinh viên** vẫn hoạt động ở một môn khác trong 7 ngày qua.
- **358 ca đỏ (48%)** nằm trong 9 môn mà **chính cả lớp** đã ngừng dùng Moodle: dưới 50% lớp có hoạt động trong 14 ngày qua. Đây là thay đổi cách tổ chức lớp, không phải dấu hiệu của từng sinh viên. Ví dụ Đồ án tốt nghiệp K46: 77/93 sinh viên bị đỏ.
- **Danh mục bài tập có lẫn những mục không phải bài cần nộp**, khiến sinh viên bị tính "thiếu bài" oan:
  - 133 bài mang hạn nộp của năm cũ, do khóa học được sao chép lại;
  - học liệu được đăng dưới dạng hoạt động "Bài tập", trong đó 1–5 sinh viên nộp nhầm;
  - bài nhóm do nhóm trưởng nộp nhưng cài đặt là nộp cá nhân. 17% số lượt "thiếu bài" đến từ các bài có chữ "nhóm" trong tên.
- **Ngưỡng vắng học lệch quy chế của trường.** Quy chế ĐH Đà Lạt cho phép vắng tối đa 20% số giờ lý thuyết và yêu cầu dự đủ 100% số giờ thực hành. Hệ thống lại chỉ báo đỏ khi vắng từ 30%, lúc sinh viên đã mất quyền dự thi.
- **Không có trạng thái "chưa đủ dữ liệu".** Môn chỉ đăng tài liệu vẫn bị xếp Xanh ("An toàn") hoặc Đỏ, trong khi không có căn cứ nào về việc học.

**Đề xuất chính:**

1. Làm sạch danh mục bài trước khi chấm.
2. Chỉ xét yếu tố "không vào môn" khi lớp thực sự đang dùng Moodle.
3. Bằng chứng về **bài bắt buộc bị thiếu** và **vắng học** là căn cứ chính. Truy cập chỉ là tín hiệu phụ.
4. Thêm trạng thái **Xám – Chưa đủ dữ liệu**.
5. Đưa ngưỡng vắng học về đúng quy chế.
6. Bỏ điểm rủi ro 0–100, vì không có căn cứ hiệu chỉnh.

Mô phỏng trên chính snapshot 12/11/2026 (mục 5.6):

| | Hiện tại | Đề xuất |
|---|---|---|
| Đỏ | 751 | **400** |
| Vàng | 710 | 427 |
| Xanh | 767 | 1.036 |
| Xám – chưa đủ dữ liệu | – | 365 |

- **Không ca Xanh nào bị đẩy lên Đỏ.** 81% ca đỏ mới có bằng chứng cụ thể là thiếu từ 60% số bài hợp lệ.
- Tỷ lệ đỏ cao nhất của một môn giảm từ 100% xuống 44%.

---

## 1. Phạm vi, dữ liệu và cách đánh giá

| Nội dung | Chi tiết |
|---|---|
| Dữ liệu | Bản xuất Moodle 3.11 của Khoa CNTT. Nhật ký từ 13/09 đến 12/11/2026. Không có bảng hoàn thành hoạt động, không có buổi điểm danh của plugin, không có sự kiện đăng nhập. Dữ liệu cố định, không bổ sung được. |
| Thời điểm | `AS_OF` = 12/11/2026 15:00. Phân tích trên snapshot rủi ro cùng ngày và dữ liệu nguồn `moodle_src_real`. |
| Cách đánh giá | (1) Hồ sơ hóa từng môn: số bài, điểm danh, mức hoạt động của lớp, hạn nộp. (2) Soi từng nguồn gây đỏ/vàng. (3) Mô phỏng luật đề xuất bằng script ngoài mã nguồn, trên cùng dữ liệu. |
| Điều **không** làm được | Không đo được độ chính xác dự báo (precision/recall), vì không có điểm tổng kết hay kết quả cuối kỳ của sinh viên. Đánh giá ở đây dựa trên **tính hợp lý và nhất quán của bằng chứng**, không phải trên kết quả học tập thật. |

---

## 2. Bối cảnh Trường Đại học Đà Lạt cần đưa vào luật

Theo Quy chế đào tạo trình độ đại học (Quyết định 600/QĐ-ĐHĐL ngày 31/8/2021) và chương trình đào tạo Kỹ sư CNTT (bản K44, 2020):

| Quy định | Ý nghĩa cho hệ thống |
|---|---|
| **Điều 11.2a:** giảng viên phải đưa học liệu lên LMS của Trường | Moodle **chắc chắn có tài liệu**, nhưng **không bắt buộc** có bài tập hay điểm danh trên Moodle. Nhiều môn chỉ dùng Moodle như kho tài liệu, nên việc thiếu bài tập/điểm danh trên Moodle là bình thường. |
| **Điều 13:** điểm quá trình ≤ 50%, thi cuối kỳ ≥ 50%. Đánh giá trực tuyến (qua LMS) chỉ dùng cho điểm quá trình, trọng số ≤ 50% | Dữ liệu Moodle phản ánh **tối đa một phần điểm quá trình**. Hệ thống chỉ nên là **cảnh báo quá trình học**, không thể dự báo kết quả học phần. |
| **Điều 14.7:** điều kiện dự thi là *"vắng không quá 20% số giờ lý thuyết"* và *"tham dự đủ 100% số giờ thực hành, thí nghiệm, thực tập"* | Ngưỡng vắng phải bám mốc 20% (lý thuyết). Phần thực hành gần như không cho phép vắng. |
| **Điều 14.3:** thi tập trung trong 3 tuần cuối học kỳ | Cuối kỳ lớp ít vào Moodle là bình thường. Không được hiểu là sinh viên bỏ học. |
| **Điều 14.11:** điểm được nhập vào hệ thống của Trường | Sổ điểm Moodle không phải điểm chính thức. Thực tế chỉ 2/37 môn có điểm bài tập trên Moodle (một trong hai môn chỉ có 1 điểm). Không thể dùng "chưa có điểm trên Moodle" làm tín hiệu. |
| **Điều 12:** đồ án tốt nghiệp ≥ 10 tín chỉ, hướng dẫn riêng, đánh giá bằng hội đồng | Môn đồ án gần như không có hoạt động thường xuyên trên Moodle. Không thể đánh giá bằng tần suất truy cập. |
| **CTĐT CNTT (K44):** phần lớn học phần chuyên ngành 3 tín chỉ = 2 lý thuyết + 1 thực hành (vd Cấu trúc dữ liệu và thuật giải, Kiểm thử phần mềm, Nhập môn ngành). Thực tập 8 TC, đồ án tốt nghiệp 10 TC. | Hầu hết lớp CNTT có cả phần thực hành. Bài thực hành thường làm và chấm tại phòng máy, không nộp qua Moodle. |

Tài liệu Moodle cũng nêu: mô hình "Students at risk of dropping out" của Moodle cần mỗi giai đoạn của khóa học có đủ hoạt động. Khóa học thiếu hoạt động thì khả năng dự báo kém. Nói cách khác, chính Moodle cũng không dự báo được ở môn ít hoạt động.

---

## 3. Lỗ hổng của hệ thống hiện tại

Xếp theo mức ảnh hưởng, từ lớn nhất.

### L1. "Ít vào Moodle" một mình đã đủ Đỏ

- **Chuyện gì xảy ra:** quá 14 ngày không có hoạt động trong môn thì C2 = 2. Luật xếp mức coi riêng C2 = 2 là Đỏ.
- **Bằng chứng:**
  - 607/751 ca đỏ là do C2 = 2.
  - **220 ca** trong đó đã nộp đủ mọi bài đến hạn (C3 = 0).
  - **248 ca** vẫn hoạt động ở môn khác trong 7 ngày qua.
- **Vì sao sai:** ở môn đã có đủ tài liệu, sinh viên học tốt có thể tải tài liệu một lần rồi không quay lại. Nhóm của Wolff & Zdrahal (Open University) cũng ghi nhận *sinh viên không click vẫn có thể đạt kết quả tốt*, nên họ loại nhóm này khỏi mô hình. Conijn và cộng sự (2017), trên 17 khóa Moodle, thấy dữ liệu LMS gần như không thêm giá trị khi đã có điểm các bài giữa kỳ.

### L2. Không phân biệt "lớp ngừng dùng Moodle" với "sinh viên bỏ học"

- **Chuyện gì xảy ra:** C2 so ngày không hoạt động của sinh viên với ngưỡng cố định, không xét cả lớp đang làm gì.
- **Bằng chứng:** 9/37 môn có dưới 50% lớp hoạt động trong 14 ngày qua. Riêng các môn này chiếm **358 ca đỏ**.

| Môn | Sĩ số | Lớp hoạt động 14 ngày | Đỏ hiện tại | Ghi chú |
|---|---|---|---|---|
| DATN-K46 (Đồ án tốt nghiệp) | 93 | 17% | 77 | 1 bài duy nhất (nộp đề cương 11/08) |
| Kiểm thử phần mềm CTK47-PM | 109 | 23% | 84 | hạn nộp cuối 19/10; 101/109 SV có hoạt động trong 30 ngày |
| ai_blc_avk49 | 36 | 22% | 28 | chỉ 1 bài kiểm tra có hạn; hoạt động gần nhất của giảng viên 28/09 |
| CTDLTG_CTK49A | 73 | 34% | 50 | hạn nộp cuối 02/10 |
| TTNT-THK47SP | 7 | 0% | 7/7 | không có bài tập |

- **Vì sao sai:** khi cả lớp cùng im lặng (đã qua hạn nộp, chuyển sang học tại phòng máy, chuẩn bị thi), việc từng sinh viên không vào Moodle **không phân biệt được ai có nguy cơ**. Gašević và cộng sự (2016) chỉ ra rằng bỏ qua điều kiện tổ chức dạy học khi dùng dữ liệu LMS sẽ đánh giá sai tác động của hành vi trên LMS.
- **Hệ quả:** tỷ lệ đỏ giữa các môn dao động 0–100%. Con số này phản ánh **cách lớp dùng Moodle**, không phản ánh sinh viên. Bảng so sánh môn ở trang Khoa vì thế cũng sai lệch (xem L11).

### L3. Danh mục bài tập có lẫn những mục không phải bài cần nộp

ETL đã loại bài đã tới hạn mà **không ai** nộp, nhưng chưa đủ. Còn ba trường hợp lọt qua:

| Loại | Bằng chứng | Hệ quả |
|---|---|---|
| **Hạn nộp của năm cũ** (khóa học sao chép từ năm trước mà không dời ngày) | 133 bài trong 37 môn có hạn nộp **trước ngày bắt đầu môn**, từ 2022 đến 2025. 18 bài vẫn đang được tính vì có vài sinh viên nộp. Ví dụ nlltctctk49b: "Lab 4", "Lab 5" hạn 2025, chỉ 1/86 nộp. | Cả lớp bị tính thiếu bài ngay khi môn bắt đầu. 37/86 sinh viên của môn này đang đỏ, chủ yếu vì lý do này. |
| **Học liệu đăng dưới dạng "Bài tập"**, có người nộp nhầm | "Bài giảng buổi 4 – Danh sách liên kết" (1/58 nộp), "Bài giảng buổi 5-6-7" (1/58), "HƯỚNG DẪN THỰC HIỆN ĐỀ TÀI MÔN KIỂM THỬ PHẦN MỀM" (5/109) | 57 sinh viên bị tính thiếu một "bài giảng". |
| **Bài nhóm do nhóm trưởng nộp, cài đặt nộp cá nhân** | 59 bài có chữ "nhóm" trong tên, 32 bài không bật nộp theo nhóm. Ví dụ PTUDD-K48 "Bài tập nhóm buổi 6 CTK48A": 24% nộp. **942/5.556 lượt "thiếu bài" (17%)** đến từ bài có chữ "nhóm". | Thành viên không phải nhóm trưởng bị tính thiếu. |

Ngoài ra còn bài chỉ giao cho một phần lớp nhưng không cài hạn chế nhóm. Ví dụ tkm-ctk47mmt có 3 bài cùng hạn 29/10, mỗi bài khoảng 25–28% nộp, nhiều khả năng mỗi bài dành cho một nhóm thực hành.

**Về tỷ lệ nộp của các bài:** trong 308 bài đã tới hạn đang được tính, phần lớn có 50–100% lớp nộp. Nhóm dưới 30% (26 bài) gần như toàn là những trường hợp kể trên.

### L4. Ngưỡng vắng học lệch quy chế

- **Hiện tại:** Vàng khi vắng từ 15%, Đỏ khi vắng từ 30%.
- **Quy chế (Điều 14.7):** vắng quá 20% giờ lý thuyết là **không được dự thi**. Phần thực hành phải dự đủ 100%.
- **Hệ quả:** sinh viên vắng 20–29% đã mất quyền dự thi nhưng hệ thống chỉ báo Vàng. Cảnh báo đỏ ở 30% là quá muộn để can thiệp.
- **Lưu ý về dữ liệu:**
  - Toàn bộ chuyên cần hiện lấy từ **điểm chuyên cần trong sổ điểm Moodle** (513/2.228 cặp có dữ liệu, 0 cặp có dữ liệu theo buổi).
  - Điểm này là ước lượng: đi trễ có thể bị trừ nửa điểm, và không tách được giờ lý thuyết với giờ thực hành.
  - Vì vậy cảnh báo phải ghi rõ là *"theo điểm chuyên cần trên Moodle"*.

### L5. "Tương tác thấp hơn 50% trung vị lớp" đo bằng số lượt click

- **Bằng chứng:** 187 sinh viên bị Vàng chỉ vì điều kiện này, dù vẫn vào môn trong 7 ngày qua.
- **Vì sao không phù hợp:** số dòng nhật ký phụ thuộc cách giảng viên bố trí trang (nhiều tệp nhỏ thì nhiều click). Nó cũng phụ thuộc thói quen tải tài liệu (tải một lần hay mở lại nhiều lần). Đây là thước đo **cường độ click**, không phải mức độ học. Nhiều nghiên cứu (Conijn và cộng sự 2017; Boroujeni và cộng sự 2016) cho thấy **tính đều đặn** (số ngày có hoạt động) ổn định hơn số click.

### L6. Không có trạng thái "chưa đủ dữ liệu"

- **Chuyện gì xảy ra:** khi môn không có điểm danh và không có bài nào đến hạn, chỉ còn C2. Sinh viên bị xếp Xanh "**An toàn**" nếu vào môn gần đây, hoặc Đỏ nếu không vào.
- **Bằng chứng:** LTG-CTK47 có 99 sinh viên. Lớp hoạt động tốt nhưng 4 bài đều là bài cũ (hạn 2023–2024), nên **không có căn cứ nào về việc học**. Hệ thống vẫn xếp 72 Xanh, 12 Vàng và 15 Đỏ.
- **Vì sao sai:** nhãn "An toàn" khẳng định nhiều hơn những gì dữ liệu cho phép. Moodle có thể ghi nhận *dấu hiệu rủi ro*. Không có dấu hiệu chỉ có nghĩa là "**chưa thấy dấu hiệu**", không có nghĩa là "an toàn".

### L7. Ngưỡng tổng co theo số tiêu chí làm mất công bằng giữa các môn

- **Bằng chứng:** cùng tổ hợp điểm (C1 = 0, C2 = 1, C3 = 2):
  - **117 ca Đỏ** ở môn không có điểm danh (ngưỡng tổng 3);
  - **9 ca Vàng** ở môn có điểm danh (ngưỡng tổng 4).
- **Vì sao sai:** cùng một hành vi nhưng mức cảnh báo phụ thuộc vào việc **giảng viên có dùng điểm danh trên Moodle hay không**. Đây là thứ sinh viên không kiểm soát được.

### L8. Điểm rủi ro 0–100 tạo cảm giác chính xác không có thật

- Trọng số 35/30/35 là giá trị đặt tay, **không được hiệu chỉnh** trên kết quả học tập. Chưa từng có dữ liệu kết quả để hiệu chỉnh.
- Điểm mâu thuẫn với mức: sinh viên Đỏ chỉ vì C2 = 2 có điểm 30, trong khi một sinh viên Vàng có thể được 54 điểm.
- Bảng cảnh báo sắp xếp theo điểm này, nên **thứ tự ưu tiên cũng không có căn cứ**.

### L9. Hai tuần đầu của nhật ký làm sai biểu đồ xu hướng

- **Bằng chứng:** snapshot ngày 13/09 (ngày đầu có log) có 802/1.430 cặp Đỏ (56%), vì gần như chưa ai có hoạt động được ghi lại.
- **Hệ quả:** biểu đồ "Xu hướng mức rủi ro" mở đầu bằng một đỉnh đỏ giả rồi "giảm dần". Người xem dễ hiểu là tình hình đã cải thiện.

### L10. Nhắc tự động dựa trên mức Đỏ sẽ gửi tin sai người

- Quy tắc "Vừa chuyển sang Nguy cơ cao" và "Không truy cập quá n ngày" dùng trực tiếp các tín hiệu ở L1–L3.
- Với dữ liệu hiện tại, sẽ có tin nhắc gửi tới sinh viên đã nộp đủ bài hoặc thuộc lớp đã ngừng dùng Moodle.
- Slade & Prinsloo (2013) nhấn mạnh trách nhiệm đạo đức khi tác động tới sinh viên dựa trên dữ liệu chưa chắc chắn. Tin nhắc sai làm giảm lòng tin vào hệ thống.

### L11. So sánh giữa các môn dễ bị hiểu thành đánh giá giảng viên

- **Trang Khoa:**
  - ô tỷ lệ đỏ của môn tô đỏ khi cao hơn trung bình;
  - biểu đồ 4 ô xếp môn vào nhóm "**Cần chú ý**" (màu đỏ) khi độ phủ hoạt động và tỷ lệ nộp đúng hạn thấp hơn trung vị khoa.
- **Hồ sơ tương tác:** tô xanh/đỏ theo trung vị khoa.
- **Vì sao không phù hợp:**
  - Các con số này phụ thuộc chủ yếu vào **cách môn dùng Moodle**: môn lý thuyết, thực hành tại phòng máy và đồ án đều khác nhau.
  - Chúng cũng bị nhiễm các lỗi ở L2–L3.
  - Đặt chung một thang so sánh với màu đỏ/xanh dễ bị hiểu thành xếp hạng chất lượng giảng dạy. Gašević và cộng sự (2016) gọi đây là kiểu "one size fits all" mà học phân tích học tập nên tránh.

### L12. So sánh sinh viên với "trung bình lớp" dùng giá trị trung bình của số click

- Cửa sổ chi tiết sinh viên so "Truy cập 14 ngày" và "Tổng lượt truy cập" với **trung bình** lớp.
- Phân bố click rất lệch: vài sinh viên click hàng nghìn lần kéo trung bình lên. Phần lớn sinh viên vì thế trông như "dưới trung bình".
- "Tổng lượt truy cập" còn phụ thuộc ngày ghi danh và ngày đầu của log, nên không so được giữa các sinh viên.

---

## 4. Luật cần giữ nguyên, sửa đổi hoặc loại bỏ

### 4.1. Giữ nguyên (đã hợp lý)

| Luật / cách tính | Lý do giữ |
|---|---|
| Hạn hiệu lực theo đúng quy tắc Moodle (gia hạn > hạn riêng > hạn nhóm > hạn chung; không có hạn nộp thì dùng hạn khóa nộp, rồi hạn chấm) | Đúng logic Moodle, công bằng cho sinh viên được gia hạn. |
| Chỉ tính bài **đã tới hạn**. Nộp trễ vẫn tính là đã nộp. | Không phạt sinh viên vì bài chưa đến hạn. Nộp trễ là vấn đề khác với bỏ bài. |
| Quiz có ngày đóng là bài cần làm, "đã làm" khi có ít nhất 1 lượt hoàn thành. Bỏ qua lượt xem trước. | Phù hợp cả với quiz cho làm nhiều lần: Moodle chấm theo lần cao nhất/trung bình/đầu/cuối, nhưng với cảnh báo chỉ cần biết đã làm hay chưa. Trong dữ liệu thật, 13/22 quiz chỉ cho làm 1 lần, 5 quiz không giới hạn số lần. |
| Bài nộp và lượt làm quiz được tính là "hoạt động" | Tránh coi sinh viên có nộp bài là "không hoạt động". |
| Bài/quiz hạn chế theo nhóm chỉ tính cho sinh viên trong nhóm. Bài nộp nhóm (`teamsubmission`) tính theo nhóm. | Đúng cấu hình Moodle. |
| Chuyên cần theo sổ điểm chỉ dùng khi môn đã điểm danh ít nhất 3 ngày | Tránh "vắng 100%" khi mới điểm danh 1 buổi. |
| Ngưỡng thiếu bài: Vàng từ 20%, Đỏ từ 60% | Không có căn cứ để đổi. Mô phỏng cho thấy hạ xuống 50% thêm 56 ca đỏ mà không kiểm chứng được. |
| Luật riêng của môn chỉ được **nâng** mức, có giới hạn an toàn, có lịch sử phiên bản | Cho giảng viên thích ứng mà vẫn kiểm soát được. |
| Tỷ lệ có mẫu số 0 thì lưu "chưa có dữ liệu" (NULL), không ghi 0% | Đúng nguyên tắc không đánh đồng thiếu dữ liệu với kém. |
| Lý do cảnh báo viết bằng lời, có số cụ thể ("Thiếu 3/5 bài") | Dễ hiểu, kiểm chứng được. Phù hợp khuyến nghị về tính minh bạch (Wise & Jung 2019). |

### 4.2. Sửa đổi

| Luật | Hiện tại | Đề xuất | Lý do |
|---|---|---|---|
| Danh mục bài tính C3 | Bỏ bài không ai nộp | Thêm 3 điều kiện loại bài (mục 5.1), dùng chung cho mọi chỉ số | L3 |
| C1 – ngưỡng vắng | Vàng 15%, Đỏ 30% | **Vàng 10%, Đỏ 20%** (lý thuyết); thực hành xem mục 5.3 | L4, Điều 14.7 |
| C2 – không hoạt động | Áp dụng mọi lúc; Đỏ khi > 14 ngày | Chỉ áp dụng khi **lớp đang dùng Moodle**. > 14 ngày không hoạt động = mức 1. Mức 2 chỉ khi **không hoạt động ở mọi môn**. | L1, L2 |
| C3 – mức 2 | Thiếu ≥ 60% | Thiếu ≥ 60% **và ít nhất 2 bài** | Tránh "thiếu 1/1 bài = 100%" ở đầu kỳ |
| Xếp mức | C2 = 2 đủ Đỏ; ≥ 2 tiêu chí = 2; tổng ≥ ngưỡng co theo tiêu chí | Đỏ khi có **một bằng chứng mạnh** hoặc **hai bằng chứng độc lập** (mục 5.4) | L1, L7 |
| Nhãn Xanh | "An toàn" | "**Chưa thấy dấu hiệu rủi ro**", và chỉ dùng khi có đủ căn cứ | L6 |
| Mẫu luật theo loại môn (Lý thuyết / Thực hành / Đồ án) | Ngưỡng đặt tay | Cập nhật theo quy chế (mục 5.5). Thêm lựa chọn "bài không bắt buộc". | Thích ứng thực tế |

### 4.3. Loại bỏ

| Luật / nội dung | Lý do |
|---|---|
| Điều kiện "lượt truy cập 14 ngày < 50% trung vị lớp" | Đo cường độ click, phụ thuộc thiết kế trang (L5) |
| Riêng C2 = 2 (quá 14 ngày trong một môn) đủ để Đỏ | L1 |
| Ngưỡng tổng co theo số tiêu chí có dữ liệu | L7 |
| Điểm rủi ro 0–100 và trọng số 35/30/35 (trên giao diện và làm khóa sắp xếp) | Không hiệu chỉnh được, mâu thuẫn với mức (L8). Thay bằng thứ tự ưu tiên ở mục 5.4. |
| Nhắc tự động "Vừa chuyển sang Nguy cơ cao" và "Không truy cập quá n ngày" (tạm ngưng) | L10. Giữ "Quá hạn nộp bài chưa nộp" (bằng chứng cụ thể, tính trên bài hợp lệ). Mọi tin vẫn qua giảng viên duyệt. |

---

## 5. Luật cảnh báo đề xuất

Nguyên tắc chung:

1. **Bằng chứng trước, suy đoán sau.** Bài bắt buộc bị thiếu và vắng học là bằng chứng. Không vào Moodle chỉ là tín hiệu phụ.
2. **Mỗi tiêu chí có điều kiện áp dụng.** Không đủ điều kiện thì tiêu chí đó "không xét", không ngầm tính 0.
3. **So với chính lớp đó.** Không dùng một ngưỡng cho mọi môn khi hành vi phụ thuộc cách lớp tổ chức.
4. **Không đủ căn cứ thì nói là không đủ căn cứ** (trạng thái Xám).

### 5.1. Bước 0 – Danh mục bài hợp lệ của từng môn

Một bài tập hoặc quiz **đã tới hạn** chỉ được tính vào C3 khi thỏa **cả bốn** điều kiện:

| # | Điều kiện | Loại trường hợp |
|---|---|---|
| a | Hạn hiệu lực **không sớm hơn ngày bắt đầu môn quá 7 ngày** | Hạn nộp của năm cũ do sao chép khóa học (giữ biên 7 ngày cho bài đầu kỳ, vd "lab1" hạn 28/08 của môn bắt đầu 29/08, 95 bài nộp) |
| b | **Ít nhất 30%** số sinh viên được giao đã nộp (tính tại `AS_OF`) | Học liệu đăng dạng "Bài tập"; bài thực hiện ngoài Moodle; bài dành cho một phần lớp nhưng không cài hạn chế nhóm |
| c | Không phải "bài nhóm nộp đại diện": tên có chữ "nhóm", cài đặt **nộp cá nhân**, và dưới 70% lớp nộp | Nhóm trưởng nộp thay cả nhóm |
| d | Giảng viên **không** đánh dấu bài là "không bắt buộc" ở trang Thiết lập cảnh báo | Bài tự chọn, bài cộng điểm |

- Bài bị loại **không biến mất**. Chúng vẫn hiện trong chi tiết sinh viên với nhãn "không tính" kèm lý do, và trong thẻ "Dữ liệu của môn" (mục 6.2).
- Luật cũ "bỏ bài không ai nộp" là trường hợp riêng của điều kiện (b).
- Trên dữ liệu 12/11/2026, **47/308 bài** đã tới hạn bị loại:
  - 18 bài có hạn nộp cũ;
  - 39 bài có tỷ lệ nộp thấp bất thường hoặc là bài nhóm nộp đại diện (hai nhóm có trùng nhau).

### 5.2. Bước 1 – Điều kiện áp dụng từng tiêu chí

| Tiêu chí | Được xét khi |
|---|---|
| **C1 – Vắng học** | Môn có dữ liệu điểm danh theo buổi, **hoặc** có điểm chuyên cần trong sổ điểm và môn đã điểm danh ≥ 3 ngày (giữ như hiện tại) |
| **C2 – Không hoạt động** | Đủ cả ba điều kiện: (i) **≥ 50% sinh viên của lớp** có hoạt động trong 14 ngày qua ("lớp đang dùng Moodle"); (ii) nhật ký bao phủ ít nhất 14 ngày trước `AS_OF`; (iii) môn đã bắt đầu và sinh viên đã ghi danh ít nhất 14 ngày |
| **C3 – Thiếu bài** | Có ít nhất 1 bài hợp lệ đã tới hạn |

"Hoạt động" giữ như hiện tại: có dòng nhật ký trong môn, có bài nộp, hoặc có lượt làm quiz.

Điều kiện (i) của C2 tự xử lý được các giai đoạn học kỳ: lớp đã chuyển sang học tại phòng máy, các tuần thi tập trung (Điều 14.3), đồ án tốt nghiệp. Khi đó C2 tự tắt, không cần cấu hình thêm.

### 5.3. Bước 2 – Chấm từng tiêu chí

| Tiêu chí | 0 | 1 | 2 |
|---|---|---|---|
| **C1 – Vắng học (lý thuyết)** | < 10% | 10% đến < 20% | **≥ 20%** (đã chạm mức tối đa của Điều 14.7; vắng thêm là mất quyền dự thi) |
| **C2 – Không hoạt động** | có hoạt động trong môn trong 14 ngày qua | **> 14 ngày** không hoạt động trong môn, trong khi lớp vẫn đang dùng Moodle | > 14 ngày không hoạt động **ở môn này và ở mọi môn khác** của sinh viên có trong dữ liệu (sinh viên có ≥ 2 môn) |
| **C3 – Thiếu bài hợp lệ** | thiếu < 20% | thiếu ≥ 1 bài và ≥ 20% | thiếu **≥ 2 bài** và ≥ 60% |

**Phần thực hành:** chỉ áp dụng khi có dữ liệu điểm danh **theo buổi** và tên hoạt động điểm danh cho biết là thực hành ("thực hành", "TH", "lab").

- Vắng 1 buổi → C1 = 1, kèm lý do *"quy chế yêu cầu dự đủ 100% giờ thực hành – kiểm tra học bù"*.
- Vắng từ 2 buổi → C1 = 2.
- Hiện dữ liệu chỉ có điểm chuyên cần gộp từ sổ điểm, nên phần này chưa có tác dụng. Đây là luật dành sẵn.

Mọi lý do C1 phải ghi nguồn: *"Chuyên cần 78% theo điểm trên Moodle – cần đối chiếu sổ điểm danh của lớp"*.

### 5.4. Bước 3 – Xếp mức (4 trạng thái)

| Mức | Điều kiện | Ý nghĩa cho giảng viên |
|---|---|---|
| **Đỏ – Nguy cơ cao** | Có **một bằng chứng mạnh**: C3 = 2, **hoặc** C1 = 2, **hoặc** C2 = 2. **Hoặc** có **hai tiêu chí ≥ 1** (vd thiếu bài + không vào môn; vắng học + thiếu bài). | Nên liên hệ sinh viên |
| **Vàng – Cần lưu ý** | Không Đỏ, và có ít nhất một tiêu chí = 1 | Theo dõi, có thể nhắc nhẹ |
| **Xanh – Chưa thấy dấu hiệu rủi ro** | Mọi tiêu chí được xét đều bằng 0, **và** có đủ căn cứ: C1 được xét, **hoặc** C3 có ít nhất 2 bài hợp lệ đã tới hạn | Không cần làm gì |
| **Xám – Chưa đủ dữ liệu** | Các trường hợp còn lại: không có tín hiệu rủi ro nhưng cũng không đủ căn cứ. Ví dụ môn chỉ đăng tài liệu, hoặc mới có 1 bài. | Hệ thống không đánh giá được qua Moodle. Giảng viên đánh giá bằng quan sát tại lớp. |

**Thứ tự trong bảng cảnh báo** (thay cho điểm 0–100):

1. Mức (Đỏ, Vàng, Xanh, Xám).
2. Số tiêu chí ở mức 2.
3. Số bài hợp lệ đang thiếu.
4. Số ngày không hoạt động.

Thứ tự này dựa trên bằng chứng đếm được, giải thích được bằng một câu.

**Vì sao C2 = 2 vẫn đủ Đỏ:** sinh viên không có bất kỳ hoạt động nào ở mọi môn trong hơn 14 ngày, trong khi các lớp vẫn đang dùng Moodle, là tín hiệu ngừng học hoặc tài khoản có vấn đề. Cả hai trường hợp đều cần giảng viên xác minh. Trên dữ liệu hiện có, 23 sinh viên rơi vào trường hợp này; 15 trong số đó không có hoạt động nào từ 13/09.

### 5.5. Luật riêng của môn và mẫu luật

- Giữ cơ chế hiện có: giảng viên chỉnh ngưỡng trong giới hạn an toàn, luật bổ sung chỉ nâng mức.
- Giới hạn an toàn cho ngưỡng vắng: thu về **5–30%**. Không cho đặt ngưỡng Đỏ vượt quá mốc mất quyền dự thi quá xa.
- Thêm một lựa chọn đơn giản: **đánh dấu bài "không bắt buộc"** (danh sách bài, có ô chọn). Đây là cách rẻ nhất để giảng viên sửa trường hợp hệ thống không tự nhận ra (bài tự chọn, bài cộng điểm).
- Cập nhật ba mẫu luật:

| Mẫu | Điều chỉnh |
|---|---|
| **Lý thuyết** | C1: 10% / 20%. C3 giữ mặc định. |
| **Thực hành** | C1 theo phần thực hành (1 buổi → Vàng, 2 buổi → Đỏ) nếu có dữ liệu theo buổi. Bỏ luật "vắng 2 buổi thực hành" đang dò theo tên hoạt động, vì đã gộp vào C1. |
| **Đồ án** | Giữ "bỏ nộp 2 bài liên tiếp → Đỏ" (chỉ tính bài hợp lệ). Ghi rõ: nếu môn chỉ có báo cáo cuối kỳ thì phần lớn thời gian sẽ ở trạng thái Xám, và đó là kết quả đúng. |

### 5.6. Kết quả mô phỏng trên snapshot 12/11/2026

Mô phỏng chạy trên cùng dữ liệu, không sửa mã nguồn. Hai giới hạn:

- C2 = 2 xét các môn có trong dữ liệu (chỉ Khoa CNTT).
- Điều kiện ghi danh ≥ 14 ngày chưa đưa vào vì snapshot không lưu ngày ghi danh. Trên dữ liệu này, mọi môn đều đã bắt đầu trước 30/10.

**Phân bố mức:**

| Mức | Hiện tại | Đề xuất |
|---|---|---|
| Đỏ | 751 (33,7%) | **400 (18,0%)** |
| Vàng | 710 (31,9%) | 427 (19,2%) |
| Xanh | 767 (34,4%) | 1.036 (46,5%) |
| Xám – chưa đủ dữ liệu | – | 365 (16,4%) |

**Chuyển mức:**

| Hiện tại → Đề xuất | Số ca | Giải thích chính |
|---|---|---|
| Đỏ → Xanh | 147 | 142 ca trước đây chỉ đỏ vì C2 = 2; đã nộp đủ bài hợp lệ |
| Đỏ → Xám | 142 | Môn không có bài hợp lệ / điểm danh (DATN-K46, nlltctctk49b, LTG-CTK47, ai_blc…) |
| Đỏ → Vàng | 121 | Chỉ còn một tín hiệu mức 1 |
| Vàng → Đỏ | 59 | Thiếu ≥ 60% bài hợp lệ (trước đây phải kèm thêm tiêu chí khác mới đỏ), hoặc vắng 20–29% |
| Xanh → Đỏ | **0** | – |

**Căn cứ của 400 ca Đỏ mới:**

| Căn cứ | Số ca |
|---|---|
| Thiếu ≥ 2 bài và ≥ 60% bài hợp lệ | 324 |
| Vắng ≥ 20% theo điểm chuyên cần | 25 |
| Hai tín hiệu mức 1 cùng lúc | 28 |
| Không hoạt động ở mọi môn > 14 ngày | 23 |

**Ví dụ theo môn:**

| Môn | Đỏ hiện tại | Đỏ đề xuất | Ghi chú |
|---|---|---|---|
| DATN-K46 | 77/93 | 0 (93 Xám) | Đồ án, lớp không dùng Moodle |
| Kiểm thử phần mềm CTK47-PM | 84/109 | 13 | Lớp ngừng dùng Moodle sau hạn 19/10; 13 sinh viên thiếu bài thật |
| nlltctctk49b | 37/86 | 3 (78 Xám) | Hết đỏ giả do bài hạn 2025 |
| PTUDD-K48 | 35/123 | 44 | Lớp dùng Moodle nhiều. Sau khi bỏ bài nhóm nộp đại diện, các ca đỏ là thiếu bài cá nhân thật. |
| Nhập môn ngành CNTT | 17/90 | 16 | Số đỏ gần như không đổi nhưng căn cứ đổi: từ "không vào môn" sang "thiếu bài" |

Tỷ lệ đỏ giữa các môn: hiện tại 0–100% (trung vị 28%); đề xuất 0–44% (trung vị 18%). Chênh lệch còn lại giữa các môn chủ yếu phản ánh **số bài thật sự bị thiếu**, không phải mức sử dụng Moodle.

---

## 6. Thay đổi cần thiết với ETL, chỉ số và biểu đồ

### 6.1. ETL

| # | Thay đổi | Ghi chú triển khai |
|---|---|---|
| E1 | **Danh mục bài hợp lệ dùng chung**: tính một lần mỗi lần chạy, lưu cờ `hợp lệ` và `lý do loại` cho từng bài (mở rộng `dim_assignment` của V018). Mọi nơi đều dùng chung danh mục này: rủi ro (C3), tiến độ (tỷ lệ nộp), hồ sơ tương tác (nộp đúng hạn, bỏ qua bài, phễu bài). | Hiện mỗi khối lọc bài theo cách riêng, nên số liệu giữa các trang có thể lệch nhau. |
| E2 | **Chỉ số của lớp theo ngày**: % sinh viên hoạt động 14 ngày (tính cả bài nộp và quiz), số bài hợp lệ đã tới hạn, có/không dữ liệu điểm danh. Lưu vào `fact_course_progress_daily`. | Dùng cho điều kiện áp dụng C2 và thẻ "Dữ liệu của môn". |
| E3 | **Số ngày có hoạt động trong 14 ngày** của từng sinh viên, thay cho số click khi hiển thị và so sánh | Đo tính đều đặn, ít phụ thuộc thiết kế trang |
| E4 | **Số ngày từ lần hoạt động cuối ở bất kỳ môn nào** của sinh viên | Cho C2 = 2 |
| E5 | Lưu **cờ áp dụng** của từng tiêu chí và **mức Xám** trong snapshot (mở rộng miền giá trị `risk_level`) | Để giao diện phân biệt "0 điểm" với "không xét" |
| E6 | Đánh dấu snapshot **trong 14 ngày đầu sau ngày đầu của nhật ký** là chưa đủ dữ liệu cho C2 | Sửa đỉnh đỏ giả ngày 13/09 (L9) |
| E7 | Sau khi đổi luật, **tính lại toàn bộ lịch sử snapshot** bằng luật mới (cơ chế backfill đã có) và ghi phiên bản luật | Để biểu đồ xu hướng không bị gãy giữa chừng |

### 6.2. Chỉ số và biểu đồ

| # | Nơi | Hiện tại | Đề xuất | Lý do |
|---|---|---|---|---|
| V1 | Bảng cảnh báo, cửa sổ chi tiết sinh viên | Cột "Điểm" 0–100, "Phân tích điểm rủi ro" theo trọng số | Bỏ điểm. Thay bằng khối "**Bằng chứng**": mỗi tiêu chí hiện *được xét / không xét (vì sao)* và số liệu gốc. Sắp xếp theo mục 5.4. | L8 |
| V2 | Biểu đồ tròn mức rủi ro | 3 màu | Thêm **Xám**. Ghi rõ "x/y sinh viên đủ dữ liệu để đánh giá". | L6 |
| V3 | Xu hướng mức rủi ro | Số lượng/tỷ lệ từ 13/09 | Tỷ lệ trên **sinh viên đủ dữ liệu**. Ẩn hoặc làm mờ giai đoạn trước 27/09 (14 ngày đầu của log). Giữ vạch đổi luật. | L9 |
| V4 | So sánh sinh viên với lớp | Trung bình click 14 ngày, "Tổng lượt truy cập", "Hoàn thành hoạt động" | Dùng **trung vị**. "Số ngày hoạt động trong 14 ngày" thay số click. Bỏ "Tổng lượt truy cập". Bỏ hẳn "Hoàn thành hoạt động" vì dữ liệu không có bảng này. "Tỷ lệ nộp bài" tính trên bài hợp lệ. | L12 |
| V5 | Tiến độ lớp – "Tỷ lệ tiến độ theo thời gian" (đường tỷ lệ nộp bài) | Đường tỷ lệ cộng dồn | Thay bằng **biểu đồ theo từng bài** (phễu giao → mở → nộp → đúng hạn đã có ở V019), chỉ gồm bài hợp lệ. Giữ đường "sinh viên hoạt động 7/14 ngày". | Mẫu số đổi mỗi khi có bài mới tới hạn nên đường đi lên xuống răng cưa, dễ hiểu sai thành "lớp tụt" |
| V6 | Trang Khoa – bảng môn | Tô đỏ/xanh tỷ lệ đỏ so với trung bình | Bỏ màu so sánh. Thêm cột "**Dữ liệu của môn**" (đủ / chỉ có truy cập / chưa đủ). Tỷ lệ đỏ chỉ tính trên sinh viên đủ dữ liệu. | L11 |
| V7 | Trang Khoa – biểu đồ 4 ô | Ô "Cần chú ý" màu đỏ, so với trung vị khoa | Đổi nhãn trung tính ("Ít hoạt động – ít nộp"…), màu trung tính. Loại môn Xám/ít dữ liệu khỏi biểu đồ. Dùng bài hợp lệ. Ghi chú: *"phản ánh cách lớp dùng Moodle, không đánh giá chất lượng giảng dạy"*. | L11 |
| V8 | Hồ sơ tương tác môn | Nền xanh/vàng/đỏ theo trung vị khoa | Bỏ màu đánh giá. Giữ số và mũi tên thay đổi **so với chính môn đó** ở khoảng trước. | Các loại môn khác nhau không so được trên một thang |
| V9 | **Mới:** thẻ "Dữ liệu của môn" (giảng viên và quản trị) | – | Hiển thị: số bài hợp lệ / bị loại kèm lý do (hạn cũ, tỷ lệ nộp thấp, bài nhóm nộp đại diện); có điểm danh không; % lớp hoạt động 14 ngày; trạng thái C2 đang bật/tắt | Giảng viên tự sửa được cấu hình Moodle (dời hạn, bật nộp theo nhóm, cài hạn chế nhóm). Đây là giá trị thực tiễn lớn nhất của dữ liệu hiện có. |
| V10 | Lưu lượng, giờ đông/vắng | Đã ẩn số đăng nhập khi không có dữ liệu | Giữ. Thêm chữ "ước tính từ hoạt động trong môn". | Log không có sự kiện đăng nhập, không có hoạt động ngoài môn |
| V11 | Nhắc tự động | 3 loại kích hoạt | Tạm chỉ giữ "Quá hạn nộp bài" (bài hợp lệ). Thêm nút "**Cảnh báo này không đúng**" cho giảng viên. | L10. Nút phản hồi là cách duy nhất để kiểm chứng luật khi không có điểm tổng kết. |

### 6.3. Dùng dữ liệu để nhận diện vấn đề tổ chức dạy học (không đánh giá giảng viên)

Những tín hiệu sau có giá trị cho giảng viên **của chính môn đó**, trình bày như câu hỏi gợi mở chứ không xếp hạng:

| Tín hiệu (dữ liệu sẵn có) | Câu hỏi gợi mở cho giảng viên |
|---|---|
| Bài có **nhiều sinh viên mở nhưng ít nộp** (phễu V019) | Đề bài, hạn nộp hay hướng dẫn có gây khó? |
| Bài có **ít sinh viên mở** | Thông báo bài đã tới sinh viên chưa? |
| **Tỷ lệ nộp trễ cao** ở một bài | Hạn nộp có quá gấp so với khối lượng? |
| **Tài liệu được dưới 50% lớp mở** (B2 đã có) | Tài liệu có cần thiết, sinh viên có biết không? |
| **Hoạt động của lớp giảm mạnh** từ một thời điểm | Lớp chuyển sang hình thức khác? Đây là thông tin, không phải lỗi. |
| **Danh sách bài bị loại** (V9) | Cấu hình Moodle có cần chỉnh không? |

Không đưa vào so sánh hoặc xếp hạng: số ngày giảng viên hoạt động, số tài nguyên đăng, mức sử dụng Moodle của môn. Các con số này phụ thuộc loại học phần và cách tổ chức (Điều 11 chỉ bắt buộc đăng học liệu). Chúng không đo chất lượng giảng dạy.

---

## 7. Tự phản biện: luật mới trên các nhóm học phần đặc thù

| Nhóm học phần | Luật mới xử lý thế nào | Lỗ hổng còn lại | Mức nghiêm trọng |
|---|---|---|---|
| **Lý thuyết chỉ đăng tài liệu**, không bài, không điểm danh (LTG-CTK47, TKW) | Không có C1/C3, nên không thể Xanh. Sinh viên vào đều → **Xám**. Không vào > 14 ngày trong khi lớp vẫn dùng Moodle → Vàng. | Không phát hiện được sinh viên học kém mà vẫn vào Moodle. Đây là giới hạn của dữ liệu, chấp nhận. | Thấp |
| **Thực hành lập trình chấm tại phòng máy** | Không có bài trên Moodle → không có C3. Lớp thường ít vào Moodle → C2 tắt → **Xám**. | Không thấy sinh viên bỏ buổi thực hành vì không có điểm danh theo buổi. | Trung bình – giới hạn dữ liệu |
| **Nhiều bài tập/quiz, cho làm lại** (PTUDD-K48, Nhập môn ngành CNTT) | C3 hoạt động tốt trên bài hợp lệ. Quiz tính "đã làm" khi có 1 lượt hoàn thành. | **Bài tự chọn/luyện tập** bị tính như bắt buộc nếu trên 30% lớp nộp. Khắc phục: giảng viên đánh dấu "không bắt buộc" (5.1-d). Hệ thống không tự nhận ra được. | **Trung bình** – cần giảng viên tham gia |
| **Đồ án, dự án nhóm, đánh giá cuối kỳ** (DATN-K46) | Lớp không dùng Moodle → C2 tắt. Ít bài → **Xám** cho cả lớp. Bài nhóm nộp đại diện bị loại. | Bài nhóm **đúng cấu hình** (nộp theo nhóm) tính đúng. Bài nhóm **không có chữ "nhóm"** trong tên sẽ không được nhận ra. | Thấp – có thể dùng 5.1-d |
| **Cùng môn, khác lớp, giảng viên dùng Moodle khác nhau** (CTDLTG CTK49A/B/C; Nhập môn ngành hai lớp) | Điều kiện C2 xét theo **từng lớp**, bài hợp lệ xét theo **từng lớp**. Lớp dùng ít thì chuyển Xám, không đỏ hàng loạt. | Tỷ lệ Xám giữa các lớp khác nhau. Phải hiển thị rõ, không gộp chung thành "tỷ lệ đỏ của môn". | Thấp |
| **Đầu học kỳ** | Đỏ do thiếu bài cần ít nhất 2 bài thiếu. C2 chỉ xét khi đã có 14 ngày dữ liệu. | Hai tuần đầu ít cảnh báo. Chấp nhận, vì cảnh báo sớm hơn thì thiếu căn cứ (Akçapınar và cộng sự 2019: dự báo sau 3 tuần chỉ đạt 74%, thấp hơn rõ so với cuối kỳ). | Thấp |
| **Cuối học kỳ, tuần thi** | Lớp ngừng dùng Moodle → C2 tự tắt. C3 vẫn giữ các bài thiếu. | – | – |
| **Bài vừa qua hạn, lớp được nộp trễ** | Ngay sau hạn, tỷ lệ nộp có thể < 30% → bài tạm bị loại, vài ngày sau mới được tính. | Cảnh báo chậm vài ngày. Chấp nhận, vì đổi lại tránh tính oan. | Thấp |
| **Sinh viên ngành khác học môn CNTT** (vd AVK49 học Ứng dụng CNTT) | C2 = 2 ("không hoạt động ở mọi môn") chỉ thấy các môn CNTT có trong dữ liệu. | Sinh viên vẫn học bình thường ở khoa khác có thể bị coi là "không hoạt động ở mọi môn". Khắc phục: chỉ xét C2 = 2 khi sinh viên có ≥ 2 môn trong dữ liệu (đã có trong luật). Lý do phải ghi rõ "trong các môn Khoa CNTT". | **Trung bình** |
| **Sinh viên nộp bài hộ/nhờ người làm** | Không phát hiện được | Giới hạn bản chất của dữ liệu LMS | – |
| **Ngưỡng 30% và 70% ở bước 0** | Chọn theo phân bố thực tế: dưới 30% gần như toàn là học liệu, bài cũ, bài theo nhóm. Bài nhóm có chữ "nhóm" nộp cá nhân thường 24–45%. | Chưa kiểm chứng trên học kỳ khác. Nên xem lại sau một học kỳ, dựa trên phản hồi "Cảnh báo này không đúng". | Trung bình |

---

## 8. Giới hạn không khắc phục được bằng dữ liệu hiện có

1. **Không có kết quả học tập để kiểm chứng.** Điểm chính thức nằm trong hệ thống của Trường (Điều 14.11). Sổ điểm Moodle gần như trống (2/37 môn có điểm bài tập; điểm quiz tự chấm có ở 5 môn). Vì vậy không đo được độ chính xác hay tỷ lệ bỏ sót, và mọi ngưỡng là **ngưỡng có lý do**, không phải ngưỡng tối ưu thống kê.
2. **Không có điểm danh theo buổi.** Chuyên cần chỉ là điểm chuyên cần gộp ở 5 môn, không tách được lý thuyết/thực hành, không biết vắng có phép hay không.
3. **Nhật ký chỉ có từ 13/09 đến 12/11/2026.** Không thấy hoạt động của các môn mở từ tháng 8 trước 13/09. Không có sự kiện đăng nhập, không có hoạt động ngoài môn học.
4. **Chỉ có dữ liệu Khoa CNTT.** Không biết sinh viên còn học những môn nào ở khoa khác.
5. **Không có bảng hoàn thành hoạt động** → bỏ chỉ số hoàn thành.
6. **Không biết bài nào là bắt buộc, bài nào tự chọn, bài nào làm theo nhóm** ngoài cấu hình Moodle và tên bài. Phần này cần giảng viên xác nhận (5.1-d).
7. **Hoạt động học ngoài Moodle** (phòng máy, GitHub, Google Classroom, nhóm chat) hoàn toàn không thấy được.
8. **Dữ liệu LMS chỉ liên quan tối đa một phần điểm quá trình** (Điều 13). Hệ thống không nên được giới thiệu như công cụ "dự báo trượt môn".

---

## 9. Thứ tự triển khai gợi ý

| Ưu tiên | Việc | Tác động |
|---|---|---|
| 1 | Danh mục bài hợp lệ (E1, 5.1) | Bỏ phần lớn ca "thiếu bài" oan |
| 1 | C2 theo lớp + C2 = 2 liên môn + bỏ điều kiện click (5.2–5.3) | Bỏ phần lớn ca đỏ giả |
| 1 | Trạng thái Xám + đổi nhãn Xanh (5.4, E5, V2) | Không kết luận khi thiếu căn cứ |
| 2 | Ngưỡng C1 theo quy chế; bỏ điểm 0–100; thứ tự ưu tiên mới (V1) | Đúng quy định, dễ giải thích |
| 2 | Tạm ngưng hai loại nhắc tự động; nút "Cảnh báo này không đúng" (V11) | Tránh tác động sai tới sinh viên; có dữ liệu để hiệu chỉnh về sau |
| 3 | Thẻ "Dữ liệu của môn" (V9); sửa so sánh trang Khoa và hồ sơ tương tác (V6–V8); biểu đồ xu hướng và so sánh (V3–V5) | Trực quan hóa không gây hiểu sai |

---

## 10. Tài liệu tham khảo

**Nghiên cứu về Learning Analytics và hệ thống cảnh báo sớm**

1. Gašević, D., Dawson, S., Rogers, T., & Gašević, D. (2016). Learning analytics should not promote one size fits all: The effects of instructional conditions in predicting academic success. *The Internet and Higher Education, 28*, 68–84. https://doi.org/10.1016/j.iheduc.2015.10.002
2. Conijn, R., Snijders, C., Kleingeld, A., & Matzat, U. (2017). Predicting student performance from LMS data: A comparison of 17 blended courses using Moodle LMS. *IEEE Transactions on Learning Technologies, 10*(1), 17–29. https://research.tue.nl/en/publications/predicting-student-performance-from-lms-data-a-comparison-of-17-b/
3. Macfadyen, L. P., & Dawson, S. (2010). Mining LMS data to develop an "early warning system" for educators: A proof of concept. *Computers & Education, 54*(2), 588–599. https://ro.uow.edu.au/edupapers/748
4. Arnold, K. E., & Pistilli, M. D. (2012). Course Signals at Purdue: Using learning analytics to increase student success. *LAK '12*. https://doi.org/10.1145/2330601.2330666
5. Caulfield, M. (2013). Why the Course Signals math does not add up. https://hapgood.us/2013/09/26/why-the-course-signals-math-does-not-add-up – phản biện về sai lệch chọn mẫu trong kết quả của Course Signals; xem thêm https://eliterate.us/purdue-course-signals-data-issue-explainer/
6. Jayaprakash, S. M., Moody, E. W., Lauría, E. J. M., Regan, J. R., & Baron, J. D. (2014). Early alert of academically at-risk students: An open source analytics initiative. *Journal of Learning Analytics, 1*(1), 6–47. https://doi.org/10.18608/jla.2014.11.3
7. Wolff, A., Zdrahal, Z., Nikolov, A., & Pantucek, M. (2013). Improving retention: Predicting at-risk students by analysing clicking behaviour in a virtual learning environment. *LAK '13*. https://doi.org/10.1145/2460296.2460324 ; Wolff & Zdrahal, *Improving retention by identifying and supporting "at-risk" students*, EDUCAUSE Review (2012). https://er.educause.edu/articles/2012/7/improving-retention-by-identifying-and-supporting-atrisk-students
8. Herodotou, C., Rienties, B., và cộng sự (2019). Empowering online teachers through predictive learning analytics. *British Journal of Educational Technology*. https://oro.open.ac.uk/62192
9. Akçapınar, G., Altun, A., & Aşkar, P. (2019). Using learning analytics to develop early-warning system for at-risk students. *International Journal of Educational Technology in Higher Education, 16*. https://doi.org/10.1186/s41239-019-0172-z
10. Boroujeni, M. S., Sharma, K., Kidziński, Ł., Lucignano, L., & Dillenbourg, P. (2016). How to quantify student's regularity? *EC-TEL 2016*, LNCS 9891, 277–291. https://doi.org/10.1007/978-3-319-45153-4_21
11. Wise, A. F., & Jung, Y. (2019). Teaching with analytics: Towards a situated model of instructional decision-making. *Journal of Learning Analytics, 6*(2), 53–69. https://doi.org/10.18608/jla.2019.62.4
12. Slade, S., & Prinsloo, P. (2013). Learning analytics: Ethical issues and dilemmas. *American Behavioral Scientist, 57*(10). https://doi.org/10.1177/0002764213479366
13. Baker, R. S., & Hawn, A. (2022). Algorithmic bias in education. *International Journal of Artificial Intelligence in Education, 32*(4), 1052–1092. https://doi.org/10.1007/s40593-021-00285-9

**Tài liệu Moodle (phiên bản 3.11, cùng dòng với Moodle của Trường)**

14. Students at risk of dropping out. https://docs.moodle.org/311/en/Students_at_risk_of_dropping_out
15. Using analytics. https://docs.moodle.org/311/en/Using_analytics
16. Quiz settings – Grading method. https://docs.moodle.org/311/en/Quiz_settings
17. Assignment settings. https://docs.moodle.org/311/en/Assignment_settings
18. Course restore (đặt lại ngày bắt đầu khi khôi phục khóa học). https://docs.moodle.org/39/en/Restore

**Văn bản của Trường Đại học Đà Lạt**

19. Quyết định số 600/QĐ-ĐHĐL ngày 31/8/2021 ban hành Quy chế đào tạo trình độ đại học của Trường Đại học Đà Lạt (căn cứ Thông tư 08/2021/TT-BGDĐT): Điều 11, 12, 13, 14. https://sp.dlu.edu.vn/vi/thong-tin-danh-cho-sinh-vien/quy-che-dao-tao-trinh-do-dai-hoc-cua-truong-dai-hoc-da-lat-3151
20. Chương trình giáo dục đại học – Kỹ sư Công nghệ Thông tin, áp dụng khóa 44 (2020). https://cntt.dlu.edu.vn/wp-content/uploads/2023/03/2020_CTDT-CNTT-K44.pdf – bản dùng để đối chiếu cấu trúc tín chỉ lý thuyết/thực hành; chương trình các khóa sau có thể khác.

> Ghi chú về trích dẫn: các nhận định từ nghiên cứu ở trên lấy theo tóm tắt và nội dung công bố của bài báo; mục 2 trích trực tiếp văn bản Quyết định 600/QĐ-ĐHĐL (bản scan trên trang của Trường). Khi đưa vào báo cáo chính thức nên đối chiếu lại số trang của từng bài.
