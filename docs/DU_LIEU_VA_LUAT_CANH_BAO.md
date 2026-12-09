# Dữ liệu được dùng thế nào và luật cảnh báo Đỏ – Vàng – Xanh

> **Lưu ý (cập nhật 09/12/2026):** tài liệu này mô tả **luật v1** – luật đang chạy trước khi đổi. Mã nguồn ETL đã chuyển sang **luật v2**, xem `docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md` và mục "Hiệu chỉnh luật rủi ro" trong `etl/README.md`. Các số minh họa bên dưới vẫn là số của luật v1.
>
> Tài liệu mô tả đúng theo mã nguồn tại thời điểm viết (09/12/2026, trước khi đổi luật). Mỗi mục có ghi tệp nguồn để đối chiếu.
> Số liệu minh họa lấy từ snapshot rủi ro ngày **12/11/2026** trong CSDL phân tích (chế độ demo `LMS_AS_OF=2026-11-12T15:00:00+07:00`).

---

## 1. Tổng quan luồng dữ liệu

```
Moodle (CSDL moodle_src, chỉ đọc)
   │  ETL trích xuất (etl/extract/sql/*.sql) – một transaction REPEATABLE READ, mọi bảng cùng một ảnh chụp
   ▼
Biến đổi bằng Python/pandas (etl/transform/*.py) – tính chỉ số, chấm điểm rủi ro
   ▼
CSDL phân tích (schema analytics, các bảng fact_*) – ghi đè theo khóa (upsert)
   ▼
Backend FastAPI (backend/app/repositories/*.py) – chỉ ĐỌC bảng analytics, không đọc thẳng Moodle
   ▼
Giao diện React (frontend/src) – tô màu, vẽ biểu đồ
```

Điểm cần nhớ:

- **Trang web không đọc Moodle trực tiếp.** Mọi con số trên giao diện đều là kết quả ETL đã tính sẵn và lưu vào schema `analytics`.
- **Thời điểm tham chiếu `AS_OF`** thay cho "bây giờ" trong mọi phép tính (`common/settings.py`). Để trống `LMS_AS_OF` → dùng giờ thật; đặt giá trị → "đóng băng" đồng hồ (đang đặt 12/11/2026 15:00 vì log gốc chỉ có tới 12/11).
- **Mỗi ngày một snapshot** cho mỗi cặp (môn, sinh viên). Trong ngày các lần chạy ghi đè lên nhau; 01:00 đêm job `nightly` chốt số liệu của hôm qua tại 23:59:59.

### 1.1. Lịch chạy ETL (`etl/scheduler.py`)

| Job | Lịch | Ghi vào bảng |
|---|---|---|
| `traffic` | 5 phút/lần | `fact_server_traffic_hourly`, `etl_online_snapshot` |
| `course_progress` | phút 05 mỗi giờ | `fact_course_progress_daily` |
| `student_risk` | 07:15 → 21:15, 2 giờ/lần | `fact_student_risk_summary` |
| `auto_prompt` | ngay sau mỗi lần `student_risk` thành công | `outbound_message` (hàng đợi tin nhắc) |
| `nightly` | 01:00 | chốt rủi ro + tiến độ + lưu lượng của hôm qua |
| `course_content` | 01:30 | `fact_course_module_access`, `fact_course_usage`, `dim_assignment` |
| `course_engagement` | 01:40 | `fact_course_engagement`, `fact_course_assignment_funnel`, `fact_course_weekly_active` |
| `maintenance` | Chủ nhật 03:00 | dọn snapshot cũ (giữ snapshot cuối tuần với dữ liệu > 180 ngày) |

---

## 2. Chọn môn học và sinh viên nào được tính

### 2.1. Môn "đang diễn ra" (`etl/extract/sql/courses.sql`)

Một môn được đưa vào thống kê khi **đủ tất cả** điều kiện:

