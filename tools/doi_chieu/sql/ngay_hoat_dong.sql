-- Đối chiếu (luật v2, C2) – các ngày (giờ Việt Nam) có hoạt động của từng SV trong môn, từ :dau_cua_so (00:00 của
-- ngày mốc − 13) tới :as_of. Một ngày có hoạt động = có dòng nhật ký không ẩn danh của SV trong môn, hoặc một lần
-- nộp bài (trạng thái "đã nộp"), hoặc một lần làm xong bài kiểm tra (không phải xem trước).
SELECT user_id, (to_timestamp(ts) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay
FROM (
    SELECT l.userid AS user_id, l.timecreated AS ts
    FROM mdl_logstore_standard_log l
    WHERE l.courseid = %(course_id)s AND l.userid = ANY(%(user_ids)s) AND l.anonymous = 0
      AND l.timecreated >= %(dau_cua_so)s AND l.timecreated <= %(as_of)s
    UNION ALL
    SELECT s.userid, s.timemodified
    FROM mdl_assign_submission s
    JOIN mdl_assign a ON a.id = s.assignment
    WHERE a.course = %(course_id)s AND s.userid = ANY(%(user_ids)s) AND s.status = 'submitted'
      AND s.timemodified >= %(dau_cua_so)s AND s.timemodified <= %(as_of)s
    UNION ALL
    SELECT qa.userid, qa.timefinish
    FROM mdl_quiz_attempts qa
    JOIN mdl_quiz q ON q.id = qa.quiz
    WHERE q.course = %(course_id)s AND qa.userid = ANY(%(user_ids)s) AND qa.state = 'finished' AND qa.preview = 0
      AND qa.timefinish >= %(dau_cua_so)s AND qa.timefinish <= %(as_of)s
) x
GROUP BY 1, 2
