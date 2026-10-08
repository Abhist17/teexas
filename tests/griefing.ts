/**
 * Griefing: permissionless steps must not let a stranger (or a seated player)
 * break someone else's game or keep results off the record.
 */
import { BN } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { expect } from "chai";
import { PROGRAM_ID, handPda, keypairSigner, sendIxs, teeConnection } from "../sdk";
import { airdrop, base, client, devnet, network, sleep, waitFor } from "./helpers";

describe("griefing: strangers can't break a table", () => {
  const players = [Keypair.generate(), Keypair.generate()];
  const sessions = [Keypair.generate(), Keypair.generate()];
  const stranger = Keypair.generate();
  const tableId = new BN(Date.now());

  before(async () => {
    for (const kp of [...players, stranger]) await airdrop(kp, 2, 0.04);
    const params = {
      buyIn: new BN(0),
      startingStack: new BN(1000),
      smallBlind: new BN(10),
      blindIncreaseHands: 10,
      turnTime: 30,
      maxPlayers: 2,
    };
    for (const [i, p] of players.entries()) {
      const ixs = [];
      if (i === 0) ixs.push(await client.createTableIx(p.publicKey, tableId, params));
      ixs.push(await client.joinTableIx(p.publicKey, tableId, sessions[i].publicKey));
      ixs.push(SystemProgram.transfer({ fromPubkey: p.publicKey, toPubkey: sessions[i].publicKey, lamports: 0.02 * LAMPORTS_PER_SOL }));
      await sendIxs(base, ixs, [p]);
    }
    // Start and move table + deck into the rollup; hands follow separately.
    const t = (await client.fetchTable(base, tableId))!;
    const [delTable, delDeck] = await client.delegateAllIxs(sessions[0].publicKey, { ...t, status: "playing" });
    await sendIxs(base, [await client.startGameIx(sessions[0].publicKey, tableId), delTable, delDeck], [sessions[0]]);
  });

  it("a stranger cannot delegate a seated player's hand", async () => {
    let refused = false;
    await sendIxs(
      base,
      [await client.delegateIx(stranger.publicKey, tableId, { hand: { tableId, player: players[1].publicKey } })],
      [stranger],
    ).catch(() => (refused = true));
    expect(refused, "stranger's delegation refused").to.eq(true);
  });

  it("hands can only be delegated to the TEE validator", async () => {
    let refused = false;
    const elsewhere = Keypair.generate().publicKey;
    await sendIxs(
      base,
      [await client.delegateIx(sessions[0].publicKey, tableId, { hand: { tableId, player: players[0].publicKey } }, elsewhere)],
      [sessions[0]],
    ).catch(() => (refused = true));
    expect(refused, "delegation to another validator refused").to.eq(true);
  });

  it("seated players delegate their hands as usual", async () => {
    const t = (await client.fetchTable(base, tableId))!;
    const [, , ...hands] = await client.delegateAllIxs(sessions[0].publicKey, t);
    await sendIxs(base, hands, [sessions[0]]);
    for (const p of players) {
      let owner: PublicKey | undefined;
      for (let i = 0; i < 40; i++) {
        owner = (await base.getAccountInfo(handPda(tableId, p.publicKey)))?.owner;
        if (owner && !owner.equals(PROGRAM_ID)) break;
        await sleep(500);
      }
      expect(owner?.equals(PROGRAM_ID), "hand delegated").to.eq(false);
    }
  });

  it("a stranger cannot return a hand to Solana before the first deal", async () => {
    const tee = (await teeConnection(network, keypairSigner(stranger))).connection;
    await waitFor(tee, tableId, (x) => x.status === "playing", "table on ER");
    let refused = false;
    for (const ix of await client.releaseHandsIxs(stranger.publicKey, tableId, [players[1].publicKey])) {
      await sendIxs(tee, [ix], [stranger]).catch(() => (refused = true));
    }
    expect(refused, "early release refused").to.eq(true);
    // The hand is still in the rollup.
    await sleep(devnet ? 6000 : 2500);
    const owner = (await base.getAccountInfo(handPda(tableId, players[1].publicKey)))?.owner;
    expect(owner?.equals(PROGRAM_ID), "hand still delegated").to.eq(false);
  });
});
