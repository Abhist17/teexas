// Capture marketing screenshots against a running app (devnet or localnet).
// usage: FUND_FROM=~/.config/solana/id.json node scripts/capture.mjs http://localhost:3100 docs/media
import { chromium } from "playwright-core";
import fs from "fs";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

/** Shove: A selects all-in, R confirms (C when a raise isn't possible). */
async function shove(p) {
  await p.keyboard.press("a");
  await p.keyboard.press("r");
  await p.waitForTimeout(250);
  if (await p.getByText("Your move").first().isVisible().catch(() => false)) await p.keyboard.press("c");
}


const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? "docs/media";
const RPC = process.env.RPC ?? "https://rpc.magicblock.app/devnet";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const player = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await player.newPage();

await page.goto(`${BASE}/`);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/landing-hero.png` });
log("landing hero");

await page.goto(`${BASE}/lobby`);
await page.getByRole("button", { name: "Connect", exact: true }).click();
await page.getByRole("button", { name: /Guest pass/ }).click();
await page.waitForTimeout(1000);
const secret = JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"));
const funder = Keypair.fromSecretKey(Uint8Array.from(secret));
const guest = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet"));
  return JSON.parse(localStorage.getItem(key));
});
const guestPk = Keypair.fromSecretKey(Uint8Array.from(guest)).publicKey;
await sendAndConfirmTransaction(
  new Connection(RPC, "confirmed"),
  new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: new PublicKey(guestPk), lamports: 250_000_000 })),
  [funder],
);
log("guest funded");
await page.reload();
await page.waitForTimeout(2500);

// Four robots for a fuller table.
await page.getByRole("button", { name: /Perisphere/ }).click();
await page.getByRole("button", { name: /Deal me in vs\./ }).click();
await page.waitForURL(/\/table\?id=/, { timeout: 90000 });
const tableUrl = page.url();
log("table", tableUrl);

// Wait for a dealt hand where it's my turn, then capture a nice mid-hand frame.
await page.getByText("Your move").waitFor({ timeout: 120000 });
await page.keyboard.press("c");
for (let i = 0; i < 40; i++) {
  const flop = await page.getByText(/^(Flop|Turn|River) ·/).first().isVisible().catch(() => false);
  if (flop && (await page.getByText("Your move").isVisible().catch(() => false))) break;
  if (await page.getByText("Your move").isVisible().catch(() => false)) await page.keyboard.press("c");
  await page.waitForTimeout(1000);
}
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/table-midhand.png` });
log("table mid-hand");

// Proof tab: ask the TEE for every secret on the table.
await page.getByRole("tab", { name: "Proof" }).click();
for (const btn of await page.getByRole("button", { name: "Try to peek" }).all()) {
  await btn.click().catch(() => {});
  await page.waitForTimeout(500);
}
await page.waitForTimeout(1500);
await page.screenshot({ path: `${OUT}/table-proof.png` });
log("proof tab");

// Landing live-peek console against this running table.
const spectator = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const land = await spectator.newPage();
await land.goto(`${BASE}/#proof`);
await land.waitForTimeout(4000);
const peekBtn = land.getByRole("button", { name: "Try to peek" });
if (await peekBtn.isVisible().catch(() => false)) {
  await peekBtn.click();
  await land.getByText("Access denied").waitFor({ timeout: 20000 }).catch(() => {});
}
await land.waitForTimeout(800);
await land.locator("#proof").screenshot({ path: `${OUT}/landing-proof.png` });
log("landing proof");

// Spectator view of the same table.
await land.goto(tableUrl);
await land.waitForTimeout(5000);
await land.screenshot({ path: `${OUT}/table-spectator.png` });

await land.goto(`${BASE}/lobby`);
await land.waitForTimeout(5000);
await land.getByRole("tab", { name: /In play/ }).click().catch(() => {});
await land.waitForTimeout(800);
await land.screenshot({ path: `${OUT}/lobby.png` });
log("lobby");

// Finish the tournament so nothing is left mid-hand on devnet.
await page.getByRole("tab", { name: "Ledger" }).click();
const end = Date.now();
while (Date.now() - end < 300_000) {
  if (await page.getByText(/Tournament over|You won\./).first().isVisible().catch(() => false)) break;
  if (await page.getByText("Your move").isVisible().catch(() => false)) await shove(page);
  await page.waitForTimeout(700);
}
await page.waitForTimeout(3000);
await page.screenshot({ path: `${OUT}/results.png` });
await page.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => log("settlement not observed"));
await page.screenshot({ path: `${OUT}/results-settled.png` });
log("done");
await browser.close();
