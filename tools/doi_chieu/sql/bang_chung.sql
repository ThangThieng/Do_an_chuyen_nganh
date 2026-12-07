-- Đối chiếu (E1.02) – bằng chứng hoạt động ngoài nhật ký: lần nộp bài cá nhân (trạng thái "đã nộp") và lần hoàn thành
-- bài kiểm tra, tới :as_of. Nhật ký chỉ có từ 13/09/2026 nên SV nộp bài mà không có dòng nhật ký vẫn có hoạt động.
SELECT user_id, MAX(ts) AS bang_chung_cuoi
FROM (
    SELECT s.userid AS user_id, s.timemodified AS ts
    FROM mdl_assign_submission s
    JOIN mdl_assign a ON a.id = s.assignment
    WHERE a.course = %(course_id)s AND s.userid = ANY(%(user_ids)s)
      AND s.status = 'submitted' AND s.timemodified <= %(as_of)s
    UNION ALL
    SELECT qa.userid, qa.timefinish
    FROM mdl_quiz_attempts qa
    JOIN mdl_quiz q ON q.id = qa.quiz
    WHERE q.course = %(course_id)s AND qa.userid = ANY(%(user_ids)s)
      AND qa.state = 'finished' AND qa.timefinish > 0 AND qa.timefinish <= %(as_of)s
) x
GROUP BY user_id
