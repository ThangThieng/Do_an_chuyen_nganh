-- =============================================================================
-- V020 – Luật cảnh báo v2 (phương án hợp nhất 09/12/2026, docs/PHUONG_AN_LUAT_CANH_BAO_HOP_NHAT.md)
--   1. Thêm mức GRAY = "chưa đủ dữ liệu để đánh giá" vào miền risk_level_t.
--   2. Điểm từng tiêu chí (score_attendance / score_inactivity / score_assignment) cho phép NULL = KHÔNG ÁP DỤNG
--      (khác 0 = đã xét và không thấy dấu hiệu). Ràng buộc ck_risk_scores giữ nguyên (NULL thỏa BETWEEN).
--   3. risk_score cho phép NULL: mức GRAY không có điểm ưu tiên.
--   4. risk_inputs: đầu vào của luật (số ngày hoạt động, điều kiện lớp, số bài mạnh...) để chấm lại đúng như ETL.
--   5. fact_course_progress_daily.gray_count.
-- Không đổi dữ liệu đang có: các snapshot cũ vẫn là kết quả của luật cũ (rule_set_id trên từng dòng).
-- Lùi lại (chỉ khi chưa có dòng GRAY / NULL):
--   ALTER TABLE analytics.fact_course_progress_daily DROP COLUMN gray_count;
--   ALTER TABLE analytics.fact_student_risk_summary DROP COLUMN risk_inputs;
--   ALTER TABLE analytics.fact_student_risk_summary ALTER COLUMN score_attendance SET NOT NULL, ... (4 cột);
--   ALTER DOMAIN analytics.risk_level_t DROP CONSTRAINT risk_level_t_check;
--   ALTER DOMAIN analytics.risk_level_t ADD CONSTRAINT risk_level_t_check CHECK (VALUE IN ('RED', 'YELLOW', 'GREEN'));
--   DELETE FROM public.schema_migrations WHERE version = 20;
-- =============================================================================

ALTER DOMAIN analytics.risk_level_t DROP CONSTRAINT risk_level_t_check;
ALTER DOMAIN analytics.risk_level_t ADD CONSTRAINT risk_level_t_check
    CHECK (VALUE IN ('RED', 'YELLOW', 'GREEN', 'GRAY'));
COMMENT ON DOMAIN analytics.risk_level_t IS
    'Mức cảnh báo: RED = nguy cơ cao, YELLOW = cần lưu ý, GREEN = chưa thấy dấu hiệu rủi ro, GRAY = chưa đủ dữ liệu';

ALTER TABLE analytics.fact_student_risk_summary
    ALTER COLUMN score_attendance DROP NOT NULL,
    ALTER COLUMN score_inactivity DROP NOT NULL,
    ALTER COLUMN score_assignment DROP NOT NULL,
    ALTER COLUMN risk_score       DROP NOT NULL,
    ADD COLUMN risk_inputs JSONB NOT NULL DEFAULT '{}',
    ADD CONSTRAINT ck_risk_inputs_object CHECK (jsonb_typeof(risk_inputs) = 'object'),
    -- Chỉ mức GRAY không có điểm ưu tiên
    ADD CONSTRAINT ck_risk_score_gray CHECK ((risk_score IS NULL) = (risk_level = 'GRAY'));

COMMENT ON COLUMN analytics.fact_student_risk_summary.score_attendance IS
    'C1 chuyên cần 0/1/2; NULL = không áp dụng (môn không điểm danh, chưa đủ buổi)';
COMMENT ON COLUMN analytics.fact_student_risk_summary.score_inactivity IS
    'C2 không hoạt động 0/1/2 (không bao giờ tự làm Đỏ); NULL = không áp dụng (lớp chưa dùng Moodle đều, chưa đủ 14 ngày quan sát)';
COMMENT ON COLUMN analytics.fact_student_risk_summary.score_assignment IS
    'C3 thiếu bài 0/1/2 trên danh mục bài đã làm sạch; NULL = chưa có bài được tính đã tới hạn';
COMMENT ON COLUMN analytics.fact_student_risk_summary.risk_score IS
    'Điểm ưu tiên trong cùng mức: RED 70–100, YELLOW 30–69, GREEN 0–29; NULL khi GRAY';
COMMENT ON COLUMN analytics.fact_student_risk_summary.risk_inputs IS
    'Đầu vào của luật v2 (số ngày hoạt động 14 ngày, trung vị lớp, C2 áp dụng, số bài mạnh / thiếu / ngày hạn...)';

ALTER TABLE analytics.fact_course_progress_daily
    ADD COLUMN gray_count INTEGER NOT NULL DEFAULT 0,
    ADD CONSTRAINT ck_cpd_gray_non_negative CHECK (gray_count >= 0);
COMMENT ON COLUMN analytics.fact_course_progress_daily.gray_count IS 'Số SV ở mức GRAY (chưa đủ dữ liệu) – luật v2';
