-- M4 (kế hoạch E7.02): số SV ghi danh hợp lệ đã mở TỪNG nội dung của môn tới :as_of – cùng định nghĩa "đã mở" với
-- section_access.sql (có ít nhất một dòng nhật ký contextlevel 70 của chính nội dung đó), chỉ khác là nhóm theo cm.id.
-- Bỏ nhãn (label). Tên lấy theo bảng của từng loại: assign, quiz, forum, attendance (dữ liệu thật: mdl_forum, mdl_attendance
-- rỗng -> thực tế chỉ bài tập và bài kiểm tra có tên – B-25); resource, url, folder, page ... không có bảng -> name NULL (B-10). position = thứ tự trong mdl_course_sections.sequence (từ 1);
-- nội dung không có trong sequence xếp sau, theo cm.id.
WITH student_enrol AS ({{student_enrol}}),
enrolled AS (SELECT course_id, COUNT(*) AS n FROM student_enrol GROUP BY course_id),
mods AS (
    SELECT cm.id AS cmid, cm.course, m.name AS module, cm.instance, cm.added, cs.section,
           COALESCE(NULLIF(cs.name, ''), CASE WHEN cs.section = 0 THEN 'Chung' ELSE 'Tuần ' || cs.section END) AS section_name,
           array_position(string_to_array(NULLIF(cs.sequence, ''), ',')::bigint[], cm.id) AS seq_pos
    FROM mdl_course_modules cm
    JOIN mdl_course_sections cs ON cs.id = cm.section
    JOIN mdl_modules m          ON m.id = cm.module AND m.name <> 'label'
    WHERE cm.course = ANY(CAST(:course_ids AS bigint[]))
      AND cm.visible = 1
      AND cm.deletioninprogress = 0
      AND cm.added <= :as_of
),
seen AS (
    SELECT DISTINCT l.contextinstanceid AS cmid, l.userid
    FROM mdl_logstore_standard_log l
    WHERE l.courseid = ANY(CAST(:course_ids AS bigint[]))
      AND l.contextlevel = 70
      AND l.userid > 0
      AND l.timecreated <= :as_of
),
opened AS (
    SELECT m.cmid, COUNT(DISTINCT se.user_id) AS students_opened
    FROM mods m
    JOIN student_enrol se ON se.course_id = m.course
    JOIN seen s           ON s.cmid = m.cmid AND s.userid = se.user_id
    GROUP BY m.cmid
)
SELECT m.course                                         AS course_id,
       m.cmid,
       m.module,
       CASE m.module
           WHEN 'assign'     THEN (SELECT a.name FROM mdl_assign a WHERE a.id = m.instance)
           WHEN 'quiz'       THEN (SELECT q.name FROM mdl_quiz q WHERE q.id = m.instance)
           WHEN 'forum'      THEN (SELECT f.name FROM mdl_forum f WHERE f.id = m.instance)
           WHEN 'attendance' THEN (SELECT t.name FROM mdl_attendance t WHERE t.id = m.instance)
       END                                              AS name,
       m.section                                        AS section_no,
       m.section_name,
       ROW_NUMBER() OVER (PARTITION BY m.course, m.section ORDER BY m.seq_pos NULLS LAST, m.cmid) AS position,
       m.added                                          AS added_ts,
       COALESCE(e.n, 0)                                 AS enrolled,
       COALESCE(o.students_opened, 0)                   AS students_opened
FROM mods m
LEFT JOIN enrolled e ON e.course_id = m.course
LEFT JOIN opened o   ON o.cmid = m.cmid
ORDER BY 1, m.section, position
