-- Nguồn hạn của từng bài (M5, B-11; kế hoạch E7.02). Cùng thứ tự với assignments.sql: hạn nộp (duedate) -> hạn khóa nộp
-- (cutoffdate) -> hạn chấm bài (gradingduedate); quiz dùng ngày đóng (timeclose), mã bài là số âm (-quiz.id).
-- Đây là hạn CHUNG của bài; gia hạn / hạn riêng theo SV hoặc nhóm vẫn tính ở assignments.sql.
SELECT a.id AS assign_id, a.course AS course_id, 'assign' AS kind, a.name,
       NULLIF(a.duedate, 0) AS duedate_general, NULLIF(a.cutoffdate, 0) AS cutoffdate,
       NULLIF(a.gradingduedate, 0) AS gradingduedate,
       CASE WHEN a.duedate > 0 THEN 'duedate' WHEN a.cutoffdate > 0 THEN 'cutoffdate'
            WHEN a.gradingduedate > 0 THEN 'gradingduedate' ELSE 'none' END AS due_source,
       a.teamsubmission = 1 AS teamsubmission
FROM mdl_assign a
WHERE a.course = ANY(CAST(:course_ids AS bigint[]))
UNION ALL
SELECT -q.id, q.course, 'quiz', q.name, NULLIF(q.timeclose, 0), NULL, NULL,
       CASE WHEN q.timeclose > 0 THEN 'timeclose' ELSE 'none' END, FALSE
FROM mdl_quiz q
WHERE q.course = ANY(CAST(:course_ids AS bigint[]))
ORDER BY 2, 1
