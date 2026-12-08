/**
 * Kế hoạch Phần F3 – mỗi màn hình ở mục 3 của đề xuất: đúng số khối, đúng thứ tự tiêu đề câu hỏi, có câu hỏi chính của
 * trang, có dòng phạm vi dữ liệu, không cuộn ngang ở 1366 px và 390 px. Danh sách khối cập nhật theo từng giai đoạn.
 */
import { expect, test } from "@playwright/test";
import { ADMIN, COURSE, FACULTY, TEACHER, horizontalOverflow, login, requirePassword } from "./helpers.js";

const STUDENT = Number(process.env.E2E_STUDENT ?? 38001);

const DEPT = encodeURIComponent("Cơ sở ngành");
const CLASS_BLOCKS = ["Lớp có bao nhiêu em cần giúp?", "Các em bị cảnh báo vì lý do gì?", "Em nào cần liên hệ trước?",
  "Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?"];
const SCREENS = [
  { name: "tong-quan", user: ADMIN, path: "/admin", scope: true, blocks: [
    "Khoa có bao nhiêu sinh viên cần giúp?", "Tỷ lệ Nguy cơ cao thay đổi thế nào qua các tuần?", "Bộ môn nào cần chú ý?",
  ] },
  { name: "bo-mon", user: ADMIN, path: `/admin/faculties/${FACULTY}?dept=${DEPT}`, scope: true, blocks: [
    "Bộ môn có bao nhiêu sinh viên cần giúp?", "Môn nào nhiều sinh viên Nguy cơ cao nhất?",
    "Môn nào sinh viên ít hoạt động, ít nộp bài?", "Tỷ lệ Nguy cơ cao của bộ môn thay đổi thế nào qua các tuần?", "Danh sách môn",
  ] },
  { name: "mon-hoc", user: ADMIN, path: `/admin/courses/${COURSE}`, scope: true, blocks: CLASS_BLOCKS },
  { name: "canh-bao", user: TEACHER, path: `/teacher/courses/${COURSE}/risk`, scope: true, blocks: CLASS_BLOCKS },
  { name: "chi-tiet-sv", user: TEACHER, path: `/teacher/courses/${COURSE}/risk?student=${STUDENT}`, scope: true, within: ".ant-modal",
    blocks: ["Em đang ở đâu so với ngưỡng cảnh báo?", "Em có nộp bài đúng hạn không?", "Em có học đều và so với lớp thế nào?",
      "Đã làm gì với em này?"] },
  { name: "luu-luong", user: ADMIN, path: "/admin/traffic", scope: true, blocks: [
    "Đông nhất và vắng nhất vào lúc nào?", "Hệ thống bận theo giờ ra sao?",
    "Nên bảo trì vào giờ nào?", "10 giờ đông người nhất là khi nào?",
  ] },
  { name: "tien-do", user: TEACHER, path: `/teacher/courses/${COURSE}/progress`, scope: true, blocks: [
    "Lớp đang học thế nào?", "Bài nào cả lớp đang bỏ, em nào hay thiếu?", "Em nào không hoạt động từ tuần nào?",
    "Nội dung nào sinh viên bỏ qua?", "Tỷ lệ nộp bài thay đổi thế nào?",
  ] },
  { name: "can-thiep", user: TEACHER, path: `/teacher/courses/${COURSE}/interventions`, scope: true, blocks: [
    "Em nào Nguy cơ cao chưa được liên hệ?",
  ] },
  { name: "bao-cao", user: ADMIN, path: "/admin/reports", scope: true, blocks: [] },
  { name: "danh-muc", user: ADMIN, path: "/admin/catalog", scope: true, blocks: [] },
  { name: "thiet-lap", user: TEACHER, path: `/teacher/courses/${COURSE}/rules`, scope: true, blocks: [] },
];

async function questions(page, within) {
  const root = within ? page.locator(within) : page.locator("body");
  return root.locator("[data-block=question]").evaluateAll((els) => els.map((e) => e.getAttribute("data-question")));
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
      await expect.poll(() => questions(page, s.within)).toEqual(s.blocks);
      expect(s.blocks.length, "tối đa 5 khối mỗi trang").toBeLessThanOrEqual(5);
      expect(await horizontalOverflow(page), "trang không được cuộn ngang").toBeLessThanOrEqual(1);
    });
  }
}
