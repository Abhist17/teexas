// Phone screenshots of every page and dialog: node scripts/mobile.mjs [baseUrl] [outDir] [width] [height]
import { chromium } from "playwright-core";
import fs from "fs";
const [BASE = "http://localhost:3100", OUT = ".localnet/mobile", W = "390", H = "844"] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const shot = (n, full = false) => p.screenshot({ path: `${OUT}/${W}-${n}.png`, fullPage: full });
const over = async () =>
  p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > vw + 1 || r.left < -1)) {
        let a = el.parentElement, clipped = false;
        while (a && a !== document.body) { if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(a).overflowX)) { clipped = true; break; } a = a.parentElement; }
        if (!clipped && !(el instanceof SVGElement)) bad.push(`${el.tagName}.${String(el.className).slice(0, 50)} [${Math.round(r.left)},${Math.round(r.right)}]`);
      }
    }
    return bad.slice(0, 6);
  });
for (const [name, path] of [["landing", "/"], ["lobby", "/lobby"], ["leaderboard", "/leaderboard"], ["share", "/r?p=1&n=4&h=23&who=Cobalt%20Pavilion&t=1791412850540&w=97500000"], ["pitch", "/pitch"], ["404", "/nope"]]) {
  await p.goto(BASE + path, { waitUntil: "networkidle" }).catch(() => {});
  await p.waitForTimeout(1800);
  await shot(name, name !== "pitch");
  console.log(name, JSON.stringify(await over()));
}
await p.goto(BASE + "/lobby"); await p.waitForTimeout(1500);
await p.getByRole("button", { name: "Connect", exact: true }).click(); await p.waitForTimeout(700); await shot("wallet-modal");
await p.getByRole("button", { name: /Guest pass/ }).click(); await p.waitForTimeout(2500);
await p.locator("header button[aria-haspopup=dialog]").first().click(); await p.waitForTimeout(600); await shot("account-panel");
console.log("account", JSON.stringify(await over()));
await p.keyboard.press("Escape");
await p.goto(BASE + "/table?id=1791446565742"); await p.waitForTimeout(5000); await shot("table-boarding");
console.log("table-boarding", JSON.stringify(await over()));
if (await p.getByRole("button", { name: /Rules|How to play/ }).first().click({ timeout: 5000 }).then(() => true).catch(() => false)) { await p.waitForTimeout(700); await shot("how-to-play"); }
console.log("errors", errors.length, errors.slice(0, 3));
await b.close();
