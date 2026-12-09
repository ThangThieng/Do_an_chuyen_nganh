-- Tiêu chí 2 (luật v2) – các NGÀY có hoạt động của từng (môn, SV) trong cửa sổ 14 ngày kết thúc tại :as_of.
-- Một ngày (giờ địa phương) được tính khi có ít nhất một dòng nhật ký của SV trong môn, hoặc một lần nộp bài,
-- hoặc một lần làm xong bài kiểm tra (không tính lượt xem trước). Đếm NGÀY thay cho số click: thao tác lặp
-- (tải lại trang, mở nhiều tệp) không làm phồng số liệu.
WITH student_enrol AS ({{student_enrol}}),
ev AS (
    SELECT l.courseid AS course_id, l.userid AS user_id, l.timecreated AS ts
    FROM mdl_logstore_standard_log l
    WHERE l.courseid = ANY(CAST(:course_ids AS bigint[]))
      AND l.anonymous = 0
      AND l.timecreated >= :window_start AND l.timecreated <= :as_of
    UNION ALL
    SELECT a.course, s.userid, s.timemodified
    FROM mdl_assign_submission s
    JOIN mdl_assign a ON a.id = s.assignment
    WHERE a.course = ANY(CAST(:course_ids AS bigint[]))
      AND s.userid > 0 AND s.status = 'submitted'
      AND s.timemodified >= :window_start AND s.timemodified <= :as_of
    UNION ALL
    SELECT q.course, qa.userid, qa.timefinish
    FROM mdl_quiz_attempts qa
    JOIN mdl_quiz q ON q.id = qa.quiz
    WHERE q.course = ANY(CAST(:course_ids AS bigint[]))
      AND qa.state = 'finished' AND qa.preview = 0
      AND qa.timefinish >= :window_start AND qa.timefinish <= :as_of
)
SELECT ev.course_id,
       ev.user_id,
       (to_timestamp(ev.ts) AT TIME ZONE :tz)::date AS active_date
FROM ev
JOIN student_enrol se ON se.course_id = ev.course_id AND se.user_id = ev.user_id
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3
