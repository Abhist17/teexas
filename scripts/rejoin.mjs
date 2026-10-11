// Two friends at a real table: leave and rejoin in the lobby, reload, start,
// close the tab mid-game and come back through the invite link.
//   FUND_FROM=~/.config/solana/id.json node scripts/rejoin.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";
import fs from "fs";
import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";

/** Shove: A selects all-in, R confirms (C when a raise isn't possible). */
async function shove(p) {
  await p.keyboard.press("a");
  await p.keyboard.press("r");
  await p.waitForTimeout(250);
  if (await p.getByText("Your move").first().isVisible().catch(() => false)) await p.keyboard.press("c");
}


const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? ".localnet/rejoin";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const checks = [];
const check = (name, ok) => (checks.push([name, ok]), log(ok ? "PASS" : "FAIL", name));
const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"))));
const conn = new Connection(process.env.RPC ?? "https://rpc.magicblock.app/devnet", "confirmed");
/** Transfer with re-broadcast until confirmed (devnet drops transactions under load). */
async function transfer(from, to, lamports) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const latest = await conn.getLatestBlockhash("confirmed");
    const tx = new Transaction({ feePayer: from.publicKey, ...latest }).add(SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey: to, lamports }));
    tx.sign(from);
    const raw = tx.serialize();
    const sig = await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 });
    while ((await conn.getBlockHeight("confirmed")) <= latest.lastValidBlockHeight) {
      const st = (await conn.getSignatureStatuses([sig])).value[0];
      if (st?.err) throw new Error(JSON.stringify(st.err));
      if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") return sig;
      await new Promise((r) => setTimeout(r, 1500));
      await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
    }
  }
  throw new Error("transfer never confirmed");
}
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const errors = [];
const guests = [];

async function player(name) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  return { ctx, page };
}
async function connectGuest(page) {
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: /Guest pass/ }).click();
  await page.waitForTimeout(800);
  const secret = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet")))));
  const kp = Keypair.fromSecretKey(Uint8Array.from(secret));
  guests.push(kp);
  await transfer(funder, kp.publicKey, 120_000_000);
  await page.waitForTimeout(1500);
}
/** The boarding card must be fully inside the window. */
async function boardingVisible(page) {
  const card = page.locator("div.frame", { hasText: /seated/i }).first();
  await card.waitFor({ timeout: 30000 }).catch(() => {});
  const box = await card.boundingBox();
  const vp = page.viewportSize();
  return !!box && box.y >= 0 && box.y + box.height <= vp.height && box.x >= 0 && box.x + box.width <= vp.width;
}

// Alice opens a free 3-seat table, so it waits for a third player.
const { page: alice } = await player("alice");
await alice.goto(`${BASE}/lobby`);
await connectGuest(alice);
// The lobby opens on Cash game; this is a Sit & Go.
await alice.getByRole("radio", { name: "Sit & Go" }).click();
await alice.getByRole("radio", { name: "3", exact: true }).click();
await alice.getByRole("button", { name: /Open table & take seat 1/ }).click();
await alice.waitForURL(/\/table\?id=/, { timeout: 90000 });
const invite = alice.url();
log("invite", invite);
await alice.getByText(/1\/3 seated/i).waitFor({ timeout: 30000 });
check("boarding card fully on screen", await boardingVisible(alice));
await alice.screenshot({ path: `${OUT}/01-alice-boarding.png` });

// Bob joins, leaves, and joins again.
const { ctx: bobCtx, page: bob } = await player("bob");
await bob.goto(invite);
await connectGuest(bob);
await bob.getByRole("button", { name: /^Take a seat/ }).click();
await bob.getByText(/2\/3 seated/i).waitFor({ timeout: 60000 });
check("bob seated", true);
await bob.getByRole("button", { name: /Leave & refund/ }).click();
check("bob left", await bob.getByText(/1\/3 seated/i).waitFor({ timeout: 60000 }).then(() => true).catch(() => false));
await bob.getByRole("button", { name: /^Take a seat/ }).click();
check("bob rejoined the same table", await bob.getByText(/2\/3 seated/i).waitFor({ timeout: 60000 }).then(() => true).catch(() => false));
await bob.screenshot({ path: `${OUT}/02-bob-rejoined.png` });

// Bob reloads: still seated.
await bob.reload();
check("after reload bob is still seated", await bob.getByRole("button", { name: /Leave & refund/ }).waitFor({ timeout: 30000 }).then(() => true).catch(() => false));

// Alice starts with two players.
await alice.getByRole("button", { name: /Start now with 2 players/ }).click();
check(
  "both clients reach the rollup",
  await Promise.all([alice, bob].map((p) => p.getByText(/Private rollup · TEE/).waitFor({ timeout: 150000 }).then(() => true).catch(() => false))).then((r) => r.every(Boolean)),
);

// Bob closes his tab and comes back through the invite link.
await bob.close();
await alice.waitForTimeout(3000);
const bob2 = await bobCtx.newPage();
bob2.on("pageerror", (e) => errors.push(`bob2: ${e.message}`));
await bob2.goto(invite);
const back = await bob2.getByText(/Private rollup · TEE/).waitFor({ timeout: 60000 }).then(() => true).catch(() => false);
check("bob's reopened tab finds the running game", back);
check("no 'No such table' page", !(await bob2.getByText("No such table").isVisible().catch(() => false)));
const cards = await bob2.waitForFunction(() => document.querySelectorAll("[role=img][aria-label*=' of ']").length >= 2, null, { timeout: 60000 }).then(() => true).catch(() => false);
await bob2.screenshot({ path: `${OUT}/03-bob-back.png` });
check("bob sees his own cards again", cards);

// Play it out: both shove.
const start = Date.now();
while (Date.now() - start < 300_000) {
  const done = await Promise.all([alice, bob2].map((p) => p.getByRole("heading", { name: /Tournament over|You won/ }).first().isVisible().catch(() => false)));
  if (done.some(Boolean)) break;
  for (const p of [alice, bob2]) if (await p.getByText("Your move").first().isVisible().catch(() => false)) await shove(p);
  await alice.waitForTimeout(500);
}
check("game finished", await alice.getByRole("heading", { name: /Tournament over|You won/ }).first().isVisible().catch(() => false));
await alice.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => log("settlement not observed"));
await alice.waitForTimeout(5000);
await alice.screenshot({ path: `${OUT}/04-results.png` });

for (const kp of guests) {
  const bal = await conn.getBalance(kp.publicKey);
  if (bal > 10_000) await transfer(kp, funder.publicKey, bal - 5000).catch(() => {});
}
log("page errors:", errors.length, errors.slice(0, 5));
const failed = checks.filter(([, ok]) => !ok);
log(`${checks.length - failed.length}/${checks.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
