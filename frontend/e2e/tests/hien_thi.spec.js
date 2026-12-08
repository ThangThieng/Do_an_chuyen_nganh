/** Kế hoạch giai đoạn 4 – sửa cách hiển thị (H1, H2, H5, H6, H7, H9) trên dữ liệu thật. */
import { expect, test } from "@playwright/test";
import { ADMIN, COURSE, TEACHER, login, requirePassword } from "./helpers.js";

const NO_ATTENDANCE_COURSE = Number(process.env.E2E_COURSE_NO_ATTENDANCE ?? 13566);

test.beforeEach(() => requirePassword(test));

test("H1: đồng hồ cố định thì không tự gọi lại KPI", async ({ page }) => {
  await page.clock.install();
  await login(page, ADMIN);
  let calls = 0;
  page.on("request", (r) => { if (r.url().includes("/admin/overview/kpis")) calls += 1; });
  await page.goto("/admin");
  await page.waitForLoadState("networkidle");
  const before = calls;
  await page.clock.fastForward("02:30");
  await page.waitForTimeout(500);
  expect(calls).toBe(before);
});

test("H2: không còn chữ 'hôm nay' khi đồng hồ cố định", async ({ page }) => {
  await login(page, ADMIN);
  for (const path of ["/admin", "/admin/traffic"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("main")).not.toContainText(/hôm nay/i);
  }
});

test("H5: môn không có chuyên cần không có cột Vắng; môn có chuyên cần thì có", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(`/admin/courses/${NO_ATTENDANCE_COURSE}`);
  await expect(page.locator(".ant-table-thead th").first()).toBeVisible();
  await expect(page.locator(".ant-table-thead th", { hasText: /^Vắng/ })).toHaveCount(0);
  await page.goto(`/admin/courses/${COURSE}`);
  await expect(page.locator(".ant-table-thead th", { hasText: /^Vắng/ }).first()).toBeVisible();
});

test("H6: một khoa thì thanh cấp là Khoa › Bộ môn › Môn học › Sinh viên", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(`/admin/courses/${COURSE}`);
  const crumb = page.locator("[data-role=level-crumb]");
  await expect(crumb).toContainText("Bộ môn:");
  await expect(crumb).not.toContainText("Toàn trường");
});

test("H7: bảng cảnh báo tối đa 7 cột, có dòng Xếp theo, cột điểm nằm trong Thêm cột", async ({ page }) => {
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/risk`);
  await expect(page.locator("[data-role=sort-line]")).toContainText("Xếp theo: mức → số lý do → số ngày chưa vào môn");
  const headers = page.locator("[data-testid=bang-canh-bao] .ant-table-thead th:not(.ant-table-cell-scrollbar)");
  await expect(headers.first()).toBeVisible();
  expect(await headers.count()).toBeLessThanOrEqual(7);
  await expect(page.getByRole("button", { name: /Thêm cột/ })).toBeVisible();
  await expect(page.locator("[data-testid=bang-canh-bao]")).toContainText("Đỏ vì:");
});

test("H9: huy hiệu độ phủ tiêu chí ở đầu trang Cảnh báo", async ({ page }) => {
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/risk`);
  await expect(page.locator("[data-role=coverage-badge]")).toContainText(/Đánh giá [123]\/3 tiêu chí/);
});
