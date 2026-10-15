/**
 * Teexas keeper — a permissionless crank anyone can run.
 *
 * Every step that moves a game forward (deal, timeout, showdown, finish, and
 * standing up away players at cash tables) is
 * permissionless and free on the ephemeral rollup, so a throwaway key can keep
 * every table alive even if all players close their tabs. Settling a finished
 * table and closing it (rent refunds) happen on Solana and need a funded payer.
 *
 * The keeper only touches a table that nobody has moved for `--grace` seconds
 * (default 20): players' own browsers drive live games, so it never races them
 * (or the test suites); it finishes the abandoned ones.
 *
 *   npx ts-node --transpile-only scripts/keeper.ts --network devnet \
 *     [--payer ~/.config/solana/id.json | --payer-env KEEPER_SECRET_KEY] \
 *     [--table <id>] [--grace 20] [--minutes 9] [--once] [--refill <faucet address>]
 *
 * --refill keeps the app's free test-SOL faucet stocked: every 10 minutes, if
 * it holds less than 6 SOL, the keeper asks the cluster's own airdrop for
 * more (from wherever the keeper runs, e.g. a fresh GitHub runner).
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
  dealableCount,
  isBetting,
  isCash,
  isFreeroll,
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
const grace = Number(arg("grace") ?? (once ? 0 : 20));
const stopAt = arg("minutes") ? Date.now() + Number(arg("minutes")) * 60_000 : Infinity;
const refill = arg("refill");
const REFILL_TARGET = 6 * 1e9;

function loadPayer(): Keypair | null {
  const env = arg("payer-env");
  const raw = env ? process.env[env] : arg("payer") && fs.readFileSync(arg("payer")!.replace(/^~/, os.homedir()), "utf8");
  if (!raw) return null;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
}
const payer = loadPayer();

const base = new Connection(NETWORKS[network].base, "confirmed");
const client = new TeexasClient(readonlyProgram(base), network);
const crank = Keypair.generate();
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
const short = (e: unknown) => (e as Error).message.split("\n")[0].slice(0, 120);

/** When each table was first seen in its current state; only stale states are touched. */
const firstSeen = new Map<string, { key: string; at: number }>();
function idleFor(id: string, key: string) {
  const seen = firstSeen.get(id);
  if (!seen || seen.key !== key) {
    firstSeen.set(id, { key, at: Date.now() });
    return 0;
  }
  return (Date.now() - seen.at) / 1000;
}

async function stepRollup(tee: Connection, t: TableState): Promise<string | null> {
  const now = Date.now() / 1000;
  const er = async (label: string, ix: Promise<import("@solana/web3.js").TransactionInstruction>) => {
    await sendIxs(tee, [await ix], [crank]);
    return label;
  };
  if (t.status === "playing" && isCash(t)) {
    // Away or broke players give their seat back; their chips go home with
    // their ticket, and `cash_out` below pays them.
    const between = t.phase === "idle" || t.phase === "handOver";
    const leaver = t.seats.find(
      (s) => s.status === "busted" || (s.status !== "empty" && s.sittingOut && (between || s.status === "waiting")),
    );
    if (leaver) return er(`stand up seat ${leaver.index + 1}`, client.standUpIx(crank.publicKey, t.tableId, leaver.player));
    if (between && dealableCount(t) < 2) return null;
  }
  if (t.status === "playing") {
    if ((t.phase === "idle" || t.phase === "handOver") && now >= t.nextHandAt) return er(`deal hand #${t.handNumber + 1}`, client.startHandIx(crank.publicKey, t));
    if (t.phase === "shuffling" && now > t.actionDeadline + 1) return er("retry VRF", client.retryShuffleIx(crank.publicKey, t));
    if (t.phase === "showdown") return er("showdown", client.showdownIx(crank.publicKey, t));
    if (isBetting(t.phase) && now > t.actionDeadline + 1) return er(`timeout seat ${t.turn + 1}`, client.timeoutIx(crank.publicKey, t.tableId));
  }
  if (t.status === "finished") return er("finish → Solana", client.finishGameIx(crank.publicKey, t));
  return null;
}

