-- Đối chiếu (luật v2) – các môn đang thống kê tại :as_of, viết độc lập với etl/extract/sql/courses.sql. Dùng để xét
-- cờ "không hoạt động ở MỌI môn đang học" của C2. Môn hiển thị, có danh mục, đã bắt đầu; còn hạn (hoặc không đặt
-- ngày kết thúc và bắt đầu từ đầu học kỳ :dau_hoc_ky); có giảng viên / trợ giảng chưa bị xóa; không bị loại có chủ đích.
SELECT c.id AS course_id, c.startdate
FROM mdl_course c
JOIN mdl_course_categories cc ON cc.id = c.category
WHERE c.id <> 1 AND c.visible = 1 AND c.startdate > 0 AND c.startdate <= %(as_of)s
  AND (c.enddate >= %(dau_ngay)s OR (c.enddate = 0 AND c.startdate >= %(dau_hoc_ky)s))
  AND NOT (c.id = ANY(%(loai_tru)s::bigint[]))
  AND EXISTS (SELECT 1
              FROM mdl_context ctx
              JOIN mdl_role_assignments ra ON ra.contextid = ctx.id
              JOIN mdl_role r ON r.id = ra.roleid AND r.shortname IN ('editingteacher', 'teacher')
              LEFT JOIN mdl_user u ON u.id = ra.userid
              WHERE ctx.contextlevel = 50 AND ctx.instanceid = c.id AND COALESCE(u.deleted, 0) = 0)
ORDER BY 1
