-- =============================================================================
-- V010 – Bỏ các bảng không còn dùng trong CSDL nguồn (dữ liệu Moodle thật, 17/11/2026)
--   mdl_messages, mdl_message_conversations, mdl_message_conversation_members, mdl_user_preferences (V005):
--     trước đây máy chủ Moodle mô phỏng ghi tin nhắn vào đây; nay nó ghi vào CSDL riêng moodle_stub
--     (tools/moodle_ws_stub) nên CSDL nguồn chỉ còn là bản sao dữ liệu thật, không bị ghi thêm.
--   mdl_page (V003): chỉ dùng cho dữ liệu mô phỏng, không có trong bản xuất CSV và không chức năng nào đọc.
-- Các bảng đều trống khi bỏ.
-- =============================================================================
DROP TABLE IF EXISTS mdl_messages;
DROP TABLE IF EXISTS mdl_message_conversation_members;
DROP TABLE IF EXISTS mdl_message_conversations;
DROP TABLE IF EXISTS mdl_user_preferences;
DROP TABLE IF EXISTS mdl_page;
