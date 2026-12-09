-- =============================================================================
-- V019 – Hồ sơ tương tác môn học (phương án duyệt 09/12/2026, thay "tỷ lệ tương tác" cộng dồn từ đầu kỳ)
-- Chỉ TẠO BẢNG MỚI, không sửa bảng cũ. Nạp bằng job riêng etl.jobs.job_course_engagement (không qua backfill,
-- không đụng rủi ro / tiến độ / luật cảnh báo).
--   fact_course_engagement        6 chỉ số theo khoảng 7 / 14 / 30 ngày / từ đầu kỳ (window_days = 0) + khoảng liền trước
--   fact_course_assignment_funnel phễu từng bài: được giao -> đã mở -> đã nộp -> nộp đúng hạn
--   fact_course_weekly_active     số SV có hoạt động trong từng tuần (dải nhiệt theo tuần)
-- Lưu TỬ SỐ / MẪU SỐ (không lưu tỷ lệ) để gộp theo bộ môn / khoa bằng tổng, tránh lấy trung bình của tỷ lệ.
-- Lùi lại:
--   DROP TABLE analytics.fact_course_engagement, analytics.fact_course_assignment_funnel,
--              analytics.fact_course_weekly_active;
--   DELETE FROM public.schema_migrations WHERE version = 19;
-- =============================================================================

CREATE TABLE analytics.fact_course_engagement (
    stat_date              DATE         NOT NULL,
    course_id              BIGINT       NOT NULL,
    window_days            SMALLINT     NOT NULL,       -- 7 | 14 | 30 | 0 = từ đầu kỳ
    window_start           DATE         NOT NULL,       -- ngày đầu của khoảng (từ đầu kỳ: ngày bắt đầu môn)
    enrolled               INTEGER      NOT NULL,
    -- A1 Độ phủ: SV có ít nhất một hoạt động (nhật ký trong môn, bài nộp, lượt làm bài kiểm tra) trong khoảng
    active_students        INTEGER      NOT NULL,
    active_prev            INTEGER,
    -- A2 Độ đều đặn: trung vị (trên mọi SV ghi danh) số ngày có vào môn quy về mỗi tuần
    days_per_week          NUMERIC(5,2) NOT NULL,
    days_per_week_prev     NUMERIC(5,2),
    -- B1 Xem tài liệu: SV đã mở ít nhất một tài liệu (resource, url, page, folder, book, lesson, scorm) trong khoảng
    material_students      INTEGER      NOT NULL,
    material_prev          INTEGER,
    -- B2 Độ phủ nội dung (cộng dồn tới cuối khoảng): số tài liệu đang hiện / số tài liệu được >= 50% lớp mở
    content_modules        INTEGER      NOT NULL,
    content_covered        INTEGER      NOT NULL,
    content_modules_prev   INTEGER,
    content_covered_prev   INTEGER,
    -- C1 Nộp đúng hạn: cặp (SV, bài) có hạn trong khoảng; đúng hạn / trễ (nộp sau hạn, trước cuối khoảng)
    due_pairs              INTEGER      NOT NULL,
    ontime_pairs           INTEGER      NOT NULL,
    late_pairs             INTEGER      NOT NULL,
    due_pairs_prev         INTEGER,
    ontime_pairs_prev      INTEGER,
    -- C2 Bỏ qua bài: trong các cặp có hạn từ ngày đầu nhật ký trở đi, SV KHÔNG mở bài và KHÔNG nộp
    view_pairs             INTEGER      NOT NULL,
    skipped_pairs          INTEGER      NOT NULL,
    view_pairs_prev        INTEGER,
    skipped_pairs_prev     INTEGER,
    etl_run_id             BIGINT,
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT pk_course_engagement PRIMARY KEY (course_id, stat_date, window_days),
    CONSTRAINT ck_ce_window CHECK (window_days IN (0, 7, 14, 30)),
    CONSTRAINT ck_ce_counts CHECK (enrolled >= 0 AND active_students BETWEEN 0 AND enrolled
        AND material_students BETWEEN 0 AND enrolled AND content_covered BETWEEN 0 AND content_modules
        AND ontime_pairs + late_pairs <= due_pairs AND skipped_pairs BETWEEN 0 AND view_pairs),
    CONSTRAINT fk_ce_etl_run FOREIGN KEY (etl_run_id)
        REFERENCES analytics.etl_run_log (run_id) ON DELETE SET NULL
);
CREATE INDEX ix_ce_date_window ON analytics.fact_course_engagement (stat_date, window_days);
CREATE INDEX ix_ce_etl_run ON analytics.fact_course_engagement (etl_run_id);
CREATE TRIGGER trg_ce_updated_at
    BEFORE UPDATE ON analytics.fact_course_engagement
    FOR EACH ROW EXECUTE FUNCTION analytics.set_updated_at();
