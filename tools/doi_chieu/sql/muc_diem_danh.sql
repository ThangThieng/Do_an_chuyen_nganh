-- E1.03 – mục điểm danh trong sổ điểm của các môn đang thống kê (:course_ids), tới :as_of.
-- Mỗi mục: môn, tên mục, số điểm đã nhập (finalgrade khác NULL), số ngày môn đã điểm danh (nhật ký mod_attendance).
WITH ngay AS (
    SELECT l.courseid,
           COUNT(DISTINCT (to_timestamp(l.timecreated) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS so_ngay
    FROM mdl_logstore_standard_log l
    WHERE l.courseid = ANY(%(course_ids)s)
      AND l.component = 'mod_attendance'
      AND l.eventname IN ('\mod_attendance\event\attendance_taken', '\mod_attendance\event\attendance_taken_by_student')
      AND l.timecreated <= %(as_of)s
    GROUP BY l.courseid
)
SELECT c.id AS course_id, c.shortname, gi.id AS item_id, COALESCE(NULLIF(gi.itemname, ''), 'Điểm danh') AS ten_muc,
       (SELECT COUNT(*) FROM mdl_grade_grades gg
        WHERE gg.itemid = gi.id AND gg.finalgrade IS NOT NULL
          AND COALESCE(gg.timemodified, gg.timecreated, 0) <= %(as_of)s) AS so_diem,
       COALESCE(n.so_ngay, 0) AS so_ngay
FROM mdl_grade_items gi
JOIN mdl_course c ON c.id = gi.courseid
LEFT JOIN ngay n ON n.courseid = gi.courseid
WHERE gi.courseid = ANY(%(course_ids)s)
  AND gi.itemtype = 'mod' AND gi.itemmodule = 'attendance'
ORDER BY c.shortname, gi.id