1. Đang hiển thị (`visible = 1`), không phải trang chủ (`id <> 1`), có ngày bắt đầu và đã bắt đầu trước `AS_OF`.
2. Còn hạn: ngày kết thúc ≥ đầu ngày `AS_OF`; **hoặc** không đặt ngày kết thúc nhưng bắt đầu trong học kỳ chứa `AS_OF` (tránh môn của kỳ trước bị coi là đang diễn ra mãi).
3. Có ít nhất một người được gán vai trò giảng viên (`editingteacher` hoặc `teacher`). Môn không có ai phụ trách bị loại (dữ liệu thật: loại `UDCNTT-AVK49AE`).
4. Không nằm trong danh sách loại có chủ đích `ETL_EXCLUDED_COURSE_IDS` (hiện là `13982` – môn cao học).

Khoa = danh mục cấp 1, Bộ môn/Chuyên ngành = danh mục cấp 2 (lấy từ `path` của danh mục). Năm học/học kỳ **suy từ ngày bắt đầu môn** (`etl/transform/semester.py`): tháng 8–12 → HK1, 1–5 → HK2, 6–7 → HK3 (hè). Tên danh mục "Năm học … › Học kỳ …" chỉ dùng để cảnh báo khi lệch, không thay kết quả.

### 2.2. Sinh viên hợp lệ (`etl/extract/sql/_student_enrol.sql`)

- Ghi danh đang bật (`mdl_enrol.status = 0`, `mdl_user_enrolments.status = 0`), thời gian ghi danh bao trùm `AS_OF`.
- Tài khoản chưa xóa, chưa khóa.
- Có vai trò `student` trong môn.

MSSV lấy từ `idnumber`; nếu trống thì lấy cụm 7 chữ số trong `username`. Họ tên có thể được sửa tay qua `var/name_overrides.csv`.

Snapshot 12/11/2026: **37 môn, 1.143 sinh viên, 2.228 cặp (môn, sinh viên)**.

---

## 3. Dữ liệu thô được dùng cho từng chỉ số

| Nhóm | Bảng Moodle | Dùng để tính |
|---|---|---|
| Truy cập | `mdl_logstore_standard_log` | lần truy cập cuối, số lượt 7/14 ngày, hoạt động theo tuần, lưu lượng, người online |
| Bằng chứng hoạt động ngoài log | `mdl_assign_submission`, `mdl_quiz_attempts` | bổ sung "lần hoạt động cuối" khi SV nộp bài mà không có dòng log |
| Điểm danh theo buổi | `mdl_attendance`, `_sessions`, `_log`, `_statuses` | C1 (nguồn SESSIONS) |
| Chuyên cần trong sổ điểm | `mdl_grade_items` (itemmodule = attendance), `mdl_grade_grades` | C1 (nguồn GRADEBOOK) khi không có dữ liệu buổi |
| Số ngày có điểm danh | log sự kiện `attendance_taken` | quyết định có chấm C1 theo sổ điểm hay không |
| Bài tập | `mdl_assign`, `_submission`, `_overrides`, `_user_flags`, nhóm | C3 |
| Bài kiểm tra | `mdl_quiz`, `mdl_quiz_attempts` | C3 (quiz có ngày đóng được coi như một bài cần làm) |
| Hoàn thành hoạt động | `mdl_course_modules_completion` | tỷ lệ hoàn thành (chỉ hiển thị, **không** dùng để chấm đỏ/vàng/xanh) |

### 3.1. Truy cập (`interaction.sql`)

- **Lần hoạt động cuối** = mốc muộn nhất giữa: dòng log cuối trong môn, lần nộp bài cuối, lần hoàn thành bài kiểm tra cuối (tới `AS_OF`).
- **Số ngày chưa truy cập** = (ngày của snapshot) − (ngày của lần hoạt động cuối), tính theo **ngày lịch**.
- **Lượt truy cập 14 ngày** (`access_count_14d`) = số dòng log trong môn có thời gian trong 14×24 giờ trước `AS_OF` (mọi loại sự kiện: xem và thao tác).
- Chỉ tính log không ẩn danh (`anonymous = 0`).

### 3.2. Điểm danh – C1 (`attendance.sql`, `attendance_grades.sql`, `student_risk.py`)

**Nguồn 1 – theo buổi (SESSIONS)**, ưu tiên nếu môn có:

