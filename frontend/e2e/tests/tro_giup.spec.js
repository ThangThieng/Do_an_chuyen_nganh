/** Kế hoạch E8.06 – trang Trợ giúp mô tả giao diện mới, không còn mô tả khối đã bỏ (biểu đồ tròn, thẻ online, "Tỷ lệ tương tác"). */
import { expect, test } from "@playwright/test";
import { ADMIN, TEACHER, login, requirePassword } from "./helpers.js";

const REMOVED = [/biểu đồ tròn/i, /tỷ lệ tương tác/i, /online hiện tại/i, /Diễn biến mức rủi ro/i, /Toàn trường ›/];

test.beforeEach(() => requirePassword(test));

async function openAll(page) {
  // Mở mọi mục của Collapse để kiểm toàn bộ nội dung hướng dẫn (chờ trang tải xong: mục đầu mở sẵn)
  await expect(page.locator(".help-body .ant-collapse-item-active").first()).toBeVisible();
  const headers = page.locator(".help-body .ant-collapse-item:not(.ant-collapse-item-active) > .ant-collapse-header");
  for (let n = await headers.count(); n > 0; n = await headers.count()) await headers.first().click();
}

test("Trợ giúp quản trị viên: khối mới, không còn khối đã bỏ", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto("/admin/help");
  await openAll(page);
  const body = page.locator(".help-body").first();
  for (const q of ["Khoa có bao nhiêu sinh viên cần giúp?", "Môn nào nhiều sinh viên Nguy cơ cao nhất?",
    "Đông nhất và vắng nhất vào lúc nào?", "Nên bảo trì vào giờ nào?"]) await expect(body).toContainText(q);
  await expect(body).toContainText("mức độ dùng Moodle");
  const text = await body.innerText();
  for (const re of REMOVED) expect(text, String(re)).not.toMatch(re);
});

test("Trợ giúp giảng viên: khối mới, không còn khối đã bỏ", async ({ page }) => {
  await login(page, TEACHER);
  await page.goto("/teacher/help");
  await openAll(page);
  const body = page.locator(".help-body").first();
  for (const q of ["Các em bị cảnh báo vì lý do gì?", "Em nào cần liên hệ trước?", "Bài nào cả lớp đang bỏ, em nào hay thiếu?",
    "Em nào không hoạt động từ tuần nào?", "Nội dung nào sinh viên bỏ qua?"]) await expect(body).toContainText(q);
  const text = await body.innerText();
  for (const re of REMOVED) expect(text, String(re)).not.toMatch(re);
});