COMMENT ON TABLE analytics.fact_course_engagement IS
    'Hồ sơ tương tác môn: 6 chỉ số theo khoảng 7/14/30 ngày/từ đầu kỳ, cột *_prev = khoảng liền trước cùng độ dài; nhật ký từ 13/09/2026';

CREATE TABLE analytics.fact_course_assignment_funnel (
    stat_date        DATE         NOT NULL,
    course_id        BIGINT       NOT NULL,
    assign_id        BIGINT       NOT NULL,       -- quiz: số âm (-quiz.id) như dim_assignment
    kind             TEXT         NOT NULL,
    name             TEXT         NOT NULL,
    duedate          TIMESTAMPTZ,                 -- hạn chung (hạn riêng của từng SV vẫn được dùng khi đếm)
    assigned         INTEGER      NOT NULL,       -- số SV được giao (kể cả hạn chế theo nhóm)
    opened           INTEGER      NOT NULL,       -- SV đã mở bài (nhật ký contextlevel 70 của bài)
    submitted        INTEGER      NOT NULL,       -- SV đã nộp / làm xong tới thời điểm thống kê
    ontime           INTEGER      NOT NULL,       -- nộp trước hạn hiệu lực của từng SV
    views_known      BOOLEAN      NOT NULL,       -- hạn từ ngày đầu nhật ký trở đi -> số "đã mở" đáng tin
    etl_run_id       BIGINT,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT pk_course_assignment_funnel PRIMARY KEY (course_id, stat_date, assign_id),
    CONSTRAINT ck_caf_kind CHECK (kind IN ('assign', 'quiz')),
    CONSTRAINT ck_caf_counts CHECK (opened BETWEEN 0 AND assigned AND submitted BETWEEN 0 AND assigned
        AND ontime BETWEEN 0 AND submitted),
    CONSTRAINT fk_caf_etl_run FOREIGN KEY (etl_run_id)
        REFERENCES analytics.etl_run_log (run_id) ON DELETE SET NULL
);
CREATE INDEX ix_caf_etl_run ON analytics.fact_course_assignment_funnel (etl_run_id);
CREATE TRIGGER trg_caf_updated_at
    BEFORE UPDATE ON analytics.fact_course_assignment_funnel
    FOR EACH ROW EXECUTE FUNCTION analytics.set_updated_at();

CREATE TABLE analytics.fact_course_weekly_active (
    stat_date        DATE         NOT NULL,
    course_id        BIGINT       NOT NULL,
    week_start       DATE         NOT NULL,       -- thứ Hai
    enrolled         INTEGER      NOT NULL,
    active           INTEGER      NOT NULL,
    days_in_week     SMALLINT     NOT NULL,       -- tuần hiện tại / tuần đầu nhật ký có thể chưa đủ 7 ngày
    etl_run_id       BIGINT,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT pk_course_weekly_active PRIMARY KEY (course_id, stat_date, week_start),
    CONSTRAINT ck_cwa_counts CHECK (active BETWEEN 0 AND enrolled AND days_in_week BETWEEN 1 AND 7),
    CONSTRAINT fk_cwa_etl_run FOREIGN KEY (etl_run_id)
        REFERENCES analytics.etl_run_log (run_id) ON DELETE SET NULL
);
CREATE INDEX ix_cwa_etl_run ON analytics.fact_course_weekly_active (etl_run_id);
CREATE TRIGGER trg_cwa_updated_at
    BEFORE UPDATE ON analytics.fact_course_weekly_active
    FOR EACH ROW EXECUTE FUNCTION analytics.set_updated_at();