- Chỉ tính buổi **đã diễn ra và đã điểm danh** trước `AS_OF`. Buổi gắn nhóm chỉ tính cho SV trong nhóm.
- Có mặt = trạng thái `P` (có mặt), `L` (trễ), `E` (vắng có phép).
- Vắng = trạng thái `A` **hoặc không có bản ghi điểm danh** cho buổi đó.

**Nguồn 2 – theo sổ điểm (GRADEBOOK)**, chỉ dùng khi môn **không có** buổi điểm danh nào trong bảng plugin:

- Tỷ lệ có mặt = (điểm − điểm tối thiểu) / (điểm tối đa − điểm tối thiểu), gộp mọi mục điểm danh, làm tròn về số nguyên 0–100. Hệ thống lưu như thể "100 buổi": vắng = 100 − % có mặt.
- **Chỉ chấm C1 khi môn đã điểm danh ít nhất 3 ngày** (`MIN_ATTENDANCE_DAYS = 3`, đếm từ log sự kiện điểm danh). Dưới 3 ngày thì coi như môn chưa có điểm danh (tránh trường hợp chỉ điểm danh 1 buổi, vắng đúng buổi đó bị tính "vắng 100%").

Thực tế 12/11/2026: chỉ **513/2.228** cặp có dữ liệu C1 (toàn bộ từ sổ điểm); 1.715 cặp không có điểm danh nên C1 không áp dụng.

### 3.3. Bài tập – C3 (`assignments.sql`, `effective_assignments()`)

- **Hạn hiệu lực của từng SV** theo đúng quy tắc Moodle: gia hạn riêng > hạn riêng của SV > hạn riêng của nhóm > hạn chung. Bài không đặt hạn nộp thì dùng hạn khóa nộp, không có nữa thì dùng hạn chấm bài. Không có hạn nào → không tính.
- Quiz có ngày đóng cũng là một bài cần làm; "đã nộp" = có lượt làm hoàn thành (không tính lượt xem trước).
- Bài nộp nhóm: SV được tính đã nộp nếu nhóm của SV đã nộp.
- Bài/quiz bị hạn chế truy cập theo nhóm chỉ tính cho SV trong nhóm đó.
- **Chỉ tính bài đã tới hạn** (hạn < `AS_OF`). Bài chưa tới hạn hiện "chưa đến hạn", không tính thiếu.
- **Bỏ bài đã tới hạn mà cả lớp không ai nộp**: đây thường là mục giảng viên dùng hoạt động "Bài tập" để đăng giáo trình/bài giảng, không phải bài cần nộp (dữ liệu thật: 26 mục, 1.697 lượt thiếu oan nếu tính).
- Thiếu = số bài đã tới hạn − số bài đã nộp (nộp trễ vẫn là đã nộp, chỉ được đánh dấu "trễ").

---

## 4. Luật đánh giá Đỏ – Vàng – Xanh (cho từng sinh viên trong từng môn)

Mã nguồn: `etl/transform/risk_rules.py` (hàm `score_student`), tham số ở `etl/config.py`.
Tên trên giao diện: **Đỏ = "Nguy cơ cao"**, **Vàng = "Cần lưu ý"**, **Xanh = "An toàn"**.

### 4.1. Bước 1 – Chấm 3 tiêu chí, mỗi tiêu chí 0 / 1 / 2 điểm

| Tiêu chí | 0 điểm | 1 điểm | 2 điểm |
|---|---|---|---|
| **C1 – Vắng học** (tỷ lệ vắng) | < 15% | 15% đến < 30% | ≥ 30% |
| **C2 – Không tương tác** | đã hoạt động trong 7 ngày gần nhất **và** lượt truy cập 14 ngày ≥ 50% trung vị lớp | 8–14 ngày chưa hoạt động, **hoặc** lượt truy cập 14 ngày < 50% trung vị lớp | > 14 ngày (từ 15 ngày) chưa hoạt động, **hoặc** không có hoạt động nào |
| **C3 – Thiếu bài** (tỷ lệ thiếu trên số bài đã tới hạn) | < 20% | 20% đến < 60% | ≥ 60% |

Chi tiết:

