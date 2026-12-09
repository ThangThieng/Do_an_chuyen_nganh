# ETL Layer – `moodle_src` → `lms_analytics`

Tài liệu thiết kế: [SPEC/KE_HOACH_TRIEN_KHAI.md](../SPEC/KE_HOACH_TRIEN_KHAI.md), Phần 1, 2.3 và 4.

## Kiến trúc

```
etl/
├── config.py               ngưỡng rủi ro, quy tắc học kỳ, khóa job, timeout
├── db.py                   engine Moodle (read-only + statement_timeout) và engine Analytics
├── sqlfile.py              nạp file SQL tĩnh, hỗ trợ {{include}}
├── extract/
│   ├── sql/*.sql           truy vấn trích xuất SPEC Phần 1, tham số :as_of
│   └── course_data.py      đọc toàn bộ dữ liệu môn học trong 1 transaction REPEATABLE READ
├── transform/
│   ├── risk_rules.py       luật đèn giao thông (SPEC 2.3)
│   ├── student_risk.py     → fact_student_risk_summary
│   ├── course_progress.py  → fact_course_progress_daily
│   ├── traffic.py          → fact_server_traffic_hourly, etl_online_snapshot
│   └── semester.py         suy ra năm học/học kỳ
├── load/
│   ├── upsert.py           COPY → bảng tạm → INSERT ... ON CONFLICT (chỉ cập nhật khi giá trị đổi)
│   └── sql/*.sql           SQL phía analytics (gộp mẫu online, P90 giờ cao điểm, dọn snapshot...)
├── jobs/                   runner (advisory lock, etl_run_log, retry) + các job
└── scheduler.py            APScheduler
```

## Chạy

```powershell
# Lần đầu: nạp lịch sử từ đầu học kỳ tới LMS_AS_OF (~6 phút với 61 ngày)
python -m etl.jobs.backfill --from 2026-09-07

# Chạy từng job (đều nhận --as-of ISO 8601 để ghi đè LMS_AS_OF)
python -m etl.jobs.job_traffic
python -m etl.jobs.job_student_risk
python -m etl.jobs.job_course_progress
python -m etl.jobs.nightly
python -m etl.jobs.maintenance

# Chạy tự động theo lịch
python -m etl.scheduler
```

Mã thoát: `0` thành công, `3` bị bỏ qua vì job khác đang giữ khóa, `1` lỗi (chi tiết ghi trong `analytics.etl_run_log`).

## Lịch (SPEC 4.2)

| Job | Lịch | Việc |
|---|---|---|
| `traffic` | mỗi 5 phút | Tính lại các giờ có log mới (theo watermark) cùng giờ hiện tại và giờ trước; chụp `mdl_sessions` |
| `course_progress` | phút 05 mỗi giờ | Tiến độ trong ngày của các môn đang diễn ra |
| `student_risk` | 07:15–21:15, 2 giờ/lần | Snapshot rủi ro hôm nay (ghi đè) |
| `nightly` | 01:00 | Chốt số liệu hôm qua lúc 23:59:59, tính lại 24 giờ lưu lượng, đánh dấu P90 giờ cao điểm |
| `maintenance` | Chủ nhật 03:00 | Snapshot cũ hơn 180 ngày chỉ giữ bản cuối tuần; VACUUM ANALYZE |

## Quyết định kỹ thuật cần biết

- **`AS_OF` thay cho `now()`.** Mọi truy vấn đều tính "tại thời điểm AS_OF", nên backfill dựng lại được đúng lịch sử từng ngày.
- **Lần truy cập cuối lấy từ logstore**, không lấy từ `mdl_user_lastaccess`. Lý do: `mdl_user_lastaccess` chỉ giữ giá trị hiện tại nên không dựng lại được quá khứ.
- **Tỷ lệ hoàn thành chỉ tính hoạt động đã tới hạn** (`completionexpected ≤ AS_OF`). Nếu tính cả các tuần chưa học, số liệu giữa kỳ sẽ bị kéo xuống.
- **Online users được lưu thành mẫu 5 phút** trong `etl_online_snapshot`, rồi mới tính peak/avg theo giờ. Có hai nguồn mẫu:
  - `SESSIONS`: chụp từ `mdl_sessions`, được ưu tiên.
  - `LOGSTORE`: số user có sự kiện trong 5 phút, dùng khi backfill hoặc bù khung bị lỡ.
