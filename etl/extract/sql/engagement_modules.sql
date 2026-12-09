-- Hồ sơ tương tác môn (V019): nội dung của môn dùng cho B2 (tài liệu) và để nối bài tập / bài kiểm tra với cmid (C2, phễu).
--   is_material  tài liệu đang hiện (cm.visible = 1, không đang xóa) – cùng điều kiện với module_access.sql
--   assign_id    mã bài theo quy ước assignments.sql: assign = id, quiz = -id; NULL với tài liệu
SELECT cm.course AS course_id,
       cm.id     AS cmid,
       m.name    AS module,
       cm.added  AS added_ts,
       (m.name IN ('resource', 'url', 'page', 'folder', 'book', 'lesson', 'scorm')
            AND cm.visible = 1 AND cm.deletioninprogress = 0) AS is_material,
       CASE m.name WHEN 'assign' THEN cm.instance WHEN 'quiz' THEN -cm.instance END AS assign_id
FROM mdl_course_modules cm
JOIN mdl_modules m ON m.id = cm.module
WHERE cm.course = ANY(CAST(:course_ids AS bigint[]))
  AND m.name IN ('resource', 'url', 'page', 'folder', 'book', 'lesson', 'scorm', 'assign', 'quiz')
  AND cm.added <= :as_of
ORDER BY 1, 2