- Tỷ lệ được so bằng phân số chính xác, nên ca biên như "vắng đúng 3/10 buổi = 30%" luôn ra 2 điểm.
- **Trung vị lớp** = trung vị `access_count_14d` của mọi SV ghi danh trong môn (kể cả SV 0 lượt). Nếu trung vị = 0 thì không xét điều kiện "tương tác thấp".
- **"Không có hoạt động nào"**: không có dòng log nào trong môn, không nộp bài, không làm quiz. Vì log chỉ có từ 13/09/2026, lý do được ghi là *"Không có hoạt động nào trong môn từ 13/09/2026 (ngày đầu của nhật ký)"* thay vì khẳng định "chưa từng truy cập".
- **Tiêu chí không có dữ liệu** – C1 khi môn không có điểm danh (hoặc sổ điểm < 3 ngày), C3 khi chưa có bài nào tới hạn – được tính 0 điểm **và bị loại khỏi phép tính** ở bước 2 và 3. C2 luôn có dữ liệu.

### 4.2. Bước 2 – Xếp mức

Gọi *tổng* = C1 + C2 + C3, *số tiêu chí có dữ liệu* = 1 (C2) + có C1? + có C3?.

**ĐỎ** nếu thỏa **ít nhất một** điều kiện:

1. **C2 = 2** (quá 14 ngày không hoạt động hoặc không có hoạt động nào) – một mình điều kiện này đã đủ đỏ.
2. Có **từ 2 tiêu chí đạt 2 điểm**.
3. **Tổng ≥ ngưỡng tổng**, ngưỡng co lại theo số tiêu chí có dữ liệu (quyết định 17/11/2026):

| Số tiêu chí có dữ liệu | Ngưỡng tổng để đỏ |
|---|---|
| 3 (đủ C1, C2, C3) | 4 |
| 2 | 3 |
| 1 (chỉ C2) | 2 |

  (Công thức: làm tròn lên 4 × số tiêu chí / 3.)

**VÀNG** nếu không đỏ và tổng ≥ 1.
**XANH** nếu tổng = 0.

> Lịch sử: đặc tả gốc cho đỏ khi *bất kỳ* tiêu chí nào = 2 hoặc tổng ≥ 3. Luật này cho độ chính xác mức đỏ chỉ 62,9% (mục tiêu 80%) nên đã hiệu chỉnh thành bộ luật trên (`RISK_LEVEL_RULES`). Hệ quả: chỉ riêng C3 = 2 (thiếu ≥ 60% bài) mà C1, C2 bình thường thì **chỉ vàng**, còn chỉ riêng C2 = 2 thì **đỏ**.

### 4.3. Bước 3 – Điểm rủi ro 0–100 (chỉ để sắp xếp, so sánh)

```
risk_score = làm tròn( 100 × (0,35·C1 + 0,30·C2 + 0,35·C3) / (2 × tổng trọng số của các tiêu chí có dữ liệu) )
```

- Đủ 3 tiêu chí: tổng trọng số = 1 → đúng công thức gốc `100 × (…)/2`.
- Thiếu tiêu chí nào thì trọng số được chia lại cho các tiêu chí còn lại, để điểm của môn không có điểm danh vẫn so được với môn có.
- Làm tròn kiểu half-up (0,5 → lên).
- **Điểm và mức là hai thứ độc lập**: mức do bước 2 quyết định, không suy từ điểm. Ví dụ SV chỉ có C2 = 2 thì đỏ nhưng điểm chỉ 30.

### 4.4. Ví dụ tính tay

