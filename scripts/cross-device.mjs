// A player opens their seat on a second device (no session key there) and plays with their wallet.
// usage: node scripts/cross-device.mjs [baseUrl]
import { chromium } from "playwright-core";

const BASE = process.argv[2] ?? "http://localhost:3100";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const ctx = async () => (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
async function guest(page) {
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: /Guest pass/ }).click();
  await page.waitForFunction(() => /0\.[1-9]|[1-9][0-9.]* SOL/.test(document.querySelector("header")?.innerText ?? ""), null, { timeout: 60000 });
}

const a = await ctx();
await a.goto(`${BASE}/lobby`);
await guest(a);
// The lobby opens on Cash game; this is a Sit & Go.
await a.getByRole("radio", { name: "Sit & Go" }).click();
await a.getByRole("radio", { name: "2", exact: true }).click();
await a.getByRole("radio", { name: "Free" }).click();
await a.getByRole("button", { name: /Open table & take seat 1/ }).click();
await a.waitForURL(/\/table\?id=/, { timeout: 90000 });
const url = a.url();
const walletA = await a.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet"));
  return [key, localStorage.getItem(key)];
});
log("A opened", url);

const b = await ctx();
await b.goto(url);
await guest(b);
await b.getByRole("button", { name: /Take a seat/ }).click();
await Promise.all([a, b].map((p) => p.getByText(/Private rollup · TEE/).waitFor({ timeout: 120000 })));
log("game running");

// Device 2 for player A: same wallet, no session key.
const a2ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await a2ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), walletA);
const a2 = await a2ctx.newPage();
await a2.goto(url);
await a2.getByRole("button", { name: "Connect", exact: true }).click();
await a2.getByRole("button", { name: /Guest pass/ }).click();
await a2.getByRole("button", { name: "Play here with my wallet" }).waitFor({ timeout: 60000 });
log("device 2 shows the 'seat opened elsewhere' banner");
await a2.getByRole("button", { name: "Play here with my wallet" }).click();
await a.close(); // the original tab goes away

let acted = false;
// Device 2 must see its own hand when it first acts.
let ownCardsSeen = 0;
const faceUp = '[aria-label$=" of spades"], [aria-label$=" of hearts"], [aria-label$=" of clubs"], [aria-label$=" of diamonds"]';
const start = Date.now();
while (Date.now() - start < 240_000) {
  if (await a2.getByText(/Tournament over|You won/).first().isVisible().catch(() => false)) break;
  for (const p of [a2, b]) {
    if (await p.getByText("Your move").isVisible().catch(() => false)) {
      if (p === a2 && !acted) {
        // First move of the hand on device 2: its own two cards should be face up (read with the wallet's token).
        await a2.waitForTimeout(2500);
        ownCardsSeen = await a2.locator(faceUp).count();
      }
      await p.keyboard.press(p === a2 && !acted ? "c" : "a");
      if (p === a2) acted = true;
    }
  }
  await a2.waitForTimeout(600);
}
log(`device 2 saw its own cards: ${ownCardsSeen >= 2} (${ownCardsSeen} face up on its first move)`);
const cardsVisible = await a2.locator('[aria-label$=" of spades"], [aria-label$=" of hearts"], [aria-label$=" of clubs"], [aria-label$=" of diamonds"]').count();
log(`device 2 acted with the wallet: ${acted}; face-up cards seen there: ${cardsVisible}`);
log("finished:", await a2.getByText(/Tournament over|You won/).first().isVisible().catch(() => false));
await a2.screenshot({ path: ".localnet/cross-device.png" });
await browser.close();
