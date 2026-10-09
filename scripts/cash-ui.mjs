// Cash game in the real UI: Alice opens a table and sits down, Bob joins from
// the invite link on a phone and picks his own buy-in, they play, Bob leaves
// and his chips are paid back to his wallet.
//   node scripts/cash-ui.mjs [baseUrl] [outDir]      (local stack + next dev)
// Devnet: FUND_FROM=~/.config/solana/id.json funds the guest wallets (and gets the rest back).
import { chromium } from "playwright-core";
import fs from "fs";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? ".localnet/cash-ui";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const checks = [];
const check = (name, ok) => (checks.push([name, ok]), log(ok ? "PASS" : "FAIL", name));
const conn = new Connection(process.env.RPC ?? (process.env.FUND_FROM ? "https://api.devnet.solana.com" : "http://localhost:8899"), "confirmed");
const funder = process.env.FUND_FROM ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8")))) : null;
const guests = [];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const errors = [];

async function player(name, viewport) {
  const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 500, hasTouch: viewport.width < 500 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  if (funder) {
    // The test funds its own wallets: keep the site's free-SOL top-ups out of the balance checks.
    await page.route("**/api/faucet", (r) => r.fulfill({ status: 429, body: "{}" }));
    await page.route("https://api.devnet.solana.com/**", (r) =>
      /requestAirdrop/.test(r.request().postData() ?? "") ? r.fulfill({ status: 429, body: "{}" }) : r.continue(),
    );
  }
  page.on("console", (m) => m.type() === "error" && !/favicon|404|websocket/i.test(m.text()) && log(`[${name} console]`, m.text().slice(0, 300)));
  return page;
}
async function connectGuest(page) {
  await page.getByRole("button", { name: "Connect", exact: true }).first().click();
  await page.getByRole("button", { name: /Guest pass/ }).click();
  await page.waitForTimeout(800);
  const secret = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet")))));
  const kp = Keypair.fromSecretKey(Uint8Array.from(secret));
  guests.push(kp);
  if (funder) {
    await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: kp.publicKey, lamports: 0.15 * LAMPORTS_PER_SOL })), [funder]);
  } else {
    await conn.confirmTransaction(await conn.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL), "confirmed");
  }
  await page.waitForTimeout(1500);
  return kp;
}
/** Keep the game moving: check or call whenever it's this player's turn. */
function autoplay(page, stop, name = "") {
  (async () => {
    while (!stop.done) {
      const call = page.getByRole("button", { name: /^(Check|Call)/ }).first();
      if (await call.isVisible().catch(() => false)) {
        await call.click({ timeout: 2000 }).catch((e) => log(`${name} click failed`, e.message.split("\n")[0]));
      }
      await page.waitForTimeout(700).catch(() => (stop.done = true));
    }
  })();
}
const inViewport = async (page, locator) => {
  const box = await locator.boundingBox().catch(() => null);
  const vp = page.viewportSize();
  return !!box && box.y >= 0 && box.y + box.height <= vp.height + 1 && box.x >= 0 && box.x + box.width <= vp.width + 1;
};

// Alice opens a 4-seat cash table worth 0.01 SOL per 1,500 chips.
const alice = await player("alice", { width: 1440, height: 900 });
await alice.goto(`${BASE}/lobby`);
await connectGuest(alice);
check("cash game is the default", (await alice.getByRole("radio", { name: "Cash game" }).getAttribute("aria-checked")) === "true");
await alice.getByRole("radio", { name: "0.01", exact: true }).click();
await alice.getByRole("radio", { name: "15 sec", exact: true }).click();
await alice.screenshot({ path: `${OUT}/1-create.png` });
await alice.getByRole("button", { name: /Open table & sit down/ }).click();
await alice.waitForURL(/\/table\?id=/, { timeout: 90000 });
const invite = alice.url();
log("invite", invite);
await alice.getByText("Waiting for another player to sit down").waitFor({ timeout: 90000 });
check("creator is seated after one signature", true);
check("header says Cash game", await alice.getByText("Cash game").first().isVisible());
await alice.screenshot({ path: `${OUT}/2-alone.png` });

// Bob joins on a phone and picks 800 chips for seat 3.
const bob = await player("bob", { width: 390, height: 664 });
await bob.goto(invite);
const bobKey = await connectGuest(bob);
await bob.getByRole("button", { name: "Take this seat" }).nth(1).click();
const dialog = bob.getByRole("dialog", { name: "Buy in" });
await dialog.waitFor();
check("buy-in dialog fits a phone", await inViewport(bob, dialog));
await bob.getByRole("spinbutton", { name: "Chips to buy" }).fill("800");
await bob.waitForTimeout(1200);
await bob.screenshot({ path: `${OUT}/3-buyin-phone.png` });
const before = await conn.getBalance(bobKey.publicKey);
await dialog.getByRole("button", { name: /Buy in & sit down/ }).click();
await bob.getByText(/dealt in from the next hand|Waiting for|Your move|Next hand starting/).first().waitFor({ timeout: 90000 });
check("Bob is seated", true);

