/** Kế hoạch giai đoạn 6 – biểu đồ mới đã có dữ liệu (M5, M2, M1, M3) trên dữ liệu thật, 1366 px và 390 px. */
import { expect, test } from "@playwright/test";
import { ADMIN, COURSE, TEACHER, login, requirePassword } from "./helpers.js";

const M5_COURSE = Number(process.env.E2E_COURSE_NO_ATTENDANCE ?? 13566);
const M5_STUDENT = Number(process.env.E2E_M5_STUDENT ?? 21623);

test.beforeEach(() => requirePassword(test));

test("M5: dòng thời gian bài tập – em 21623 có 13 hàng, kết luận đúng mẫu", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(`/admin/courses/${M5_COURSE}?student=${M5_STUDENT}`);
  const block = page.locator('.ant-modal [data-question="Em có nộp bài đúng hạn không?"]');
  await expect(block.locator('[data-role="timeline"] .timeline-row:not(.timeline-head)')).toHaveCount(13);
  await expect(block.locator('[data-role="conclusion"]')).toHaveText(/^Đã nộp 13\/13 bài đã tới hạn, \d+ bài trễ\.$/);
});

test("B6: em 0 lượt 14 ngày – câu nhóm ghi đủ số em cùng 0 lượt (không phải '–')", async ({ page }) => {
  // Lỗi tìm thấy khi chụp ảnh sau (E8.02): API trả zero_count, giao diện đọc zeroCount nên câu thành "cùng –/60 em"
  const student = Number(process.env.E2E_STUDENT ?? 38001);
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/risk?student=${student}`);
  const block = page.locator('.ant-modal [data-question="Em có học đều và so với lớp thế nào?"]');
  await expect(block.locator('[data-role="conclusion"]'))
    .toHaveText(/^Không có hoạt động nào trong 14 ngày qua \(cùng \d+\/\d+ em\)\.$/);
});

test("M5 (390 px): dòng thời gian thành danh sách", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, ADMIN);
  await page.goto(`/admin/courses/${M5_COURSE}?student=${M5_STUDENT}`);
  await expect(page.locator('.ant-modal [data-role="timeline-list"] li')).toHaveCount(13);
});

test("M2 + M1: ma trận mặc định chỉ em đỏ + vàng, có dòng tổng; nhấn hàng mở chi tiết", async ({ page }) => {
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/progress`);
  for (const id of ["khoi-sv-bai", "khoi-sv-tuan"]) {
    const block = page.locator(`[data-testid="${id}"]`);
    await expect(block.locator("table.matrix tfoot")).toBeVisible();
    const levels = await block.locator("tbody .matrix-name").allInnerTexts();
    expect(levels.length).toBeGreaterThan(0);
    expect(levels.every((t) => /^(Đỏ|Vàng)/.test(t.trim()))).toBe(true);
    await expect(block.locator('[data-role="conclusion"]')).not.toBeEmpty();
  }
  await page.locator('[data-testid="khoi-sv-bai"] tbody tr').first().click();
  await expect(page.locator(".ant-modal")).toBeVisible();
  await expect(page).toHaveURL(/student=\d+/);
});

test("M2 + M1 (390 px): ma trận thành danh sách", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/progress`);
  await expect(page.locator('[data-testid="khoi-sv-bai"] [data-role="matrix-list"]')).toBeVisible();
  await expect(page.locator('[data-testid="khoi-sv-tuan"] [data-role="matrix-list"]')).toBeVisible();
});

test("M3: thẻ Biểu đồ 4 ô vẽ biểu đồ, ghi đường chia theo luật", async ({ page }) => {
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/risk`);
  await page.getByRole("tab", { name: "Biểu đồ 4 ô" }).click();
  const q = page.locator('[data-role="quadrant"]');
  await expect(q.locator("canvas")).toBeVisible();
  await expect(q).toContainText("Đường chia theo luật cảnh báo");
  await expect(q).toContainText("dọc ở 80% bài đã nộp");
});

test("M3 (390 px): bảng 4 dòng", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/risk`);
  await page.getByRole("tab", { name: "Biểu đồ 4 ô" }).click();
  await expect(page.locator(".quadrant-table tbody tr")).toHaveCount(4);
});

test("M5: bài chưa nộp vẫn thấy dấu hạn (không vẽ màu trắng)", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto(`/admin/courses/${COURSE}`);
  await page.locator('[data-testid="bang-canh-bao"] tbody tr.ant-table-row').first().click();
  const missing = page.locator('.ant-modal .timeline-row[data-status="missing"] .timeline-due');
  if (await missing.count()) {
    const color = await missing.first().evaluate((e) => getComputedStyle(e).color);
    expect(color).not.toBe("rgb(255, 255, 255)");
  }
});

// ----------------------------------------------------------------------------- giai đoạn 7
test("M4: thẻ Theo tài nguyên – xếp từ ít người mở nhất, có kết luận", async ({ page }) => {
  await login(page, TEACHER);
  await page.goto(`/teacher/courses/${COURSE}/progress`);
  const block = page.locator('[data-testid="khoi-noi-dung"]');
  await block.getByText("Theo tài nguyên", { exact: true }).click();
  await expect(block.locator('[data-role="conclusion"]')).toContainText(/nội dung/);
  const values = await block.locator(".content-bar .tabular").allInnerTexts();
  const nums = values.map((v) => Number(v.replace("%", "").replace(",", ".")));
  expect(nums.length).toBeGreaterThan(0);
  expect(nums).toEqual([...nums].sort((a, b) => a - b));
});

test("M6: Danh mục có kết luận mức dùng Moodle và tối đa 7 cột mặc định", async ({ page }) => {
  await login(page, ADMIN);
  await page.goto("/admin/catalog");
  await expect(page.locator('[data-role="conclusion"]')).toHaveText(/^\d+\/\d+ môn không có bài tập hay bài kiểm tra nào trên Moodle\.$/);
  expect(await page.locator(".ant-table-thead th").count()).toBeLessThanOrEqual(7);
});
