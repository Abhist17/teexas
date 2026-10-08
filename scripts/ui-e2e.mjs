// Drive a full practice Sit & Go through the real UI with headless Chrome.
// usage: node scripts/ui-e2e.mjs [baseUrl] [outDir]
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
const OUT = process.argv[3] ?? ".localnet/ui";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const [vw, vh] = (process.env.VIEWPORT ?? "1440x900").split("x").map(Number);
const page = await browser.newPage({ viewport: { width: vw, height: vh }, isMobile: vw < 800, hasTouch: vw < 800 });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 300)}`));
const shot = async (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

await page.goto(`${BASE}/lobby?practice=1`);
await page.getByRole("button", { name: "Connect", exact: true }).click();
await page.getByRole("button", { name: /Guest pass/ }).click();
await page.waitForTimeout(800);
if (process.env.FUND_FROM) {
  // Devnet: faucets are rate-limited, so fund the guest from a local keypair.
  const { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } = await import("@solana/web3.js");
  const secret = JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"));
  const funder = Keypair.fromSecretKey(Uint8Array.from(secret));
  const guest = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet"));
    return JSON.parse(localStorage.getItem(key));
  });
  const guestPk = Keypair.fromSecretKey(Uint8Array.from(guest)).publicKey;
  const conn = new Connection(process.env.RPC ?? "https://rpc.magicblock.app/devnet", "confirmed");
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: new PublicKey(guestPk), lamports: 150_000_000 }));
  await sendAndConfirmTransaction(conn, tx, [funder]);
  log("guest funded from", funder.publicKey.toBase58());
} else {
  // Localnet: fund the guest wallet from the faucet button.
  await page.locator("header button").filter({ hasText: "SOL" }).first().click();
  await page.getByRole("button", { name: "Get test SOL" }).click();
  await page.getByText("Airdrop received").waitFor({ timeout: 30000 });
  await page.keyboard.press("Escape");
  await page.mouse.click(10, 400);
  log("guest wallet funded");
}
await shot("01-lobby");

await page.getByRole("button", { name: /Deal me in vs\./ }).click();
await page.waitForURL(/\/table\?id=/, { timeout: 60000 });
log("table created:", page.url());
await page.waitForTimeout(1500);
await shot("02-table-boarding");

const start = Date.now();
let shots = 0;
let moves = 0;
while (Date.now() - start < Number(process.env.GAME_MS ?? 240_000)) {
  if (await page.getByRole("heading", { name: /Tournament over|You won\./ }).first().isVisible().catch(() => false)) break;
  if (await page.getByText("Your move").isVisible().catch(() => false)) {
    if (moves === 0) await shot("03-my-first-turn");
    // Play the first hand passively so the UI shows a full board, then shove.
    if (moves < 4) await page.keyboard.press("c");
    else await shove(page);
    moves++;
    log("moved", moves);
    await page.waitForTimeout(900);
  }
  if ((Date.now() - start) / 8000 > shots) {
    await shot(`10-progress-${String(shots).padStart(2, "0")}`);
    shots++;
  }
  await page.waitForTimeout(400);
}
await page.waitForTimeout(2500);
await shot("90-results");
// Wait for settlement on Solana.
await page.getByText(/vault paid the winners/).waitFor({ timeout: 90000 }).catch(() => log("settlement not observed"));
await shot("99-settled");
if (process.env.FUND_FROM) {
  // Return whatever the guest wallet has left to the funder.
  const { Connection, Keypair, SystemProgram, Transaction, sendAndConfirmTransaction } = await import("@solana/web3.js");
  const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"))));
  const guestSecret = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet"));
    return JSON.parse(localStorage.getItem(key));
  });
  const guestKp = Keypair.fromSecretKey(Uint8Array.from(guestSecret));
  const conn = new Connection(process.env.RPC ?? "https://rpc.magicblock.app/devnet", "confirmed");
  const bal = await conn.getBalance(guestKp.publicKey);
  if (bal > 10_000) {
    await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: guestKp.publicKey, toPubkey: funder.publicKey, lamports: bal - 5000 })), [guestKp]);
    log(`swept ${bal / 1e9} SOL back to the funder`);
  }
}
log("errors:", errors.length);
for (const e of errors.slice(0, 20)) console.log("  ", e);
await browser.close();
