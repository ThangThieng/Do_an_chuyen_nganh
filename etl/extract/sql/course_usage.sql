-- M6 + H9 (kế hoạch E7.02): mức dùng Moodle của từng môn tới :as_of.
-- Đếm nội dung đang hiển thị, đã thêm trước :as_of, bỏ nhãn (label). Moodle chỉ lưu ngày thêm (added), không có ngày sửa.
-- teacher_active_days: số ngày (giờ Việt Nam) khác nhau có nhật ký của người giữ vai trò editingteacher / teacher trong môn
--   (nhật ký chỉ có từ ngày đầu của nhật ký – dữ liệu thật 13/09/2026).
-- attendance_items / attendance_graded: mục điểm danh trong sổ điểm và số điểm đã nhập (cùng định nghĩa với
--   tools/doi_chieu/sql/muc_diem_danh.sql, đối chiếu ở giai đoạn 1).
WITH mods AS (
    SELECT cm.course, m.name AS module, cm.added
    FROM mdl_course_modules cm
    JOIN mdl_modules m ON m.id = cm.module AND m.name <> 'label'
    WHERE cm.course = ANY(CAST(:course_ids AS bigint[]))
      AND cm.visible = 1
      AND cm.deletioninprogress = 0
      AND cm.added <= :as_of
),
teachers AS (
    SELECT DISTINCT ctx.instanceid AS course_id, ra.userid
    FROM mdl_context ctx
    JOIN mdl_role_assignments ra ON ra.contextid = ctx.id
    JOIN mdl_role r              ON r.id = ra.roleid AND r.shortname IN ('editingteacher', 'teacher')
    WHERE ctx.contextlevel = 50 AND ctx.instanceid = ANY(CAST(:course_ids AS bigint[]))
),
teacher_days AS (
    SELECT l.courseid AS course_id,
           COUNT(DISTINCT (to_timestamp(l.timecreated) AT TIME ZONE :tz)::date) AS days
    FROM mdl_logstore_standard_log l
    JOIN teachers t ON t.course_id = l.courseid AND t.userid = l.userid
    WHERE l.courseid = ANY(CAST(:course_ids AS bigint[]))
      AND l.timecreated <= :as_of
    GROUP BY l.courseid
),
att AS (
    SELECT gi.courseid AS course_id, COUNT(*) AS items,
           SUM((SELECT COUNT(*) FROM mdl_grade_grades gg
                WHERE gg.itemid = gi.id AND gg.finalgrade IS NOT NULL
                  AND COALESCE(gg.timemodified, gg.timecreated, 0) <= :as_of)) AS graded
    FROM mdl_grade_items gi
    WHERE gi.courseid = ANY(CAST(:course_ids AS bigint[]))
      AND gi.itemtype = 'mod' AND gi.itemmodule = 'attendance'
    GROUP BY gi.courseid
)
SELECT c.id                                                                       AS course_id,
       COUNT(m.module) FILTER (WHERE m.module = 'assign')                         AS assignments,
       COUNT(m.module) FILTER (WHERE m.module = 'quiz')                           AS quizzes,
       COUNT(m.module) FILTER (WHERE m.module = 'resource')                       AS resources,
       COUNT(m.module) FILTER (WHERE m.module = 'url')                            AS urls,
       COUNT(m.module) FILTER (WHERE m.module = 'forum')                          AS forums,
       COUNT(m.module) FILTER (WHERE m.module NOT IN ('assign', 'quiz', 'resource', 'url', 'forum')) AS other_modules,
       MAX(m.added)                                                               AS last_added_ts,
       COALESCE(MAX(td.days), 0)                                                  AS teacher_active_days,
       COALESCE(MAX(a.items), 0)                                                  AS attendance_items,
       COALESCE(MAX(a.graded), 0)                                                 AS attendance_graded
FROM mdl_course c
LEFT JOIN mods m          ON m.course = c.id
LEFT JOIN teacher_days td ON td.course_id = c.id
LEFT JOIN att a           ON a.course_id = c.id
WHERE c.id = ANY(CAST(:course_ids AS bigint[]))
GROUP BY c.id
ORDER BY c.id
