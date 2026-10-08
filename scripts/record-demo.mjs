// Record raw demo footage of the real app (see docs/DEMO_SCRIPT.md).
// usage: FUND_FROM=~/.config/solana/id.json node scripts/record-demo.mjs [baseUrl] [outDir]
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
const OUT = process.argv[3] ?? ".localnet/demo";
const RPC = process.env.RPC ?? "https://rpc.magicblock.app/devnet";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const size = { width: 1440, height: 900 };
const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"))));
const conn = new Connection(RPC, "confirmed");

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const guestKey = (page) =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet"));
    return JSON.parse(localStorage.getItem(key));
  });
const smoothTo = (page, selector) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    window.scrollTo({ top: el ? el.getBoundingClientRect().top + window.scrollY - 40 : 0, behavior: "smooth" });
  }, selector);

// ---- Player: card room → table ------------------------------------------
const playerCtx = await browser.newContext({ viewport: size, recordVideo: { dir: `${OUT}/player`, size } });
const player = await playerCtx.newPage();
await player.goto(`${BASE}/lobby?practice=1`);
await player.waitForTimeout(1500);
await player.getByRole("button", { name: "Connect", exact: true }).click();
await player.waitForTimeout(900);
await player.getByRole("button", { name: /Guest pass/ }).click();
await player.waitForTimeout(800);
const guest = Keypair.fromSecretKey(Uint8Array.from(await guestKey(player)));
await sendAndConfirmTransaction(
  conn,
  new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: guest.publicKey, lamports: 250_000_000 })),
  [funder],
);
await player.reload();
await player.waitForTimeout(2500);
for (const name of ["Trylon", "Perisphere"]) {
  await player.getByRole("button", { name: new RegExp(name) }).click();
  await player.waitForTimeout(500);
}
await player.getByRole("button", { name: /Deal me in vs\./ }).click();
await player.waitForURL(/\/table\?id=/, { timeout: 90000 });
log("table", player.url());

// Play the first hand passively so the board runs out on camera.
await player.getByText("Your move").waitFor({ timeout: 120000 });
for (let i = 0; i < 6; i++) {
  if (await player.getByText("Your move").isVisible().catch(() => false)) {
    await player.waitForTimeout(1600);
    await player.keyboard.press("c");
  }
  await player.waitForTimeout(2500);
}

// ---- Spectator: landing page with the live peek --------------------------
const landCtx = await browser.newContext({ viewport: size, recordVideo: { dir: `${OUT}/landing`, size } });
const land = await landCtx.newPage();
await land.goto(`${BASE}/`);
await land.waitForTimeout(2500);
await land.mouse.move(1050, 470, { steps: 25 });
await land.waitForTimeout(2600);
await land.mouse.move(300, 820, { steps: 25 });
await land.waitForTimeout(1500);
await smoothTo(land, "#how");
await land.waitForTimeout(4200);
await smoothTo(land, "#proof");
await land.waitForTimeout(2500);
const peek = land.getByRole("button", { name: "Try to peek" });
if (await peek.isVisible().catch(() => false)) {
  await peek.click();
  await land.getByText("Access denied").waitFor({ timeout: 30000 }).catch(() => {});
}
await land.waitForTimeout(3500);
await landCtx.close();
log("landing recorded");

// ---- Player: proof tab, then play it out ----------------------------------
await player.getByRole("tab", { name: "Proof" }).click();
await player.waitForTimeout(1200);
for (let i = 0; i < 6; i++) {
  const btn = player.getByRole("button", { name: "Try to peek" }).first();
  if (!(await btn.isVisible().catch(() => false))) break;
  await btn.click();
  await player.waitForTimeout(1300);
}
await player.waitForTimeout(2500);
await player.getByRole("tab", { name: "Ledger" }).click();

const end = Date.now();
while (Date.now() - end < 420_000) {
  if (await player.getByText(/Tournament over|You won\./).first().isVisible().catch(() => false)) break;
  if (await player.getByRole("button", { name: "I'm back" }).isVisible().catch(() => false)) {
    await player.getByRole("button", { name: "I'm back" }).click();
  }
  if (await player.getByText("Your move").isVisible().catch(() => false)) {
    await player.waitForTimeout(1200);
    await shove(player);
  }
  await player.waitForTimeout(800);
}
await player.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => log("settlement not observed"));
await player.waitForTimeout(4000);

// Sweep the guest wallet back to the funder.
const secret = await guestKey(player);
const g = Keypair.fromSecretKey(Uint8Array.from(secret));
await playerCtx.close();
const bal = await conn.getBalance(g.publicKey);
if (bal > 10_000) {
  await sendAndConfirmTransaction(
    conn,
    new Transaction().add(SystemProgram.transfer({ fromPubkey: g.publicKey, toPubkey: new PublicKey(funder.publicKey), lamports: bal - 5000 })),
    [g],
  );
}
await browser.close();
log("videos in", OUT);
