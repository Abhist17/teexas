// Throw each item at a robot and capture a burst of frames, for checking the effects.
//   node scripts/throws-shots.mjs [baseUrl] [outDir]      (local stack + next dev)
import { chromium } from "playwright-core";
import fs from "fs";
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";

const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? ".localnet/throws";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const conn = new Connection("http://localhost:8899", "confirmed");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on("pageerror", (e) => log("pageerror", e.message));
await page.goto(`${BASE}/lobby`);
await page.getByRole("button", { name: "Connect", exact: true }).first().click();
await page.getByRole("button", { name: /Guest pass/ }).click();
await page.waitForTimeout(800);
const secret = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet")))));
const kp = Keypair.fromSecretKey(Uint8Array.from(secret));
await conn.confirmTransaction(await conn.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL), "confirmed");
await page.waitForTimeout(1500);
await page.getByRole("button", { name: "Sparko" }).click();
await page.getByRole("button", { name: /Deal me in/ }).click();
await page.waitForURL(/\/table\?id=/, { timeout: 90000 });
await page.waitForFunction(() => /PRE-FLOP|FLOP|TURN|RIVER|YOUR MOVE/i.test(document.querySelector("main")?.innerText ?? ""), null, { timeout: 90000 });
log("dealt");
const table = page.locator("main").first();
for (const [i, item] of ["🍅", "🍺", "🌹", "💣", "👑"].entries()) {
  await page.getByRole("button", { name: "Reactions" }).last().click();
  await page.getByRole("tab", { name: "Throw" }).click();
  await page.getByRole("button", { name: item, exact: true }).click();
  await page.getByRole("dialog", { name: "Reactions" }).getByRole("button").filter({ hasNotText: /back|React|Say|Throw/ }).first().click();
  for (let f = 0; f < 12; f++) {
    await table.screenshot({ path: `${OUT}/${i}-${f.toString().padStart(2, "0")}.png` });
    await page.waitForTimeout(220);
  }
  log("threw", item);
  await page.waitForTimeout(1800);
}
await browser.close();
