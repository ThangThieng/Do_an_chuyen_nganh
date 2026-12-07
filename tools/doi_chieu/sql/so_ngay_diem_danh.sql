-- Đối chiếu (E1.02) – số ngày (giờ Việt Nam) môn có sự kiện điểm danh trong nhật ký, tới :as_of.
SELECT COUNT(DISTINCT (to_timestamp(l.timecreated) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS so_ngay
FROM mdl_logstore_standard_log l
WHERE l.courseid = %(course_id)s
  AND l.component = 'mod_attendance'
  AND l.eventname IN ('\mod_attendance\event\attendance_taken', '\mod_attendance\event\attendance_taken_by_student')
  AND l.timecreated <= %(as_of)s
