"""
Chụp / so JSON của các API dùng ở mục 3 đề xuất (kế hoạch E2.05, Phần F2). Chỉ gọi GET.

    python -m tools.chup_api --ten gd2                       # ghi var/api_moc/gd2/<tên>.json
    python -m tools.chup_api --so gd2 [--cho-phep criteria --cho-phep reason_combos ...]

Bỏ các trường đổi theo thời gian chạy (data_updated_at, generated_at, jobs, latest run). Khi so, mọi khác biệt ngoài các
khóa ở --cho-phep (khóa ở bất kỳ độ sâu nào) đều bị báo. Mã thoát 0 = không có khác biệt ngoài danh sách cho phép.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from database.config import PROJECT_ROOT

LIST_FILE = Path(__file__).with_name("chup_api_danh_sach.json")
OUT_DIR = PROJECT_ROOT / "var" / "api_moc"
VOLATILE = {"data_updated_at", "generated_at", "jobs", "expires_in"}
ADMIN_ID, TEACHER_ID = 2, 12137          # admin; khanhtnn – giảng viên môn 13734


def normalize(value, drop: set[str]):
    if isinstance(value, dict):
        return {k: normalize(v, drop) for k, v in sorted(value.items()) if k not in drop}
    if isinstance(value, list):
        return [normalize(v, drop) for v in value]
    return value


def capture() -> dict[str, object]:
    from fastapi.testclient import TestClient

    from backend.app.core.security import create_access_token
    from backend.app.main import app

    headers = {vai: {"Authorization": f"Bearer {create_access_token(uid, role)[0]}"}
               for vai, uid, role in (("admin", ADMIN_ID, "ADMIN"), ("teacher", TEACHER_ID, "TEACHER"))}
    out = {}
    with TestClient(app) as client:
        for e in json.loads(LIST_FILE.read_text(encoding="utf-8"))["endpoints"]:
            r = client.get("/api/v1" + e["url"], headers=headers[e["vai"]])
            out[e["ten"]] = {"status": r.status_code, "body": normalize(r.json(), VOLATILE)}
    return out


def diff(a, b, path: str, allowed: set[str], found: list[str]) -> None:
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(a.keys() | b.keys()):
            if k in allowed:
                continue
            if k not in a or k not in b:
                found.append(f"{path}.{k}: {'thêm' if k not in a else 'mất'}")
            else:
                diff(a[k], b[k], f"{path}.{k}", allowed, found)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            found.append(f"{path}: số phần tử {len(a)} -> {len(b)}")
        for i, (x, y) in enumerate(zip(a, b)):
            diff(x, y, f"{path}[{i}]", allowed, found)
    elif a != b:
        found.append(f"{path}: {str(a)[:60]} -> {str(b)[:60]}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Chụp / so JSON API (chỉ GET)")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--ten")
    group.add_argument("--so")
    parser.add_argument("--cho-phep", action="append", default=[], help="khóa được phép khác (lặp lại)")
    parser.add_argument("--bo-qua", action="append", default=[], help="endpoint không so (thay đổi có chủ ý)")
    args = parser.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8")
    current = capture()

    if args.ten:
        folder = OUT_DIR / args.ten
        folder.mkdir(parents=True, exist_ok=True)
        for name, data in current.items():
            (folder / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=1, default=str),
                                                 encoding="utf-8")
        bad = [n for n, d in current.items() if d["status"] != 200]
        print(f"Đã chụp {len(current)} endpoint vào {folder}" + (f"; KHÔNG 200: {bad}" if bad else ""))
        return 1 if bad else 0

    folder = OUT_DIR / args.so
    problems: list[str] = []
    for name, data in current.items():
        if name in args.bo_qua:
            continue
        path = folder / f"{name}.json"
        if not path.exists():
            problems.append(f"{name}: chưa có trong mốc")
            continue
        base = json.loads(path.read_text(encoding="utf-8"))
        now = json.loads(json.dumps(data, default=str))
        found: list[str] = []
        diff(base, now, name, set(args.cho_phep), found)
        problems += found
    if problems:
        print(f"KHÁC MỐC ({len(problems)}):")
        for p in problems[:200]:
            print("  -", p)
        return 1
    print(f"ĐẠT: {len(current)} endpoint giống mốc '{args.so}' (ngoài các khóa cho phép).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
