/**
 * Chụp ảnh "trước / sau" cho kế hoạch thực hiện đề xuất (E2.04, E8.02). CHỈ XEM: không bấm gửi, lưu, khóa, sao lưu.
 * Đăng nhập bằng phiên tạo sẵn (python -m tools.phien_dang_nhap admin khanhtnn) – không cần, không đổi mật khẩu.
 *
 *   node e2e/de_xuat_shots.mjs truoc        # ảnh lưu ở ../var/anh_de_xuat/truoc (ngoài Git: có tên sinh viên thật)
 *   node e2e/de_xuat_shots.mjs sau
 * Biến tùy chọn: SHOT_BASE_URL (mặc định http://localhost:5173), SHOT_TEACHER (mặc định khanhtnn – giảng viên môn 13734),
 * SHOT_CHANNEL (mặc định chrome).
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const LABEL = process.argv[2] ?? "truoc";
const BASE = process.env.SHOT_BASE_URL ?? "http://localhost:5173";
const TEACHER = process.env.SHOT_TEACHER ?? "khanhtnn";
const OUT = path.resolve("..", "var", "anh_de_xuat", LABEL);
const SESSION_DIR = path.resolve("..", "var", "phien");
const COURSE = 13734;
const STUDENT = 38001;
const FACULTY = 2;
const WIDTHS = [{ name: "1366", width: 1366, height: 800 }, { name: "390", width: 390, height: 844 }];

const SCREENS = [
  { name: "01_tong_quan", user: "admin", url: "/admin" },
  { name: "02_bo_mon", user: "admin", url: `/admin/faculties/${FACULTY}?dept=${encodeURIComponent("Cơ sở ngành")}` },
  { name: "03_mon_hoc", user: "admin", url: `/admin/courses/${COURSE}` },
  { name: "04_luu_luong", user: "admin", url: "/admin/traffic" },
  { name: "05_bao_cao", user: "admin", url: "/admin/reports", prepare: previewRiskReport },
  { name: "06_danh_muc", user: "admin", url: "/admin/catalog" },
  { name: "07_canh_bao", user: TEACHER, url: `/teacher/courses/${COURSE}/risk` },
  { name: "08_chi_tiet_sv", user: TEACHER, url: `/teacher/courses/${COURSE}/risk?student=${STUDENT}`, modal: true },
  { name: "09_tien_do", user: TEACHER, url: `/teacher/courses/${COURSE}/progress` },
  { name: "10_thiet_lap", user: TEACHER, url: `/teacher/courses/${COURSE}/rules` },
  { name: "11_can_thiep", user: TEACHER, url: `/teacher/courses/${COURSE}/interventions` },
];

async function previewRiskReport(page) {
  await page.locator('.ant-select[aria-label="Loại báo cáo"]').click();
  await page.locator(".ant-select-dropdown:not(.ant-select-dropdown-hidden)")
    .getByTitle("Cảnh báo sinh viên nguy cơ", { exact: true }).click();
  await page.getByRole("button", { name: "Xem trước" }).click();
}

async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);          // hiệu ứng vẽ biểu đồ
}

const session = (user) => readFileSync(path.join(SESSION_DIR, `${user}.json`), "utf-8");

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.SHOT_CHANNEL ?? "chrome" });
const problems = [];
let count = 0;
for (const w of WIDTHS) {
  for (const s of SCREENS) {
    // Cửa sổ chi tiết dài hơn màn hình: dùng khung nhìn đủ cao để chụp trọn cửa sổ (không lẫn trang phía sau)
    const height = s.modal ? 4000 : w.height;
    const context = await browser.newContext({ viewport: { width: w.width, height }, locale: "vi-VN",
      timezoneId: "Asia/Ho_Chi_Minh", deviceScaleFactor: 1 });
    await context.addInitScript((value) => localStorage.setItem("lms.analytics.session", value), session(s.user));
    const page = await context.newPage();
    page.on("pageerror", (e) => problems.push(`[${s.name}@${w.name}] lỗi JavaScript: ${e.message}`));
    page.on("response", (r) => {
      if (r.url().includes("/api/") && r.status() >= 400) problems.push(`[${s.name}@${w.name}] ${r.status()} ${r.url()}`);
    });
    await page.goto(BASE + s.url);
    await settle(page);
    if (s.prepare) { await s.prepare(page); await settle(page); }
    const file = path.join(OUT, `${s.name}_${w.name}.png`);
    if (s.modal) {
      await page.locator(".ant-modal-content").screenshot({ path: file });
    } else {
      await page.screenshot({ path: file, fullPage: true });
    }
    count += 1;
    await context.close();
  }
}
await browser.close();
console.log(`Đã chụp ${count} ảnh vào ${OUT}`);
if (problems.length) {
  console.log("Lỗi ghi nhận:\n" + problems.join("\n"));
  process.exit(1);
}
