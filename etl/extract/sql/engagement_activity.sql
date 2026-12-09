-- Hồ sơ tương tác môn (V019): mỗi (môn, SV ghi danh hợp lệ, NGÀY giờ Việt Nam) có hoạt động, tới :as_of, từ ngày bắt đầu môn.
--   has_log       có dòng nhật ký trong môn (anonymous = 0) – cùng nguồn với "tương tác" cũ (interaction.sql)
--   has_material  trong ngày đó có mở một TÀI LIỆU (nhật ký contextlevel 70 của resource, url, page, folder, book, lesson,
--                 scorm) – cùng định nghĩa "đã mở" với module_access.sql
-- Bằng chứng ngoài nhật ký (bài nộp, lượt làm bài kiểm tra hoàn thành) cũng là một ngày hoạt động (has_log = false):
-- nhật ký thật chỉ có từ 13/09/2026 trong khi nhiều môn mở từ tháng 8 (giống evidence trong interaction.sql).
WITH student_enrol AS ({{student_enrol}}),
material AS (
    SELECT cm.id AS cmid
    FROM mdl_course_modules cm
    JOIN mdl_modules m ON m.id = cm.module AND m.name IN ('resource', 'url', 'page', 'folder', 'book', 'lesson', 'scorm')
    WHERE cm.course = ANY(CAST(:course_ids AS bigint[]))
),
logs AS (
    SELECT l.courseid AS course_id, l.userid AS user_id,
           (to_timestamp(l.timecreated) AT TIME ZONE :tz)::date AS day,
           BOOL_OR(l.contextlevel = 70 AND mt.cmid IS NOT NULL) AS has_material
    FROM mdl_logstore_standard_log l
    JOIN mdl_course c ON c.id = l.courseid
    LEFT JOIN material mt ON mt.cmid = l.contextinstanceid
    WHERE l.courseid = ANY(CAST(:course_ids AS bigint[]))
      AND l.anonymous = 0
      AND l.timecreated <= :as_of
      AND l.timecreated >= c.startdate
    GROUP BY 1, 2, 3
),
evidence AS (
    SELECT a.course AS course_id, s.userid AS user_id, (to_timestamp(s.timemodified) AT TIME ZONE :tz)::date AS day
    FROM mdl_assign_submission s
    JOIN mdl_assign a ON a.id = s.assignment
    JOIN mdl_course c ON c.id = a.course
    WHERE a.course = ANY(CAST(:course_ids AS bigint[]))
      AND s.userid > 0 AND s.status = 'submitted' AND s.timemodified <= :as_of AND s.timemodified >= c.startdate
    UNION
    SELECT q.course, qa.userid, (to_timestamp(qa.timefinish) AT TIME ZONE :tz)::date
    FROM mdl_quiz_attempts qa
    JOIN mdl_quiz q   ON q.id = qa.quiz
    JOIN mdl_course c ON c.id = q.course
    WHERE q.course = ANY(CAST(:course_ids AS bigint[]))
      AND qa.state = 'finished' AND qa.timefinish > 0 AND qa.timefinish <= :as_of AND qa.timefinish >= c.startdate
),
days AS (
    SELECT course_id, user_id, day, TRUE AS has_log, has_material FROM logs
    UNION ALL
    SELECT course_id, user_id, day, FALSE, FALSE FROM evidence
)
SELECT d.course_id, d.user_id, d.day, BOOL_OR(d.has_log) AS has_log, BOOL_OR(d.has_material) AS has_material
FROM days d
JOIN student_enrol se ON se.course_id = d.course_id AND se.user_id = d.user_id
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3
