"""
Tạo phiên đăng nhập web cho script chụp ảnh / đếm thao tác (kế hoạch E2.03, E2.04) mà KHÔNG cần và KHÔNG đổi mật khẩu:
ký JWT bằng BACKEND_JWT_SECRET trong .env (như bộ kiểm thử), lấy thông tin tài khoản qua GET /api/v1/auth/me, ghi đúng
định dạng frontend lưu trong localStorage ("lms.analytics.session").

    python -m tools.phien_dang_nhap admin khanhtnn      # ghi var/phien/<tên>.json (ngoài Git, chứa token)
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import psycopg

from database.config import PROJECT_ROOT, load_db_config

OUT_DIR = PROJECT_ROOT / "var" / "phien"


def account(username: str) -> tuple[int, str]:
    cfg = load_db_config("ANALYTICS_DB")
    with psycopg.connect(**cfg.conninfo(application_name="lms-phien")) as conn:
        conn.execute("SET default_transaction_read_only = on")
        row = conn.execute("SELECT user_id, role FROM analytics.app_user WHERE username = %s AND is_active",
                           (username,)).fetchone()
    if row is None:
        raise SystemExit(f"Không có tài khoản đang hoạt động tên {username!r}")
    return int(row[0]), str(row[1])


def main(argv: list[str]) -> int:
    from fastapi.testclient import TestClient

    from backend.app.core.security import create_access_token
    from backend.app.main import app

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with TestClient(app) as client:
        for username in argv:
            user_id, role = account(username)
            token, seconds = create_access_token(user_id, role)
            me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
            me.raise_for_status()
            session = {"token": token, "user": me.json(), "expiresAt": int(time.time() * 1000) + seconds * 1000}
            path = OUT_DIR / f"{username}.json"
            path.write_text(json.dumps(session, ensure_ascii=False), encoding="utf-8")
            print(f"{username}: {role}, hiệu lực {seconds // 60} phút -> {path}")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main(sys.argv[1:] or ["admin"]))
