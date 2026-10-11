// Two humans in separate browsers + a spectator, through the real UI.
// usage: node scripts/two-players.mjs [baseUrl] [outDir]
import { chromium } from "playwright-core";
import fs from "fs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3] ?? ".localnet/two-players";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
const errors = [];
async function player(name) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name} pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text().slice(0, 160)}`));
  return page;
}
async function connectGuest(page) {
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: /Guest pass/ }).click();
  await page.waitForFunction(() => /0\.[1-9]|[1-9][0-9.]* SOL/.test(document.querySelector("header")?.innerText ?? ""), null, { timeout: 60000 });
}

// Alice opens a paid heads-up table.
const alice = await player("alice");
await alice.goto(`${BASE}/lobby`);
await connectGuest(alice);
log("alice funded");
// The lobby opens on Cash game; this is a Sit & Go.
await alice.getByRole("radio", { name: "Sit & Go" }).click();
await alice.getByRole("radio", { name: "2", exact: true }).click();
await alice.getByRole("radio", { name: "0.01" }).click();
await alice.getByRole("radio", { name: "Turbo" }).click();
await alice.getByRole("button", { name: /Open table & take seat 1/ }).click();
await alice.waitForURL(/\/table\?id=/, { timeout: 90000 });
const invite = alice.url();
log("invite link", invite);
await alice.getByText("1/2 seated").waitFor({ timeout: 30000 });
await alice.screenshot({ path: `${OUT}/01-alice-boarding.png` });

// Bob follows the invite link.
const bob = await player("bob");
await bob.goto(invite);
await connectGuest(bob);
log("bob funded");
await bob.getByRole("button", { name: /Take a seat · 0\.01 SOL/ }).click();
log("bob signed the buy-in");

// Both should end up in the TEE with cards.
await Promise.all([alice, bob].map((p) => p.getByText(/Private rollup · TEE/).waitFor({ timeout: 120000 })));
log("table delegated; both clients see the rollup");

// A spectator watches.
const carol = await player("carol");
await carol.goto(invite);

const start = Date.now();
let moves = { alice: 0, bob: 0 };
let shotSpectator = false;
while (Date.now() - start < 360_000) {
  const done = await Promise.all([alice, bob].map((p) => p.getByText(/Tournament over|You won/).first().isVisible().catch(() => false)));
  if (done.every(Boolean)) break;
  for (const [name, p] of [["alice", alice], ["bob", bob]]) {
    if (await p.getByText("Your move").isVisible().catch(() => false)) {
      // Call the first two decisions so a board appears, then shove.
      await p.keyboard.press(moves[name] < 2 ? "c" : "a");
      moves[name]++;
      if (!shotSpectator && moves.alice + moves.bob >= 3) {
        await carol.screenshot({ path: `${OUT}/02-spectator.png` });
        await alice.screenshot({ path: `${OUT}/02-alice.png` });
        await bob.screenshot({ path: `${OUT}/02-bob.png` });
        shotSpectator = true;
      }
    }
  }
  await alice.waitForTimeout(500);
}
log("moves", moves);
for (const [name, p] of [["alice", alice], ["bob", bob]]) {
  const won = await p.getByText("You won.").isVisible().catch(() => false);
  log(`${name}: ${won ? "WON" : "lost"}`);
}
await alice.getByText(/vault paid the winners/).waitFor({ timeout: 150000 }).then(() => log("settled on Solana")).catch(() => log("settlement not observed"));
await alice.waitForTimeout(8000);
await alice.screenshot({ path: `${OUT}/03-alice-results.png` });
await bob.screenshot({ path: `${OUT}/03-bob-results.png` });
await carol.screenshot({ path: `${OUT}/03-spectator-results.png` });
log("ledger tail (alice):", (await alice.locator("aside").innerText()).split("\n").slice(-8).join(" | "));
log("errors", errors.length, errors.slice(0, 5));
await browser.close();
