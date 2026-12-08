// E8.02: ghép từng cặp ảnh "trước | sau" (đã che tên sinh viên – B-13) thành một ảnh để đưa vào báo cáo.
// node e2e/ghep_anh.mjs [thư mục trước] [thư mục sau] [thư mục ra]
// Ảnh nhúng dạng base64 (trang trống không được phép đọc file:// trực tiếp).
// Mặc định: ../var/anh_de_xuat/truoc_che_ten + sau_che_ten -> ../var/anh_de_xuat/ghep
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve("../var/anh_de_xuat");
const [truoc = `${root}/truoc_che_ten`, sau = `${root}/sau_che_ten`, ra = `${root}/ghep`] = process.argv.slice(2);
mkdirSync(ra, { recursive: true });

const files = readdirSync(truoc).filter((f) => f.endsWith(".png") && existsSync(`${sau}/${f}`)).sort();
const missing = readdirSync(sau).filter((f) => f.endsWith(".png") && !existsSync(`${truoc}/${f}`));
if (!files.length) { console.error("Không có cặp ảnh nào trùng tên."); process.exit(1); }

const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ deviceScaleFactor: 1 });
for (const f of files) {
  const img = { truoc: readFileSync(`${truoc}/${f}`), sau: readFileSync(`${sau}/${f}`) };
  const width = (buf) => buf.readUInt32BE(16); // chiều rộng trong khối IHDR của PNG
  const col = (label, buf) => `<figure><figcaption>${label}</figcaption><img src="data:image/png;base64,${buf.toString("base64")}" width="${width(buf)}"></figure>`;
  await p.setViewportSize({ width: width(img.truoc) + width(img.sau) + 72, height: 600 });
  await p.setContent(
    `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:16px 24px;background:#e8eaed;font:600 18px Segoe UI,Arial,sans-serif;color:#1f2328;display:flex;gap:24px;align-items:flex-start}
      figure{margin:0} figcaption{margin:0 0 8px} img{display:block;box-shadow:0 0 0 1px #c4c8cc}
    </style>${col("Trước", img.truoc)}${col("Sau", img.sau)}`,
    { waitUntil: "load" },
  );
  await p.screenshot({ path: `${ra}/${f}`, fullPage: true });
}
await b.close();
console.log(`Đã ghép ${files.length} cặp vào ${ra}` + (missing.length ? ` (chỉ có ảnh sau: ${missing.join(", ")})` : ""));
