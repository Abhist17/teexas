// Render brand + social assets from the running app. usage: node scripts/brand-assets.mjs [baseUrl]
import { chromium } from "playwright-core";
import fs from "fs";
const BASE = process.argv[2] ?? "http://localhost:3100";
fs.mkdirSync("docs/brand/x", { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const shot = async (url, w, h, path, scale = 1) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  await page.goto(`${BASE}${url}`);
  await page.waitForTimeout(2500);
  await page.screenshot({ path, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
};
await shot("/x-assets?kind=pfp", 400, 400, "docs/brand/x/teexas-pfp.png", 2);
await shot("/x-assets?kind=banner", 1500, 500, "docs/brand/x/teexas-banner.png", 2);
await shot("/x-assets?kind=post", 1200, 675, "docs/brand/x/teexas-post-peek.png", 2);
await shot("/og", 1200, 630, "app/public/og.png");
// App icons from the favicon.
const svg = fs.readFileSync("app/public/favicon.svg", "utf8");
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: `app/public/icon-${size}.png`, omitBackground: true });
  await page.close();
}
await browser.close();
console.log("assets written");