- **Tránh nối trực tiếp bảng log với danh sách ghi danh.** Mọi truy vấn trên bảng log đều gom log trước rồi mới join. Danh sách ghi danh viết dạng semi-join `EXISTS`, vì dạng JOIN nhiều bảng khiến planner ước lượng 1 dòng, chọn Nested Loop và bị timeout.
- **Không sửa được dữ liệu Moodle.** Engine Moodle đặt `default_transaction_read_only=on` và `statement_timeout=60s`.

## Hiệu chỉnh luật rủi ro (SPEC 6.7 – "Ngưỡng rủi ro chưa hợp lý")

Đo trên ground truth mock tại 06/11/2026 (2.383 cặp SV–môn). Luật xếp mức gốc của SPEC 2.3 cho Precision(RED) = 62,9%, không đạt mục tiêu 80% của SPEC 6.1. Nguyên nhân: mới đến tuần 9, mỗi môn chỉ có 3–4 bài tới hạn, nên chỉ cần thiếu 2 bài là đã đỏ.

| Quy tắc RED | % RED | Recall | Precision |
|---|---|---|---|
| Spec gốc: bất kỳ tiêu chí = 2 hoặc tổng ≥ 3 | 23,8% | 100% | 62,9% |
| **Đang dùng:** C2 = 2 hoặc ≥ 2 tiêu chí = 2 hoặc tổng ≥ 4 | 17,1% | 97,8% | 85,3% |

Bảng trên là lịch sử hiệu chỉnh trên dữ liệu mô phỏng. **Từ 09/12/2026, ETL dùng luật v2** (migration V020, chi tiết và lý do ở `docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md`):

- **Xếp mức theo thứ tự, không cộng điểm.** Đỏ khi C1 = 2 hoặc C3 = 2. C2 (lâu không vào Moodle) chỉ dẫn tới Vàng. Vàng khi có tiêu chí ≥ 1. Xanh chỉ khi có bằng chứng (có chấm chuyên cần, hoặc ≥ 2 bài được tính). Còn lại là `GRAY`: "Chưa đủ dữ liệu".
- **Tiêu chí không áp dụng thì lưu NULL**, không lưu 0. `risk_score` là điểm ưu tiên trong dải của mức: Đỏ 70–100, Vàng 30–69, Xanh 0–29. Mức `GRAY` có `risk_score` NULL.
- **C1.** Theo buổi: chỉ buổi `A` là vắng; `E` (có phép) bỏ khỏi mẫu số; buổi không có bản ghi là "không rõ". Cần ≥ 3 buổi rõ và ≥ 80% số buổi rõ trạng thái. Theo sổ điểm: điểm chuyên cần ≤ 80 → 1, ≤ 50 → 2.
- **C2.** Đếm số ngày hoạt động trong 14 ngày. Chỉ xét ở lớp dùng Moodle đều: ≥ 11 SV, mỗi tuần ≥ 60% SV có hoạt động, trung vị ≥ 2 ngày. SV phải được quan sát đủ 14 ngày.
- **C3.** Dùng danh mục bài tính lại mỗi lần chạy (`item_catalog`):
  - ân hạn 24 giờ sau hạn nộp;
  - bỏ bài có hạn trước ngày SV ghi danh;
  - bỏ bài có hạn cũ do sao chép môn, bài nhóm một người nộp hộ, và bài có < 30% lớp nộp;
  - chỉ bài "mạnh" (≥ 60% lớp nộp, ≥ 10 SV, hạn không chỉ là hạn chấm) mới dẫn tới Đỏ, và phải thiếu ở ≥ 2 ngày hạn khác nhau.
- **`risk_inputs` (JSONB)** lưu đầu vào riêng của luật v2: số buổi có phép/không rõ, số ngày hoạt động, trung vị lớp, C2 có áp dụng không, số bài mạnh… Backend dùng cột này để chấm lại khi giáo viên đổi luật môn, cho đúng như ETL.

Ngưỡng nằm trong `RISK_THRESHOLDS`, `RISK_LEVEL_RULES` và nhóm hằng số `ITEM_*` / `C2_*` của `config.py`. Đổi ngưỡng thì lần chạy ETL kế tiếp tự phát hành phiên bản luật GLOBAL mới.

## Kiểm thử

```powershell
python -m pytest tests/etl -q          # unit: luật rủi ro (>= 20 ca biên), học kỳ, transform
python -m pytest tests/integration -q  # cần mock data + backfill: đối soát, idempotency, incremental, ground truth
```