| Tình huống | C1 | C2 | C3 | Tiêu chí có dữ liệu | Mức | Điểm |
|---|---|---|---|---|---|---|
| Vắng 2/10 buổi (20%), 9 ngày chưa vào, thiếu 1/5 bài | 1 | 1 | 1 | 3 → ngưỡng 4 | **Vàng** (tổng 3, không có tiêu chí 2 điểm) | 50 |
| Môn không điểm danh, truy cập < 50% trung vị, thiếu 3/5 bài (60%) | – | 1 | 2 | 2 → ngưỡng 3 | **Đỏ** (tổng 3 ≥ 3) | 77 |
| Như trên nhưng môn **có** điểm danh và SV không vắng | 0 | 1 | 2 | 3 → ngưỡng 4 | **Vàng** (tổng 3 < 4) | 50 |
| Đủ điểm danh và nộp bài, nhưng 15 ngày chưa vào môn | 0 | 2 | 0 | 3 | **Đỏ** (C2 = 2) | 30 |
| Vắng 30%, thiếu 60% bài, vẫn vào môn đều | 2 | 0 | 2 | 3 | **Đỏ** (2 tiêu chí = 2) | 70 |
| Thiếu 4/5 bài (80%), còn lại tốt, môn không điểm danh | – | 0 | 2 | 2 → ngưỡng 3 | **Vàng** (tổng 2) | 54 |
| Mọi thứ tốt | 0 | 0 | 0 | 3 | **Xanh** | 0 |

### 4.5. Lý do hiển thị kèm cảnh báo

Mỗi tiêu chí > 0 sinh một câu lý do, ví dụ:

- C1: *"Vắng 3/15 buổi (20%)"* hoặc *"Chuyên cần 75% theo sổ điểm (vắng 25%)"*
- C2: *"9 ngày chưa truy cập"*, *"Tương tác thấp hơn 50% trung vị lớp"*, hoặc câu "không có hoạt động nào…" ở trên
- C3: *"Thiếu 3/5 bài tập"*
- Luật riêng của môn: thêm hậu tố *"(luật của môn)"*

### 4.6. Luật riêng của môn (trang "Thiết lập cảnh báo")

Mã nguồn: `etl/rules.py`. Mỗi môn dùng bộ luật **GLOBAL** của trường, trừ khi giảng viên tạo bộ luật riêng (`analytics.risk_rule_set`, có phiên bản và lịch sử).

Giảng viên được chỉnh, **trong giới hạn an toàn**:

| Tham số | Mặc định | Cho phép |
|---|---|---|
| Ngưỡng vắng – vàng / đỏ | 15% / 30% | 5–60% / 5–90% (đỏ phải > vàng) |
| Ngưỡng thiếu bài – vàng / đỏ | 20% / 60% | 5–60% / 5–90% (đỏ phải > vàng) |
| Số ngày chưa vào – vàng / đỏ | 7 / 14 | 3–21 / 3–42 (đỏ phải > vàng) |
| Tỷ lệ so với trung vị lớp | 50% | 20–80% |
| Trọng số C1 / C2 / C3 | 35% / 30% / 35% | mỗi cái 10–60%, tổng = 100% |

**Không được chỉnh** quy tắc xếp mức ở mục 4.2 – luôn lấy theo luật chung để mức đỏ/vàng so được giữa các môn.

**Luật bổ sung** (tối đa 5 luật mỗi môn) – **chỉ nâng mức, không bao giờ hạ**, và không đổi điểm 0–100:

| Loại | Ý nghĩa | Khoảng tham số |
|---|---|---|
| `consecutive_missing` | bỏ nộp n bài liên tiếp (xếp theo hạn) | 1–10 |
| `absent_sessions` | vắng từ n buổi (có thể chỉ một hoạt động điểm danh, vd "thực hành"); không áp dụng cho nguồn sổ điểm | 1–20 |
| `absence_rate` | vắng từ p% số buổi | 5–80% |
| `inactive_days` | không vào môn từ n ngày | 3–42 |
| `missing_count` | thiếu từ n bài | 1–20 |

Mỗi luật chọn mức đích là Đỏ hoặc Vàng. Có 3 mẫu soạn sẵn: **Lý thuyết**, **Thực hành**, **Đồ án** (chi tiết trong `PRESETS` của `etl/rules.py`).

Hiện tại (12/11/2026): **chưa môn nào có luật riêng**, mọi môn dùng bộ GLOBAL phiên bản 1.

---

## 5. Kết quả hiện tại (snapshot 12/11/2026)

| Mức | Số cặp (môn, SV) | Tỷ lệ |
|---|---|---|
| Đỏ | 751 | 33,7% |
| Vàng | 710 | 31,9% |
| Xanh | 767 | 34,4% |
| **Tổng** | **2.228** | |

Nguyên nhân đỏ:

