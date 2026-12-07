-- Admin 1.2 – lưu lượng theo giờ địa phương trong [:from_ts, :to_ts) (SPEC 1.4)
-- Tính lại TOÀN BỘ các giờ bị ảnh hưởng (không cộng dồn) để COUNT(DISTINCT userid) luôn đúng khi chạy lại.
-- Lượt hoạt động / người dùng chỉ tính hoạt động của người dùng thật (đề xuất mục 5, kế hoạch E1.04): bỏ sự kiện không
-- gắn người dùng (userid = 0), sự kiện do tác vụ tự động (origin 'cli') và do khôi phục khóa học (origin 'restore').
-- Số lần đăng nhập / đăng nhập lỗi vẫn đếm mọi sự kiện (đăng nhập lỗi thường có userid = 0).
SELECT date_trunc('hour', to_timestamp(l.timecreated) AT TIME ZONE :tz)  AS stat_hour,
       COUNT(*) FILTER (WHERE l.userid > 0 AND COALESCE(l.origin, '') NOT IN ('cli', 'restore'))
                                                                        AS total_requests,
       COUNT(DISTINCT l.userid) FILTER (WHERE l.userid > 0 AND COALESCE(l.origin, '') NOT IN ('cli', 'restore'))
                                                                        AS unique_users,
       COUNT(*) FILTER (WHERE l.eventname = :login_event)               AS login_count,
       COUNT(*) FILTER (WHERE l.eventname = :failed_login_event)        AS failed_login_count,
       COUNT(*) FILTER (WHERE l.origin = 'ws')                          AS ws_requests
FROM mdl_logstore_standard_log l
WHERE l.timecreated >= :from_ts
  AND l.timecreated <  :to_ts
GROUP BY 1
ORDER BY 1
