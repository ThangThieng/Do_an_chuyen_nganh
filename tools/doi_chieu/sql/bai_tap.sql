-- Đối chiếu (E1.02) – mỗi (SV, bài cần nộp) của môn: hạn hiệu lực, lúc nộp. Viết độc lập với etl/extract/sql.
--   * Bài tập (mod_assign) đang hiển thị, thêm trước :as_of. Hạn hiệu lực: gia hạn riêng của SV, rồi hạn nộp,
--     rồi hạn khóa nộp, rồi hạn chấm bài; không có hạn nào thì không tính. Không xét hạn riêng (assign_overrides) – hai
--     bảng này rỗng trong dữ liệu thật. nguon_han: hạn lấy từ đâu (luật v2: bài chỉ có hạn chấm là bài "yếu");
--     nop_nhom = teamsubmission (luật v2: bài tên có "nhóm" nhưng nộp cá nhân, ít người nộp = một người nộp hộ).
--   * Bài nộp hợp lệ: bản mới nhất (latest = 1), trạng thái 'submitted', trước :as_of. Bài nộp theo nhóm: bản ghi của
--     nhóm (userid = 0) thuộc một nhóm có SV là thành viên.
--   * Bài giới hạn theo nhóm (availability có điều kiện "group"): chỉ tính cho SV thuộc ít nhất một nhóm được nêu
--     (điều kiện không nêu id = thuộc nhóm bất kỳ). Cách xét này đơn giản hơn ETL (không phân biệt & / |); chênh lệch
--     nếu có sẽ hiện trong bảng đối chiếu.
--   * Bài kiểm tra (mod_quiz) có ngày đóng: "đã nộp" = có lượt làm hoàn thành (không phải xem trước) trước :as_of.
WITH nhom AS (
    SELECT gm.userid, gm.groupid
    FROM mdl_groups g JOIN mdl_groups_members gm ON gm.groupid = g.id
    WHERE g.courseid = %(course_id)s
),
sv AS (SELECT unnest(%(user_ids)s::bigint[]) AS user_id),
bai AS (
    SELECT a.id, a.name, a.teamsubmission, a.duedate, a.cutoffdate, a.gradingduedate, cm.availability
    FROM mdl_assign a
    JOIN mdl_course_modules cm ON cm.instance = a.id AND cm.course = a.course
    JOIN mdl_modules m ON m.id = cm.module AND m.name = 'assign'
    WHERE a.course = %(course_id)s AND cm.visible = 1 AND cm.deletioninprogress = 0 AND cm.added <= %(as_of)s
)
SELECT sv.user_id, 'assign' AS loai, b.id AS bai_id, b.name AS ten,
       COALESCE(NULLIF(uf.extensionduedate, 0), NULLIF(b.duedate, 0), NULLIF(b.cutoffdate, 0),
                NULLIF(b.gradingduedate, 0)) AS han,
       CASE WHEN uf.extensionduedate > 0 THEN 'extension' WHEN b.duedate > 0 THEN 'duedate'
            WHEN b.cutoffdate > 0 THEN 'cutoffdate' WHEN b.gradingduedate > 0 THEN 'gradingduedate' END AS nguon_han,
       b.teamsubmission AS nop_nhom,
       (SELECT MIN(s.timemodified) FROM mdl_assign_submission s
        WHERE s.assignment = b.id AND s.latest = 1 AND s.status = 'submitted' AND s.timemodified <= %(as_of)s
          AND ((b.teamsubmission = 0 AND s.userid = sv.user_id)
            OR (b.teamsubmission = 1 AND s.userid = 0
                AND s.groupid IN (SELECT n.groupid FROM nhom n WHERE n.userid = sv.user_id)))) AS luc_nop,
       b.availability IS NOT NULL AND b.availability LIKE '%%"type":"group"%%' AS gioi_han_nhom,
       CASE WHEN b.availability IS NULL OR b.availability NOT LIKE '%%"type":"group"%%' THEN TRUE
            ELSE EXISTS (SELECT 1 FROM jsonb_array_elements(b.availability::jsonb -> 'c') c, nhom n
                         WHERE c ->> 'type' = 'group' AND n.userid = sv.user_id
                           AND (NOT (c ? 'id') OR n.groupid = (c ->> 'id')::bigint)) END AS ap_dung
FROM bai b
CROSS JOIN sv
LEFT JOIN mdl_assign_user_flags uf ON uf.assignment = b.id AND uf.userid = sv.user_id

UNION ALL

SELECT sv.user_id, 'quiz', -q.id, q.name, q.timeclose, 'timeclose', 0,
       (SELECT MIN(qa.timefinish) FROM mdl_quiz_attempts qa
        WHERE qa.quiz = q.id AND qa.userid = sv.user_id AND qa.preview = 0 AND qa.state = 'finished'
          AND qa.timefinish > 0 AND qa.timefinish <= %(as_of)s),
       FALSE, TRUE
FROM mdl_quiz q
JOIN mdl_course_modules cm ON cm.instance = q.id AND cm.course = q.course
JOIN mdl_modules m ON m.id = cm.module AND m.name = 'quiz'
CROSS JOIN sv
WHERE q.course = %(course_id)s AND q.timeclose > 0
  AND cm.visible = 1 AND cm.deletioninprogress = 0 AND cm.added <= %(as_of)s
