/**
 * Kế hoạch Phần F3 – mỗi màn hình ở mục 3 của đề xuất: đúng số khối, đúng thứ tự tiêu đề câu hỏi, có câu hỏi chính của
 * trang, có dòng phạm vi dữ liệu, không cuộn ngang ở 1366 px và 390 px. Danh sách khối cập nhật theo từng giai đoạn.
 */
import { expect, test } from "@playwright/test";
import { ADMIN, COURSE, TEACHER, horizontalOverflow, login, requirePassword } from "./helpers.js";

const SCREENS = [
  { name: "tong-quan", user: ADMIN, path: "/admin", scope: true, blocks: [
    "Khoa có bao nhiêu sinh viên cần giúp?", "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?",
  ] },
  { name: "canh-bao", user: TEACHER, path: `/teacher/courses/${COURSE}/risk`, scope: true, blocks: [
    "Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?", "Em nào cần liên hệ trước?",
  ] },
  { name: "luu-luong", user: ADMIN, path: "/admin/traffic", scope: true, blocks: [
    "Đông nhất và vắng nhất vào lúc nào?", "Hệ thống bận theo giờ ra sao?",
    "Nên bảo trì vào giờ nào?", "10 giờ đông người nhất là khi nào?",
  ] },
  { name: "tien-do", user: TEACHER, path: `/teacher/courses/${COURSE}/progress`, scope: true, blocks: [
    "Lớp đang học thế nào?", "Nội dung nào sinh viên bỏ qua?",
    "Bao nhiêu sinh viên hoạt động mỗi tuần?", "Tỷ lệ nộp bài thay đổi thế nào?",
  ] },
  { name: "can-thiep", user: TEACHER, path: `/teacher/courses/${COURSE}/interventions`, scope: true, blocks: [
    "Em nào Nguy cơ cao chưa được liên hệ?",
  ] },
  { name: "bao-cao", user: ADMIN, path: "/admin/reports", scope: true, blocks: [] },
  { name: "danh-muc", user: ADMIN, path: "/admin/catalog", scope: true, blocks: [] },
  { name: "thiet-lap", user: TEACHER, path: `/teacher/courses/${COURSE}/rules`, scope: true, blocks: [] },
];

async function questions(page) {
  return page.locator("[data-block=question]").evaluateAll((els) => els.map((e) => e.getAttribute("data-question")));
}

for (const width of [1366, 390]) {
  for (const s of SCREENS) {
    test(`${s.name} @ ${width}px: khối, câu hỏi, phạm vi`, async ({ page }) => {
      requirePassword(test);
      await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      await login(page, s.user);
      await page.goto(s.path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("[data-role=page-question]")).toBeVisible();
      if (s.scope) await expect(page.locator("[data-role=data-scope]")).toContainText("Dữ liệu từ");
      await expect.poll(() => questions(page)).toEqual(s.blocks);
      expect(s.blocks.length, "tối đa 5 khối mỗi trang").toBeLessThanOrEqual(5);
      expect(await horizontalOverflow(page), "trang không được cuộn ngang").toBeLessThanOrEqual(1);
    });
  }
}
