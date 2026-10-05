import { BN } from "@coral-xyz/anchor";
import { Connection, Keypair, LAMPORTS_PER_SOL, SystemProgram } from "@solana/web3.js";
import {
  TeexasClient,
  keypairSigner,
  readonlyProgram,
  sendIxs,
  teeConnection,
  type TableState,
} from "../sdk";

export const network = "localnet" as const;
export const base = new Connection(
  process.env.PROVIDER_ENDPOINT ?? "http://localhost:8899",
  "confirmed",
);
export const client = new TeexasClient(readonlyProgram(base), network);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Player {
  wallet: Keypair;
  session: Keypair;
  tee: Connection;
}

export async function airdrop(kp: Keypair, sol = 5) {
  const sig = await base.requestAirdrop(kp.publicKey, sol * LAMPORTS_PER_SOL);
  await base.confirmTransaction(sig, "confirmed");
}

export async function waitFor(
  connection: Connection,
  tableId: BN,
  pred: (t: TableState) => boolean,
  label: string,
  ms = 30_000,
) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const t = await client.fetchTable(connection, tableId).catch(() => null);
    if (t && pred(t)) return t;
    await sleep(300);
  }
  throw new Error(`timed out waiting for ${label}`);
}

/** Create a table, seat `n` fresh players, start, delegate and deal hand 1. */
export async function dealtTable(n: number, buyIn = 0) {
  const tableId = new BN(Date.now());
  const players: Player[] = [];
  for (let i = 0; i < n; i++) {
    const wallet = Keypair.generate();
    await airdrop(wallet);
    players.push({ wallet, session: Keypair.generate(), tee: undefined as unknown as Connection });
  }
  const params = {
    buyIn: new BN(buyIn),
    startingStack: new BN(1000),
    smallBlind: new BN(10),
    blindIncreaseHands: 0,
    turnTime: 30,
    maxPlayers: n,
  };
  for (const [i, p] of players.entries()) {
    const ixs = [];
    if (i === 0) ixs.push(await client.createTableIx(p.wallet.publicKey, tableId, params));
    ixs.push(await client.joinTableIx(p.wallet.publicKey, tableId, p.session.publicKey));
    ixs.push(
      SystemProgram.transfer({
        fromPubkey: p.wallet.publicKey,
        toPubkey: p.session.publicKey,
        lamports: 0.02 * LAMPORTS_PER_SOL,
      }),
    );
    await sendIxs(base, ixs, [p.wallet]);
  }
  const t = (await client.fetchTable(base, tableId))!;
  const starter = players[0].session;
  const [delTable, delDeck, ...delHands] = await client.delegateAllIxs(starter.publicKey, {
    ...t,
    status: "playing",
  });
  await sendIxs(base, [await client.startGameIx(starter.publicKey, tableId), delTable, delDeck], [
    starter,
  ]);
  for (let i = 0; i < delHands.length; i += 3) {
    await sendIxs(base, delHands.slice(i, i + 3), [starter]);
  }
  for (const p of players) {
    p.tee = (await teeConnection(network, keypairSigner(p.session))).connection;
  }
  const onEr = await waitFor(players[0].tee, tableId, (x) => x.status === "playing", "table on ER");
  await sendIxs(players[0].tee, [await client.startHandIx(starter.publicKey, onEr)], [starter]);
  const dealt = await waitFor(players[0].tee, tableId, (x) => x.phase === "preflop", "VRF deal");
  return { tableId, players, table: dealt };
}
