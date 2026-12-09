-- Sinh viên ghi danh hợp lệ + thông tin hiển thị (MSSV, họ tên, email) + ngày bắt đầu ghi danh
WITH student_enrol AS ({{student_enrol}})
SELECT se.course_id,
       se.user_id,
       -- MSSV: idnumber; nếu trường không dùng idnumber thì lấy cụm 7 chữ số trong username
       COALESCE(NULLIF(u.idnumber, ''), substring(u.username from '(?<![0-9])[0-9]{7}(?![0-9])')) AS student_code,
       u.lastname,
       u.firstname,
       NULLIF(u.email, '')    AS email,
       -- Ngày bắt đầu ghi danh (luật v2: bài có hạn trước ngày này không tính cho SV; cửa sổ quan sát C2).
       -- Có một ghi danh không giới hạn ngày bắt đầu (timestart = 0) thì coi như vào lớp từ đầu -> NULL.
       (SELECT NULLIF(MIN(ue.timestart), 0)
        FROM mdl_user_enrolments ue
        JOIN mdl_enrol e ON e.id = ue.enrolid AND e.status = 0
        WHERE e.courseid = se.course_id AND ue.userid = se.user_id AND ue.status = 0
          AND ue.timestart <= :as_of AND (ue.timeend = 0 OR ue.timeend > :as_of)) AS enrol_start
FROM student_enrol se
JOIN mdl_user u ON u.id = se.user_id
ORDER BY se.course_id, se.user_id
