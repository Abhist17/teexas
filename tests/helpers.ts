import { BN } from "@coral-xyz/anchor";
import { Connection, Keypair, LAMPORTS_PER_SOL, SystemProgram } from "@solana/web3.js";
import fs from "fs";
import os from "os";
import {
  NETWORKS,
  type Network,
  TeexasClient,
  keypairSigner,
  readonlyProgram,
  sendIxs,
  teeConnection,
  type TableState,
} from "../sdk";

/** TEEXAS_NETWORK=devnet runs the same suites against the real TEE on devnet. */
export const network: Network = (process.env.TEEXAS_NETWORK as Network | undefined) ?? "localnet";
export const devnet = network === "devnet";
export const base = new Connection(process.env.PROVIDER_ENDPOINT ?? NETWORKS[network].base, "confirmed");
/** Funds test players on devnet, where faucets can't keep up. */
export const funder = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(`${os.homedir()}/.config/solana/id.json`, "utf8"))),
);
export const client = new TeexasClient(readonlyProgram(base), network);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Player {
  wallet: Keypair;
  session: Keypair;
  tee: Connection;
}

/** Localnet: airdrop `sol`. Devnet: transfer a small amount from the funder instead. */
export async function airdrop(kp: Keypair, sol = 5, devnetSol = 0.06) {
  if (devnet) {
    await sendIxs(
      base,
      [SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: kp.publicKey, lamports: Math.round(devnetSol * LAMPORTS_PER_SOL) })],
      [funder],
    );
    return;
  }
  const sig = await base.requestAirdrop(kp.publicKey, sol * LAMPORTS_PER_SOL);
  await base.confirmTransaction(sig, "confirmed");
}

export async function waitFor(
  connection: Connection,
  tableId: BN,
  pred: (t: TableState) => boolean,
  label: string,
  ms = devnet ? 90_000 : 30_000,
) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const t = await client.fetchTable(connection, tableId).catch(() => null);
    if (t && pred(t)) return t;
    await sleep(300);
  }
  throw new Error(`timed out waiting for ${label}`);
}

/**
 * Start the next hand. The chain clock can trail the local clock by a second
 * or two, so a `TooEarly` (6010) refusal is retried rather than failed.
 */
export async function startHand(tee: Connection, signer: Keypair, table: TableState) {
  for (let i = 0; ; i++) {
    try {
      return await sendIxs(tee, [await client.startHandIx(signer.publicKey, table)], [signer]);
    } catch (e) {
      if (i >= 20 || !/"Custom":6010/.test((e as Error).message)) throw e;
      await sleep(500);
    }
  }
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
    blindIncreaseHands: 50,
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
        lamports: 0.04 * LAMPORTS_PER_SOL,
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
  await startHand(players[0].tee, starter, onEr);
  const dealt = await waitFor(players[0].tee, tableId, (x) => x.phase === "preflop", "VRF deal");
  return { tableId, players, table: dealt };
}
