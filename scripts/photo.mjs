// A high-resolution mid-hand photo of a live table: bets in front of players,
// a pot pile in the middle, the board and your cards.
//   FUND_FROM=~/.config/solana/id.json node scripts/photo.mjs [baseUrl] [out.png]
import { chromium } from "playwright-core";
import fs from "fs";
import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";

const BASE = process.argv[2] ?? "https://teexas.vercel.app";
const OUT = process.argv[3] ?? "docs/media/table-chips.png";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const conn = new Connection("https://rpc.magicblock.app/devnet", "confirmed");
const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"))));

async function transfer(from, to, lamports) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const latest = await conn.getLatestBlockhash("confirmed");
    const tx = new Transaction({ feePayer: from.publicKey, ...latest }).add(SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey: to, lamports }));
    tx.sign(from);
    const raw = tx.serialize();
    const sig = await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 });
    while ((await conn.getBlockHeight("confirmed")) <= latest.lastValidBlockHeight) {
      const st = (await conn.getSignatureStatuses([sig])).value[0];
      if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") return sig;
      await new Promise((r) => setTimeout(r, 1500));
      await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
    }
  }
}

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto(`${BASE}/lobby?practice=1`);
await page.getByRole("button", { name: "Connect", exact: true }).click();
await page.getByRole("button", { name: /Guest pass/ }).click();
await page.waitForTimeout(800);
const secret = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet")))));
const guest = Keypair.fromSecretKey(Uint8Array.from(secret));
fs.mkdirSync(".localnet", { recursive: true });
fs.appendFileSync(".localnet/test-wallets.txt", guest.publicKey.toBase58() + "\n");
await transfer(funder, guest.publicKey, 150_000_000);
await page.waitForTimeout(1500);

// All five robots for a full table.
await page.getByRole("button", { name: /Futurama/ }).click();
await page.getByRole("button", { name: /Deal me in vs\./ }).click();
await page.waitForURL(/\/table\?id=/, { timeout: 90000 });
log("table", page.url());

// Play along (call/check) until it's my move after the flop with a bet to face:
// chips in front of players and a pile in the pot.
let shot = false;
const start = Date.now();
while (Date.now() - start < 300_000 && !shot) {
  if (await page.getByText("Your move").first().isVisible().catch(() => false)) {
    const callText = await page.getByRole("button", { name: /^Call|^Check/ }).first().innerText().catch(() => "");
    const street = await page.locator("main").innerText().then((t) => /(?<!PRE-)FLOP|TURN|RIVER/.test(t)).catch(() => false);
    const toCall = Number((callText.match(/[\d,]+/)?.[0] ?? "0").replace(/,/g, ""));
    if (street && /Call/i.test(callText) && (toCall >= 40 || Date.now() - start > 200_000)) {
      await page.waitForTimeout(900);
      await page.screenshot({ path: OUT });
      log("photo", OUT, callText.replace(/\s+/g, " "));
      shot = true;
      break;
    }
    await page.keyboard.press("c");
  }
  await page.waitForTimeout(400);
}
if (!shot) {
  await page.screenshot({ path: OUT });
  log("photo (fallback)", OUT);
}

// Finish the game so nothing is left running, then return the funds.
const end = Date.now();
while (Date.now() - end < 300_000) {
  if (await page.getByRole("heading", { name: /Tournament over|You won\./ }).first().isVisible().catch(() => false)) break;
  if (await page.getByText("Your move").first().isVisible().catch(() => false)) {
    await page.keyboard.press("a");
    await page.keyboard.press("r");
    await page.waitForTimeout(250);
    if (await page.getByText("Your move").first().isVisible().catch(() => false)) await page.keyboard.press("c");
  }
  await page.waitForTimeout(500);
}
await page.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => {});
await page.waitForTimeout(5000);
const bal = await conn.getBalance(guest.publicKey);
if (bal > 10_000) await transfer(guest, funder.publicKey, bal - 5000).catch(() => {});
await browser.close();
