// Chụp nhanh một trang để tự kiểm (không phải script nghiệm thu). node e2e/chup_mot_trang.mjs <user> <url> <file> [width] [height] [chữ trên nút / thẻ cần nhấn trước khi chụp]
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const [user, url, file, width = "1366", height = "800", clickText] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: Number(width), height: Number(height) }, locale: "vi-VN" });
await ctx.addInitScript((v) => localStorage.setItem("lms.analytics.session", v), readFileSync(`../var/phien/${user}.json`, "utf-8"));
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); });
await p.goto("http://localhost:5173" + url); await p.waitForLoadState("networkidle"); await p.waitForTimeout(1200);
if (clickText) { await p.getByText(clickText, { exact: true }).first().click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(800); }
await p.screenshot({ path: file, fullPage: true });
console.log(errs.length ? "LỖI: " + errs.join(" | ") : "ok");
await b.close();