- **607/751 (81%)** đỏ vì **C2 = 2**: 97 cặp không có hoạt động nào từ 13/09, 510 cặp quá 14 ngày chưa hoạt động.
- 144 cặp còn lại đỏ do có 2 tiêu chí = 2 hoặc đạt ngưỡng tổng.

Các tổ hợp điểm phổ biến nhất:

| C1 | C2 | C3 | Mức | Số cặp |
|---|---|---|---|---|
| 0 | 0 | 0 | Xanh | 767 |
| 0 | 2 | 0 | Đỏ | 285 |
| 0 | 0 | 1 | Vàng | 280 |
| 0 | 2 | 2 | Đỏ | 187 |
| 0 | 1 | 0 | Vàng | 169 |
| 0 | 1 | 2 | Đỏ | 117 (môn không điểm danh → ngưỡng tổng 3) |
| 0 | 0 | 2 | Vàng | 110 |
| 0 | 1 | 1 | Vàng | 108 |
| 0 | 2 | 1 | Đỏ | 93 |
| 0 | 1 | 2 | Vàng | 9 (môn có điểm danh → ngưỡng tổng 4) |

Hai dòng `0-1-2` cho thấy rõ tác dụng của ngưỡng tổng co theo số tiêu chí.

---

## 6. Các con số trên trang web lấy từ đâu

### 6.1. Bảng cảnh báo sinh viên (giảng viên)

- Đọc `fact_student_risk_summary`, mặc định snapshot mới nhất (view `v_student_risk_latest`).
- Cửa sổ chi tiết SV hiển thị: phân tích điểm C1/C2/C3 và lý do xếp mức (`ScoreBreakdown.jsx`), biểu đồ hoạt động theo tuần (tuần 1 bắt đầu tại ngày bắt đầu môn; tuần trước ngày đầu của log hiện "chưa có nhật ký" chứ không phải 0), danh sách bài với trạng thái đúng hạn / trễ hạn / thiếu / chưa đến hạn.

### 6.2. Đếm đỏ/vàng/xanh theo môn, khoa

- `job_course_progress` đếm số SV mỗi mức từ **snapshot rủi ro mới nhất không muộn hơn ngày thống kê** (`risk_level_counts.sql`) và lưu vào `fact_course_progress_daily` (`red_count`, `yellow_count`, `green_count`), cùng `rule_set_id` để đánh dấu ngày đổi luật trên biểu đồ xu hướng.
- Trang Khoa (`AdminFaculty.jsx`): ô **tỷ lệ đỏ** của mỗi môn tô nền **đỏ nếu cao hơn tỷ lệ đỏ trung bình** của đơn vị đang xem, **xanh nếu bằng hoặc thấp hơn**. Đây là so sánh tương đối, không phải luật cảnh báo SV.

### 6.3. Tiến độ môn (`fact_course_progress_daily`)

| Chỉ số | Cách tính |
|---|---|
| Tỷ lệ nộp bài | tổng bài đã nộp / tổng bài đã tới hạn của mọi SV (đã bỏ bài "cả lớp không ai nộp") |
| Tỷ lệ chuyên cần | tổng buổi có mặt / tổng buổi (theo nguồn của C1) |
| Tỷ lệ hoàn thành | hoạt động bắt buộc đã hoàn thành / hoạt động bắt buộc đã đến hạn hoàn thành; môn không dùng tính năng hoàn thành → "chưa có dữ liệu" (không phải 0%) |
| Theo chương | tỷ lệ hoàn thành theo chương; nếu không có dữ liệu hoàn thành thì thay bằng % SV đã mở ít nhất một nội dung của chương |
| SV hoạt động | trong ngày / 7 ngày / từ đầu môn (tính cả SV không có log nhưng có bài nộp) |

Mẫu số = 0 luôn lưu `NULL` và hiện "–", không hiện 0%.

### 6.4. Hồ sơ tương tác môn (`fact_course_engagement`, màu riêng)

Sáu chỉ số theo khoảng 7 / 14 / 30 ngày hoặc từ đầu môn (`etl/transform/course_engagement.py`): độ phủ SV hoạt động, số ngày hoạt động/tuần, SV mở tài liệu, độ phủ tài liệu (tài liệu được ≥ 50% lớp mở), nộp đúng hạn, bỏ qua bài.

