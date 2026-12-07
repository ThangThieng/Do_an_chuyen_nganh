-- Đối chiếu (E1.02) – điểm chuyên cần trong sổ điểm (mục điểm do plugin Điểm danh tạo), cộng mọi mục của môn,
-- chỉ điểm đã nhập trước :as_of. Tỷ lệ có mặt = tổng (điểm − tối thiểu) / tổng (tối đa − tối thiểu).
SELECT gg.userid AS user_id,
       SUM(gg.finalgrade - gi.grademin)::float8 AS diem,
       SUM(gi.grademax - gi.grademin)::float8   AS toi_da,
       COUNT(*)                                 AS so_muc
FROM mdl_grade_items gi
JOIN mdl_grade_grades gg ON gg.itemid = gi.id
WHERE gi.courseid = %(course_id)s
  AND gi.itemtype = 'mod' AND gi.itemmodule = 'attendance'
  AND gi.gradetype = 1 AND gi.grademax > gi.grademin
  AND gg.finalgrade IS NOT NULL
  AND COALESCE(gg.timemodified, gg.timecreated, 0) <= %(as_of)s
  AND gg.userid = ANY(%(user_ids)s)
GROUP BY gg.userid
