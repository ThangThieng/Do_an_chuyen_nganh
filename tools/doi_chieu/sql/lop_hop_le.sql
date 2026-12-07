-- Đối chiếu (E1.02) – danh sách sinh viên ghi danh HỢP LỆ của môn tại :as_of, viết độc lập với etl/extract/sql.
-- Hợp lệ = ghi danh đang bật (user_enrolments.status = 0) qua phương thức đang bật (enrol.status = 0), trong khoảng
-- timestart – timeend, tài khoản chưa xóa / chưa khóa, và có vai trò 'student' ở ngữ cảnh môn học (contextlevel 50).
SELECT DISTINCT ue.userid AS user_id
FROM mdl_enrol e
JOIN mdl_user_enrolments ue ON ue.enrolid = e.id
JOIN mdl_user u             ON u.id = ue.userid
JOIN mdl_context ctx        ON ctx.instanceid = e.courseid AND ctx.contextlevel = 50
JOIN mdl_role_assignments ra ON ra.contextid = ctx.id AND ra.userid = ue.userid
JOIN mdl_role r             ON r.id = ra.roleid
WHERE e.courseid = %(course_id)s
  AND e.status = 0
  AND ue.status = 0
  AND ue.timestart <= %(as_of)s
  AND (ue.timeend = 0 OR ue.timeend > %(as_of)s)
  AND u.deleted = 0
  AND u.suspended = 0
  AND r.shortname = 'student'
ORDER BY 1
