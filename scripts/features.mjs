// Browser check of the social features against a running app:
// reactions, showing folded cards, the share card and the leaderboard.
//   node scripts/features.mjs [baseUrl] [outDir]
// Devnet: FUND_FROM=~/.config/solana/id.json funds the guest wallet.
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
const OUT = process.argv[3] ?? ".localnet/features";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text().slice(0, 300)}`));
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const checks = [];
const check = (name, ok) => {
  checks.push([name, ok]);
  log(ok ? "PASS" : "FAIL", name);
};

const guestSecret = () =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith(":guest-wallet"));
    return JSON.parse(localStorage.getItem(key));
  });

await page.goto(`${BASE}/lobby?practice=1`);
await page.getByRole("button", { name: "Connect", exact: true }).click();
await page.getByRole("button", { name: /Guest pass/ }).click();
await page.waitForTimeout(800);
const { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } = await import("@solana/web3.js");
const rpc = process.env.RPC ?? (process.env.FUND_FROM ? "https://rpc.magicblock.app/devnet" : "http://localhost:8899");
const conn = new Connection(rpc, "confirmed");
const guest = Keypair.fromSecretKey(Uint8Array.from(await guestSecret()));
if (process.env.FUND_FROM) {
  const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"))));
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: guest.publicKey, lamports: 150_000_000 })), [funder]);
} else {
  const sig = await conn.requestAirdrop(guest.publicKey, 2e9);
  await conn.confirmTransaction(sig, "confirmed");
}
log("guest funded", guest.publicKey.toBase58());
await page.waitForTimeout(1500);

// Pick a table name from the account panel (saved on Solana).
await page.locator("header button[aria-haspopup=dialog]").first().click();
await page.getByRole("button", { name: /Pick a name|Change/ }).click();
await page.getByLabel("Table name").fill("Test Runner");
await page.getByRole("button", { name: "Save" }).click();
check("name saved on Solana", await page.getByRole("dialog", { name: "Your account" }).getByText("Test Runner").waitFor({ timeout: 45000 }).then(() => true).catch(() => false));
await page.keyboard.press("Escape");

// Two robots: the maniac and the rock.
await page.getByRole("button", { name: /^Sparko/ }).click().catch(() => {});
await page.getByRole("button", { name: /Deal me in vs\./ }).click();
await page.waitForURL(/\/table\?id=/, { timeout: 90000 });
log("table", page.url());

let emoted = false;
let sawRabbit = false;
let folded = false;
let sawShown = false;
let moves = 0;
const start = Date.now();
let lastState = "";
while (Date.now() - start < Number(process.env.GAME_MS ?? 300_000)) {
  if (await page.getByRole("heading", { name: /Tournament over|You won/ }).first().isVisible().catch(() => false)) break;
  const state = await page
    .evaluate(() => {
      const h = [...document.querySelectorAll("header")].map((e) => e.innerText).join(" ").match(/Hand #\d+/)?.[0] ?? "";
      const phase = document.body.innerText.match(/Pre-flop|Flop|Turn|River|Showdown|Hand complete|Shuffling inside the TEE|Waiting for the first deal/)?.[0] ?? "";
      const bar = document.body.innerText.match(/Your move|Waiting for [^\n]+|Next hand starting shortly|VRF shuffle in progress|Folded[^\n]*|You're all-in[^\n]*|You're out[^\n]*/)?.[0] ?? "";
      return `${h} · ${phase} · ${bar}`;
    })
    .catch(() => "");
  if (state !== lastState) {
    log("state:", state);
    lastState = state;
  }
  if (!emoted && (await page.getByRole("button", { name: "Reactions" }).isVisible().catch(() => false))) {
    await page.keyboard.press("7"); // 🔥
    const bubble = await page.locator("text=🔥").first().waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    check("reaction bubble appears at my seat", bubble);
    await shot("01-reaction");
    emoted = true;
    // Quick chat, then a tomato thrown at a robot.
    await page.waitForTimeout(1700);
    await page.getByRole("button", { name: "Reactions" }).first().click();
    await page.getByRole("tab", { name: "Say" }).click();
    await page.getByRole("button", { name: "Nice hand!" }).click();
    check("quick chat shows a speech bubble", await page.locator("main").getByText("Nice hand!").first().waitFor({ timeout: 5000 }).then(() => true).catch(() => false));
    await page.waitForTimeout(1700);
    await page.getByRole("button", { name: "Reactions" }).first().click();
    await page.getByRole("tab", { name: "Throw" }).click();
    await page.getByRole("button", { name: "🍅" }).click();
    await page.locator("[role=dialog][aria-label=Reactions] button").filter({ hasText: /Sparko|Elektro|Trylon|Perisphere|Futurama/i }).first().click();
    check("throw is recorded in the ledger", await page.getByText(/You throw 🍅 at/).first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false));
    await shot("01b-throw");
  }
  if (!sawShown && (await page.getByText("Shown by choice").first().isVisible().catch(() => false))) {
    sawShown = true;
    await shot("02-shown");
    check("a shown hand gets the 'Shown by choice' ribbon", true);
  }
  if (!sawRabbit && (await page.getByText(/Rabbit hunt · what would have come/).first().isVisible().catch(() => false))) {
    sawRabbit = true;
    await shot("02b-rabbit");
    check("rabbit hunt shows the cards that would have come", true);
  }
  if (await page.getByText("Your move").isVisible().catch(() => false)) {
    if (!folded) {
      // Fold the first hand, then pre-arm showing the cards at the end of it.
      await page.keyboard.press("f");
      folded = true;
      const toggle = page.getByRole("button", { name: /Show them when the hand ends/ });
      if (await toggle.waitFor({ timeout: 4000 }).then(() => true).catch(() => false)) {
        await toggle.click();
        log("auto-show armed");
      } else log("hand ended before the toggle appeared");
    } else if (moves < 3) {
      await page.keyboard.press("c");
    } else {
      await shove(page);
    }
    moves++;
    await page.waitForTimeout(500);
    continue;
  }
  if (folded && !sawShown && (await page.getByRole("button", { name: /Show my cards/ }).isVisible().catch(() => false))) {
    if (await page.getByRole("button", { name: /Show my cards/ }).click({ timeout: 2000 }).then(() => true).catch(() => false)) log("clicked Show my cards");
  }
  await page.waitForTimeout(300);
}
check("a folded hand was shown by choice", sawShown);
check("rabbit hunt seen after a hand ended early", sawRabbit);
await page.waitForTimeout(2000);
await shot("03-results");
const tweet = page.getByRole("link", { name: "Post to X" });
check("results offer Post to X", await tweet.isVisible().catch(() => false));
const href = await tweet.getAttribute("href").catch(() => "");
check("post links to a share page", /x\.com\/intent\/post\?text=.*url=.*%2Fr%3F/.test(href ?? ""));
const card = await page.getByRole("link", { name: "Save card" }).getAttribute("href").catch(() => null);
if (card) {
  const res = await page.request.get(`${BASE}${card}`);
  check("share card renders as PNG", res.ok() && res.headers()["content-type"] === "image/png");
  fs.writeFileSync(`${OUT}/card.png`, await res.body());
}

// Settlement writes the result into the player's record.
await page.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => log("settlement not observed"));
await page.waitForTimeout(3000);

// One-click rematch: a new table against the same robots, played to the end.
const firstTable = page.url();
await page.getByRole("button", { name: "Play again" }).click();
const rematched = await page
  .waitForURL((u) => u.toString() !== firstTable && /\/table\?id=/.test(u.toString()), { timeout: 90000 })
  .then(() => true)
  .catch(() => false);
check("Play again deals a new table", rematched);
if (rematched) {
  // The new game must actually start: wait for its first decision.
  check("the rematch reaches my first move", await page.getByText("Your move").first().waitFor({ timeout: 120000 }).then(() => true).catch(() => false));
  const until = Date.now();
  while (Date.now() - until < 300_000) {
    if (await page.getByRole("heading", { name: /Tournament over|You won/ }).first().isVisible().catch(() => false)) break;
    if (await page.getByText("Your move").first().isVisible().catch(() => false)) await shove(page);
    await page.waitForTimeout(400);
  }
  const ended = await page.getByRole("heading", { name: /Tournament over|You won/ }).first().isVisible().catch(() => false);
  if (!ended) await page.screenshot({ path: `${OUT}/05-rematch-unfinished.png` });
  check("the rematch plays to the end", ended);
  await page.getByText(/vault paid the winners/).waitFor({ timeout: 120000 }).catch(() => log("rematch settlement not observed"));
  await page.waitForTimeout(3000);
}
// No raw transaction errors in the ledger.
check("ledger shows no raw transaction errors", !(await page.getByText(/InstructionError|"Custom":/).first().isVisible().catch(() => false)));
await page.goto(`${BASE}/leaderboard`);
await page.getByRole("tab", { name: "vs. Robots" }).click();
const onBoard = await page.getByText("You", { exact: true }).first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false);
check("my result is on the robots leaderboard", onBoard);
await shot("04-leaderboard");

if (process.env.FUND_FROM) {
  const funder = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.FUND_FROM, "utf8"))));
  const bal = await conn.getBalance(guest.publicKey);
  if (bal > 10_000) {
    await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: guest.publicKey, toPubkey: new PublicKey(funder.publicKey), lamports: bal - 5000 })), [guest]);
    log(`swept ${bal / 1e9} SOL back`);
  }
}
log("errors:", errors.length);
for (const e of errors.slice(0, 20)) console.log("  ", e);
const failed = checks.filter(([, ok]) => !ok);
log(`${checks.length - failed.length}/${checks.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
