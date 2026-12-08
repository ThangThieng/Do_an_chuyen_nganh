/**
 * Đếm thao tác T1–T6 trên web (kế hoạch E2.03 / E8.01; quy trình: docs/do_luong/QUY_TRINH_DEM_THAO_TAC.md).
 * CHỈ XEM. Đăng nhập bằng phiên tạo sẵn (python -m tools.phien_dang_nhap admin khanhtnn).
 *
 *   node e2e/dem_thao_tac.mjs truoc      # ghi ../docs/do_luong/ket_qua_dem_truoc.csv
 *   node e2e/dem_thao_tac.mjs sau        # đường đi trên giao diện mới (E8.01) -> ket_qua_dem_sau.csv
 *
 * Mỗi câu là một hàm nhận đối tượng `c` để đếm: c.click(locator), c.type(locator, text), c.scrollTo(locator).
 * Cuộn = ceil((đáy phần tử − chiều cao khung nhìn) / chiều cao khung nhìn), 0 nếu phần tử đã thấy trọn.
 * Phiên bản "sau" sẽ thêm hàm cho đường đi mới; câu nào chưa có màn hình trả lời thì ghi "không làm được".
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const LABEL = process.argv[2] ?? "truoc";
const BASE = process.env.SHOT_BASE_URL ?? "http://localhost:5173";
const ROOT = path.resolve("..");
const VIEW = { width: 1366, height: 800 };
const COURSE = { id: 13734, short: "26120CT210201" };
const moc = (name) => JSON.parse(readFileSync(path.join(ROOT, "var", "api_moc", "gd2", `${name}.json`), "utf-8")).body;
const session = (u) => readFileSync(path.join(ROOT, "var", "phien", `${u}.json`), "utf-8");

class Counter {
  constructor(page) { this.page = page; this.clicks = 0; this.types = 0; this.scrolls = 0; this.steps = []; }
  async click(locator, note) { await locator.click(); this.clicks += 1; this.steps.push(`nhấn: ${note}`); await settle(this.page); }
  async type(locator, text, note) {
    await locator.fill(text); await locator.press("Enter"); this.types += 1; this.steps.push(`gõ: ${note}`); await settle(this.page);
  }
  async scrollTo(locator, note) {
    await this.page.evaluate(() => window.scrollTo(0, 0));
    const box = await locator.boundingBox();
    const need = box ? Math.max(0, Math.ceil((box.y + box.height - VIEW.height) / VIEW.height)) : 0;
    this.scrolls += need;
    if (need) this.steps.push(`cuộn ${need} màn hình: ${note}`);
    await locator.scrollIntoViewIfNeeded();
  }
  get total() { return this.clicks + this.types + this.scrolls; }
}

async function settle(page) { await page.waitForLoadState("networkidle"); await page.waitForTimeout(600); }

async function switchCourse(c) {
  await c.click(c.page.locator('.ant-select[aria-label="Chọn môn học"]'), "ô chọn môn");
  await c.click(c.page.locator(".ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option")
    .filter({ hasText: COURSE.short }).first(), `môn ${COURSE.id}`);
}

const studentCode = moc("teacher_student_detail").student_code;
const inactiveCount = moc("teacher_students").items
  .filter((s) => s.days_since_last_access === null || s.days_since_last_access >= 14).length;

const TASKS = [
  {
    id: "T1", user: "khanhtnn", start: "/teacher", tuTinh: "Không",
    run: async (c) => {
      await switchCourse(c);
      await c.scrollTo(c.page.locator(".ant-table-tbody tr.ant-table-row").nth(4), "dòng thứ 5 của bảng cảnh báo");
    },
  },
  {
    id: "T2", user: "khanhtnn", start: "/teacher", tuTinh: "Không",
    run: async (c) => {
      await switchCourse(c);
      await c.type(c.page.getByPlaceholder("Tìm MSSV / tên"), studentCode, "MSSV của em");
      await c.click(c.page.locator(".ant-table-tbody tr.ant-table-row").first(), "dòng của em");
      await c.page.getByText(/Lý do:/).first().waitFor();
    },
  },
  {
    id: "T3", user: "khanhtnn", start: "/teacher", tuTinh: "Có",
    run: async (c) => {
      await switchCourse(c);
      const n = moc("teacher_students").total;
      c.extra = 2 * n;           // mở + đóng cửa sổ chi tiết của từng em (không chạy thật)
      c.note = `Không có màn hình theo từng bài; cách gần nhất: mở / đóng cửa sổ chi tiết của ${n} em rồi tự đếm`;
    },
  },
  {
    id: "T4", user: "admin", start: "/admin", tuTinh: "Có",
    run: async (c) => {
      await c.scrollTo(c.page.locator(".ant-table").filter({ hasText: "% Nguy cơ cao" }).first(), "bảng so sánh bộ môn");
      c.note = "So 3 số ở cột % Nguy cơ cao";
    },
  },
  {
    id: "T5", user: "khanhtnn", start: "/teacher", tuTinh: "Có",
    run: async (c) => {
      await switchCourse(c);
      const header = c.page.locator("th").filter({ hasText: "Hoạt động cuối" }).first();
      await c.click(header, "tiêu đề cột Hoạt động cuối");
      const first = async () => (await c.page.locator(".ant-table-tbody tr.ant-table-row").first().innerText());
      if (!/Chưa có hoạt động|\d{2,} ngày/.test(await first())) await c.click(header, "tiêu đề cột lần 2 (đảo chiều)");
      await c.scrollTo(c.page.locator(".ant-table-tbody tr.ant-table-row").nth(Math.max(0, inactiveCount - 1)),
        `dòng cuối có ≥ 14 ngày (${inactiveCount} em)`);
      c.note = `Đọc từng dòng, đối chiếu với 14 ngày (${inactiveCount} em)`;
    },
  },
  {
    id: "T6", user: "admin", start: "/admin", tuTinh: "Không",
    run: async (c) => {
      await c.scrollTo(c.page.getByText(/Vắng nhất:/).first(), "dòng Vắng nhất của khối Giờ đông / giờ vắng");
    },
  },
];

// ----------------------------------------------------------------------------- web sau (E8.01)
const conclusionOf = (page, question) => page.locator(`[data-question="${question}"] [data-role="conclusion"]`).first();
async function readConclusion(c, question, note) {
  const loc = conclusionOf(c.page, question);
  await loc.waitFor();
  await c.scrollTo(loc, note);
  c.answer = (await loc.innerText()).trim();
}

const TASKS_SAU = [
  {
    id: "T1", user: "khanhtnn", start: "/teacher", tuTinh: "Không",
    run: async (c) => {
      await switchCourse(c);
      await c.scrollTo(c.page.locator(".ant-table-tbody tr.ant-table-row").nth(4), "dòng thứ 5 của bảng (xếp: mức → số lý do → ngày chưa vào)");
    },
  },
  {
    id: "T2", user: "khanhtnn", start: "/teacher", tuTinh: "Không",
    run: async (c) => {
      await switchCourse(c);
      await c.type(c.page.getByPlaceholder("Tìm MSSV / tên"), studentCode, "MSSV của em");
      await c.click(c.page.locator(".ant-table-tbody tr.ant-table-row").first(), "dòng của em");
      await c.page.getByText(/Lý do:/).first().waitFor();
      c.answer = (await c.page.locator(".ant-modal .ant-alert-message").first().innerText()).trim();
    },
  },
  {
    id: "T3", user: "khanhtnn", start: "/teacher", tuTinh: "Không",
    run: async (c) => {
      await switchCourse(c);
      await c.click(c.page.getByRole("link", { name: "Tiến độ lớp" }), "menu Tiến độ lớp");
      await readConclusion(c, "Bài nào cả lớp đang bỏ, em nào hay thiếu?", "kết luận khối SV × bài tập");
    },
  },
  {
    id: "T4", user: "admin", start: "/admin", tuTinh: "Không",
    run: async (c) => {
      await readConclusion(c, "Bộ môn nào cần chú ý?", "kết luận khối Bộ môn nào cần chú ý?");
    },
  },
  {
    id: "T5", user: "khanhtnn", start: "/teacher", tuTinh: "Có",
    run: async (c) => {
      await switchCourse(c);
      const header = c.page.locator("th").filter({ hasText: "Hoạt động cuối" }).first();
      await c.click(header, "tiêu đề cột Hoạt động cuối");
      const first = async () => (await c.page.locator(".ant-table-tbody tr.ant-table-row").first().innerText());
      if (!/Chưa có hoạt động|\d{2,} ngày/.test(await first())) await c.click(header, "tiêu đề cột lần 2 (đảo chiều)");
      await c.scrollTo(c.page.locator(".ant-table-tbody tr.ant-table-row").nth(Math.max(0, inactiveCount - 1)),
        `dòng cuối có ≥ 14 ngày (${inactiveCount} em)`);
      c.note = `Vẫn đọc từng dòng (${inactiveCount} em). Khối "Em nào không hoạt động từ tuần nào?" đếm theo tuần, không đúng mốc 14 ngày nên không dùng làm câu trả lời`;
    },
  },
  {
    id: "T6", user: "admin", start: "/admin", tuTinh: "Không",
    run: async (c) => {
      await c.click(c.page.locator(".app-nav").getByRole("link", { name: "Lưu lượng", exact: true }), "menu Lưu lượng");
      const line = c.page.locator('[data-question="Nên bảo trì vào giờ nào?"]').getByText(/Vắng nhất:/).first();
      await line.waitFor();
      await c.scrollTo(line, "dòng Đông nhất / Vắng nhất của khối Nên bảo trì vào giờ nào?");
      c.answer = (await line.innerText()).trim();
    },
  },
];

const browser = await chromium.launch({ channel: process.env.SHOT_CHANNEL ?? "chrome" });
const rows = [["cau_hoi", "moi_truong", "nhan", "go", "cuon", "tong_thao_tac", "phai_tu_tinh", "ghi_chu", "cac_buoc"]];
for (const t of (LABEL === "sau" ? TASKS_SAU : TASKS)) {
  const context = await browser.newContext({ viewport: VIEW, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  await context.addInitScript((v) => localStorage.setItem("lms.analytics.session", v), session(t.user));
  const page = await context.newPage();
  await page.goto(BASE + t.start);
  await settle(page);
  const c = new Counter(page);
  await t.run(c);
  const total = c.total + (c.extra ?? 0);
  rows.push([t.id, `web_${LABEL}`, c.clicks, c.types, c.scrolls, c.extra ? `${total} (ước tính)` : total, t.tuTinh,
    [c.note, c.answer && `Câu trả lời trên màn hình: "${c.answer}"`].filter(Boolean).join(". "), c.steps.join(" | ")]);
  console.log(`${t.id}: ${total} thao tác (nhấn ${c.clicks}, gõ ${c.types}, cuộn ${c.scrolls}${c.extra ? `, +${c.extra} ước tính` : ""})`);
  await context.close();
}
await browser.close();
const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
const out = path.join(ROOT, "docs", "do_luong", `ket_qua_dem_${LABEL}.csv`);
writeFileSync(out, "\uFEFF" + csv, "utf-8");
console.log(`Đã ghi ${out}`);
