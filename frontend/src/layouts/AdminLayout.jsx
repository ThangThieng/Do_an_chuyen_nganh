import { Outlet } from "react-router-dom";
import AppHeader from "../components/AppHeader.jsx";

/**
 * Menu chính: Tổng quan · Lưu lượng · Báo cáo · Danh mục · Người dùng · Trợ giúp. Đổi mật khẩu/Đăng xuất nằm ở menu tài khoản.
 * 09/12/2026: Nhật ký ETL (/admin/etl), Sao lưu & phục hồi (/admin/backups), Kênh gửi tin (/admin/channels) là việc vận hành
 * kỹ thuật -> ẩn khỏi menu theo yêu cầu; trang và API vẫn giữ, mở bằng đường dẫn trực tiếp.
 */
const LINKS = [
  { to: "/admin", label: "Tổng quan", end: true, match: ["/admin/faculties", "/admin/courses"] },
  { to: "/admin/traffic", label: "Lưu lượng" },
  { to: "/admin/reports", label: "Báo cáo" },
  { to: "/admin/catalog", label: "Danh mục" },
  { to: "/admin/users", label: "Người dùng" },
  { to: "/admin/help", label: "Trợ giúp" },
];

export default function AdminLayout() {
  return (
    <>
      <AppHeader links={LINKS} />
      <main className="page"><Outlet /></main>
    </>
  );
}