/** A table back on Solana: settle it, bring its hands home, refund its rent. */
async function stepBase(tee: Connection, t: TableState) {
  const players = t.seats.filter((s) => s.status !== "empty").map((s) => s.player);
  if (t.status === "finished" && !t.paid && payer) {
    await sendIxs(base, [await client.settleIx(payer.publicKey, t)], [payer])
      .then(() => log(`table ${t.tableId}: settled`))
      .catch((e) => log(`table ${t.tableId}: settle failed ${short(e)}`));
    return;
  }
  if (t.status !== "settled") return;
  const hands = await base.getMultipleAccountsInfo(players.map((p) => handPda(t.tableId, p)));
  const delegated = players.filter((_, i) => hands[i] && !hands[i]!.owner.equals(PROGRAM_ID));
  if (delegated.length) {
    for (const ix of await client.releaseHandsIxs(crank.publicKey, t.tableId, delegated)) {
      await sendIxs(tee, [ix], [crank])
        .then(() => log(`table ${t.tableId}: hands returned`))
        .catch((e) => log(`table ${t.tableId}: release failed ${short(e)}`));
    }
  } else if (payer && !isFreeroll(t.tableId)) {
    // Free-roll tables stay open: they are the free-roll's results history.
    // A player's browser may have closed it a moment ago.
    if (!(await base.getAccountInfo(t.address, "confirmed"))) return;
    await sendIxs(base, [await client.closeTableIx(payer.publicKey, t)], [payer])
      .then(() => log(`table ${t.tableId}: closed, rent refunded`))
      .catch((e) => log(`table ${t.tableId}: close failed ${short(e)}`));
  }
}

/** Top the faucet up from the cluster airdrop (devnet only). */
async function refillFaucet() {
  if (!refill || network !== "devnet") return;
  const faucet = new (await import("@solana/web3.js")).PublicKey(refill);
  const pub = new Connection("https://api.devnet.solana.com", "confirmed");
  const bal = await pub.getBalance(faucet).catch(() => null);
  if (bal === null || bal >= REFILL_TARGET) return;
  for (const sol of [2, 1]) {
    try {
      const sig = await pub.requestAirdrop(faucet, sol * 1e9);
      await pub.confirmTransaction(sig, "confirmed");
      log(`faucet refilled: +${sol} SOL (had ${(bal / 1e9).toFixed(2)})`);
      return;
    } catch (e) {
      if (sol === 1) log(`faucet refill refused: ${short(e)}`);
    }
  }
}

async function main() {
  const tee = (await teeConnection(network, keypairSigner(crank))).connection;
  log(`keeper on ${network} as ${crank.publicKey.toBase58()}${payer ? `, paying with ${payer.publicKey.toBase58()}` : ""}, grace ${grace}s`);
  let lastBaseScan = 0;
  let lastRefill = 0;
  while (Date.now() < stopAt) {
    // Games inside the rollup.
    const live = only
      ? [await client.fetchTable(tee, new BN(only))].filter((t): t is TableState => !!t)
      : await client.listTables(tee).catch(() => [] as TableState[]);
    for (const t of live) {
      const info = await base.getAccountInfo(tablePda(t.tableId)).catch(() => null);
      if (info?.owner.equals(PROGRAM_ID)) continue; // back on Solana: handled below
      const alive = t.seats.filter((s) => s.status !== "empty" && s.status !== "busted");
      // Everyone left (all sitting out): no browser will act, so no need to wait.
      const away = alive.length > 0 && alive.every((s) => s.sittingOut);
      if (idleFor(t.address.toBase58(), `${t.status}:${t.seq}:${t.phase}`) < (away ? 0 : grace)) continue;
      try {
        const did = await stepRollup(tee, t);
        if (did) log(`table ${t.tableId}: ${did}`);
      } catch (e) {
        log(`table ${t.tableId}: ${short(e)}`);
      }
    }
    // Finished or settled tables on Solana (every 10 s).
    if (Date.now() - lastBaseScan > 10_000) {
      lastBaseScan = Date.now();
      const done = (await client.listTables(base).catch(() => [] as TableState[])).filter(
        (t) => (!only || t.tableId.toString() === only) && (t.status === "finished" || t.status === "settled"),
      );
      for (const t of done) {
        if (idleFor(t.address.toBase58(), `${t.status}:${t.seq}:${t.paid}`) < grace) continue;
        await stepBase(tee, t).catch((e) => log(`table ${t.tableId}: ${short(e)}`));
      }
      // Cash-table players who left (or were stood up) and haven't collected: pay them.
      if (payer) {
        const owed = (await client.listTickets(base).catch(() => [])).filter(
          (k) => k.done && k.owner.equals(PROGRAM_ID) && (!only || k.tableId.toString() === only),
        );
        for (const k of owed) {
          if (idleFor(k.address.toBase58(), "owed") < grace) continue;
          await sendIxs(base, [await client.cashOutIx(payer.publicKey, k.tableId, k.player)], [payer])
            .then(() => log(`table ${k.tableId}: paid ${k.chipsOut} chips to ${k.player.toBase58().slice(0, 6)}`))
            .catch((e) => log(`table ${k.tableId}: cash-out failed ${short(e)}`));
        }
      }
    }
    if (refill && Date.now() - lastRefill > 10 * 60_000) {
      lastRefill = Date.now();
      await refillFaucet();
    }
    if (once) break;
    await new Promise((r) => setTimeout(r, 1500));
  }
  log("keeper stopped");
}

main();
