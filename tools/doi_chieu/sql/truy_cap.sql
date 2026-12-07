-- Đối chiếu (E1.02) – lượt truy cập trong 14 ngày tới :as_of và lần ghi nhật ký cuối của từng SV trong môn.
-- Một lượt = một dòng nhật ký không ẩn danh của chính SV trong môn.
SELECT l.userid                                                                   AS user_id,
       COUNT(*) FILTER (WHERE l.timecreated > %(as_of)s - 14 * 86400)               AS luot_14_ngay,
       MAX(l.timecreated)                                                         AS log_cuoi
FROM mdl_logstore_standard_log l
WHERE l.courseid = %(course_id)s
  AND l.userid = ANY(%(user_ids)s)
  AND l.anonymous = 0
  AND l.timecreated <= %(as_of)s
GROUP BY l.userid
