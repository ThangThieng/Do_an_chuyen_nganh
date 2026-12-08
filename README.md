# LMS Analytics - Trực quan hóa dữ liệu hệ thống LMS Moodle

> Đồ án chuyên ngành: *Trực quan hóa dữ liệu hệ thống LMS Moodle phục vụ công tác quản lý và hỗ trợ giảng dạy*
> Khoa Công nghệ Thông tin - Trường Đại học Đà Lạt

Hệ thống đọc dữ liệu thô từ Moodle, chạy tiến trình ETL để tính sẵn các chỉ số, rồi hiển thị lên dashboard cho hai nhóm người dùng:

- **Quản trị viên**: xem từ toàn trường xuống khoa, môn học, từng sinh viên; so sánh các khoa và các môn; theo dõi lưu lượng
  truy cập; xuất báo cáo Excel/PDF; biết mỗi con số lấy từ bảng Moodle nào và tính thế nào; quản lý tài khoản, xem nhật ký
  ETL, sao lưu và phục hồi dữ liệu, kiểm tra kênh gửi tin.
- **Giảng viên**: nhận cảnh báo theo ba mức (Nguy cơ cao / Cần lưu ý / An toàn) kèm xu hướng theo tuần, đặt luật cảnh báo
  riêng cho môn, gửi tin nhắn Moodle hoặc email cá nhân hóa, đặt quy tắc nhắc tự động, theo dõi tiến độ lớp.

Phiên bản hiện tại: **1.2** (10/2026).

- v1.1: thêm nhóm chức năng Hệ thống (quản lý người dùng, nhật ký ETL, sao lưu và phục hồi), trang Danh mục, trang Tài khoản
  (tự đổi mật khẩu), trang Trợ giúp.
- v1.2: làm theo [kế hoạch góp ý giao diện](docs/gop_y_giao_dien/TongHop_GopY_GiaoDien_va_KeHoach_v1.2.docx): so sánh
  khoa/môn, xu hướng rủi ro, điều hướng 4 cấp, minh bạch nguồn dữ liệu, luật cảnh báo theo môn, trung tâm can thiệp đa
  kênh.
- 16/11/2026: chạy trên **dữ liệu Moodle 3.11 thật** của Khoa CNTT (bản xuất CSV do thầy cô cung cấp). Dữ liệu mô phỏng
  và mã sinh dữ liệu mô phỏng đã được gỡ bỏ.
- 17/11/2026: chỉnh các chức năng cho khớp dữ liệu thật: dữ liệu chỉ có một khoa nên so sánh và lọc theo **bộ môn /
  chuyên ngành**; biểu đồ **Giờ đông / giờ vắng**; tiêu chí cảnh báo tính đúng với bài giao theo nhóm, tài liệu đăng bằng
  hoạt động Bài tập và nhật ký chỉ có từ 13/09; sửa thứ tự họ tên; bỏ môn không có giảng viên; kiểm thử chạy trên bản sao
  CSDL; môn mới điểm danh dưới 3 buổi chưa tính chuyên cần. Danh sách đầy đủ và lý do:
  [SPEC/BAO_CAO_TIEN_DO.md](SPEC/BAO_CAO_TIEN_DO.md) mục 3.9 (dòng 108–128).

```
CSV Moodle 3.11 --ingest--> moodle_src_real --ETL Python--> lms_analytics_real --FastAPI--> React + Chart.js
  (thầy cô cung cấp,         mdl_* (CNTT,        5 phút / giờ /     3 bảng fact, luật     JWT, phân quyền
   để ngoài repo)            173 môn)            đêm                cảnh báo, hàng đợi    Quản trị viên, Giảng viên
                                         gửi tin nhắn Moodle (Web Service) / email (SMTP) --> sinh viên
```

---

## Mục lục

