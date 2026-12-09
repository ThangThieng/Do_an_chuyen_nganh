-- Hồ sơ tương tác môn (V019): lần ĐẦU mỗi SV ghi danh hợp lệ mở từng tài liệu / bài tập / bài kiểm tra (nhật ký
-- contextlevel 70 của chính nội dung đó – cùng định nghĩa "đã mở" với module_access.sql), tới :as_of.
WITH student_enrol AS ({{student_enrol}}),
mods AS (
    SELECT cm.id AS cmid, cm.course
    FROM mdl_course_modules cm
    JOIN mdl_modules m ON m.id = cm.module
         AND m.name IN ('resource', 'url', 'page', 'folder', 'book', 'lesson', 'scorm', 'assign', 'quiz')
    WHERE cm.course = ANY(CAST(:course_ids AS bigint[]))
)
SELECT md.course AS course_id, l.userid AS user_id, md.cmid, MIN(l.timecreated) AS first_view_ts
FROM mdl_logstore_standard_log l
JOIN mods md          ON md.cmid = l.contextinstanceid AND md.course = l.courseid
JOIN student_enrol se ON se.course_id = md.course AND se.user_id = l.userid
WHERE l.courseid = ANY(CAST(:course_ids AS bigint[]))
  AND l.contextlevel = 70
  AND l.timecreated <= :as_of
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3
