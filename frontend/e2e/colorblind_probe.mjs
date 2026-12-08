/**
 * F4 – Mô phỏng mù màu (kế hoạch E3.07, Phần F4). Chạy: node e2e/colorblind_probe.mjs   (cần web + API đang chạy,
 * phiên đăng nhập var/phien/<user>.json tạo bằng `python -m tools.phien_dang_nhap khanhtnn`).
 *  1. Chụp M1, M2, thanh 3 màu, M3 dưới deuteranopia và protanopia (CDP Emulation.setEmulatedVisionDeficiency)
 *     -> var/anh_de_xuat/mu_mau/ (ảnh có tên thật của sinh viên nên chỉ để trong var/, không đưa lên Git).
 *  2. Kiểm DOM: ô M2 có ký tự ✓ ! ✗ –; đoạn thanh 3 màu có chữ; M3 ghi chú hình chấm ▲ ■ ●.
 *  3. Thang M1: độ sáng tương đối của 5 mẫu màu chú thích sau mô phỏng (ma trận Machado 2009, mức nặng 1,0) phải giảm đều.
 * Thoát mã 1 nếu có tiêu chí không đạt.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const USER = process.env.PROBE_USER ?? "khanhtnn";
const COURSE = process.env.PROBE_COURSE ?? "13734";
const OUT = "../var/anh_de_xuat/mu_mau";
mkdirSync(OUT, { recursive: true });

// Machado, Oliveira & Fernandes (2009), mức nặng 1,0 – áp dụng trên RGB tuyến tính
const MATRIX = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
};
const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function simulatedLuminance(rgb, kind) {
  const l = rgb.map(lin);
  const s = MATRIX[kind].map((row) => Math.min(1, Math.max(0, row[0] * l[0] + row[1] * l[1] + row[2] * l[2])));
  return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
}
const parseRgb = (css) => css.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);

const fails = [];
const check = (ok, text) => { console.log(`${ok ? "ĐẠT " : "LỖI "} ${text}`); if (!ok) fails.push(text); };

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: "vi-VN" });
await ctx.addInitScript((v) => localStorage.setItem("lms.analytics.session", v), readFileSync(`../var/phien/${USER}.json`, "utf-8"));
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);

async function open(path, tab) {
  await page.goto(BASE + path);
  await page.waitForLoadState("networkidle");
  if (tab) await page.getByRole("tab", { name: tab }).click();
  await page.waitForTimeout(1000);
}

// ---- Kiểm DOM (không phụ thuộc mô phỏng)
await open(`/teacher/courses/${COURSE}/progress`);
const m2 = page.locator('[data-testid="khoi-sv-bai"] table.matrix tbody td');
const m2Texts = await m2.allInnerTexts();
check(m2Texts.length > 0 && m2Texts.every((t) => ["✓", "!", "✗", "–", ""].includes(t.trim())), `M2: ${m2Texts.length} ô đều có ký hiệu (ô trống = bài không giao)`);
check(m2Texts.filter((t) => t.trim() === "").length < m2Texts.length / 10, "M2: ô trống dưới 10%");
const swatches = await page.locator('[data-testid="khoi-sv-tuan"] .matrix-legend i').evaluateAll(
  (els) => els.slice(0, 5).map((e) => getComputedStyle(e).backgroundColor));
for (const kind of Object.keys(MATRIX)) {
  const lum = swatches.map((c) => simulatedLuminance(parseRgb(c), kind));
  const ok = lum.length === 5 && lum.every((v, i) => i === 0 || v < lum[i - 1]);
  check(ok, `M1 thang 5 mức giảm đều độ sáng (${kind}): ${lum.map((v) => v.toFixed(3)).join(" > ")}`);
}

await open(`/teacher/courses/${COURSE}`);
const segs = await page.locator('[data-role="risk-stackbar"] .risk-stackbar-seg').evaluateAll(
  (els) => els.map((e) => (e.innerText.trim() || e.getAttribute("aria-label") || "").trim()));
check(segs.length === 3 && segs.every((t) => /Nguy cơ cao|Cần lưu ý|An toàn/.test(t)), `Thanh 3 màu: mỗi đoạn có chữ (${segs.join(" | ")})`);

// ---- Chụp dưới mô phỏng
const shots = [
  ["m2", `/teacher/courses/${COURSE}/progress`, '[data-testid="khoi-sv-bai"]'],
  ["m1", `/teacher/courses/${COURSE}/progress`, '[data-testid="khoi-sv-tuan"]'],
  ["thanh3mau", `/teacher/courses/${COURSE}`, '[data-role="risk-stackbar"]'],
  ["m3", `/teacher/courses/${COURSE}`, '[data-role="quadrant"]', "Biểu đồ 4 ô"],
];
for (const kind of ["none", ...Object.keys(MATRIX)]) {
  await cdp.send("Emulation.setEmulatedVisionDeficiency", { type: kind });
  for (const [name, path, sel, tab] of shots) {
    await open(path, tab);
    const el = page.locator(sel).first();
    if (name === "m3") {
      const note = await el.innerText();
      check(/▲/.test(note) && /■/.test(note) && /●/.test(note), `M3 (${kind}): chú thích hình chấm ▲ ■ ●`);
    }
    await el.screenshot({ path: `${OUT}/${name}_${kind}.png` });
  }
}
await browser.close();
console.log(fails.length ? `\nKHÔNG ĐẠT: ${fails.length} tiêu chí` : `\nĐẠT tất cả. Ảnh ở ${OUT}`);
process.exit(fails.length ? 1 : 0);
