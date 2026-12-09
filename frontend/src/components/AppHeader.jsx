import { Button, Dropdown } from "antd";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";

const ROLE_LABEL = { ADMIN: "Quản trị viên", TEACHER: "Giảng viên" };

/**
 * Logo thanh tiêu đề – phỏng theo logo trang đăng nhập (assets/login/logo-dlu-lms.png): quyển sách mở, cây thông
 * Đà Lạt và mũi tên tăng trưởng; vẽ lại bằng SVG trên ô nền sáng để đọc rõ trên nền tối của thanh tiêu đề.
 */
function LogoMark() {
  return (
    <svg className="app-logo-mark" viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="9" fill="#f8fafc" />
      {/* sách mở: bìa vàng, trang xanh đậm */}
      <path d="M4.5 21.5c5-1.4 10.2-.6 15.5 2.6v10.4c-5.3-3.1-10.5-3.9-15.5-2.5z" fill="#d6a63a" />
      <path d="M35.5 21.5c-5-1.4-10.2-.6-15.5 2.6v10.4c5.3-3.1 10.5-3.9 15.5-2.5z" fill="#c4932a" />
      <path d="M6.5 20.5c4.5-1 9 0 13.5 2.6v9.2c-4.5-2.6-9-3.4-13.5-2.5z" fill="#1d3f72" />
      <path d="M33.5 20.5c-4.5-1-9 0-13.5 2.6v9.2c4.5-2.6 9-3.4 13.5-2.5z" fill="#24508f" />
      {/* cây thông mọc từ gáy sách */}
      <path d="M20 4 15.6 10.4h2.6l-3.6 5h3.2l-3 4.2h10.4l-3-4.2h3.2l-3.6-5h2.6z" fill="#2f8f5b" />
      <rect x="19.1" y="19.4" width="1.8" height="3.4" fill="#6b4f2a" />
      {/* cột biểu đồ + mũi tên tăng trưởng trên trang phải */}
      <rect x="23.4" y="25.6" width="2.2" height="4" rx=".4" fill="#7fd3a6" />
      <rect x="26.6" y="23.8" width="2.2" height="5.4" rx=".4" fill="#7fd3a6" />
      <rect x="29.8" y="21.8" width="2.2" height="7" rx=".4" fill="#7fd3a6" />
      <path d="M22.8 21.6 27 18l2.4 1.8 5.4-5.6" stroke="#2f8f5b" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M31.6 13.8h3.4v3.4" stroke="#2f8f5b" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Mục menu có nhánh con (vd "Hệ thống"): mở danh sách liên kết, sáng lên khi đang ở một trang con. */
function NavGroup({ label, children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const active = children.some((c) => pathname.startsWith(c.to));
  return (
    <Dropdown trigger={["click"]}
      menu={{ items: children.map((c) => ({ key: c.to, label: c.label })), selectedKeys: [pathname],
        onClick: ({ key }) => navigate(key) }}>
      <a href="#" role="button" className={active ? "active" : undefined} onClick={(e) => e.preventDefault()}>
        {label}
      </a>
    </Dropdown>
  );
}

export default function AppHeader({ links, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = user.role === "ADMIN" ? "/admin" : "/teacher";
  const menu = {
    items: [
      { key: "who", label: `${user.full_name ?? user.username} – ${ROLE_LABEL[user.role]}`, disabled: true },
      { type: "divider" },
      { key: "account", label: "Tài khoản & đổi mật khẩu" },
      { key: "help", label: "Hướng dẫn sử dụng" },
      { type: "divider" },
      { key: "logout", label: "Đăng xuất", danger: true },
    ],
    onClick: ({ key }) => {
      if (key === "logout") logout();
      else if (key === "account") navigate(`${base}/account`);
      else if (key === "help") navigate(`${base}/help`);
    },
  };
  return (
    <header className="app-header">
      <div className="app-logo"><LogoMark /><span className="app-logo-text">DLU <b>LMS</b> Analytics</span></div>
      {children}
      <nav className="app-nav" aria-label="Điều hướng chính">
        {links.map((link) => (link.children
          ? <NavGroup key={link.label} label={link.label}>{link.children}</NavGroup>
          : <NavLink key={link.to} to={link.to} end={link.end}
            className={({ isActive }) => (isActive || link.match?.some((m) => pathname.startsWith(m)) ? "active" : undefined)}>
            {link.label}</NavLink>))}
      </nav>
      <div className="app-header-meta">
        <Dropdown menu={menu} trigger={["click"]}>
          <Button type="text" style={{ color: "#fff" }} aria-label="Tài khoản">{user.full_name ?? user.username}</Button>
        </Dropdown>
      </div>
    </header>
  );
}