| # | Phần | Dành cho ai |
|---|---|---|
| [1](#1-công-nghệ-sử-dụng) | Công nghệ sử dụng | Người muốn biết dự án dùng gì |
| [2](#2-yêu-cầu-hệ-thống) | Yêu cầu hệ thống | Người sắp cài |
| [3](#3-hướng-dẫn-cài-đặt-và-chạy) | **Hướng dẫn cài đặt và chạy** | Lập trình viên |
| [4](#4-hướng-dẫn-sử-dụng-web) | **Hướng dẫn sử dụng web** | Người dùng cuối |
| [5](#5-tài-khoản-đăng-nhập) | Tài khoản đăng nhập | Ai cũng cần |
| [6](#6-những-gì-không-có-trong-repo) | Những gì không có trong repo | Người vừa clone về |
| [7](#7-cách-web-hoạt-động) | Cách web hoạt động | Người muốn hiểu kiến trúc |
| [8](#8-cách-xem-cơ-sở-dữ-liệu) | Cách xem cơ sở dữ liệu | Người kiểm tra dữ liệu |
| [9](#9-cấu-trúc-dự-án) | Cấu trúc dự án | Người sắp sửa code |
| [10](#10-kiểm-thử) | Kiểm thử | Người muốn kiểm chứng |
| [11](#11-xử-lý-sự-cố) | Xử lý sự cố | Khi gặp lỗi |
| [12](#12-tài-liệu-chi-tiết-hơn) | Tài liệu chi tiết hơn | Người cần đọc sâu |

---

## 1. Công nghệ sử dụng

### Tầng cơ sở dữ liệu

| Công nghệ | Phiên bản | Vai trò trong dự án |
|---|---|---|
| **PostgreSQL** | 18 | Hai CSDL: `moodle_src_real` (nguồn, bản sao dữ liệu Moodle thật) và `lms_analytics_real` (kho phân tích) |
| **psycopg** | 3.2 | Driver PostgreSQL cho Python, dùng `COPY` để nạp hàng loạt |
| **SQLAlchemy Core** | 2.0 | Quản lý connection pool, viết SQL có tham số bind |

Migration tự viết (`database/migrate.py`), không dùng Alembic: file SQL đặt tên `V001__*.sql`, áp dụng tăng dần, ghi checksum vào bảng `schema_migrations`.

### Tầng ETL

| Công nghệ | Phiên bản | Vai trò |
|---|---|---|
| **Python** | 3.11+ | Ngôn ngữ chính |
| **pandas** | 2.2 | Gộp, tính toán chỉ số trên bảng dữ liệu |
| **NumPy** | 1.26 | Tính toán vector hóa (dùng qua pandas) |
| **APScheduler** | 3.10 | Lập lịch chạy job tự động (mỗi phút / 5 phút / giờ / đêm / tuần) |

### Tầng API

| Công nghệ | Phiên bản | Vai trò |
|---|---|---|
| **FastAPI** | 0.115 | Framework REST API, tự sinh tài liệu Swagger |
| **Uvicorn** | 0.30+ | ASGI server chạy FastAPI |
| **Pydantic** | v2 (theo FastAPI) | Kiểm tra kiểu dữ liệu request/response |
| **PyJWT** | 2.9 | Ký và xác thực token JWT (HS256) |
| **bcrypt** | 4.2 | Băm mật khẩu một chiều |
| **cachetools** | 5.5 | Cache TTL 60 giây cho endpoint KPI |
| **httpx** | 0.27 | Gọi Moodle Web Service (`core_message_send_instant_messages`) |
| **python-multipart** | 0.0.x | Đọc form của Moodle REST ở máy chủ Moodle mô phỏng |
| **openpyxl** | 3.1 | Xuất báo cáo Excel (chế độ write-only) |
| **ReportLab** | 4.2 | Xuất báo cáo PDF khổ A4 ngang |

### Tầng giao diện

| Công nghệ | Phiên bản | Vai trò |
|---|---|---|
| **React** | 18.3 | Thư viện giao diện |
| **Vite** | 5.4 | Công cụ build và dev server (hot-reload) |
| **Ant Design** | 5.21 | Bộ thành phần giao diện (bảng, modal, bộ lọc), tiếng Việt |
| **Chart.js** | 4.4 | Vẽ biểu đồ |
| **react-chartjs-2** | 5.2 | Cầu nối Chart.js với React |
| **chartjs-chart-matrix** | 2.0 | Vẽ heatmap giờ x thứ |
| **chartjs-plugin-annotation** | 3.1 | Tô vùng giờ cao điểm, vạch mốc đổi luật trên biểu đồ |
| **TanStack React Query** | 5.59 | Quản lý dữ liệu từ API, cache, tự làm mới 60 giây |
| **React Router** | 6.27 | Định tuyến theo vai trò |
| **axios** | 1.7 | Gọi HTTP, gắn JWT, tải file Excel/PDF |
| **dayjs** | 1.11 | Xử lý ngày giờ |

### Kiểm thử và đo đạc

| Công nghệ | Vai trò |
|---|---|
| **pytest** | Kiểm thử Python: đơn vị, tích hợp, API |
| **httpx** | HTTP client cho TestClient của FastAPI |
| **Vitest** | Kiểm thử đơn vị JavaScript |
| **Playwright** | Kiểm thử đầu-cuối trên trình duyệt thật |
| **axe-core** | Kiểm tra khả năng tiếp cận WCAG 2.1 A/AA |
| **Locust** | Kiểm thử tải API (50 người dùng đồng thời) |
| **aiosmtpd** | Máy chủ thư cục bộ trong kiểm thử, chứng minh gửi email bằng đúng mã SMTP khi vận hành |

### Đóng gói

| Công nghệ | Vai trò |
|---|---|
| **Docker + Docker Compose** | Demo trọn gói 6 dịch vụ bằng một lệnh (gồm máy chủ Moodle mô phỏng) |
| **Nginx** | Phục vụ bản build React, proxy `/api` sang backend |

---

## 2. Yêu cầu hệ thống

### Cách 1: chạy trực tiếp (khuyến nghị khi phát triển)

| Phần mềm | Phiên bản tối thiểu | Ghi chú khi cài |
|---|---|---|
| PostgreSQL | 18 | Nhớ mật khẩu user `postgres` đặt lúc cài |
| Python | 3.11 | Chọn **"Add Python to PATH"** |
| Node.js | 18 (bản LTS) | Đã kèm npm |
| Git | bất kỳ | Để clone dự án |

Dung lượng đĩa cần: khoảng **3 GB** (mã nguồn và thư viện khoảng 250 MB, hai CSDL khoảng 1,4 GB với dữ liệu thật, thư mục CSV khoảng 1,4 GB).

### Cách 2: chạy bằng Docker

Chỉ cần **Docker Desktop**. Không cần cài PostgreSQL, Python hay Node.js.

---

## 3. Hướng dẫn cài đặt và chạy

> Phần này dành cho người sẽ chạy hoặc sửa mã nguồn.
> Nếu chỉ muốn biết cách **dùng** dashboard, xem [Phần 4](#4-hướng-dẫn-sử-dụng-web).

### 3.1 Tải mã nguồn

```powershell
git clone https://github.com/ThangThieng/Do_an_chuyen_nganh.git
cd Do_an_chuyen_nganh
```

### 3.2 Tạo file cấu hình `.env`

File `.env` chứa mật khẩu nên **không** được đưa lên Git. Tự tạo từ file mẫu:

```powershell
Copy-Item .env.example .env
notepad .env
```

Điền 4 giá trị:

```ini
ANALYTICS_DB_PASSWORD=<mật khẩu postgres trên máy bạn>
MOODLE_DB_PASSWORD=<mật khẩu postgres trên máy bạn>
BACKEND_JWT_SECRET=<sinh bằng lệnh bên dưới>
LMS_AS_OF=2026-11-12T15:00:00+07:00
```

Sinh khóa JWT ngẫu nhiên:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

> **Lưu ý: `LMS_AS_OF` là "thời điểm tham chiếu"**, cố định đồng hồ của toàn hệ thống theo mốc cuối của đợt dữ
> liệu thật (bản xuất ngày 12/11/2026). Để trống khi kết nối Moodle đang chạy (dùng thời gian thực).

Các biến khác trong `.env.example` (kênh gửi tin, SMTP, Moodle Web Service, font PDF...) đã có giá trị mặc định dùng được
cho demo, mỗi biến có chú thích ngay trong file.

**Tệp sửa họ tên (tùy chọn).** Một số tài khoản Moodle nhập ngược ô họ / tên hoặc gõ không dấu. Hệ thống tự đảo lại khi chắc
chắn; tên cần sửa tay (thêm dấu) ghi vào `var/name_overrides.csv` (thư mục `var/` không lên Git vì chứa tên thật):

```csv
user_id,ho_dem,ten,ghi_chu
12345,Nguyễn Văn,An,thêm dấu
```

Sau khi sửa tệp: chạy lại `.\scripts\lms.ps1 users` (tên tài khoản web) và `.\scripts\lms.ps1 etl-backfill` (tên sinh viên).

### 3.3 Cài đặt và dựng dữ liệu

Dữ liệu là bản xuất CSV từ Moodle 3.11 của trường (thầy cô cung cấp), **không có trong repo** vì chứa thông tin sinh viên
thật. Đặt thư mục dữ liệu ở ngoài thư mục đồ án, gồm hai thư mục con `Data_11-2026\` và `NEW\NEW\`.

```powershell
# 1. Cài thư viện Python và npm, tạo bảng trong 2 CSDL                      (khoảng 3 phút)
.\scripts\lms.ps1 setup

# 2. Nạp CSV Moodle thật vào moodle_src_real (chỉ các môn Khoa CNTT)          (khoảng 1–2 phút)
$env:REAL_DATA_DIR = "D:\duong\dan\toi\Data_11-2026"
.\scripts\lms.ps1 ingest

# 3. Chạy ETL tính lịch sử 3 bảng fact (13/09 đến 12/11/2026)                 (khoảng 3–4 phút)
.\scripts\lms.ps1 etl-backfill

# 4. Tạo tài khoản: 1 quản trị viên + các giảng viên có trong dữ liệu, rồi đặt mật khẩu
.\scripts\lms.ps1 users
python -m backend.app.cli set-password --username admin
python -m backend.app.cli set-password --username <tên đăng nhập giảng viên>
```

Môn không có ai mang vai trò giảng viên / trợ giảng trong Moodle không được đưa vào thống kê. Tài khoản giảng viên thiếu
trong tệp người dùng đợt 2 được bổ sung tự động từ tệp đợt 1 (chỉ có tên đăng nhập; họ tên lấy từ tệp sửa họ tên).

Trên Linux/macOS dùng `make setup`, `make ingest REAL_DATA_DIR=...`, `make etl-backfill`... (xem [Makefile](Makefile)).
Chi tiết bước nạp, các bảng đã có và các bảng thầy cô không cung cấp được: [docs/du_lieu_that/](docs/du_lieu_that/).

### 3.4 Chạy hệ thống

Mở các cửa sổ PowerShell, cùng ở thư mục dự án.

Cửa sổ 1, Backend API:

```powershell
.\scripts\lms.ps1 api
```

API chạy ở `http://localhost:8000`, tài liệu Swagger ở `http://localhost:8000/api/docs`.

Cửa sổ 2, Frontend:

```powershell
.\scripts\lms.ps1 web
```

Mở trình duyệt vào **`http://localhost:5173`**. Frontend tự chuyển tiếp mọi request `/api` sang `http://127.0.0.1:8000`
nhờ cấu hình proxy trong [frontend/vite.config.js](frontend/vite.config.js), không cần sửa CORS.

Cửa sổ 3 (cần khi muốn gửi tin nhắn Moodle), máy chủ Moodle 3.9 mô phỏng:

```powershell
.\scripts\lms.ps1 moodle-stub
```

Chạy ở `http://localhost:8091`. Xem hộp tin của một sinh viên tại `http://localhost:8091/stub/inbox?userid=<mdl_user.id>`.
Máy chủ này **chỉ đọc** danh sách người dùng từ `moodle_src_real`; tin nhắn và tài khoản gửi tin `lmsanalytics` được ghi vào
CSDL riêng `moodle_stub` (tự tạo lần đầu), không làm thay đổi dữ liệu thật. Khi có địa chỉ và token Web Service của Moodle
thật, đặt `MOODLE_WS_URL`, `MOODLE_WS_TOKEN`, `MOODLE_WS_ENV=live` và không cần chạy máy chủ này.
Email ở chế độ mặc định được ghi thành file `.eml` trong `var/mail_outbox/` (mở bằng Outlook/Thunderbird).

Cửa sổ 4 (tùy chọn), ETL chạy theo lịch, gồm cả nhắc tự động và gửi hàng đợi tin nhắn mỗi phút:

```powershell
.\scripts\lms.ps1 etl
```

### 3.5 Bảng tra cứu toàn bộ lệnh

| Lệnh tắt | Lệnh đầy đủ tương đương | Tác dụng |
|---|---|---|
| `lms.ps1 setup` | `pip install -r requirements.txt` + `npm install` + `python -m database.migrate up` | Cài thư viện, tạo bảng |
| `lms.ps1 ingest` | `python -m ingest.run --data-dir <thư mục CSV> --batch 2026-11` | Nạp CSV Moodle thật (`$env:REAL_DATA_DIR`). Nạp xong tự xóa vùng đệm `stg.*` (~0,9 GB); thêm `--keep-staging` để giữ |
| `lms.ps1 etl-backfill` | `python -m etl.jobs.backfill --from 2026-09-13` | Tính lịch sử 3 bảng fact |
| `lms.ps1 users` | `python -m backend.app.cli sync-users` | Tạo/cập nhật tài khoản từ Moodle |
| `lms.ps1 api` | `python -m uvicorn backend.app.main:app --port 8000` | Chạy Backend |
| `lms.ps1 web` | `cd frontend; npm run dev` | Chạy Frontend |
| `lms.ps1 moodle-stub` | `python -m tools.moodle_ws_stub` | Máy chủ Moodle 3.9 mô phỏng ở cổng 8091 (kênh tin nhắn) |
| `lms.ps1 etl` | `python -m etl.scheduler` | ETL theo lịch: tính rủi ro, nhắc tự động, gửi hàng đợi mỗi phút |
| `lms.ps1 messaging-check` | `python -m backend.app.cli messaging-check [--send-test-email <địa chỉ>]` | In cấu hình kênh gửi tin (che bí mật), thử kết nối SMTP/Moodle |
| `lms.ps1 test` | `python -m pytest -q` + `npm test` | Kiểm thử |
| `lms.ps1 e2e` | `npx playwright test` | Kiểm thử giao diện trên trình duyệt thật |
| `lms.ps1 bench` | `python -m perf.explain_queries --dataset x1` | Đo thời gian các câu truy vấn của Dashboard |
| `lms.ps1 docker` | `docker compose up --build -d` | Demo bằng Docker |

Các lệnh quản trị khác (chạy trực tiếp):

| Lệnh | Tác dụng |
|---|---|
| `python -m backend.app.cli set-password --username <tên>` | Đặt mật khẩu cho một tài khoản |
| `python -m backend.app.cli list-users` | Liệt kê tài khoản |
| `python -m backend.app.cli backup` | Sao lưu dữ liệu CSDL phân tích ra file zip trong `backups/` |
| `python -m backend.app.cli list-backups` | Liệt kê các bản sao lưu |
| `python -m backend.app.cli restore --file <tên file>.zip` | Phục hồi từ một bản sao lưu |

### 3.6 Chạy bằng Docker (không cần cài PostgreSQL/Python/Node)

```powershell
Copy-Item docker/.env.example docker/.env
notepad docker/.env
```

Điền hai giá trị:

```ini
BACKEND_JWT_SECRET=<chuỗi ngẫu nhiên từ 32 ký tự trở lên>
BACKEND_SEED_PASSWORD=<mật khẩu ban đầu, từ 8 ký tự>
REAL_DATA_DIR=<thư mục CSV Moodle thật, ví dụ D:/duong/dan/toi/Data_11-2026>
```

Rồi chạy:

```powershell
docker compose --env-file docker/.env up --build -d
docker compose --env-file docker/.env logs -f init    # chờ dòng "[init] Hoàn tất." (khoảng 5–10 phút)
```

Mở **`http://localhost:8080`**.

Compose gồm 6 dịch vụ:

| Dịch vụ | Vai trò |
|---|---|
| `db` | PostgreSQL 18, cổng **không** mở ra máy |
| `init` | Chạy một lần: migrate, nạp CSV thật từ `REAL_DATA_DIR` (gắn chỉ đọc), ETL backfill, tạo tài khoản |
| `etl` | APScheduler chạy nền (gồm gửi hàng đợi tin nhắn) |
| `backend` | FastAPI, 2 worker |
| `moodle-stub` | Máy chủ Moodle 3.9 mô phỏng cho kênh tin nhắn, mở cổng **8091** để xem hộp tin sinh viên. Bỏ đi khi trỏ `MOODLE_WS_URL` tới Moodle thật |
| `web` | Nginx phục vụ bản build React và proxy `/api` |

Dữ liệu nằm trong các volume `pgdata` (CSDL), `backups` (bản sao lưu) và `mail_outbox` (email demo). Lệnh
`docker compose down -v` xóa sạch để làm lại từ đầu.

> **Lưu ý: hai cách chạy dùng hai CSDL hoàn toàn tách biệt.** Đổi mật khẩu ở bản local không ảnh hưởng bản Docker và
> ngược lại. Bản local chạy ở cổng **5173**, bản Docker ở cổng **8080**.

---

## 4. Hướng dẫn sử dụng web

> Phần này dành cho người dùng cuối: quản trị viên và giảng viên. Không cần biết lập trình.
> Trong web cũng có trang **Trợ giúp** (menu bên trái) tóm tắt cách dùng theo đúng vai trò đang đăng nhập.
> Cập nhật 08/12/2026 theo đợt sửa giao diện. **Ảnh minh họa trong phần này chụp trước đợt sửa**; ảnh giao diện mới (đã che tên
> sinh viên) tạo bằng `SHOT_MASK=1 node e2e/de_xuat_shots.mjs sau` trong `frontend/`, lưu ở `var/anh_de_xuat/sau_che_ten/`
> (ngoài Git). Lý do của từng khối: [docs/BANG_LY_DO_TUNG_KHOI.md](docs/BANG_LY_DO_TUNG_KHOI.md).
>
> **Quy ước chung của mọi trang:** tiêu đề khối là **một câu hỏi**; ngay dưới là **một dòng kết luận** trả lời câu hỏi bằng
> số liệu; đầu trang ghi câu hỏi chính và phạm vi dữ liệu ("Dữ liệu từ 13/09 đến 15:00 ngày 12/11/2026"); mỗi trang tối đa
> 5 khối, bảng tối đa 7 cột (cột phụ ở nút **Thêm cột**).

### 4.1 Đăng nhập

![Trang đăng nhập](docs/images/report/mh01_dang_nhap.png)

Nhập tên đăng nhập và mật khẩu (xem [Phần 5](#5-tài-khoản-đăng-nhập)). Hệ thống tự đưa bạn tới trang phù hợp với vai trò:

- Tài khoản **quản trị viên**: trang Tổng quan.
- Tài khoản **giảng viên**: trang Cảnh báo của môn đầu tiên được phân công.

Khi nhập sai, hệ thống chỉ báo *"Sai tên đăng nhập hoặc mật khẩu"* mà không nói rõ sai ở đâu. Đây là chủ ý, để không tiết
lộ tài khoản nào có tồn tại. Nhập sai nhiều lần liên tiếp sẽ bị tạm khóa vài phút. Tài khoản bị quản trị viên khóa thì
không đăng nhập được.

Menu của từng vai trò:

| Vai trò | Menu |
|---|---|
| Quản trị viên | Tổng quan, Lưu lượng, Báo cáo, Danh mục, Hệ thống (Quản lý người dùng, Nhật ký ETL, Sao lưu và phục hồi, Kênh gửi tin), Trợ giúp |
| Giảng viên | Ô chọn môn trên thanh tiêu đề; Cảnh báo, Tiến độ lớp, Thiết lập cảnh báo, Can thiệp, Trợ giúp |

Cả hai vai trò mở **menu tên người dùng** ở góc phải thanh tiêu đề để vào trang Tài khoản (đổi mật khẩu) hoặc đăng xuất.

---

### PHẦN DÀNH CHO QUẢN TRỊ VIÊN

### 4.2 Trang Tổng quan: cấp Khoa

![Trang tổng quan](docs/images/report/mh02_tong_quan.png)

Mọi trang quản trị đi theo **4 cấp**, từ bức tranh lớn tới từng sinh viên. Thanh cấp xem ở đầu trang cho biết đang ở đâu:

```
Khoa       >  Bộ môn                          >  Môn học               >  Sinh viên
/admin        /admin/faculties/:id?dept=...      /admin/courses/:id       ?student=:id (cửa sổ chi tiết)
```

Nút Back của trình duyệt và F5 luôn giữ đúng cấp và học kỳ (học kỳ nằm trên URL `?ay=...&sem=...`).

Câu hỏi chính: *Khoa đang có bao nhiêu sinh viên cần giúp, ở bộ môn nào?* Từ trên xuống:

**Bộ lọc.** Năm học, Học kỳ, Bộ môn. Nút **Xuất báo cáo** xuất Excel/PDF theo học kỳ.

**Khối 1 – Khoa có bao nhiêu sinh viên cần giúp?**

| Thẻ | Ý nghĩa |
|---|---|
| Tổng môn học | Số môn đang diễn ra trong học kỳ, kèm số bộ môn |
| SV đăng ký | Lượt ghi danh còn hiệu lực (một SV học 4 môn tính 4 lượt), kèm **số sinh viên khác nhau** |
| SV hoạt động 14 ngày qua | Lượt ghi danh có ít nhất một hoạt động trong môn trong 14 ngày gần nhất, kèm tỷ lệ % |
| SV nguy cơ cao | Số lượt ghi danh mức Nguy cơ cao, kèm tỷ lệ và **thay đổi so với tuần trước** |

Rê chuột lên tên thẻ để xem giải thích; liên kết **Cách tính** mở ngăn nguồn dữ liệu.

**Khối 2 – Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?** Thanh ngang chia 3 màu (số và % trên từng đoạn) và đường %
Nguy cơ cao theo tuần từ 27/09 (đường % Cần lưu ý nét mờ). Đồ thị bắt đầu 27/09 vì trước đó chưa đủ 14 ngày nhật ký để chấm
tiêu chí "không vào môn". Số bài đã tới hạn tăng dần theo học kỳ, nên tỷ lệ có thể tăng mà sinh viên không sa sút. Vạch dọc
đánh dấu ngày một môn đổi luật cảnh báo.

**Khối 3 – Bộ môn nào cần chú ý?** Ba biểu đồ cột: quy mô (lượt ghi danh), % hoạt động 14 ngày (đường nét đứt là trung bình
khoa), phân bố mức rủi ro (cột 100%), và bảng tóm tắt (thứ tự bộ môn giống nhau ở cả bốn). **Nhấn cột hoặc dòng** để mở
trang Bộ môn.

Cuối trang là liên kết sang trang **Lưu lượng** (giờ đông, giờ vắng của hệ thống).

> Mọi biểu đồ có nút **"Biểu đồ | Bảng"** để xem cùng số liệu dạng bảng, và liên kết **"Nguồn & cách tính"**.

### 4.3 Trang Bộ môn, trang Môn học và tới từng sinh viên

![Trang bộ môn](docs/images/report/mh02_cap_khoa.png)

**Trang Bộ môn** – *Trong bộ môn này, môn nào cần chú ý?*

| Khối | Nội dung |
|---|---|
| Bộ môn có bao nhiêu sinh viên cần giúp? | Thẻ số của bộ môn: số môn, lượt ghi danh, hoạt động 14 ngày, nộp bài, Nguy cơ cao |
| Môn nào nhiều sinh viên Nguy cơ cao nhất? | Thanh ngang 3 màu cho từng môn, sĩ số cạnh tên, "◇" đánh dấu lớp dưới 20 SV. Lựa chọn **Xếp theo tỷ lệ / Xếp theo số em** và công tắc **Ẩn lớp dưới 20 SV** (lớp nhỏ: một em đã bằng hơn 5 điểm %) |
| Môn nào sinh viên ít hoạt động, ít nộp bài? | Chọn **Hoạt động 14 ngày** hoặc **Nộp bài**; thanh ngang xếp từ thấp lên, đường nét đứt là trung bình bộ môn; ô tìm môn |
| Tỷ lệ Nguy cơ cao của bộ môn thay đổi thế nào qua các tuần? | Như khối 2 của Tổng quan, tính riêng bộ môn |
| Danh sách môn | Xếp theo % Nguy cơ cao. Cột **Tiêu chí đánh giá**: môn được chấm 3/3, 2/3 hay 1/3 tiêu chí và vì sao (ví dụ "2/3 · Môn không dùng điểm danh trên Moodle"); **Luật cảnh báo** (Mặc định / Riêng); nút **Xem SV** |

![Trang môn học](docs/images/report/mh02_cap_mon_hoc.png)

**Trang Môn học.** Cùng bố cục và tiêu đề với trang Cảnh báo của giảng viên (mục 4.11), thêm thẻ *Tất cả sinh viên* (lọc
Đã vào môn / Chưa vào môn, tìm MSSV, họ tên, email). Nhấn một sinh viên để mở cửa sổ chi tiết. Quản trị viên **chỉ xem**:
không gửi tin, không đổi luật của môn.

![Nguồn & cách tính](docs/images/report/mh02_nguon_va_cach_tinh.png)

**Nguồn & cách tính.** Ngăn bên phải trả lời câu hỏi "số này ở đâu ra": ý nghĩa và công thức chỉ số, **bảng Moodle nguồn**
(ví dụ `mdl_logstore_standard_log`, `mdl_grade_grades`, `mdl_assign_submission`), bảng phân tích và job ETL, luật 3 tiêu
chí **đang áp dụng** cho đúng phạm vi (môn có luật riêng thì hiện luật riêng và điểm khác mặc định), đường đi của dữ liệu
và thời điểm cập nhật. Nội dung đọc từ API, cùng nguồn với ETL, không viết cứng trên giao diện.

### 4.4 Trang Lưu lượng

![Trang lưu lượng](docs/images/report/mh03_luu_luong.png)

Câu hỏi chính: *Hệ thống đông vào lúc nào, nên bảo trì lúc nào?*

| Thành phần | Cách dùng |
|---|---|
| Chọn khoảng ngày | Mốc nhanh: Ngày 12/11 (đến 15:00), 7 ngày gần nhất, 30 ngày gần nhất, Cả giai đoạn |
| **Đông nhất và vắng nhất vào lúc nào?** | 3 thẻ so sánh: giờ đông nhất trong ngày (gấp mấy lần trung bình mỗi giờ), khung vắng nhất trong tuần, lượt hoạt động so với khoảng liền trước |
| **Hệ thống bận theo giờ ra sao?** | Hai biểu đồ nhỏ trên dưới, chung trục thời gian: lượt hoạt động / giờ và người online / giờ; vùng tô hồng là giờ cao điểm |
| **Nên bảo trì vào giờ nào?** | Ô càng đậm càng đông (người online trung bình theo giờ × thứ, 1–12 tuần), dòng "Đông nhất / Vắng nhất" và chú thích giới hạn dữ liệu |
| **10 giờ đông người nhất là khi nào?** | Xếp theo số người online cùng lúc |

> Nhật ký hiện có chỉ gồm hoạt động trong các môn học (không có đăng nhập, trang chủ, ứng dụng điện thoại) nên số người là
> ước tính thấp hơn thực tế; dùng để so sánh giờ đông / vắng. Chỉ tính người dùng thật: bỏ sự kiện không gắn người dùng, tác
> vụ tự động và khôi phục khóa học.

### 4.5 Trang Báo cáo

![Trang báo cáo](docs/images/report/mh04_bao_cao.png)

Quy trình 4 bước:

1. **Chọn loại báo cáo**: quy mô đào tạo / cảnh báo sinh viên / lưu lượng truy cập.
2. **Đặt bộ lọc**: năm học, học kỳ, khoa, môn, mức rủi ro...
3. **Nhấn "Xem trước"**: bảng dữ liệu hiện ra có phân trang, kiểm tra trước khi xuất.
4. **Nhấn "Xuất Excel" hoặc "Xuất PDF"**.

| Định dạng | Đặc điểm |
|---|---|
| **Excel** | Giữ nguyên kiểu số và kiểu ngày, mở ra lọc và tính toán được ngay |
| **PDF** | Khổ A4 ngang, lặp tiêu đề mỗi trang, tô màu theo mức rủi ro |

### 4.6 Trang Danh mục

![Trang danh mục](docs/images/report/mh05_danh_muc.png)

Câu hỏi chính: *Môn nào do ai dạy, và môn nào đang dùng Moodle chỉ như kho tài liệu?* Danh sách môn học và giảng viên phụ
trách (lấy từ Moodle), có ô tìm theo mã môn, tên môn, tên giảng viên. Môn chưa có giảng viên được ghi "Chưa phân công".

Các cột **mức dùng Moodle**: Bài tập, Bài kiểm tra, Tài nguyên (tệp), Thêm hoạt động cuối, Ngày GV vào môn. Ô tô nhạt thuộc
nhóm 25% môn thấp nhất của cột. Dòng kết luận ghi số môn không có bài tập hay bài kiểm tra nào. Lưu ý: chỉ đếm nội dung sinh
viên nhìn thấy (bài ẩn không tính); Moodle chỉ lưu ngày **thêm** hoạt động, không lưu ngày sửa; số ngày giảng viên vào môn
chỉ tính từ 13/09/2026. Cột phụ (bộ môn, liên kết, diễn đàn, luật, sĩ số…) ở nút **Thêm cột**.

### 4.7 Hệ thống: Quản lý người dùng

![Quản lý người dùng](docs/images/report/mh06_nguoi_dung.png)

Bảng mọi tài khoản dashboard: tên đăng nhập, họ tên, email, vai trò, số môn phụ trách, trạng thái, lần đăng nhập và lần đổi
mật khẩu gần nhất. Lọc theo vai trò, tìm theo tên đăng nhập / họ tên / email.

- **Khóa / Mở khóa**: tài khoản bị khóa bị đăng xuất ngay và không đăng nhập lại được.
- **Đặt lại mật khẩu**: hệ thống tạo một mật khẩu tạm, **chỉ hiện một lần** để quản trị viên sao chép và gửi cho người dùng
  qua kênh riêng. Mật khẩu cũ và mọi phiên đăng nhập cũ mất hiệu lực.
- Không thao tác được trên chính tài khoản đang đăng nhập.

Tài khoản không tạo tay trên web: chúng được đồng bộ từ Moodle bằng `python -m backend.app.cli sync-users` (người có vai trò
giảng dạy trong ít nhất một môn là Giảng viên), vì mã tài khoản phải trùng mã người dùng Moodle để phân quyền dữ liệu theo môn.

### 4.8 Hệ thống: Nhật ký ETL

![Nhật ký ETL](docs/images/report/mh07_nhat_ky_etl.png)

Phía trên là thẻ trạng thái từng job (Lưu lượng, Tiến độ môn, Cảnh báo rủi ro, Chốt số liệu đêm, Bảo trì, Nạp lịch sử) kèm
lịch chạy và lần thành công gần nhất. Bên dưới là bảng các lần chạy: mã lần chạy, job, thời điểm bắt đầu/kết thúc, thời gian
(giây), trạng thái, số dòng đọc, số dòng ghi và thông báo lỗi nếu có. Lọc được theo job và trạng thái.

### 4.9 Hệ thống: Sao lưu và phục hồi

![Sao lưu và phục hồi](docs/images/report/mh08_sao_luu.png)

- **Tạo bản sao lưu**: ghi toàn bộ dữ liệu CSDL phân tích (bảng fact, luật cảnh báo, tài khoản, nhật ký can thiệp...) ra
  một file zip trong thư mục `backups/` trên máy chủ. Bảng danh sách cho biết thời điểm tạo, dung lượng, số dòng từng bảng.
- **Tải về**: tải file zip về máy.
- **Phục hồi**: thay toàn bộ dữ liệu hiện tại bằng dữ liệu trong bản sao lưu, gồm cả tài khoản và mật khẩu tại thời điểm
  đó. Phải **gõ lại đúng tên file** để xác nhận. Nên tạo một bản sao lưu mới trước khi phục hồi.
- **Xóa**: xóa một bản sao lưu.

Cùng chức năng có sẵn ở dòng lệnh: `cli backup`, `cli list-backups`, `cli restore` (mục 3.5).

### 4.10 Hệ thống: Kênh gửi tin

![Kênh gửi tin](docs/images/report/mh16_kenh_gui_tin.png)

Cấu hình hiện hành của hai kênh (mật khẩu, token luôn được che), chế độ hiệu lực của từng kênh, nút **Kiểm tra Moodle**
(gọi `core_webservice_get_site_info`) và **Gửi email thử**, thống kê số tin đã gửi trong 30 ngày. Cách cấu hình với Moodle
và máy chủ thư của trường: [docs/TAI_LIEU_HE_THONG.md](docs/TAI_LIEU_HE_THONG.md) mục 8.11 và kế hoạch v1.2 mục 5.10.

---

### PHẦN DÀNH CHO GIẢNG VIÊN

### 4.11 Trang Cảnh báo

![Trang cảnh báo](docs/images/report/mh09_canh_bao.png)

**Bước 1: Chọn môn** ở thanh tiêu đề. Danh sách chỉ hiện các môn bạn dạy.

Câu hỏi chính: *Em nào trong lớp cần giúp, vì sao?* Đầu trang có huy hiệu **Đánh giá 3/3 tiêu chí** (hoặc 2/3, 1/3 kèm
lý do, ví dụ môn không có dữ liệu chuyên cần).

**Bước 2 – Lớp có bao nhiêu em cần giúp?** Ba thẻ mức kèm thay đổi so với tuần trước và thanh 3 màu. Nhấn một thẻ hoặc một
đoạn màu để lọc bảng bên dưới theo mức đó.

| Mức | Hiển thị | Ý nghĩa |
|---|---|---|
| Đỏ | `Nguy cơ cao` | Cần liên hệ ngay |
| Vàng | `Cần lưu ý` | Theo dõi thêm |
| Xanh | `An toàn` | Bình thường |

> Mức rủi ro **luôn có chữ đi kèm màu**, không bao giờ chỉ dùng màu, vì người mù màu đỏ-lục không phân biệt được hai màu
> này.

**Bước 3 – Các em bị cảnh báo vì lý do gì?** Mỗi hàng là một **tổ hợp lý do** bằng lời ("chỉ vì không vào môn", "vắng học +
không vào môn + thiếu bài"…), số trên thanh là số em, xếp từ nhiều xuống ít. Nhấn một hàng để lọc bảng.

**Bước 4 – Em nào cần liên hệ trước?** Hai thẻ:

- **Danh sách**: Mức (kèm "Đỏ vì: …"), Họ tên, Lý do, Hoạt động cuối, Bài đã nộp / đã tới hạn, Vắng (chỉ hiện ở môn có dữ
  liệu chuyên cần), MSSV. Xếp theo **mức → số lý do → số ngày chưa vào môn**, ghi ngay trên bảng. Ô tìm MSSV / họ tên, lọc
  theo mức và tiêu chí, sắp theo cột, nút **Xuất danh sách** Excel / PDF. Cột Điểm rủi ro và Điểm tiêu chí ở nút **Thêm cột**.
- **Biểu đồ 4 ô**: mỗi em một chấm; ngang là lượt truy cập 14 ngày, dọc là % bài đã nộp. Đường chia lấy đúng ngưỡng của luật
  (50% trung vị lớp, tối thiểu 1 lượt; 80% bài đã nộp), nên 4 ô là "Ổn", "Vào nhiều nhưng không nộp", "Ít vào nhưng vẫn nộp",
  "Không vào, không nộp". Hình chấm khác nhau theo mức (▲ ■ ●); nhiều em trùng chỗ ghi "×n". Em chưa có bài tới hạn không vẽ.

**Bước 5 – Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?** Đường % Nguy cơ cao từ 27/09, đặt dưới bảng.

**Bước 6: Nhấn vào một dòng hoặc một chấm** để mở cửa sổ chi tiết (đường dẫn có `?student=...`, F5 mở lại đúng sinh viên).

### 4.12 Cửa sổ chi tiết sinh viên

![Cửa sổ chi tiết sinh viên](docs/images/report/mh10_chi_tiet_sinh_vien.png)

Câu hỏi chính: *Vì sao em này bị xếp mức này, và nên làm gì?*

| Thành phần | Nội dung |
|---|---|
| **Đầu cửa sổ** | Mức, **"Đỏ vì: …"** (lý do lên mức đỏ theo luật), lý do bằng lời, hoạt động cuối |
| **Em đang ở đâu so với ngưỡng cảnh báo?** | Mỗi tiêu chí một thanh trên nền 3 vùng có chữ An toàn / Cần lưu ý / Nguy cơ cao, vạch đen là vị trí của em; tiêu chí không áp dụng ghi rõ lý do. Chế độ **Bảng** hiện bảng điểm chi tiết |
| **Em có nộp bài đúng hạn không?** | Dòng thời gian: mỗi bài một hàng, ◆ hạn nộp · ● lúc nộp, "Chưa nộp" nếu thiếu; bài không đặt hạn nộp ghi "(hạn khóa nộp)" hoặc "(hạn chấm bài)". Điện thoại: danh sách |
| **Em có học đều và so với lớp thế nào?** | Đường hoạt động theo tuần của em và đường nét đứt **Trung bình lớp**; câu "em thuộc nhóm 25% hoạt động ít nhất / giữa / nhiều nhất lớp" (em 0 lượt: "cùng k/n em") |
| **Đã làm gì với em này?** | Lịch sử cảnh báo và can thiệp trước đây (thu gọn, nhấn để mở) |

**Bốn nút hành động** ở cuối cửa sổ: **Gửi tin nhắn Moodle**, **Gửi email** (mở trình soạn tin có sẵn số liệu của em, gửi
thật qua kênh đã cấu hình, xem mục 4.15), **Ghi chú**, **Hẹn gặp**.

Mỗi hành động được ghi vào nhật ký can thiệp kèm mức rủi ro tại thời điểm đó, để sau này biết đã làm gì và kết quả ra sao.

### 4.13 Trang Tiến độ lớp

![Trang tiến độ lớp](docs/images/report/mh11_tien_do_lop.png)

Câu hỏi chính: *Lớp đang học tới đâu, phần nào bị bỏ lại?*

| Khối | Cho biết điều gì |
|---|---|
| **Lớp đang học thế nào?** | SV đang học, SV hoạt động 7 ngày qua, Nộp bài % (trên số bài đã tới hạn), Chuyên cần (chỉ khi môn có dữ liệu) |
| **Bài nào cả lớp đang bỏ, em nào hay thiếu?** | Bảng em × bài: ✓ đúng hạn, ! trễ, ✗ thiếu, – chưa tới hạn; cuối cột "thiếu k/n". Mặc định chỉ em Nguy cơ cao và Cần lưu ý, nút **Hiện cả lớp**. Điện thoại: danh sách "em – các bài thiếu" |
| **Em nào không hoạt động từ tuần nào?** | Bảng màu em × tuần: 0 / 1–5 / 6–20 / 21–50 / trên 50 lượt, màu càng đậm càng nhiều; ô xám là tuần chưa có hoặc chỉ có một phần nhật ký; dòng cuối là số em hoạt động mỗi tuần |
| **Nội dung nào sinh viên bỏ qua?** | Thẻ **Theo chương** và **Theo tài nguyên**: % sinh viên đã mở, xếp từ thấp lên (15 mục đầu, nút "Xem tất cả"). Tên tệp không có trong dữ liệu nên ghi dạng "Tệp 2 – Chủ đề 4" |
| **Tỷ lệ nộp bài thay đổi thế nào?** | Tỷ lệ nộp bài (và chuyên cần nếu có) theo tuần hoặc theo ngày |

Nhấn một hàng ở hai bảng em × bài, em × tuần để mở cửa sổ chi tiết sinh viên.

### 4.14 Thiết lập cảnh báo

![Thiết lập cảnh báo](docs/images/report/mh14_thiet_lap_canh_bao.png)

Menu **Thiết lập cảnh báo** đặt luật cảnh báo riêng cho môn đang chọn:

1. Chọn **mẫu** theo loại môn: Mặc định của trường, Lý thuyết, Thực hành, Đồ án; hoặc chỉnh tay (thành "Tùy chỉnh").
2. Chỉnh **ngưỡng** 3 tiêu chí và **trọng số** (mỗi trọng số 10-60%, tổng 100%); thêm tối đa 5 **luật bổ sung**, ví dụ
   *"Bỏ nộp 2 bài liên tiếp thì Nguy cơ cao"*, *"Vắng 2 buổi của hoạt động Điểm danh thực hành thì Nguy cơ cao"*,
   *"Vắng từ 25% thì Nguy cơ cao"*. Luật bổ sung chỉ **nâng** mức, không hạ.
3. Khối **Nếu lưu luật này, bao nhiêu em đổi mức?** cho biết ngay bao nhiêu sinh viên đổi mức và đổi vì luật nào, **trước khi lưu**.
4. **Lưu và áp dụng** (ghi lý do) tạo phiên bản mới và áp dụng ngay cho số liệu của ngày mới nhất (12/11); các ngày trước giữ luật cũ.
   **Khôi phục mặc định** quay về luật của trường. Lịch sử phiên bản luôn được giữ đủ.

Giá trị ngoài giới hạn an toàn bị báo lỗi ngay và không lưu được. Chỉ **giảng viên chính** (vai trò editingteacher trong
Moodle) được lưu; trợ giảng chỉ xem và xem trước. Quy tắc xếp mức chung của trường không đổi, để mức rủi ro so sánh được
giữa các môn.

### 4.15 Can thiệp: gửi tin và nhắc tự động

![Can thiệp](docs/images/report/mh15_can_thiep_can_lien_he.png)

Menu **Can thiệp** có 4 thẻ:

| Thẻ | Dùng để |
|---|---|
| **Cần liên hệ** | Sinh viên mức Nguy cơ cao / Cần lưu ý chưa được liên hệ trong 3/7/14 ngày, lý do chính, lần liên hệ gần nhất. Chọn nhiều em rồi nhấn **Soạn tin** |
| **Đã gửi** | Trạng thái từng tin (chờ duyệt, chờ gửi, đã gửi, lỗi, đã hủy) và **mã xác nhận**: mã tin trong `mdl_messages` hoặc Message-ID của email. Duyệt / hủy / gửi lại; liên kết **Xem như sinh viên** mở hộp tin của em |
| **Nhắc tự động** | Quy tắc: không truy cập quá n ngày, vừa chuyển sang Nguy cơ cao, quá hạn nộp bài. Tự gửi hoặc chờ duyệt, thời gian chờ giữa hai lần nhắc; **Chạy thử** xem ai sẽ nhận mà không gửi |
| **Mẫu tin nhắn** | 4 mẫu hệ thống và mẫu riêng; các biến như `{ten_sv}`, `{so_buoi_vang}`, `{bai_chua_nop}`, `{tinh_hinh}` được điền từ số liệu cảnh báo mới nhất |

Trình soạn tin hiện **bản xem trước cho từng sinh viên** (sửa được) và một dải thông báo nói rõ chế độ gửi hiện hành.
Không gửi tự động trong khung 22:00-06:00 (tin tạo trong khung này được hẹn gửi lúc 07:00).

> **Chốt chặn gửi thật.** Tin chỉ tới sinh viên thật khi đủ 3 điều kiện: `MESSAGING_ALLOW_LIVE=true`, hệ thống chạy dữ liệu
> thật (`LMS_AS_OF` để trống) và kênh đã được kiểm tra thành công ở trang Kênh gửi tin. Với dữ liệu demo, email luôn được
> ghi thành file `.eml` (hoặc chuyển hướng về hộp thư kiểm thử) và tin nhắn Moodle đi tới máy chủ mô phỏng.

---

### PHẦN DÙNG CHUNG

### 4.16 Tài khoản và đổi mật khẩu

![Đổi mật khẩu](docs/images/report/mh12_doi_mat_khau.png)

Mở menu tên người dùng ở góc phải thanh tiêu đề, chọn **Tài khoản**. Trang hiện thông tin tài khoản (tên đăng nhập, họ tên,
email, vai trò) và khối **Đổi mật khẩu**: nhập mật khẩu hiện tại, mật khẩu mới, nhập lại mật khẩu mới rồi nhấn **Lưu mật
khẩu mới**. Nên đổi mật khẩu ngay sau lần đăng nhập đầu tiên hoặc sau khi được quản trị viên đặt lại mật khẩu.

### 4.17 Trợ giúp

![Trợ giúp](docs/images/report/mh13_tro_giup_giang_vien.png)

Trang **Trợ giúp** tóm tắt cách dùng từng màn hình theo vai trò đang đăng nhập (quản trị viên hoặc giảng viên), giải thích
các khái niệm như luật mặc định, luật riêng, Nguồn & cách tính, tiêu chí đánh giá 3/3 · 2/3 · 1/3.

### 4.18 Dùng trên điện thoại

![Giao diện trên điện thoại](docs/images/report/mh09_dien_thoai.png)

Giao diện dùng được từ màn hình rộng 390 px trở lên: các thẻ xếp dọc, bảng cuộn ngang trong khung riêng, trang không bị cuộn
ngang.

### 4.19 Quy ước hiển thị cần biết

| Quy ước | Giải thích |
|---|---|
| **Dòng kết luận** | Câu ngay dưới tiêu đề khối, sinh tự động từ số liệu theo mẫu cố định ("phần lớn" chỉ khi trên 50%, "tăng / giảm" chỉ khi chênh từ 2 điểm %, luôn ghi mẫu số) |
| **"Chưa có dữ liệu"** | Khác hẳn "0%". Ví dụ môn chưa có buổi điểm danh nào thì tỷ lệ chuyên cần là "chưa có dữ liệu", không phải "vắng 0%" |
| **"Cập nhật lúc..."** trên thanh tiêu đề | Thời điểm ETL chạy lần cuối, không phải giờ hiện tại của máy bạn |
| **Nút "Biểu đồ \| Bảng"** | Mọi biểu đồ đều xem được ở dạng bảng số liệu |
| **Màu luôn kèm chữ** | "Nguy cơ cao / Cần lưu ý / An toàn", bảo đảm người mù màu vẫn đọc được |
| **"Nguồn & cách tính"** | Liên kết trên mọi biểu đồ: bảng Moodle nguồn, công thức, luật đang áp dụng, độ mới số liệu |
| **"Luật riêng"** | Môn có luật cảnh báo do giảng viên đặt; số liệu ba mức của môn đó được chấm theo luật riêng |

---

## 5. Tài khoản đăng nhập

Tài khoản được tạo từ dữ liệu Moodle bằng `.\scripts\lms.ps1 users`:

- **Quản trị viên:** `admin`. Xem Tổng quan (Khoa > Bộ môn > Môn > Sinh viên), Lưu lượng, Báo cáo, Danh mục, Hệ thống.
- **Giảng viên:** mọi người có vai trò `editingteacher` (giảng viên chính) hoặc `teacher` (trợ giảng) trong ít nhất một môn
  đang tính. Tên đăng nhập trùng tên đăng nhập Moodle. Trợ giảng xem và xem trước luật cảnh báo nhưng không lưu được.

Mật khẩu ban đầu là chuỗi ngẫu nhiên không lưu lại (hoặc giá trị `BACKEND_SEED_PASSWORD` nếu đặt khi chạy `users`). Đặt
mật khẩu cho từng người trước khi dùng (xem bên dưới). Xem danh sách tài khoản: `python -m backend.app.cli list-users`.

> Danh sách giảng viên là dữ liệu thật nên không ghi trong tài liệu này.

### Đổi mật khẩu

Trên web: mỗi người tự đổi ở trang **Tài khoản** (mục 4.16); quản trị viên đặt lại mật khẩu cho người khác ở **Hệ thống >
Quản lý người dùng** (mục 4.7).

Bằng dòng lệnh:

```powershell
# Một tài khoản
python -m backend.app.cli set-password --username admin

# Tất cả tài khoản
$env:BACKEND_SEED_PASSWORD = "<mật khẩu mới>"
python -m backend.app.cli sync-users --reset-password
```

> Mật khẩu **không bao giờ** được lưu dạng văn bản thường. CSDL chỉ chứa `password_hash`, chuỗi bcrypt 60 ký tự bắt đầu bằng
> `$2b$12$`. Bcrypt là hàm một chiều nên không thể khôi phục mật khẩu đã quên, chỉ có thể đặt lại.

---

## 6. Những gì không có trong repo

Sau khi `git clone`, hệ thống **chưa chạy được ngay**. Những thứ dưới đây cố ý không có trong repo và bạn phải tự tạo:

| Thứ thiếu | Dung lượng | Vì sao không có | Cách tạo lại |
|---|---:|---|---|
| **`.env`** | vài KB | Chứa mật khẩu và khóa JWT, đưa lên Git là lộ bí mật | `Copy-Item .env.example .env` rồi điền (mục 3.2) |
| **`docker/.env`** | vài KB | Như trên | `Copy-Item docker/.env.example docker/.env` |
| **Thư mục CSV Moodle thật** | ~1,4 GB | Chứa thông tin sinh viên thật; chỉ thầy cô cung cấp | Xin thầy cô, đặt ngoài thư mục đồ án |
| **`frontend/node_modules`** | **160 MB** | Thư viện tải về, `package-lock.json` đã ghi đủ phiên bản | `cd frontend; npm install` |
| **CSDL `moodle_src_real`** | **0,3 GB** | Nằm trong PostgreSQL, không nằm trong thư mục dự án | `lms.ps1 setup` + `lms.ps1 ingest` |
| **CSDL `lms_analytics_real`** | **0,2 GB** | Như trên | `lms.ps1 setup` + `lms.ps1 etl-backfill` |
| **`frontend/dist`** | 1,5 MB | Bản build, sinh ra từ mã nguồn | `npm run build` |
| **`backups/`, `var/`, `logs/`** | tùy | Bản sao lưu, email đã soạn (chứa dữ liệu sinh viên), log sinh ra khi chạy | Tự sinh khi dùng |

### Kiểm tra dữ liệu đã nạp đúng

Sau khi chạy `ingest` và `etl-backfill` với đợt dữ liệu 11/2026, ngày 12/11/2026 phải có 38 môn đang tính, 2.249 lượt ghi
danh (1.164 sinh viên) và phân bố mức rủi ro: Nguy cơ cao 751, Cần lưu ý 721, An toàn 777.

```powershell
python -c "import sys; sys.path.insert(0,'.'); import psycopg; from database.config import load_db_config; conn=psycopg.connect(**load_db_config('ANALYTICS_DB').conninfo()); print(conn.execute(\"SELECT risk_level, count(*) FROM analytics.fact_student_risk_summary WHERE snapshot_date='2026-11-12' GROUP BY 1 ORDER BY 1\").fetchall())"
```

Nếu giảng viên đã lưu luật cảnh báo riêng cho môn thì số liệu ngày 12/11 có thể khác, vì luật riêng áp dụng ngay cho số liệu
hôm nay.

## 7. Cách web hoạt động

### 7.1 Kiến trúc 5 tầng

```
+------------------------------------------------------------------+
| TẦNG 1. NGUỒN: moodle_src (2,6 GB, 30 bảng mdl_*)                |
|   mdl_logstore_standard_log ....... 6.385.738 dòng               |
|   mdl_attendance_log .............. 180.786 dòng                 |
|   mdl_assign_submission ........... 48.144 dòng                  |
|   Dữ liệu thô: muốn biết ai có nguy cơ phải JOIN 12 bảng          |
+------------------------------------------------------------------+
                              |  CHỈ ĐỌC (read-only + timeout)
                              v
              +-------------------------------+
              | TẦNG 2. ETL (Python)          |
              |   Extract   (SQL)             |
              |   Transform (pandas)          |  <- chấm điểm rủi ro theo luật
              |   Load      (COPY + UPSERT)   |
              +-------------------------------+
                              |
                              v
+------------------------------------------------------------------+
| TẦNG 3. KHO PHÂN TÍCH: lms_analytics (1,25 GB, 14 bảng)          |
|   fact_student_risk_summary ... 770.314 dòng (đã chấm điểm)      |
|   fact_course_progress_daily ..   3.538 dòng (đã gộp)            |
|   fact_server_traffic_hourly ..   1.450 dòng (đã đếm)            |
|   risk_rule_set, outbound_message, auto_prompt_rule,             |
|   message_template, intervention_log, app_user...               |
+------------------------------------------------------------------+
                              |
                              v
              +-------------------------------+
              | TẦNG 4. API (FastAPI)         |
              |   JWT, phân quyền, cache      |
              |   Excel, PDF, sao lưu         |
              +-------------------------------+
                              |  JSON qua HTTP
                              v
              +-------------------------------+
              | TẦNG 5. WEB (React)           |
              |   Chart.js, Ant Design        |
              +-------------------------------+
```

### 7.2 Vì sao phải tách kho phân tích riêng?

| Vấn đề khi truy vấn thẳng Moodle | Giải pháp của dự án |
|---|---|
| Phải JOIN 12 bảng, quét hàng trăm nghìn tới hàng triệu dòng log, mất **vài phút** | Tính trước, lưu sẵn vào bảng fact; mỗi câu SQL của dashboard **dưới 10 ms** |
| Chạy truy vấn nặng làm chậm Moodle mà sinh viên đang dùng thật | ETL kết nối **read-only** có timeout, chạy theo lịch |
| Moodle không có khái niệm "học kỳ", "mức rủi ro" | ETL tự suy ra và lưu vào bảng fact |

### 7.3 Vòng đời một request

Ví dụ: một giảng viên mở trang Cảnh báo của một môn mình phụ trách (mã môn 6 trong ví dụ).

```
Bước 1. TRÌNH DUYỆT gửi
   GET /api/v1/teacher/courses/6/risk-students?level=RED
   Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
        |
        v
Bước 2. BACKEND kiểm tra quyền
   - security.py giải mã JWT -> user_id=9, role=TEACHER
       token hết hạn hoặc tài khoản bị khóa -> trả 401
   - teacher.py: teacher_ids của môn 6 = {5, 9}, có chứa 9 không?
       không có -> trả 403
        |
        v
Bước 3. REPOSITORY chạy SQL trên bảng fact
   SELECT student_code, student_name, risk_score, risk_level, ...
   FROM analytics.fact_student_risk_summary
   WHERE course_id = 6
     AND snapshot_date = '2026-11-06'
     AND risk_level = 'RED'
     AND teacher_ids @> ARRAY[9]     -- phân quyền lần 2, ngay trong SQL
   ORDER BY risk_score DESC;
        |
        v
Bước 4. BACKEND đóng gói JSON  { "total": 30, "items": [...] }
        |
        v
Bước 5. REACT QUERY nhận, cache lại, tự làm mới sau 60 giây
        |
        v
Bước 6. CHART.JS vẽ biểu đồ tròn và bảng cảnh báo lên màn hình
```

### 7.4 Ba lớp bảo vệ độc lập

| Lớp | Ở đâu | Làm gì |
|---|---|---|
| **1. Giao diện** | [ProtectedRoute.jsx](frontend/src/routes/ProtectedRoute.jsx) | Ẩn/chặn trang không đúng vai trò |
| **2. API** | [security.py](backend/app/core/security.py) `require_role()` | Trả 401 nếu token sai/hết hạn/tài khoản bị khóa, 403 nếu sai vai trò |
| **3. Dữ liệu** | [repositories/teacher.py](backend/app/repositories/teacher.py) | Mọi câu SQL kèm `teacher_ids @> ARRAY[:teacher_id]` |

Ba lớp độc lập nhau. Người dùng có sửa JavaScript trong trình duyệt để vượt lớp 1 thì lớp 2 và lớp 3 vẫn chặn.

### 7.5 Luật chấm điểm rủi ro

Đây là nghiệp vụ cốt lõi, cài đặt ở [etl/transform/risk_rules.py](etl/transform/risk_rules.py), ngưỡng mặc định của trường
nằm ở [etl/config.py](etl/config.py):

| Tiêu chí | 0 điểm | 1 điểm | 2 điểm |
|---|---|---|---|
| **C1** Vắng học | dưới 15% | 15% đến dưới 30% | từ 30% |
| **C2** Không tương tác | hoạt động trong 7 ngày và không thấp | quá 7 ngày không hoạt động, hoặc số lần truy cập 14 ngày dưới 50% trung vị lớp | quá 14 ngày hoặc không có hoạt động nào |
| **C3** Thiếu bài tập | dưới 20% bài đã tới hạn | 20% đến dưới 60% | từ 60% |

Cách lấy số liệu trên dữ liệu thật:

- **C1**: theo buổi điểm danh nếu có, không thì theo điểm chuyên cần trong sổ điểm. Môn không có cả hai, hoặc môn lấy từ
  sổ điểm mà mới điểm danh dưới 3 ngày: tiêu chí không áp dụng (không tính vào điểm, các tiêu chí còn lại được chia lại
  trọng số).
- **C2**: "hoạt động cuối" là mốc muộn nhất giữa nhật ký truy cập, lần nộp bài và lần làm bài kiểm tra (nhật ký chỉ có từ
  13/09/2026 trong khi nhiều môn mở từ tháng 8).
- **C3**: gồm bài tập và bài kiểm tra có hạn; bài chỉ giao cho một nhóm thì chỉ tính cho sinh viên trong nhóm; mục đã tới hạn
  mà cả lớp không ai nộp (thường là tài liệu đăng bằng hoạt động Bài tập) không tính.

Xếp mức:

- **Nguy cơ cao (RED)**: C2 được 2 điểm, hoặc có từ 2 tiêu chí được 2 điểm, hoặc tổng điểm từ 4 (môn chỉ có 2 tiêu chí có
  dữ liệu: từ 3; 1 tiêu chí: từ 2).
- **Cần lưu ý (YELLOW)**: tổng điểm từ 1.
- **An toàn (GREEN)**: tổng điểm bằng 0.

Điểm rủi ro hiển thị = round(100 x (0,35 x C1 + 0,30 x C2 + 0,35 x C3) / 2). Giảng viên có thể đặt luật riêng cho môn (ngưỡng,
trọng số, luật bổ sung) trong giới hạn an toàn khai báo ở `etl/config.py`; mỗi dòng cảnh báo lưu `rule_set_id` của phiên bản
luật đã dùng để chấm.

Luật được kiểm thử với hơn 20 ca biên, yêu cầu đạt 100% ([tests/etl/test_risk_rules.py](tests/etl/test_risk_rules.py),
[tests/etl/test_rule_sets.py](tests/etl/test_rule_sets.py)).

### 7.6 Lịch chạy ETL tự động

| Job | Lịch | Việc |
|---|---|---|
| `traffic` | mỗi **5 phút** | Cập nhật lưu lượng, chụp mẫu người online |
| `course_progress` | phút 05 **mỗi giờ** | Cập nhật tiến độ môn trong ngày |
| `student_risk` | 7h15 đến 21h15, **2 giờ một lần** | Chấm lại điểm rủi ro, ghi đè snapshot hôm nay, sau đó chạy các quy tắc nhắc tự động |
| `nightly` | **01:00** hằng đêm | Chốt số liệu ngày hôm qua tại 23:59:59 |
| `maintenance` | **Chủ nhật 03:00** | Tỉa snapshot cũ hơn 180 ngày, `VACUUM ANALYZE` |
| `message_dispatch` | **mỗi phút** | Gửi các tin trong hàng đợi, thử lại tin lỗi tạm thời sau 1, 5, 15 phút |

Mỗi job dùng `pg_try_advisory_lock` để không chạy chồng lên nhau, và ghi kết quả vào bảng `etl_run_log` (xem trên web ở
trang Hệ thống > Nhật ký ETL).

---

## 8. Cách xem cơ sở dữ liệu

### 8.1 Hai cơ sở dữ liệu cần phân biệt

| | `moodle_src_real` | `lms_analytics_real` |
|---|---|---|
| Vai trò | **Nguồn**, bản sao dữ liệu Moodle thật (Khoa CNTT) | **Đích**, kho phân tích |
| Schema | `public` | `analytics` |
| Số bảng | 37 (`mdl_*`) + 3 bảng nhật ký nạp (`stg`) | 14 |
| Dung lượng | 0,3 GB | 0,3 GB |
| Ai ghi vào | chỉ `ingest/` | `etl/`, `backend/` |
| Ai đọc | `etl/` (chỉ đọc) | `backend/` |

### 8.2 Xem bằng psql (dòng lệnh)

`psql.exe` thường **chưa có trong PATH** sau khi cài PostgreSQL trên Windows:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d lms_analytics
```

Hoặc thêm vào PATH một lần cho tiện:

```powershell
[Environment]::SetEnvironmentVariable("Path", $env:Path + ";C:\Program Files\PostgreSQL\18\bin", "User")
```

Lệnh cơ bản trong psql:

| Lệnh | Tác dụng |
|---|---|
| `\l` | Liệt kê tất cả CSDL |
| `\dt analytics.*` | Liệt kê bảng trong schema `analytics` |
| `\d analytics.fact_student_risk_summary` | Xem cấu trúc, khóa, index của bảng |
| `\x` | Bật hiển thị dọc (dễ đọc khi bảng nhiều cột) |
| `\q` | Thoát |

### 8.3 Xem bằng pgAdmin 4 (giao diện đồ họa)

pgAdmin đi kèm bộ cài PostgreSQL. Mở **Start > PostgreSQL 18 > pgAdmin 4**.

```
Servers
  PostgreSQL 18                    (nhập mật khẩu user postgres)
    Databases
      lms_analytics
        Schemas
          analytics                (chú ý: KHÔNG phải "public")
            Tables (14)
      moodle_src
        Schemas
          public
            Tables (30)
```

- Xem dữ liệu: chuột phải bảng, chọn **View/Edit Data**, rồi **First 100 Rows**.
- Gõ SQL: menu **Tools**, chọn **Query Tool**.

> Nếu báo `password authentication failed`: kiểm tra xem có vô tình gõ cả dấu nháy `'` không. Trong file `.env`, dấu nháy
> chỉ là cú pháp bao chuỗi, **không thuộc mật khẩu**.

### 8.4 Xem sơ đồ quan hệ (ERD)

**Với `lms_analytics`**, pgAdmin vẽ được ngay: chuột phải database, chọn **ERD For Database**, **Auto-layout**,
**Download image**. Schema này có 17 khóa ngoại thật, các quan hệ chính:

```
etl_run_log (run_id)    <- fact_student_risk_summary, fact_course_progress_daily,
                           fact_server_traffic_hourly, etl_online_snapshot
risk_rule_set           <- fact_student_risk_summary, fact_course_progress_daily
app_user (user_id)      <- intervention_log, outbound_message, message_template,
                           auto_prompt_rule, risk_rule_set, channel_check
message_template        <- outbound_message, auto_prompt_rule
auto_prompt_rule        <- outbound_message
intervention_log        <-> outbound_message (liên kết hai chiều)
```

Sơ đồ ERD đã vẽ sẵn của cả hai CSDL nằm trong [docs/diagrams/](docs/diagrams/).

**Với `moodle_src`** cần thêm một bước. CSDL này có **0 khóa ngoại**, vì Moodle thật cũng không dùng khóa ngoại ở tầng CSDL
(nó kiểm soát quan hệ ở tầng code PHP để chạy được trên nhiều hệ CSDL). Công cụ ERD vì thế sẽ vẽ ra 30 hộp rời rạc.

Cách khắc phục: dùng **DBeaver** (tải ở dbeaver.io) và khai báo *virtual foreign key*, chỉ lưu trong metadata của DBeaver,
không đụng gì tới CSDL:

1. Mở bảng, chọn tab **Foreign Keys**, chuột phải, chọn **Create New Virtual Foreign Key**.
2. Khai các quan hệ chính:

| Bảng | Cột | Bảng đích |
|---|---|---|
| `mdl_course` | `category` | `mdl_course_categories.id` |
| `mdl_enrol` | `courseid` | `mdl_course.id` |
| `mdl_user_enrolments` | `enrolid` / `userid` | `mdl_enrol.id` / `mdl_user.id` |
| `mdl_assign` | `course` | `mdl_course.id` |
| `mdl_assign_submission` | `assignment` / `userid` | `mdl_assign.id` / `mdl_user.id` |
| `mdl_attendance` | `course` | `mdl_course.id` |
| `mdl_attendance_sessions` | `attendanceid` | `mdl_attendance.id` |
| `mdl_attendance_log` | `sessionid` / `studentid` | `mdl_attendance_sessions.id` / `mdl_user.id` |
| `mdl_course_modules` | `course` / `module` / `section` | `mdl_course.id` / `mdl_modules.id` / `mdl_course_sections.id` |
| `mdl_logstore_standard_log` | `userid` / `courseid` | `mdl_user.id` / `mdl_course.id` |
| `mdl_messages` | `useridfrom` / `conversationid` | `mdl_user.id` / `mdl_message_conversations.id` |

3. Nhấp đôi **Tables**, chọn tab **ER Diagram**, sơ đồ hiện đầy đủ.

> **Không công cụ nào vẽ được quan hệ giữa bảng Moodle và bảng fact**, vì chúng nằm ở hai database khác nhau; PostgreSQL
> không cho tạo khóa ngoại xuyên database. Cầu nối duy nhất là mã ETL trong [etl/extract/sql/](etl/extract/sql/).

### 8.5 Vài câu SQL hữu ích

```sql
-- Dung lượng và số dòng từng bảng
SELECT relname AS bang, n_live_tup AS so_dong,
       pg_size_pretty(pg_total_relation_size(relid)) AS dung_luong
FROM pg_stat_user_tables WHERE schemaname = 'analytics'
ORDER BY n_live_tup DESC;

-- Phân bố mức rủi ro ngày mới nhất
SELECT risk_level, COUNT(*) FROM analytics.fact_student_risk_summary
WHERE snapshot_date = (SELECT MAX(snapshot_date) FROM analytics.fact_student_risk_summary)
GROUP BY risk_level;

-- Top 10 sinh viên nguy cơ cao nhất của một môn
SELECT student_code, student_name, risk_score, absence_rate,
       missing_assignments_count, risk_reasons
FROM analytics.fact_student_risk_summary
WHERE course_id = 6 AND snapshot_date = '2026-11-06' AND risk_level = 'RED'
ORDER BY risk_score DESC LIMIT 10;

-- Các phiên bản luật cảnh báo đang có hiệu lực
SELECT rule_set_id, scope, course_id, version_no, label, preset, created_at
FROM analytics.risk_rule_set WHERE is_active;

-- Hàng đợi tin nhắn gần đây
SELECT message_id, channel, status, created_at
FROM analytics.outbound_message ORDER BY message_id DESC LIMIT 10;

-- Lịch sử chạy ETL gần đây
SELECT run_id, job_name, status, started_at, finished_at
FROM analytics.etl_run_log ORDER BY run_id DESC LIMIT 10;
```

### 8.6 Kiểm tra trạng thái migration

Không cần mở CSDL vẫn xem được cấu trúc đã dựng tới đâu:

```powershell
python -m database.migrate status --target analytics
python -m database.migrate status --target moodle
```

### 8.7 Grain của 3 bảng fact

| Bảng | PRIMARY KEY | Một dòng là gì |
|---|---|---|
| `fact_student_risk_summary` | `(course_id, user_id, snapshot_date)` | 1 sinh viên, trong 1 môn, tại 1 ngày chụp |
| `fact_course_progress_daily` | `(course_id, stat_date)` | 1 môn học, trong 1 ngày |
| `fact_server_traffic_hourly` | `(stat_hour)` | 1 giờ đồng hồ |

---

## 9. Cấu trúc dự án

```
Do_an_chuyen_nganh/
  common/       Tiện ích dùng chung: thời gian AS_OF, danh mục chỉ số, kênh gửi tin
  database/     Tầng 1: migration CSDL
  ingest/       Nạp CSV Moodle thật vào CSDL nguồn
  etl/          Tầng 2: Extract, Transform, Load
  backend/      Tầng 4: REST API
  frontend/     Tầng 5: giao diện web
  tools/        Máy chủ Moodle 3.9 mô phỏng (kênh tin nhắn)
  tests/        Kiểm thử pytest
  perf/         Đo hiệu năng
  scripts/      Lệnh tắt Windows
  docker/       Dockerfile, nginx, bootstrap
  docs/         Tài liệu, báo cáo, sơ đồ, ảnh màn hình
  SPEC/         Đề bài, kế hoạch và báo cáo tiến độ
```

### 9.1 Thư mục gốc

| File | Tác dụng |
|---|---|
| `.env.example` | Mẫu cấu hình có chú thích, sao chép thành `.env` rồi điền |
| `.gitignore` | Loại `.env`, `node_modules`, `dist`, `__pycache__`, bản sao lưu, email demo khỏi Git |
| `.dockerignore` | Loại các thư mục không cần khỏi build context Docker |
| `README.md` | Chính là file bạn đang đọc |
| `requirements.txt` | Thư viện Python, chia nhóm theo từng bước của dự án |
| `docker-compose.yml` | Định nghĩa 6 dịch vụ Docker |
| `Makefile` | Lệnh tắt cho Linux/macOS |
| `pytest.ini` | Cấu hình pytest |

### 9.2 `common/`: tiện ích dùng chung

| File | Tác dụng |
|---|---|
| `settings.py` | **Quản lý thời gian toàn hệ thống.** Định nghĩa `AS_OF` thay cho `now()`, nhờ đó mock data, ETL, API và giao diện đều nhìn cùng một mốc thời gian |
| `metrics_catalog.py` | Danh mục chỉ số: ý nghĩa, công thức, bảng Moodle nguồn, job ETL; nguồn của ngăn "Nguồn & cách tính" |
| `messaging/config.py` | Đọc cấu hình kênh gửi tin, xác định chế độ hiệu lực và chốt chặn gửi thật |
| `messaging/email.py` | Gửi email qua SMTP hoặc ghi file `.eml` |
| `messaging/moodle.py` | Gửi tin nhắn qua Moodle Web Service |
| `messaging/outbox.py` | Hàng đợi tin: chống trùng, thử lại, ghi mã xác nhận |
| `messaging/templates.py` | Mẫu tin nhắn và điền biến từ số liệu cảnh báo |
| `messaging/compose.py` | Dựng bản xem trước cho từng sinh viên |
| `messaging/auto_prompt.py` | Tính danh sách nhận theo quy tắc nhắc tự động |

### 9.3 `database/`: tầng cơ sở dữ liệu

| File | Tác dụng |
|---|---|
| `config.py` | Đọc `.env`, trả về cấu hình kết nối. Thiếu biến nào báo lỗi rõ tên biến đó. Dùng chung bởi ETL và Backend |
| `migrate.py` | Trình chạy migration tự viết: quét `V***__*.sql`, áp dụng tăng dần, ghi checksum vào `schema_migrations` |

**`migrations/analytics/`: dựng kho phân tích**

| File | Tác dụng |
|---|---|
| `V001__schema_domains_support_tables.sql` | Tạo schema `analytics`, bảng `app_user`, `etl_run_log`, `etl_watermark` |
| `V002__fact_student_risk_summary.sql` | **BẢNG FACT 1**: cảnh báo sinh viên |
| `V003__fact_course_progress_daily.sql` | **BẢNG FACT 2**: tiến độ môn theo ngày |
| `V004__fact_server_traffic_hourly.sql` | **BẢNG FACT 3**: lưu lượng theo giờ |
| `V005__intervention_log_and_views.sql` | Bảng nhật ký can thiệp và view `v_student_risk_latest` |
| `V006__online_snapshot_attendance_status_rule.sql` | Bảng mẫu người online 5 phút, ràng buộc trạng thái điểm danh |
| `V007__nullable_rates_without_data.sql` | Mẫu số bằng 0 thì lưu `NULL` ("chưa có dữ liệu") thay vì `0` |
| `V008__app_user_password_login_audit.sql` | Thời điểm đổi mật khẩu, đăng nhập gần nhất, trạng thái khóa tài khoản |
| `V009__academic_term_risk_rule_set.sql` | Bảng học kỳ `academic_term` và bảng phiên bản luật cảnh báo `risk_rule_set` |
| `V010__intervention_center.sql` | Trung tâm can thiệp: `outbound_message`, `message_template`, `auto_prompt_rule` |
| `V011__channel_check.sql` | Lưu kết quả kiểm tra kênh gửi tin |
| `V012__deferrable_outbound_intervention_fk.sql` | Khóa ngoại hai chiều giữa tin nhắn và nhật ký can thiệp |
| `V013__course_start_date.sql` | Ngày bắt đầu môn, dùng để tính tuần học |
| `V014__risk_course_snapshot_cover_index.sql` | Index phủ cho truy vấn xu hướng rủi ro |

**`migrations/moodle/`: dựng CSDL nguồn**

| File | Tác dụng |
|---|---|
| `V001__core_course_user_enrol.sql` | Bảng lõi: danh mục, khóa học, người dùng, ghi danh, vai trò, nhóm |
| `V002__logstore_sessions_lastaccess.sql` | Nhật ký sự kiện, phiên đăng nhập, lần truy cập gần nhất |
| `V003__course_modules_assign_completion.sql` | Cấu trúc nội dung môn, bài tập, theo dõi hoàn thành |
| `V004__mod_attendance.sql` | Plugin điểm danh `mod_attendance` |
| `V005__messaging_user_preferences.sql` | Bảng tin nhắn Moodle (`mdl_messages`, hội thoại) và tùy chọn nhận tin |

> Cấu trúc các bảng này sao chép nguyên văn từ **Moodle 3.9 thật**. Khi có Moodle thật, chỉ cần đổi thông tin kết nối trong
> `.env` là ETL chạy được, không phải sửa mã.

### 9.4 `ingest/`: nạp dữ liệu Moodle thật

| File | Tác dụng |
|---|---|
| `moodle311.py` | Thứ tự cột của từng bảng Moodle 3.11 (file CSV của trường không có dòng tiêu đề) |
| `manifest.py` | Khai báo đợt dữ liệu: file nào nạp vào bảng nào, phạm vi môn CNTT, cột nhạy cảm không nạp, kiểm tra bản ghi mồ côi |
| `loader.py` | Nạp CSV vào vùng đệm `stg` (mọi cột kiểu chữ, ghi mã băm file), rồi chuyển sang `mdl_*` theo phạm vi |
| `run.py` | Lệnh `python -m ingest.run --data-dir <thư mục> --batch <tên đợt>`; từ chối ghi vào CSDL `moodle_src` |

### 9.5 `etl/`: tầng ETL

**File gốc**

| File | Tác dụng |
|---|---|
| `config.py` | Mọi ngưỡng nghiệp vụ tập trung ở đây: timezone, quy tắc học kỳ, ngưỡng rủi ro, trọng số, giới hạn an toàn của luật riêng, lịch job |
| `rules.py` | Đọc phiên bản luật cảnh báo đang hiệu lực (mặc định của trường hoặc riêng của môn), tự phát hành phiên bản mới khi ngưỡng trong `config.py` đổi |
| `db.py` | Hai engine SQLAlchemy. Engine Moodle **chỉ đọc** (read-only + `statement_timeout`) nên ETL không thể làm hỏng Moodle |
| `sqlfile.py` | Nạp file SQL tĩnh; cú pháp `{{ten}}` chèn đoạn SQL dùng chung từ `_ten.sql` |
| `scheduler.py` | Lập lịch bằng APScheduler, chạy như tiến trình nền |

**`extract/`: bước E**

| File | Tác dụng |
|---|---|
| `course_data.py` | Trích bộ dữ liệu các môn đang diễn ra, chạy trong một transaction REPEATABLE READ |
| `sql/_student_enrol.sql` | CTE dùng chung: SV ghi danh hợp lệ, viết dạng semi-join `EXISTS` để tránh timeout |
| `sql/courses.sql` | Môn đang diễn ra, tên khoa, bộ môn, danh sách giảng viên, ngày bắt đầu |
| `sql/enrolments.sql` | SV ghi danh, MSSV, họ tên, email |
| `sql/attendance.sql` | **Tiêu chí 1, điểm danh.** Không có bản ghi thì coi như vắng; tách theo từng hoạt động điểm danh |
| `sql/interaction.sql` | **Tiêu chí 2, tương tác.** Lần truy cập cuối lấy từ logstore để đúng theo `AS_OF` |
| `sql/assignments.sql` | **Tiêu chí 3, bài tập.** Xử lý cả bài nộp nhóm |
| `sql/completion.sql` | Hoàn thành hoạt động theo chương, chỉ tính hoạt động bắt buộc đã đến hạn |
| `sql/weekly_activity.sql` | Hoạt động theo tuần học, cho biểu đồ đường 15 tuần |
| `sql/submissions_day.sql` | Số bài nộp trong ngày theo môn |
| `sql/traffic_hourly.sql` | Lưu lượng theo giờ, tính lại toàn bộ để `COUNT(DISTINCT)` luôn đúng |
| `sql/online_sessions.sql` | Người online tại `AS_OF` từ `mdl_sessions` |
| `sql/online_logstore.sql` | Suy ra người online từ log theo khung 5 phút |
| `sql/max_log_id.sql` | `id` lớn nhất của logstore, dùng khóa chính nên rất nhanh |
| `sql/new_log_range.sql` | Khoảng thời gian của log mới trong khoảng watermark |

**`transform/`: bước T** (thuần Python/pandas, không truy cập CSDL nên dễ test)

| File | Tác dụng |
|---|---|
| `risk_rules.py` | **Luật chấm điểm rủi ro**, nghiệp vụ cốt lõi của đề tài, gồm cả luật bổ sung của môn |
| `student_risk.py` | Gộp chỉ số từng cặp (môn, SV), gọi `risk_rules`, sinh dòng fact |
| `course_progress.py` | Gộp số liệu cả lớp thành dòng fact |
| `traffic.py` | Gộp lưu lượng theo giờ, bổ sung 0 cho giờ không có sự kiện |
| `semester.py` | Suy ra năm học / học kỳ từ `startdate` của môn |

**`load/`: bước L**

| File | Tác dụng |
|---|---|
| `upsert.py` | Nạp hàng loạt: `CREATE TEMP TABLE`, `COPY`, `INSERT ... ON CONFLICT DO UPDATE` |
| `sql/delete_stale_risk.sql` | Xóa SV không còn trong lần tính mới |
| `sql/mark_peak_hours.sql` | Đánh dấu giờ cao điểm khi requests vượt P90 của 28 ngày |
| `sql/merge_online_snapshot.sql` | Gộp mẫu online; mẫu chụp thật luôn ghi đè mẫu suy ra |
| `sql/aggregate_online.sql` | Tính lại peak/avg người online |
| `sql/risk_level_counts.sql` | Đếm phân bố ba mức rủi ro mỗi môn |
| `sql/risk_rule_of_day.sql` | Chọn phiên bản luật hiệu lực của từng môn tại một ngày |
| `sql/prune_risk_snapshots.sql` | Snapshot cũ hơn 180 ngày chỉ giữ bản cuối mỗi tuần |

**`jobs/`: các job định kỳ**

| File | Tác dụng |
|---|---|
| `runner.py` | Khung chạy chung: khóa chống chạy trùng, ghi log RUNNING, chạy E/T/L, ghi SUCCESS/FAILED |
| `job_traffic.py` | Job mỗi 5 phút |
| `job_course_progress.py` | Job mỗi giờ |
| `job_student_risk.py` | Job 2 giờ một lần (7h-21h) |
| `job_messaging.py` | Gửi hàng đợi tin nhắn mỗi phút và chạy quy tắc nhắc tự động |
| `nightly.py` | Job 01:00, chốt số liệu ngày hôm qua |
| `maintenance.py` | Job Chủ nhật 03:00, dọn dẹp, tối ưu |
| `backfill.py` | Chạy thủ công, nạp lịch sử lần đầu |

### 9.6 `backend/`: tầng API

**Gốc và hạ tầng**

| File | Tác dụng |
|---|---|
| `app/main.py` | Điểm khởi động: tạo FastAPI app, gắn CORS, security header, đăng ký 10 router với tiền tố `/api/v1` |
| `app/cli.py` | Quản lý tài khoản: `sync-users`, `set-password`, `list-users`; sao lưu: `backup`, `list-backups`, `restore`; kiểm tra kênh: `messaging-check` |
| `app/core/config.py` | Đọc biến `BACKEND_*` từ `.env` và `AS_OF` |
| `app/core/db.py` | Connection pool (`pool_size=10`), dependency `get_conn` |
| `app/core/security.py` | Băm bcrypt, ký/kiểm JWT HS256 (hạn 8 giờ), `require_role`, giới hạn đăng nhập sai, chặn tài khoản bị khóa |
| `app/core/cache.py` | Cache TTL 60 giây cho endpoint KPI |

**`routers/`: nhận HTTP request**

| File | Tác dụng |
|---|---|
| `auth.py` | `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password` |
| `common.py` | `/filters`, `/etl/status`, `/health` |
| `meta.py` | Danh mục chỉ số, luật đang áp dụng, độ mới số liệu, chế độ kênh gửi tin (cho ngăn "Nguồn & cách tính") |
| `admin.py` | Tổng quan, so sánh khoa/môn, xu hướng, drill-down Khoa > Môn > SV, lưu lượng. **Chỉ vai trò ADMIN** |
| `reports.py` | Xem trước dữ liệu và xuất Excel/PDF |
| `system.py` | Quản lý người dùng (khóa, đặt lại mật khẩu), nhật ký ETL, danh mục môn, sao lưu/tải về/phục hồi/xóa. **Chỉ ADMIN** |
| `channels.py` | Trang Kênh gửi tin: cấu hình, kiểm tra Moodle, gửi email thử. **Chỉ ADMIN** |
| `teacher.py` | Cảnh báo, cửa sổ chi tiết, can thiệp, tiến độ. Kiểm tra GV thuộc `teacher_ids` của môn |
| `rules.py` | Đọc, xem trước tác động, lưu, khôi phục luật cảnh báo của môn |
| `interventions.py` | Danh sách cần liên hệ, mẫu tin, soạn/xem trước/gửi tin, duyệt/hủy/gửi lại, quy tắc nhắc tự động |
| `deps.py` | Dependency dùng chung: vai trò, học kỳ, thời điểm tham chiếu |
| `_export.py` | Tạo HTTP response tải file |

**`repositories/`: truy vấn CSDL (SQL thuần)**

| File | Tác dụng |
|---|---|
| `admin.py` | Cây Khoa > Môn > SV, thẻ KPI, so sánh khoa/môn |
| `teacher.py` | Cảnh báo và tiến độ, luôn kèm điều kiện phân quyền |
| `trends.py` | Xu hướng ba mức rủi ro theo tuần/ngày, mốc đổi luật |
| `rules.py` | Phiên bản luật cảnh báo, tính tác động trước khi lưu |
| `interventions.py` | Nhật ký can thiệp, hàng đợi tin, mẫu tin, quy tắc nhắc |
| `system.py` | Người dùng, nhật ký ETL, danh mục môn |
| `traffic.py` | Lưu lượng và người online |
| `reports.py` | Định nghĩa các loại báo cáo |
| `common.py` | Thời điểm cập nhật, bộ lọc, trạng thái ETL |
| `users.py` | Đọc/ghi bảng `app_user` |
| `_sql.py` | Chống SQL injection: chỉ ghép đoạn SQL **tĩnh** từ danh sách cho phép; mọi giá trị người dùng đi qua tham số bind |

**`schemas/`: kiểu dữ liệu Pydantic** (tự sinh tài liệu Swagger)

| File | Tác dụng |
|---|---|
| `auth.py` | `LoginIn`, `TokenOut`, `UserOut`, đổi mật khẩu |
| `admin.py` / `teacher.py` / `reports.py` / `system.py` | Schema các endpoint tương ứng |
| `common.py` | Phân trang, dấu thời gian, bộ lọc |

**`services/`: nghiệp vụ không gắn với một endpoint**

| File | Tác dụng |
|---|---|
| `export_excel.py` | Xuất Excel bằng openpyxl chế độ write-only, ít bộ nhớ |
| `export_pdf.py` | Xuất PDF bằng ReportLab, A4 ngang, lặp tiêu đề mỗi trang |
| `formatting.py` | Định dạng số/ngày kiểu vi-VN |
| `backup.py` | Tạo, liệt kê, phục hồi bản sao lưu CSDL phân tích (file zip) |

### 9.7 `frontend/`: tầng giao diện

**Gốc**

| File | Tác dụng |
|---|---|
| `package.json` | Khai báo thư viện và script `dev` / `build` / `test` / `e2e` / `smoke` |
| `vite.config.js` | Cấu hình Vite và **proxy `/api` sang `http://127.0.0.1:8000`** |
| `index.html` | HTML gốc, chứa `<div id="root">` |
| `playwright.config.js` | Cấu hình E2E chạy trên Chrome đã cài sẵn |

**`src/`: mã nguồn**

| File | Tác dụng |
|---|---|
| `main.jsx` | Điểm khởi động React, gắn theme đạt tương phản WCAG AA |
| `App.jsx` | Định tuyến theo vai trò, tải trang theo nhu cầu (lazy) |
| `styles.css` | CSS toàn cục |
| `api/client.js` | axios, gắn JWT. **401 ở bất kỳ request nào thì tự đăng xuất** |
| `api/hooks.js` | React Query hook cho từng endpoint, tự làm mới 60 giây |
| `auth/AuthContext.jsx` | Đăng nhập/đăng xuất, tự hết phiên theo hạn token, trang chủ theo vai trò |
| `routes/ProtectedRoute.jsx` | Chặn trang theo vai trò ở phía giao diện |
| `theme/tokens.js` | Màu ba mức rủi ro và màu chuỗi dữ liệu |
| `utils/format.js` | Định dạng vi-VN; tỷ lệ `null` hiện "Chưa có dữ liệu", khác hẳn 0% |
| `utils/useTerm.js` | Giữ năm học / học kỳ trên URL |
| `utils/useStudentParam.js` | Giữ sinh viên đang mở trên URL (`?student=`) |
| `utils/conclusions.js` | Sinh dòng kết luận dưới tiêu đề mỗi khối theo mẫu câu cố định (có kiểm thử vitest) |

**`src/charts/`: biểu đồ**

| File | Tác dụng |
|---|---|
| `setup.js` | Đăng ký Chart.js một lần và thiết lập mặc định (lưới mảnh, chữ màu mực, đường 2px) |
| `ComparisonCharts.jsx` | So sánh giữa các bộ môn / các môn: quy mô (lượt ghi danh), % hoạt động 14 ngày, nộp bài, phân bố mức rủi ro |
| `RiskStackBar.jsx` | Thanh ngang chia 3 màu, số và % trên từng đoạn, nhấn đoạn để lọc (thay biểu đồ tròn – B1) |
| `RiskTrendChart.jsx` | Đường % Nguy cơ cao theo tuần / ngày (% Cần lưu ý nét mờ), nhãn đỉnh, vạch mốc đổi luật |
| `TrafficSmallMultiples.jsx` | Hai biểu đồ nhỏ chung trục thời gian: lượt hoạt động / giờ và người online / giờ (thay biểu đồ 2 trục – B3) |
| `trafficTable.jsx` | Chú thích giờ cao điểm và cột bảng số liệu lưu lượng |
| `TrafficHeatmap.jsx` | Heatmap giờ x thứ, thang tuần tự một màu |
| `StudentCharts.jsx` | Biểu đồ trong cửa sổ chi tiết: hoạt động theo tuần của em và trung bình lớp |
| `AssignmentTimeline.jsx` | Dòng thời gian bài tập của một em: ◆ hạn nộp · ● lúc nộp, nhãn nguồn hạn (M5) |
| `QuadrantChart.jsx` | Biểu đồ 4 ô: lượt truy cập 14 ngày × % bài đã nộp, đường chia theo ngưỡng luật (M3) |
| `classViews.js`, `riskSegments.js`, `trafficStats.js` | Hàm thuần tính dữ liệu cho biểu đồ (có kiểm thử vitest) |

**`src/components/`, `layouts/`, `pages/`**

| File | Tác dụng |
|---|---|
| `components/AppHeader.jsx` | Thanh tiêu đề chung, menu tên người dùng |
| `components/TermFilterBar.jsx` | Bộ lọc Năm học / Học kỳ / Khoa |
| `components/LevelBreadcrumb.jsx` | Thanh cấp xem Khoa > Bộ môn > Môn học > Sinh viên |
| `components/RiskOverviewPanel.jsx` | Khối "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?": thanh 3 màu và xu hướng |
| `components/ClassRiskBlocks.jsx` | Khối "Lớp có bao nhiêu em cần giúp?" và "Các em bị cảnh báo vì lý do gì?" (tổ hợp lý do) |
| `components/RiskStudentTable.jsx` | Bảng "Em nào cần liên hệ trước?" (≤ 7 cột, dòng "Xếp theo") |
| `components/ClassMatrixBlocks.jsx`, `MatrixView.jsx` | Bảng em × bài (M2) và em × tuần (M1), rút gọn mặc định, danh sách trên điện thoại |
| `components/ContentAccessBlock.jsx` | Khối "Nội dung nào sinh viên bỏ qua?": theo chương / theo tài nguyên (M4) |
| `components/ThresholdBars.jsx` | Thanh từng tiêu chí trên nền 3 vùng ngưỡng (B7) |
| `components/CoverageBadge.jsx` | Huy hiệu "Đánh giá 3/3 · 2/3 · 1/3 tiêu chí" (H9) |
| `components/DataScopeLine.jsx`, `SortLine.jsx` | Dòng phạm vi dữ liệu, dòng "Xếp theo" |
| `components/CourseTables.jsx` | Bảng môn học của bộ môn, bảng sinh viên của môn |
| `components/ScoreBreakdown.jsx` | Bảng điểm rủi ro từng tiêu chí (chế độ "Bảng" của khối ngưỡng) |
| `components/MetricInfo.jsx` | Ngăn "Nguồn & cách tính" |
| `components/MessageComposer.jsx` | Trình soạn tin, xem trước từng sinh viên |
| `components/StudentDetailModal.jsx` | Cửa sổ chi tiết SV và 4 nút can thiệp |
| `components/common.jsx` | `RiskBadge`, `KpiCard`, `ChartCard` (có nút "Biểu đồ \| Bảng") |
| `layouts/AdminLayout.jsx` | Khung trang quản trị, menu Hệ thống |
| `layouts/TeacherLayout.jsx` | Khung trang giảng viên, có ô chọn môn |
| `pages/LoginPage.jsx` | Trang đăng nhập |
| `pages/AccountPage.jsx` | Thông tin tài khoản, đổi mật khẩu |
| `pages/HelpPage.jsx` | Trợ giúp theo vai trò |
| `pages/admin/AdminOverview.jsx` | Tổng quan cấp Khoa |
| `pages/admin/AdminFaculty.jsx` | Trang Bộ môn |
| `pages/admin/AdminCourse.jsx` | Trang Môn học |
| `pages/admin/AdminTraffic.jsx` | Lưu lượng |
| `pages/admin/AdminReports.jsx` | Báo cáo |
| `pages/admin/AdminCatalog.jsx` | Danh mục môn học và giảng viên |
| `pages/admin/AdminUsers.jsx` | Quản lý người dùng |
| `pages/admin/AdminEtlLog.jsx` | Nhật ký ETL |
| `pages/admin/AdminBackups.jsx` | Sao lưu và phục hồi |
| `pages/admin/AdminChannels.jsx` | Kênh gửi tin |
| `pages/teacher/TeacherHome.jsx` | Tự mở môn đầu tiên |
| `pages/teacher/TeacherRisk.jsx` | Cảnh báo |
| `pages/teacher/TeacherProgress.jsx` | Tiến độ lớp |
| `pages/teacher/TeacherRules.jsx` | Thiết lập cảnh báo |
| `pages/teacher/TeacherInterventions.jsx` | Can thiệp |

**`e2e/`: kiểm thử giao diện thật**

| File | Tác dụng |
|---|---|
| `tests/helpers.js` | Đăng nhập qua API để lấy token nhanh |
| `tests/authz.spec.js` | Phân quyền: 403 khi xem môn người khác, 401 khi token hết hạn |
| `tests/a11y.spec.js` | Khả năng tiếp cận WCAG 2.1 A/AA bằng axe-core |
| `tests/responsive.spec.js` | Kiểm 4 độ rộng 1920 / 1366 / 768 / 390 px |
| `smoke.mjs` | Kiểm tra nhanh toàn bộ màn hình (`npm run smoke`) |
| `global-teardown.js` | Xóa dữ liệu do E2E tạo |

### 9.8 `tools/`: máy chủ Moodle mô phỏng

| File | Tác dụng |
|---|---|
| `moodle_ws_stub/app.py` | Mô phỏng Moodle 3.9 REST (`core_message_send_instant_messages`, `core_webservice_get_site_info`), ghi tin vào `mdl_messages` của `moodle_src`, trang `/stub/inbox` xem hộp tin sinh viên |

### 9.9 `tests/`: kiểm thử pytest

| File | Tác dụng |
|---|---|
| `backend/conftest.py` | Fixture: tài khoản test, client HTTP, kết nối CSDL |
| `backend/test_auth_api.py` | Xác thực, 401/403, giới hạn đăng nhập sai |
| `backend/test_admin_api.py` | API quản trị, đối chiếu với truy vấn trực tiếp bảng fact |
| `backend/test_teacher_api.py` | API giảng viên: phân quyền theo môn, cửa sổ chi tiết, can thiệp |
| `backend/test_reports_api.py` | Xem trước và xuất Excel/PDF |
| `backend/test_system_api.py` | Quản lý người dùng, nhật ký ETL, sao lưu qua API |
| `backend/test_backup_service.py` | Sao lưu và phục hồi |
| `backend/test_v12_api.py` | API v1.2: so sánh, xu hướng, luật theo môn, can thiệp, kênh gửi tin |
| `backend/test_security_api.py` | CORS, chống SQL injection, bcrypt, security header |
| `backend/test_security_unit.py` | Unit test không cần CSDL |
| `etl/test_risk_rules.py` | Luật rủi ro, hơn 20 ca biên, yêu cầu đạt 100% |
| `etl/test_rule_sets.py` | Phiên bản luật, luật riêng của môn, luật bổ sung |
| `etl/test_semester.py` | Quy tắc suy ra năm học / học kỳ |
| `etl/test_transforms.py` | Transform trên bộ dữ liệu nhỏ dựng tay |
| `messaging/test_delivery.py` | Gửi email qua SMTP cục bộ và tin nhắn Moodle qua HTTP |
| `messaging/test_outbox_queue.py` | Hàng đợi: chống trùng, thử lại, lỗi vĩnh viễn |
| `messaging/test_templates_and_guard.py` | Mẫu tin, điền biến, chốt chặn gửi thật |
| `database/test_analytics_schema.py` | Schema thật; mỗi test chạy trong transaction rồi rollback |
| `database/test_migrate_runner.py` | Unit test cho `migrate.py` |

### 9.10 `perf/`, `scripts/`, `docker/`, `docs/`, `SPEC/`

| File | Tác dụng |
|---|---|
| `perf/explain_queries.py` | `EXPLAIN (ANALYZE, BUFFERS)` các truy vấn chính |
| `perf/locustfile.py` | Test tải: 50 người dùng đồng thời |
| `perf/export_bench.py` | Đo xuất Excel 10.000 dòng, PDF 500 dòng |
| `perf/results/` | Kết quả đã đo, dùng làm minh chứng trong báo cáo |
| `scripts/lms.ps1` | Lệnh tắt Windows cho mọi thao tác |
| `scripts/e2e_cleanup.py` | Dọn dữ liệu do E2E tạo |
| `docker/python.Dockerfile` | Image Python dùng chung cho `init`, `etl`, `backend`, `moodle-stub` |
| `docker/frontend.Dockerfile` | Image build React |
| `docker/bootstrap.sh` | Script chạy một lần trong container `init` |
| `docker/nginx.conf` | Nginx phục vụ bản build và proxy `/api` |
| `docs/TAI_LIEU_HE_THONG.md` | **Tài liệu tổng hợp nộp kèm đồ án** |
| `docs/KET_QUA_KIEM_THU.md` | Kết quả kiểm thử và đo hiệu năng |
| `docs/bao_cao/` | Báo cáo phân tích thiết kế phần mềm (Word, PDF) và nội dung nguồn |
| `docs/diagrams/` | Sơ đồ use case, lớp, tuần tự, trạng thái, ERD (nguồn PlantUML và ảnh) |
| `docs/gop_y_giao_dien/` | Tổng hợp góp ý giao diện và kế hoạch v1.2, bản phác thảo |
| `docs/images/` | Ảnh màn hình dùng trong tài liệu |
| `SPEC/yeu_cau_xay_dung_web_truc_quan_hoa_lms.pdf` | Đề bài |
| `SPEC/KE_HOACH_TRIEN_KHAI.md` | Bản kế hoạch gốc, mã nguồn trích dẫn số mục của nó |
| `SPEC/BAO_CAO_TIEN_DO.md` | Tiến độ và các thay đổi so với kế hoạch, kèm lý do |

---

## 10. Kiểm thử

| Loại | Lệnh | Điều kiện trước |
|---|---|---|
| Luật cảnh báo, học kỳ, ETL, mẫu tin, bảo mật, migration (không cần CSDL) | `python -m pytest -q tests/etl tests/messaging tests/backend/test_security_unit.py tests/database/test_migrate_runner.py` | Không |
| API, ràng buộc CSDL, hàng đợi tin nhắn (ghi tạm dữ liệu thử) | `python -m pytest -q tests/backend tests/database` | Tự chạy trên **bản sao** `lms_analytics_test`, `moodle_src_test`, `moodle_stub_test` (không bao giờ trên CSDL đang dùng). Tạo / làm mới bản sao sau mỗi lần nạp dữ liệu: dừng API, ETL và Moodle mô phỏng rồi chạy `python -m scripts.make_test_db`; chưa có bản sao thì các kiểm thử này được bỏ qua |
| Frontend (đơn vị) | `cd frontend; npm test` | Không |
| E2E, phân quyền, responsive, WCAG | `cd frontend; npx playwright test` | API, web và `moodle-stub` đang chạy, đặt `LMS_DEMO_PASSWORD` (tùy chọn `E2E_TEACHER`, `E2E_JWT_SECRET`); dữ liệu thử được dọn tự động sau khi chạy |
| Kiểm tra nhanh mọi màn hình | `cd frontend; npm run smoke` | API và web đang chạy |
| Hiệu năng | `.\scripts\lms.ps1 bench` | Xem thêm [perf/README.md](perf/README.md) |

Kết quả đã đo được ghi ở [docs/KET_QUA_KIEM_THU.md](docs/KET_QUA_KIEM_THU.md). Các số đo ở phiên bản 1.2 (hiệu năng,
đối chiếu với "đáp án") được đo trên dữ liệu mô phỏng 5 khoa trước khi gỡ bỏ, giữ lại làm minh chứng.

---

## 11. Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `Thiếu biến môi trường: ANALYTICS_DB_...` | Chưa tạo `.env` | `Copy-Item .env.example .env` rồi điền (mục 3.2) |
| `password authentication failed` | Sai mật khẩu, hoặc gõ cả dấu nháy | Mật khẩu **không bao gồm** dấu nháy trong file `.env` |
| `psql: command not found` | psql chưa có trong PATH | Dùng đường dẫn đầy đủ (mục 8.2) |
| Đăng nhập báo sai mật khẩu | Chưa chạy `lms.ps1 users`, hoặc mật khẩu đã bị đặt lại | Chạy lại bước 5 của mục 3.3, hoặc dùng `cli set-password` |
| Đăng nhập báo tài khoản bị khóa | Quản trị viên đã khóa tài khoản | Mở khóa ở Hệ thống > Quản lý người dùng |
| Trang trắng, không có dữ liệu | Chưa chạy `etl-backfill` | Chạy lại bước 4 của mục 3.3 |
| Số liệu khác mục 6 | `LMS_AS_OF` sai hoặc nạp thiếu file | Đặt `2026-11-12T15:00:00+07:00`, chạy lại `ingest` rồi `etl-backfill` |
| Đổi mật khẩu xong vẫn không vào được | Đổi nhầm CSDL | Bản local (cổng 5173) và Docker (cổng 8080) dùng **hai CSDL riêng** |
| `npm run dev` báo thiếu module | Chưa `npm install` | `cd frontend; npm install` |
| Biểu đồ trống nhưng bảng có số | Trình duyệt chặn canvas | Thử trình duyệt khác, hoặc bấm nút "Bảng" |
| Gửi tin nhắn Moodle báo lỗi máy chủ / không kết nối được | Chưa chạy máy chủ Moodle mô phỏng | `.\scripts\lms.ps1 moodle-stub` (cổng 8091); kiểm tra ở Hệ thống > Kênh gửi tin |
| Không thấy email đã gửi | Chế độ mặc định ghi file, không gửi ra ngoài | Mở thư mục `var/mail_outbox/` (file `.eml`) |
| Tin nhắn nằm mãi ở trạng thái "chờ gửi" | Hàng đợi chỉ được gửi khi ETL theo lịch đang chạy | Chạy `.\scripts\lms.ps1 etl` |
| Nút Phục hồi không bấm được | Chưa gõ đúng tên file để xác nhận | Gõ lại chính xác tên file hiển thị trong hộp thoại |

---

## 12. Tài liệu chi tiết hơn

| Muốn biết | Đọc |
|---|---|
| Kiến trúc, thiết kế CSDL, minh chứng trực quan hóa | [docs/TAI_LIEU_HE_THONG.md](docs/TAI_LIEU_HE_THONG.md) |
| Báo cáo phân tích thiết kế phần mềm | [docs/bao_cao/](docs/bao_cao/) |
| Kết quả kiểm thử và đo hiệu năng | [docs/KET_QUA_KIEM_THU.md](docs/KET_QUA_KIEM_THU.md) |
| Góp ý giao diện và kế hoạch v1.2 | [docs/gop_y_giao_dien/](docs/gop_y_giao_dien/) |
| Kế hoạch gốc của đồ án | [SPEC/KE_HOACH_TRIEN_KHAI.md](SPEC/KE_HOACH_TRIEN_KHAI.md) |
| Tiến độ và thay đổi so với kế hoạch | [SPEC/BAO_CAO_TIEN_DO.md](SPEC/BAO_CAO_TIEN_DO.md) |
| Chi tiết tầng ETL | [etl/README.md](etl/README.md) |
| Danh sách endpoint API | [backend/README.md](backend/README.md) hoặc chạy backend rồi mở `http://localhost:8000/api/docs` |
| Chi tiết tầng giao diện | [frontend/README.md](frontend/README.md) |
| Dữ liệu Moodle thật: bảng đã có, bảng thiếu, kế hoạch chuyển đổi | [docs/du_lieu_that/](docs/du_lieu_that/) |
| Cách đo hiệu năng | [perf/README.md](perf/README.md) |

---

## Giấy phép và ghi chú

Đồ án học tập, không dùng cho mục đích thương mại.

Hệ thống chạy trên **dữ liệu Moodle thật** của Khoa CNTT do thầy cô cung cấp. Dữ liệu này (CSV, CSDL, ảnh chụp màn
hình có tên thật, email đã soạn) **không được đưa vào repo**; mọi tài liệu trong repo chỉ ghi số liệu tổng hợp.
