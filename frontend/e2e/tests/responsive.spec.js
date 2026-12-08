/** Responsive (SPEC 6.3): 1920, 1366, 768, 390 px – biểu đồ co giãn trong khung, trang không cuộn ngang, bảng cuộn trong khung. */
import { expect, test } from "@playwright/test";
import { ADMIN, COURSE, FACULTY, TEACHER, horizontalOverflow, login, requirePassword, waitForCharts } from "./helpers.js";

const WIDTHS = [1920, 1366, 768, 390];
// Số biểu đồ canvas tối thiểu (sau giai đoạn 5–6: thanh 3 màu, ma trận, dòng thời gian vẽ bằng HTML, không phải canvas)
// path: đi thẳng URL · nav: nhấn liên kết menu (trang theo môn đang chọn của giảng viên)
const PAGES = [
  { name: "admin-tong-quan", user: ADMIN, path: "/admin", charts: 4, ready: "Tổng môn học" },
  { name: "admin-khoa", user: ADMIN, path: `/admin/faculties/${FACULTY}`, charts: 3, ready: "Danh sách môn" },
  { name: "admin-mon-hoc", user: ADMIN, path: `/admin/courses/${COURSE}`, charts: 1, ready: "Bảng cảnh báo" },
  { name: "admin-luu-luong", user: ADMIN, path: "/admin/traffic", charts: 2, ready: "Đông nhất và vắng nhất vào lúc nào?" },
  { name: "gv-canh-bao", user: TEACHER, path: `/teacher/courses/${COURSE}/risk`, charts: 1, ready: "Em nào cần liên hệ trước?" },
  { name: "gv-tien-do", user: TEACHER, path: `/teacher/courses/${COURSE}/progress`, charts: 1, ready: "Nội dung nào sinh viên bỏ qua?" },
  { name: "gv-thiet-lap-canh-bao", user: TEACHER, path: `/teacher/courses/${COURSE}/rules`, charts: 0, ready: "Nếu lưu luật này, bao nhiêu em đổi mức?" },
  { name: "gv-can-thiep", user: TEACHER, nav: "Can thiệp", charts: 0, ready: "Cần liên hệ" },
];

for (const width of WIDTHS) {
  for (const target of PAGES) {
    test(`${target.name} @ ${width}px`, async ({ page }, testInfo) => {
      requirePassword(test);
      await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      await login(page, target.user);
      if (target.path) await page.goto(target.path);
      else await page.getByRole("link", { name: target.nav }).click();
      await expect(page.getByText(target.ready, { exact: true }).first()).toBeVisible();
      if (target.charts) await waitForCharts(page, target.charts);
      else await page.waitForLoadState("networkidle");

      expect(await horizontalOverflow(page), "trang không được cuộn ngang").toBeLessThanOrEqual(1);
      const canvases = await page.locator("canvas").evaluateAll((els) => els.map((c) => c.getBoundingClientRect().width));
      for (const w of canvases) {
        expect(w).toBeGreaterThan(0);
        expect(w).toBeLessThanOrEqual(width);
      }
      await expect(page.locator(".app-nav a").first()).toBeInViewport();
      await testInfo.attach(`${target.name}-${width}`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    });
  }
}
