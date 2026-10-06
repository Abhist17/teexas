/**
 * Teexas keeper — a permissionless crank anyone can run.
 *
 * Every step that moves a game forward (deal, timeout, showdown, finish) is
 * permissionless and free on the ephemeral rollup, so a throwaway key can keep
 * every table alive even if all players close their tabs. Settling a finished
 * table on Solana needs a funded payer (--payer).
 *
 *   npx ts-node --transpile-only scripts/keeper.ts --network devnet [--table <id>] [--payer ~/.config/solana/id.json] [--once]
 */
import { BN } from "@coral-xyz/anchor";
import { Connection, Keypair } from "@solana/web3.js";
import fs from "fs";
import os from "os";
import {
  NETWORKS,
  PROGRAM_ID,
  handPda,
  TeexasClient,
  isBetting,
  keypairSigner,
  readonlyProgram,
  sendIxs,
  tablePda,
  teeConnection,
  type Network,
  type TableState,
} from "../sdk";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const network = (arg("network") ?? "localnet") as Network;
const only = arg("table");
const once = process.argv.includes("--once");
const payerPath = arg("payer")?.replace(/^~/, os.homedir());
const payer = payerPath ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(payerPath, "utf8")))) : null;

const base = new Connection(NETWORKS[network].base, "confirmed");
const client = new TeexasClient(readonlyProgram(base), network);
const crank = Keypair.generate();
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function step(tee: Connection, t: TableState): Promise<string | null> {
  const now = Date.now() / 1000;
  const id = t.tableId;
  const er = async (label: string, ix: Promise<import("@solana/web3.js").TransactionInstruction>) => {
    await sendIxs(tee, [await ix], [crank]);
    return label;
  };
  if (t.status === "playing") {
    if ((t.phase === "idle" || t.phase === "handOver") && now >= t.nextHandAt) return er(`deal hand #${t.handNumber + 1}`, client.startHandIx(crank.publicKey, t));
    if (t.phase === "shuffling" && now > t.actionDeadline + 1) return er("retry VRF", client.retryShuffleIx(crank.publicKey, t));
    if (t.phase === "showdown") return er("showdown", client.showdownIx(crank.publicKey, t));
    if (isBetting(t.phase) && now > t.actionDeadline + 1) return er(`timeout seat ${t.turn + 1}`, client.timeoutIx(crank.publicKey, id));
  }
  if (t.status === "finished") return er("finish → Solana", client.finishGameIx(crank.publicKey, t));
  return null;
}

async function main() {
  const tee = (await teeConnection(network, keypairSigner(crank))).connection;
  log(`keeper on ${network} as ${crank.publicKey.toBase58()}${payer ? `, settling with ${payer.publicKey.toBase58()}` : ""}`);
  for (;;) {
    const tables = only
      ? [await client.fetchTable(tee, new BN(only))].filter((t): t is TableState => !!t)
      : await client.listTables(tee);
    for (const t of tables) {
      // Base-layer state wins once the table is back on Solana.
      const info = await base.getAccountInfo(tablePda(t.tableId));
      if (info?.owner.equals(PROGRAM_ID)) {
        const onBase = client.decodeTable(t.address, info.data);
        if (onBase.status === "finished" && !onBase.paid && payer) {
          await sendIxs(base, [await client.settleIx(payer.publicKey, onBase)], [payer])
            .then(() => log(`table ${onBase.tableId}: settled`))
            .catch((e) => log(`table ${onBase.tableId}: settle failed ${(e as Error).message.split("\n")[0]}`));
        }
        // Return wiped hands still sitting on the rollup.
        const players = onBase.seats.filter((s) => s.status !== "empty").map((s) => s.player);
        const hands = await base.getMultipleAccountsInfo(players.map((p) => handPda(onBase.tableId, p)));
        const delegated = players.filter((_, i) => hands[i] && !hands[i]!.owner.equals(PROGRAM_ID));
        if (delegated.length && (onBase.status === "finished" || onBase.status === "settled")) {
          for (const ix of await client.releaseHandsIxs(crank.publicKey, onBase.tableId, delegated)) {
            await sendIxs(tee, [ix], [crank])
              .then(() => log(`table ${onBase.tableId}: hands returned`))
              .catch((e) => log(`table ${onBase.tableId}: release failed ${(e as Error).message.split("\n")[0].slice(0, 100)}`));
          }
        }
        // Refund rent once the table is settled and every hand is home.
        if (onBase.status === "settled" && delegated.length === 0 && payer) {
          await sendIxs(base, [await client.closeTableIx(payer.publicKey, onBase)], [payer])
            .then(() => log(`table ${onBase.tableId}: closed, rent refunded`))
            .catch(() => {});
        }
        continue;
      }
      // Pre-upgrade tables with fixed blinds and nobody acting can loop forever.
      const alive = t.seats.filter((s) => s.status !== "empty" && s.status !== "busted");
      if (t.blindIncreaseHands === 0 && alive.every((s) => s.sittingOut)) continue;
      try {
        const did = await step(tee, t);
        if (did) log(`table ${t.tableId}: ${did}`);
      } catch (e) {
        log(`table ${t.tableId}: ${(e as Error).message.split("\n")[0].slice(0, 120)}`);
      }
    }
    if (once) break;
    await new Promise((r) => setTimeout(r, 1200));
  }
}

main();
