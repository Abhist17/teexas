// Table layout check: the table must fit the window with no page scroll at
// common sizes, the shot clock must be visible, and the account panel must close.
//   FUND_FROM=~/.config/solana/id.json node scripts/layout.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";
import fs from "fs";

/** Shove: A selects all-in, R confirms (C when a raise isn't possible). */
async function shove(p) {
  await p.keyboard.press("a");
  await p.keyboard.press("r");
  await p.waitForTimeout(250);
  if (await p.getByText("Your move").first().isVisible().catch(() => false)) await p.keyboard.press("c");
}


const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? ".localnet/layout";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const checks = [];
const check = (name, ok) => (checks.push([name, ok]), log(ok ? "PASS" : "FAIL", name));

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(`${BASE}/lobby?practice=1`);
await page.getByRole("button", { name: "Connect", exact: true }).click();
await page.getByRole("button", { name: /Guest pass/ }).click();
await page.waitForTimeout(800);
const { Connection, Keypair, SystemProgram, Transaction, sendAndConfirmTransaction } = await import("@solana/web3.js");
const conn = new Connection(process.env.RPC ?? (process.env.FUND_FROM ? "https://rpc.magicblock.app/devnet" : "http://localhost:8899"), "confirmed");
const secret = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet")))));
const guest = Keypair.fromSecretKey(Uint8Array.from(secret));
const funder = process.env.FUND_FROM ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8")))) : null;
if (funder) await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: guest.publicKey, lamports: 150_000_000 })), [funder]);
else await conn.confirmTransaction(await conn.requestAirdrop(guest.publicKey, 2e9), "confirmed");
await page.waitForTimeout(1500);

// Account panel: opens, closes on outside click and on Escape.
const account = page.locator("header button[aria-haspopup=dialog]").first();
await account.click();
const panel = page.getByRole("dialog", { name: "Your account" });
check("account panel opens", await panel.isVisible());
await page.mouse.click(300, 600);
check("account panel closes on an outside click", await panel.waitFor({ state: "hidden", timeout: 2000 }).then(() => true).catch(() => false));
await account.click();
await page.keyboard.press("Escape");
check("account panel closes on Escape", await panel.waitFor({ state: "hidden", timeout: 2000 }).then(() => true).catch(() => false));

// BOTS=5 fills all six seats, so a seat sits at the very top as well.
const bots = Number(process.env.BOTS ?? 2);
if (bots !== 2) await page.getByRole("button", { name: new RegExp(["Elektro", "Sparko", "Trylon", "Perisphere", "Futurama"][bots - 1]) }).click();
await page.getByRole("button", { name: /Deal me in vs\./ }).click();
await page.waitForURL(/\/table\?id=/, { timeout: 90000 });
await page.getByText("Your move").first().waitFor({ timeout: 90000 });
log("my move");

// Phone sizes are the visible area inside the browser (address and tab bars take the rest).
for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720], [1920, 1080], [390, 844], [375, 620], [390, 664], [360, 560]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(700);
  const m = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    timer: !!document.querySelector("[role=timer]"),
  }));
  await page.screenshot({ path: `${OUT}/table-${w}x${h}.png` });
  check(`${w}×${h}: no page scroll (${m.sw}×${m.sh} in ${m.cw}×${m.ch})`, m.sh <= m.ch + 1 && m.sw <= m.cw + 1);
  check(`${w}×${h}: shot clock visible`, m.timer);
  // Every seat badge must be inside the table area, not under the header or action bar.
  const clipped = await page.evaluate(() => {
    const main = document.querySelector("main")?.getBoundingClientRect();
    const bar = [...document.querySelectorAll("main > div")].at(-1)?.getBoundingClientRect();
    const bottom = bar && bar.top > (main?.top ?? 0) + 50 ? bar.top : main?.bottom ?? innerHeight;
    return [...document.querySelectorAll("main .paper.border")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 60 && r.width < 220 && r.height < 120)
      .filter((r) => r.top < (main?.top ?? 0) - 1 || r.bottom > bottom + 1 || r.left < -1 || r.right > innerWidth + 1).length;
  });
  check(`${w}×${h}: every seat fully on screen`, clipped === 0);
  // Face-up cards (yours and the board) must not be covered by anything.
  const covered = await page.evaluate(() =>
    [...document.querySelectorAll("main [role=img][aria-label*=' of ']")]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const pts = [[r.left + r.width * 0.3, r.top + r.height * 0.3], [r.left + r.width * 0.5, r.top + r.height * 0.5]];
        return pts.some(([x, y]) => { const hit = document.elementFromPoint(x, y); return hit && !el.contains(hit); });
      })
      .map((el) => el.getAttribute("aria-label")),
  );
  check(`${w}×${h}: your cards and the board are not covered${covered.length ? " (" + covered.join(", ") + ")" : ""}`, covered.length === 0);
}
await page.setViewportSize({ width: 1440, height: 900 });
// Finish quickly: shove until the game ends.
let sawBust = false;
const start = Date.now();
while (Date.now() - start < 240_000) {
  if (await page.getByRole("heading", { name: /Tournament over|You won\./ }).first().isVisible().catch(() => false)) break;
  if (!sawBust && (await page.getByRole("dialog", { name: "You're out" }).isVisible().catch(() => false))) {
    sawBust = true;
    await page.screenshot({ path: `${OUT}/busted.png` });
    check("busting offers Leave table", await page.getByRole("dialog", { name: "You're out" }).getByRole("link", { name: "Leave table" }).isVisible());
    await page.getByRole("button", { name: "Keep watching" }).click();
  }
  if (await page.getByText("Your move").first().isVisible().catch(() => false)) await shove(page);
  await page.waitForTimeout(500);
}
// Results must fit (or scroll) on a laptop screen with a full table.
await page.setViewportSize({ width: 1366, height: 768 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/results-1366x768.png` });
const cardRoom = page.getByRole("link", { name: "Card room" }).last();
await cardRoom.scrollIntoViewIfNeeded().catch(() => {});
const box = await cardRoom.boundingBox().catch(() => null);
check("results buttons reachable at 1366×768", !!box && box.y >= 0 && box.y + box.height <= 768);
await page.setViewportSize({ width: 1440, height: 900 });
await page.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => log("settlement not observed"));
await page.waitForTimeout(4000);
if (funder) {
  const bal = await conn.getBalance(guest.publicKey);
  if (bal > 10_000) await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: guest.publicKey, toPubkey: funder.publicKey, lamports: bal - 5000 })), [guest]);
}
log("page errors:", errors.length, errors.slice(0, 5));
const failed = checks.filter(([, ok]) => !ok);
log(`${checks.length - failed.length}/${checks.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
