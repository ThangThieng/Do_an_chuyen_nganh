import { Alert, Button, Form, Input } from "antd";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { errorMessage } from "../api/client.js";
import { homePath, useAuth } from "../auth/AuthContext.jsx";
import logoUrl from "../assets/login/logo-dlu-lms.png";
import "./LoginPage.css";

// Biểu tượng nét mảnh theo mẫu thiết kế (không dùng bộ icon nét đậm của antd)
const UserIcon = () => (
  <svg className="login-icon" viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="8" r="4.2" />
    <path d="M4.5 20.5c.6-4 3.7-6.3 7.5-6.3s6.9 2.3 7.5 6.3" />
  </svg>
);

const KeyIcon = () => (
  <svg className="login-icon login-key" viewBox="0 0 24 24" aria-hidden>
    <circle cx="15" cy="9" r="5.3" />
    <circle cx="16.4" cy="7.6" r="1.3" />
    <path d="M11.2 12.8 3.6 20.4M5.9 18.1l2.4 2.4M8.3 15.7l1.9 1.9" />
  </svg>
);

const EyeIcon = ({ open }) => (
  <svg className="login-icon login-eye" viewBox="0 0 24 24" aria-hidden>
    <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3.1" />
    {open && <path d="M4 20 20 4" />}
  </svg>
);

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={homePath(user)} replace />;

  async function onFinish({ username, password }) {
    setSubmitting(true);
    setError(null);
    try {
      const signedIn = await login(username.trim(), password);
      const from = location.state?.from;
      const allowed = from && from.startsWith(signedIn.role === "ADMIN" ? "/admin" : "/teacher");
      navigate(allowed ? from : homePath(signedIn), { replace: true });
    } catch (err) {
      setError(await errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-scene">
      <main className="login-panel">
        <header className="login-brand">
          <img className="login-logo" src={logoUrl} alt="Logo DLU LMS" />
          <div className="login-brand-text">
            <h1 className="login-title">LMS ANALYTICS</h1>
            <div className="login-subtitle">Trực quan hóa dữ liệu Moodle</div>
          </div>
        </header>
        <hr className="login-divider" />

        {error && <Alert className="login-alert" type="error" showIcon message={error} />}

        <Form className="login-form" layout="vertical" onFinish={onFinish} requiredMark={false}
              disabled={submitting}>
          <Form.Item label="Tên đăng nhập" name="username"
                     rules={[{ required: true, message: "Nhập tên đăng nhập" }]}>
            <Input prefix={<UserIcon />} autoComplete="username" autoFocus />
          </Form.Item>
          <Form.Item label="Mật khẩu" name="password" rules={[{ required: true, message: "Nhập mật khẩu" }]}>
            <Input.Password prefix={<KeyIcon />} autoComplete="current-password"
                            iconRender={(visible) => <EyeIcon open={visible} />} />
          </Form.Item>
          <Button className="login-submit" type="primary" htmlType="submit" block loading={submitting}>
            Đăng nhập
          </Button>
        </Form>

        <footer className="login-footer">© Khoa Công nghệ Thông tin • Trường Đại học Đà Lạt</footer>
      </main>
    </div>
  );
}