Màu ở đây **không phải luật cảnh báo SV** mà là so với **trung vị của khoa** (`backend/app/repositories/engagement.py`):

- **Xanh** – tốt hơn trung vị khoa rõ rệt: chênh ≥ 10 điểm % (chỉ số ngày/tuần: ≥ 0,5 ngày).
- **Vàng** – tương đương (chênh nhỏ hơn mức trên).
- **Đỏ** – kém hơn rõ rệt.
- Chỉ số "bỏ qua bài" thì **thấp mới là tốt** nên chiều màu đảo lại.
- Lớp dưới 10 SV được gắn nhãn "ít sinh viên, chỉ tham khảo".

### 6.5. Lưu lượng hệ thống (quản trị)

- `fact_server_traffic_hourly`: lượt hoạt động, số người dùng khác nhau, đăng nhập, đăng nhập lỗi theo giờ. Bỏ sự kiện không gắn người dùng và sự kiện tự động (`origin` = `cli`, `restore`).
- `etl_online_snapshot`: số người online theo khung 5 phút (hoạt động trong 5 phút), lấy từ `mdl_sessions` hoặc suy ra từ log.
- Giờ cao điểm = lượt hoạt động vượt phân vị 90 của 28 ngày gần nhất.

### 6.6. Nhắc tự động

Sau mỗi lần chấm rủi ro, `auto_prompt` xét các quy tắc giảng viên đã bật trên snapshot mới nhất: *Không truy cập quá n ngày* (3–30), *Vừa chuyển sang Nguy cơ cao*, *Quá hạn nộp bài chưa nộp*. Tin được đưa vào hàng đợi, gửi bởi `message_dispatch` mỗi phút.

---

## 7. Giới hạn của dữ liệu cần biết khi đọc kết quả

1. **Log chỉ có từ 13/09/2026 đến 12/11/2026.** Hoạt động trước 13/09 không thấy được trong log; hệ thống bù một phần bằng bài nộp/quiz. Vì thế "số ngày chưa truy cập" có thể lên tới 98 ngày (mốc cuối là một bài nộp tháng 8).
2. **C2 đang chi phối mức đỏ** (81% ca đỏ). Một SV học tốt nhưng chỉ tải tài liệu về rồi không vào lại hơn 14 ngày vẫn bị đỏ.
3. **Điểm danh rất thiếu**: không môn nào có dữ liệu theo buổi; C1 chỉ có cho 23% số cặp qua sổ điểm. Luật bổ sung `absent_sessions` vì vậy hiện không có tác dụng.
4. **Bài "cả lớp không nộp" bị bỏ** – nếu một bài thật sự mà cả lớp đều bỏ thì cũng không bị tính thiếu.
5. Dữ liệu là bản xuất cố định, không lấy thêm được; thiếu bảng nào thì chỉ ghi nhận giới hạn.

---

## 8. Tra cứu nhanh tệp nguồn

| Nội dung | Tệp |
|---|---|
| Ngưỡng, trọng số, quy tắc xếp mức, giới hạn an toàn | `etl/config.py` |
| Hàm chấm điểm và xếp mức | `etl/transform/risk_rules.py` |
| Tính chỉ số từng SV, bỏ bài không ai nộp, nguồn sổ điểm | `etl/transform/student_risk.py` |
| Luật riêng của môn, mẫu luật, kiểm tra giới hạn | `etl/rules.py` |
| Truy vấn trích xuất Moodle | `etl/extract/sql/*.sql` |
| Tiến độ môn, đếm đỏ/vàng/xanh | `etl/transform/course_progress.py`, `etl/load/sql/risk_level_counts.sql` |
| Hồ sơ tương tác và màu so với trung vị khoa | `etl/transform/course_engagement.py`, `backend/app/repositories/engagement.py` |
| Màu và nhãn trên giao diện | `frontend/src/theme/tokens.js` |
| Giải thích xếp mức cho từng SV | `frontend/src/components/ScoreBreakdown.jsx` |
