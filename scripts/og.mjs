// Render the /og route to app/public/og.png. usage: node scripts/og.mjs [baseUrl]
import { chromium } from "playwright-core";
const BASE = process.argv[2] ?? "http://localhost:3100";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`${BASE}/og`);
await page.waitForTimeout(2500);
await page.screenshot({ path: "app/public/og.png", clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
console.log("wrote app/public/og.png");
