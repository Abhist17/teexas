// Find player records created by our own test runs, so the site can leave them
// off the leaderboard. A wallet counts as a test wallet when any transaction
// in its history was paid by one of the keys below (they fund test wallets).
// The on-chain records are untouched; this only writes a list the site reads.
//   node scripts/hidden-players.mjs [rpc]
import { Connection, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import fs from "fs";

const RPC = process.argv[2] ?? "https://api.devnet.solana.com";
const PROGRAM = new PublicKey("6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme");
// Deployer / test funder.
const TEST_FUNDERS = new Set(["4u8ckM2U1GBpizKKDVdnb6wfGtenUECDZCbcLMiBHpFc"]);
const OUT = "app/src/lib/hidden-players.json";

const idl = JSON.parse(fs.readFileSync("sdk/idl/teexas.json", "utf8"));
const disc = idl.accounts.find((a) => a.name === "PlayerStats").discriminator;
const conn = new Connection(RPC, "confirmed");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const records = await conn.getProgramAccounts(PROGRAM, {
  filters: [{ memcmp: { offset: 0, bytes: bs58.encode(Uint8Array.from(disc)) } }],
});
const players = records.map((r) => new PublicKey(r.account.data.subarray(8, 40)));
console.log(`${players.length} player records`);

const previous = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : [];
const hidden = new Set(previous);
// Faucet-funded test wallets logged by scripts/first-time.mjs.
const LOGGED = ".localnet/test-wallets.txt";
if (fs.existsSync(LOGGED)) for (const k of fs.readFileSync(LOGGED, "utf8").split(/\s+/)) if (k) hidden.add(k);
for (const player of players) {
  const key = player.toBase58();
  if (hidden.has(key)) continue;
  // A test wallet has at least one transaction paid by a test funder (its
  // funding transfer); real players' histories never involve those keys.
  let before;
  let found = null;
  for (let pages = 0; pages < 5 && !found; pages++) {
    const page = await conn.getSignaturesForAddress(player, { before, limit: 200 });
    if (!page.length) break;
    for (let i = 0; i < page.length && !found; i += 50) {
      const txs = await conn.getTransactions(
        page.slice(i, i + 50).map((p) => p.signature),
        { maxSupportedTransactionVersion: 0 },
      );
      for (const tx of txs) {
        const payer = tx?.transaction.message.staticAccountKeys?.[0]?.toBase58();
        if (payer && TEST_FUNDERS.has(payer)) found = payer;
      }
      await sleep(150);
    }
    if (page.length < 200) break;
    before = page[page.length - 1].signature;
  }
  console.log(found ? "hide" : "keep", key);
  if (found) hidden.add(key);
}
fs.writeFileSync(OUT, JSON.stringify([...hidden].sort(), null, 2) + "\n");
console.log(`${hidden.size} hidden → ${OUT}`);
