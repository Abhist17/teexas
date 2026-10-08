/**
 * Who is using Teexas: free-SOL drips (new wallets that connected), tables,
 * games and real player records (test wallets excluded).
 *   npx ts-node --transpile-only scripts/usage.ts [hours]
 */
import { Connection, PublicKey } from "@solana/web3.js";
import fs from "fs";
import { TeexasClient, readonlyProgram } from "../sdk";

const HOURS = Number(process.argv[2] ?? 48);
const FAUCET = new PublicKey("6GAKZHYawPUnkL8juN59DqiHmC7qgBwP2jWbug7sCquG");
const hidden = new Set<string>(JSON.parse(fs.readFileSync("app/src/lib/hidden-players.json", "utf8")));
const conn = new Connection("https://rpc.magicblock.app/devnet", "confirmed");
const client = new TeexasClient(readonlyProgram(conn), "devnet");

(async () => {
  const since = Date.now() / 1000 - HOURS * 3600;
  // Faucet drips: one per new wallet that connected on the site.
  const sigs = (await conn.getSignaturesForAddress(FAUCET, { limit: 1000 })).filter((s) => (s.blockTime ?? 0) >= since && !s.err);
  const txs = await conn.getTransactions(sigs.map((s) => s.signature), { maxSupportedTransactionVersion: 0 });
  const wallets = new Set<string>();
  for (const tx of txs) {
    const keys = tx?.transaction.message.staticAccountKeys ?? [];
    if (keys[0]?.equals(FAUCET) && keys[1] && !hidden.has(keys[1].toBase58())) wallets.add(keys[1].toBase58());
  }
  const g = await client.fetchGlobalStats(conn);
  const players = (await client.listPlayerStats(conn)).filter((p) => !hidden.has(p.player.toBase58()));
  console.log(`Last ${HOURS}h: ${wallets.size} new wallets got free test SOL (people who connected)`);
  console.log(`All time: ${g?.tablesCreated} tables opened, ${g?.gamesSettled} games finished, ${g?.handsDealt} hands dealt (includes our tests)`);
  console.log(`Real players with a record: ${players.length}`);
  for (const p of players.sort((a, b) => b.lastPlayed - a.lastPlayed)) {
    console.log(`  ${p.player.toBase58().slice(0, 6)}…  vs humans ${p.games} (won ${p.wins})  vs robots ${p.practiceGames} (won ${p.practiceWins})  last ${new Date(p.lastPlayed * 1000).toISOString().slice(0, 16)}`);
  }
})();