// They play a few hands.
const stop = { done: false };
autoplay(alice, stop);
autoplay(bob, stop);
await alice.waitForFunction(() => /Hand #[3-9]/.test(document.body.innerText), null, { timeout: 120000 });
check("hands are dealt once two are seated", true);
await alice.screenshot({ path: `${OUT}/4-playing.png` });
await bob.screenshot({ path: `${OUT}/5-playing-phone.png` });

// Bob leaves; his chips come back to his wallet.
const leave = bob.getByRole("button", { name: /Leave table|Leave after this hand/ });
await leave.waitFor({ timeout: 60000 });
await leave.click();
await bob.getByRole("dialog", { name: "You left the table" }).waitFor({ timeout: 120000 });
stop.done = true;
const card = await bob.getByRole("dialog", { name: "You left the table" }).innerText();
log("cash-out card:", card.replace(/\n/g, " · "));
await bob.screenshot({ path: `${OUT}/6-cashed-out-phone.png` });
const chipsOut = Number(card.match(/([\d,]+) chips/i)[1].replace(/,/g, ""));
await new Promise((r) => setTimeout(r, 4000));
const after = await conn.getBalance(bobKey.publicKey);
// Paid: chips × chip value; buy-in cost and fees went out, rent and session leftovers came back.
const chipValue = Math.round(0.01 * LAMPORTS_PER_SOL / 1500);
log(`Bob: before ${before}, after ${after}, chips out ${chipsOut}, chip value ${chipValue}`);
// Fees: locally ~0.002 SOL (mostly the one-time leaderboard record); devnet adds ~0.005 SOL for delegation and commits.
const feeAllowance = (funder ? 0.01 : 0.003) * LAMPORTS_PER_SOL;
check("Bob's wallet got his chips back (within fees)", Math.abs(after - before - (chipsOut - 800) * chipValue) < feeAllowance);
check("Alice keeps playing alone", await alice.getByText("Waiting for another player to sit down").isVisible({ timeout: 30000 }).catch(() => false));
await alice.screenshot({ path: `${OUT}/7-alice-alone.png` });

// Bob can sit straight back down.
check("Bob can sit down again", await bob.getByRole("button", { name: "Sit down again" }).isVisible());

// Bob sits back down, then closes his phone mid-game. The table marks him
// away, frees his seat after a minute, and pays his chips to his wallet.
await bob.getByRole("button", { name: "Sit down again" }).click();
await bob.getByRole("spinbutton", { name: "Chips to buy" }).fill("600");
await bob.getByRole("dialog", { name: "Buy in" }).getByRole("button", { name: /Buy in & sit down/ }).click();
// Play for Bob from the moment he sits: he may be first to act.
const stop2 = { done: false };
const stopBob = { done: false };
autoplay(alice, stop2);
autoplay(bob, stopBob);
await bob.getByRole("button", { name: /Leave table|Leave after this hand|^Fold/ }).first().waitFor({ timeout: 90000 });
check("Bob bought back in", true);
const handNow = async () => Number((await alice.locator("body").innerText()).match(/Hand #(\d+)/i)?.[1] ?? 0);
const startHand = await handNow();
await alice
  .waitForFunction((n) => Number(document.body.innerText.match(/Hand #(\d+)/i)?.[1] ?? 0) >= n, startHand + 2, { timeout: 120000 })
  .catch(async (e) => {
    await alice.screenshot({ path: `${OUT}/fail-alice.png` });
    await bob.screenshot({ path: `${OUT}/fail-bob.png` });
    throw e;
  });
const tableId = BigInt(new URL(invite).searchParams.get("id"));
const idBytes = Buffer.alloc(8);
idBytes.writeBigUInt64LE(tableId);
const PROGRAM = new PublicKey("6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme");
const ticket = PublicKey.findProgramAddressSync([Buffer.from("ticket"), idBytes, bobKey.publicKey.toBuffer()], PROGRAM)[0];
const beforeAfk = await conn.getBalance(bobKey.publicKey);
stopBob.done = true;
await bob.context().close();
log("Bob closed his phone");
const t0 = Date.now();
await alice.getByText("Away").first().waitFor({ timeout: 120000 });
check("Bob is marked away after his clock runs out", true);
await alice.screenshot({ path: `${OUT}/8-bob-away.png` });
let paid = false;
while (Date.now() - t0 < 240000) {
  if (!(await conn.getAccountInfo(ticket))) {
    paid = true;
    break;
  }
  await new Promise((r) => setTimeout(r, 3000));
}
stop2.done = true;
log(`Bob's seat freed and paid after ${Math.round((Date.now() - t0) / 1000)} s`);
check("an absent player is stood up and paid without coming back", paid);
const afterAfk = await conn.getBalance(bobKey.publicKey);
log(`Bob AFK: before ${beforeAfk}, after ${afterAfk}`);
check("the absent player's wallet received his chips", afterAfk > beforeAfk);
await alice.screenshot({ path: `${OUT}/9-after-afk.png` });

log(errors.length ? `page errors:\n${errors.join("\n")}` : "no page errors");
// Devnet: send what's left in the guest wallets back to the funder.
if (funder) {
  for (const g of guests) {
    const bal = await conn.getBalance(g.publicKey).catch(() => 0);
    if (bal > 10_000) await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: g.publicKey, toPubkey: funder.publicKey, lamports: bal - 5000 })), [g]).catch(() => {});
  }
}
const failed = checks.filter(([, ok]) => !ok);
log(`${checks.length - failed.length}/${checks.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
