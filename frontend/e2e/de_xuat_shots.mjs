/**
 * Chụp ảnh "trước / sau" cho kế hoạch thực hiện đề xuất (E2.04, E8.02). CHỈ XEM: không bấm gửi, lưu, khóa, sao lưu.
 * Đăng nhập bằng phiên tạo sẵn (python -m tools.phien_dang_nhap admin khanhtnn) – không cần, không đổi mật khẩu.
 *
 *   node e2e/de_xuat_shots.mjs truoc        # ảnh lưu ở ../var/anh_de_xuat/truoc (ngoài Git: có tên sinh viên thật)
 *   node e2e/de_xuat_shots.mjs sau
 * Biến tùy chọn: SHOT_BASE_URL (mặc định http://localhost:5173), SHOT_TEACHER (mặc định khanhtnn – giảng viên môn 13734),
 * SHOT_CHANNEL (mặc định chrome).
 * SHOT_MASK=1 (quyết định B-13, E8.02): trước khi chụp, thay họ tên / MSSV / email sinh viên trên trang bằng "Sinh viên k",
 *   "SV-k", "sv-k@…" (k cố định theo user_id nên ảnh trước và sau khớp nhau); ảnh lưu ở ../var/anh_de_xuat/<nhãn>_che_ten.
 *   Danh sách lấy từ API (/admin/courses/{id}/risk-students của mọi môn). Tên giảng viên giữ nguyên.
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const LABEL = process.argv[2] ?? "truoc";
const BASE = process.env.SHOT_BASE_URL ?? "http://localhost:5173";
const TEACHER = process.env.SHOT_TEACHER ?? "khanhtnn";
const MASK = process.env.SHOT_MASK === "1";
const OUT = path.resolve("..", "var", "anh_de_xuat", MASK ? `${LABEL}_che_ten` : LABEL);
const API = process.env.SHOT_API_URL ?? "http://localhost:8000/api/v1";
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

/** Bảng thay thế [chuỗi thật, chuỗi che] – dài trước ngắn để tên dài không bị thay dở. */
async function maskTable() {
  const token = JSON.parse(session("admin")).token;
  const get = async (url) => (await fetch(API + url, { headers: { Authorization: `Bearer ${token}` } })).json();
  const courses = (await get(`/admin/enrollment/faculties/${FACULTY}/courses`)).items;
  const people = new Map();
  for (const c of courses) {
    const body = await get(`/admin/courses/${c.course_id}/risk-students?page_size=200`);
    for (const st of body.items ?? []) people.set(st.user_id, st);
  }
  const ids = [...people.keys()].sort((a, b) => a - b);
  const pairs = [];
  ids.forEach((id, i) => {
    const st = people.get(id);
    if (st.student_name) pairs.push([st.student_name, `Sinh viên ${i + 1}`]);
    if (st.student_code) pairs.push([st.student_code, `SV-${String(i + 1).padStart(4, "0")}`]);
    if (st.email) pairs.push([st.email, `sv-${i + 1}@example.edu.vn`]);
  });
  return pairs.filter(([real]) => real.length >= 4).sort((a, b) => b[0].length - a[0].length);
}

async function applyMask(page, pairs) {
  await page.evaluate((list) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      let t = n.nodeValue;
      if (!t || t.trim().length < 4) continue;
      for (const [real, fake] of list) if (t.includes(real)) t = t.split(real).join(fake);
      if (t !== n.nodeValue) n.nodeValue = t;
    }
    for (const el of document.querySelectorAll("[title], [aria-label]")) {
      for (const attr of ["title", "aria-label"]) {
        let v = el.getAttribute(attr);
        if (!v) continue;
        for (const [real, fake] of list) if (v.includes(real)) v = v.split(real).join(fake);
        el.setAttribute(attr, v);
      }
    }
  }, pairs);
}

mkdirSync(OUT, { recursive: true });
const maskPairs = MASK ? await maskTable() : null;
if (MASK) console.log(`Che ${maskPairs.length} chuỗi (họ tên, MSSV, email sinh viên)`);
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
    if (MASK) await applyMask(page, maskPairs);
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
