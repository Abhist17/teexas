// A brand-new visitor: fresh browser, empty Guest pass, no manual funding.
// Expects the app's faucet to top up the wallet, then plays a practice game.
// usage: node scripts/first-time.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";
import fs from "fs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? ".localnet/first-time";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 200)}`));

const t0 = Date.now();
await page.goto(`${BASE}/`);
await page.getByRole("link", { name: /Practice vs\. Elektro/ }).first().click();
await page.waitForURL(/\/lobby/);
await page.getByRole("button", { name: "Connect", exact: true }).click();
await page.getByRole("button", { name: /Guest pass/ }).click();
log("guest connected");

// The wallet chip shows the balance; wait for the automatic top-up.
const funded = await page
  .waitForFunction(() => /[1-9][0-9.]* SOL|0\.[1-9]/.test(document.querySelector("header")?.innerText ?? ""), null, { timeout: 60000 })
  .then(() => true)
  .catch(() => false);
log(funded ? `auto top-up landed after ${((Date.now() - t0) / 1000).toFixed(1)}s` : "auto top-up did NOT land");
await page.screenshot({ path: `${OUT}/01-funded.png` });

await page.getByRole("button", { name: /Deal me in vs\./ }).click();
const opened = await page.waitForURL(/\/table\?id=/, { timeout: 90000 }).then(() => true).catch(() => false);
if (!opened) {
  log("table did not open:", (await page.locator("[role=alert]").allInnerTexts()).join(" | "));
  await page.screenshot({ path: `${OUT}/02-failed.png` });
  await browser.close();
  process.exit(1);
}
log("table opened", page.url());
await page.getByText("Your move").waitFor({ timeout: 120000 });
log(`first decision after ${((Date.now() - t0) / 1000).toFixed(1)}s from landing`);
await page.screenshot({ path: `${OUT}/03-first-turn.png` });

const end = Date.now();
while (Date.now() - end < 300_000) {
  if (await page.getByText(/Tournament over|You won\./).first().isVisible().catch(() => false)) break;
  if (await page.getByText("Your move").isVisible().catch(() => false)) await page.keyboard.press("a");
  await page.waitForTimeout(600);
}
await page.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).then(() => log("settled on Solana")).catch(() => log("settlement not observed"));
await page.screenshot({ path: `${OUT}/04-results.png` });
log("errors:", errors.length, errors.slice(0, 5));
await browser.close();
