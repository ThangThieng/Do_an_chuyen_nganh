-- =============================================================================
-- V018 – Nội dung môn và mức dùng Moodle (đề xuất M4, M6, nguồn hạn của M5; kế hoạch E7.01, B-5, B-10, B-11, B-17)
-- Chỉ TẠO BẢNG MỚI, không sửa bảng cũ. Nạp bằng job riêng etl.jobs.job_course_content (không qua backfill,
-- không đụng rủi ro / tiến độ / luật cảnh báo).
--   fact_course_module_access  "% SV đã mở" theo từng nội dung (hoạt động / tài nguyên) của môn
--   fact_course_usage          số bài tập, bài kiểm tra, tài nguyên ... và số ngày giảng viên vào môn
--   dim_assignment             nguồn hạn của từng bài (bài không đặt hạn nộp dùng hạn khóa nộp / hạn chấm)
-- Lùi lại:
--   DROP TABLE analytics.fact_course_module_access, analytics.fact_course_usage, analytics.dim_assignment;
--   DELETE FROM public.schema_migrations WHERE version = 18;
-- =============================================================================

CREATE TABLE analytics.fact_course_module_access (
    stat_date        DATE         NOT NULL,
    course_id        BIGINT       NOT NULL,
    cmid             BIGINT       NOT NULL,
    module           TEXT         NOT NULL,
    -- Tên chỉ có với loại có bảng riêng trong dữ liệu trường cung cấp (assign, quiz, forum, attendance);
    -- resource, url, folder, page ... không có bảng tên -> NULL (B-10), giao diện ghi "loại + chương + vị trí".
    name             TEXT,
    section_no       INTEGER      NOT NULL,
    section_name     TEXT         NOT NULL,
    position         INTEGER      NOT NULL,       -- thứ tự trong chương (mdl_course_sections.sequence), từ 1
    added_at         TIMESTAMPTZ,
    enrolled         INTEGER      NOT NULL,
    students_opened  INTEGER      NOT NULL,
    etl_run_id       BIGINT,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT pk_course_module_access PRIMARY KEY (course_id, stat_date, cmid),
    CONSTRAINT ck_cma_counts CHECK (enrolled >= 0 AND students_opened >= 0 AND students_opened <= enrolled),
    CONSTRAINT ck_cma_position CHECK (position >= 1),
    CONSTRAINT fk_cma_etl_run FOREIGN KEY (etl_run_id)
        REFERENCES analytics.etl_run_log (run_id) ON DELETE SET NULL
);
CREATE INDEX ix_cma_date_course ON analytics.fact_course_module_access (stat_date, course_id);
CREATE INDEX ix_cma_etl_run ON analytics.fact_course_module_access (etl_run_id);
CREATE TRIGGER trg_cma_updated_at
    BEFORE UPDATE ON analytics.fact_course_module_access
    FOR EACH ROW EXECUTE FUNCTION analytics.set_updated_at();
COMMENT ON TABLE analytics.fact_course_module_access IS
    'Số SV ghi danh hợp lệ đã mở từng nội dung của môn (có nhật ký contextlevel 70) tới cuối ngày thống kê; nhật ký từ 13/09/2026';

CREATE TABLE analytics.fact_course_usage (
    stat_date            DATE         NOT NULL,
    course_id            BIGINT       NOT NULL,
    assignments          INTEGER      NOT NULL,
    quizzes              INTEGER      NOT NULL,
    resources            INTEGER      NOT NULL,
    urls                 INTEGER      NOT NULL,
    forums               INTEGER      NOT NULL,
    other_modules        INTEGER      NOT NULL,   -- mọi loại còn lại trừ label
    last_module_added    TIMESTAMPTZ,             -- Moodle chỉ lưu ngày thêm, không có ngày sửa
    teacher_active_days  INTEGER      NOT NULL,   -- số ngày khác nhau GV / trợ giảng có nhật ký trong môn (từ ngày đầu nhật ký)
    attendance_items     INTEGER      NOT NULL,   -- số mục điểm danh trong sổ điểm (grade_items itemmodule = 'attendance')
    attendance_graded    INTEGER      NOT NULL,   -- số điểm đã có (finalgrade khác NULL) của các mục đó
    etl_run_id           BIGINT,
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT pk_course_usage PRIMARY KEY (course_id, stat_date),
    CONSTRAINT ck_cu_counts CHECK (assignments >= 0 AND quizzes >= 0 AND resources >= 0 AND urls >= 0 AND forums >= 0
        AND other_modules >= 0 AND teacher_active_days >= 0 AND attendance_items >= 0 AND attendance_graded >= 0),
    CONSTRAINT fk_cu_etl_run FOREIGN KEY (etl_run_id)
        REFERENCES analytics.etl_run_log (run_id) ON DELETE SET NULL
);
CREATE INDEX ix_cu_etl_run ON analytics.fact_course_usage (etl_run_id);
CREATE TRIGGER trg_cu_updated_at
    BEFORE UPDATE ON analytics.fact_course_usage
    FOR EACH ROW EXECUTE FUNCTION analytics.set_updated_at();
COMMENT ON TABLE analytics.fact_course_usage IS 'Mức dùng Moodle của môn tại ngày thống kê (trang Danh mục – M6; lý do thiếu chuyên cần – H9)';

CREATE TABLE analytics.dim_assignment (
    assign_id        BIGINT       PRIMARY KEY,   -- quiz: số âm (-quiz.id) như etl/extract/sql/assignments.sql
    course_id        BIGINT       NOT NULL,
    kind             TEXT         NOT NULL,
    name             TEXT         NOT NULL,
    duedate_general  BIGINT,                      -- hạn chung (epoch); quiz: timeclose
    cutoffdate       BIGINT,
    gradingduedate   BIGINT,
    due_source       TEXT         NOT NULL,
    teamsubmission   BOOLEAN      NOT NULL DEFAULT FALSE,
    etl_run_id       BIGINT,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_da_kind CHECK (kind IN ('assign', 'quiz')),
    CONSTRAINT ck_da_due_source CHECK (due_source IN ('duedate', 'cutoffdate', 'gradingduedate', 'timeclose', 'none')),
    CONSTRAINT fk_da_etl_run FOREIGN KEY (etl_run_id)
        REFERENCES analytics.etl_run_log (run_id) ON DELETE SET NULL
);
CREATE INDEX ix_da_course ON analytics.dim_assignment (course_id);
CREATE TRIGGER trg_da_updated_at
    BEFORE UPDATE ON analytics.dim_assignment
    FOR EACH ROW EXECUTE FUNCTION analytics.set_updated_at();
COMMENT ON COLUMN analytics.dim_assignment.due_source IS
    'Nguồn hạn chung: duedate | cutoffdate (bài không đặt hạn nộp) | gradingduedate (không có cả hạn khóa) | timeclose (quiz) | none';
