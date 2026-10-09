/**
 * End-to-end heads-up Sit & Go on a local MagicBlock stack (scripts/localnet.sh):
 * lobby on Solana -> private gameplay in the TEE rollup -> settlement on Solana.
 */
import { BN } from "@coral-xyz/anchor";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { expect } from "chai";
import {
  Actions,
  TeexasClient,
  cardCode,
  deckPda,
  handName,
  handPda,
  keypairSigner,
  readonlyProgram,
  sendIxs,
  tablePda,
  teeConnection,
  type TableState,
  PROGRAM_ID,
  isBetting,
  playerStatsPda,
  chatCode,
  throwCode,
  decodeEmote,
} from "../sdk";
import { airdrop, base, devnet, network, sleep, startHand } from "./helpers";

describe("teexas: heads-up sit & go in a private ephemeral rollup", () => {
  const client = new TeexasClient(readonlyProgram(base), network);
  const p1 = Keypair.generate();
  const p2 = Keypair.generate();
  const s1 = Keypair.generate();
  const s2 = Keypair.generate();
  const tableId = new BN(Date.now());
  const BUY_IN = (devnet ? 0.01 : 0.1) * LAMPORTS_PER_SOL;
  let tee1: Connection;
  let tee2: Connection;

  const players = [
    { wallet: p1, session: s1, tee: () => tee1 },
    { wallet: p2, session: s2, tee: () => tee2 },
  ];
  const bySeatPlayer = (t: TableState, seat: number) =>
    players.find((p) => p.wallet.publicKey.equals(t.seats[seat].player))!;

  const erTable = async () => (await client.fetchTable(tee1, tableId))!;

  async function waitFor(pred: (t: TableState) => boolean, label: string, ms = devnet ? 90_000 : 30_000) {
    const start = Date.now();
    while (Date.now() - start < ms) {
      const t = await client.fetchTable(tee1, tableId).catch(() => null);
      if (t && pred(t)) return t;
      await sleep(300);
    }
    throw new Error(`timed out waiting for ${label}`);
  }

  before(async () => {
    for (const kp of [p1, p2]) await airdrop(kp, 5, 0.07);
  });

  it("creates a table and seats two players on Solana", async () => {
    const params = {
      buyIn: new BN(BUY_IN),
      startingStack: new BN(1000),
      smallBlind: new BN(10),
      blindIncreaseHands: 50,
      turnTime: 30,
      maxPlayers: 2,
    };
    const fundSession = (from: PublicKey, to: PublicKey) =>
      SystemProgram.transfer({ fromPubkey: from, toPubkey: to, lamports: 0.02 * LAMPORTS_PER_SOL });

    await sendIxs(
      base,
      [
        await client.createTableIx(p1.publicKey, tableId, params),
        // Player records only on the local stack, so test wallets never reach the devnet leaderboard.
        ...(devnet ? [] : [await client.registerPlayerIx(p1.publicKey)]),
        await client.joinTableIx(p1.publicKey, tableId, s1.publicKey),
        fundSession(p1.publicKey, s1.publicKey),
      ],
      [p1],
    );
    await sendIxs(
      base,
      [
        ...(devnet ? [] : [await client.registerPlayerIx(p2.publicKey)]),
        await client.joinTableIx(p2.publicKey, tableId, s2.publicKey),
        fundSession(p2.publicKey, s2.publicKey),
      ],
      [p2],
    );
    const t = (await client.fetchTable(base, tableId))!;
    expect(t.status).to.eq("lobby");
    expect(t.seated).to.eq(2);
  });

  it("starts the game and delegates everything to the TEE validator", async () => {
    const t = (await client.fetchTable(base, tableId))!;
    const [delTable, delDeck, ...delHands] = await client.delegateAllIxs(p2.publicKey, {
      ...t,
      status: "playing",
    });
    await sendIxs(
      base,
      [await client.startGameIx(p2.publicKey, tableId), delTable, delDeck],
      [p2],
    );
    await sendIxs(base, delHands, [p2]);

    tee1 = (await teeConnection(network, keypairSigner(s1))).connection;
    tee2 = (await teeConnection(network, keypairSigner(s2))).connection;
    const onEr = await waitFor((x) => x.status === "playing", "table on ER");
    expect(onEr.seats.filter((s) => s.status !== "empty").length).to.eq(2);
  });

  it("deals the first hand with VRF and keeps every secret private", async () => {
    const t = await erTable();
    await startHand(tee1, s1, t);
    const dealt = await waitFor((x) => x.phase === "preflop", "VRF deal");
    expect(dealt.handNumber).to.eq(1);

    const own1 = await tee1.getAccountInfo(handPda(tableId, p1.publicKey));
    const own2 = await tee2.getAccountInfo(handPda(tableId, p2.publicKey));
    expect(own1, "player 1 reads own hand").to.not.be.null;
    expect(own2, "player 2 reads own hand").to.not.be.null;
    const c1 = client.decodeHand(own1!.data).cards;
    const c2 = client.decodeHand(own2!.data).cards;
    console.log(`    P1 holds ${c1.map(cardCode).join(" ")}, P2 holds ${c2.map(cardCode).join(" ")}`);
    expect(new Set([...c1, ...c2]).size).to.eq(4);

    // Peeking at the opponent's hand or the deck is refused by the TEE.
    expect(await tee1.getAccountInfo(handPda(tableId, p2.publicKey))).to.be.null;
    expect(await tee2.getAccountInfo(handPda(tableId, p1.publicKey))).to.be.null;
    expect(await tee1.getAccountInfo(deckPda(tableId))).to.be.null;
    expect(await tee2.getAccountInfo(deckPda(tableId))).to.be.null;
  });

  async function playStreetsUntilDone(strategy: "passive" | "shove") {
    for (let i = 0; i < 40; i++) {
      const t = await erTable();
      if (!isBetting(t.phase)) return t;
      const seat = t.seats[t.turn];
      const actor = bySeatPlayer(t, t.turn);
      const toCall = t.currentBet - seat.streetBet;
      const action =
        strategy === "shove"
          ? toCall > 0 && seat.streetBet > 0 && t.lastAction.kind === "allIn"
            ? Actions.call()
            : Actions.allIn()
          : toCall > 0
            ? Actions.call()
            : Actions.check();
      await sendIxs(
        actor.tee(),
        [await client.actIx(actor.session.publicKey, tableId, action)],
        [actor.session],
      );
    }
    throw new Error("betting never finished");
  }

  it("plays hand 1 to showdown and reveals only the showdown hands", async () => {
    const t = await playStreetsUntilDone("passive");
    expect(t.phase).to.eq("showdown");
    expect(t.community.every((c) => c !== 255)).to.eq(true);
    await sendIxs(tee1, [await client.showdownIx(s1.publicKey, t)], [s1]);
    const after = await erTable();
    expect(after.phase).to.eq("handOver");
    expect(after.seats[0].stack + after.seats[1].stack).to.eq(2000);
    for (const s of after.seats.slice(0, 2)) {
      console.log(
        `    seat ${s.index}: ${handName(s.lastScore)} won ${s.lastWon}, stack ${s.stack}`,
      );
    }
    // After showdown each player can see the other's cards.
    expect(await tee1.getAccountInfo(handPda(tableId, p2.publicKey))).to.not.be.null;
  });

  it("lets a player show their own cards after a fold, and send a reaction", async () => {
    let t = await waitFor((x) => Date.now() / 1000 >= x.nextHandAt, "next hand window");
    await startHand(tee1, s1, t);
    t = await waitFor((x) => x.phase === "preflop", "VRF deal");
    const folder = bySeatPlayer(t, t.turn);
    const other = players.find((p) => p !== folder)!;

    // Mid-hand, nobody may show.
    let refused = false;
    await sendIxs(folder.tee(), [await client.showHandIx(folder.session.publicKey, tableId, folder.wallet.publicKey)], [folder.session]).catch(() => (refused = true));
    expect(refused, "show refused mid-hand").to.eq(true);

    await sendIxs(folder.tee(), [await client.actIx(folder.session.publicKey, tableId, Actions.fold())], [folder.session]);
    t = await waitFor((x) => x.phase === "handOver", "hand over");
    expect(await other.tee().getAccountInfo(handPda(tableId, folder.wallet.publicKey)), "folded hand private").to.be.null;

    await sendIxs(folder.tee(), [await client.showHandIx(folder.session.publicKey, tableId, folder.wallet.publicKey)], [folder.session]);
    const shown = await other.tee().getAccountInfo(handPda(tableId, folder.wallet.publicKey));
    expect(shown, "shown hand readable by the opponent").to.not.be.null;
    console.log(`    folder showed ${client.decodeHand(shown!.data).cards.map(cardCode).join(" ")}`);
    t = await erTable();
    expect(t.seats.find((s) => s.player.equals(folder.wallet.publicKey))!.shown).to.eq(true);

    // Only the owner can show: the opponent's key can't show someone else's hand.
    refused = false;
    await sendIxs(other.tee(), [await client.showHandIx(other.session.publicKey, tableId, folder.wallet.publicKey)], [other.session]).catch(() => (refused = true));
    expect(refused, "cannot show another player's hand").to.eq(true);

    // The same reaction twice in a row: both land (transactions are unique).
    for (let i = 0; i < 2; i++) {
      await sendIxs(other.tee(), [await client.emoteIx(other.session.publicKey, tableId, 6)], [other.session]);
    }
    const seat = (await erTable()).seats.find((s) => s.player.equals(other.wallet.publicKey))!;
    expect(seat.emote).to.eq(6);
    expect(seat.emoteCount).to.eq(2);

    // Quick chat and a tomato thrown at the folder; throwing at yourself is refused.
    const folderSeat = (await erTable()).seats.findIndex((s) => s.player.equals(folder.wallet.publicKey));
    const otherSeat = (await erTable()).seats.findIndex((s) => s.player.equals(other.wallet.publicKey));
    await sendIxs(other.tee(), [await client.emoteIx(other.session.publicKey, tableId, chatCode(0))], [other.session]);
    await sendIxs(other.tee(), [await client.emoteIx(other.session.publicKey, tableId, throwCode(0, folderSeat))], [other.session]);
    const thrown = (await erTable()).seats[otherSeat];
    expect(decodeEmote(thrown.emote)).to.deep.eq({ kind: "throw", text: "🍅", target: folderSeat });
    refused = false;
    await sendIxs(other.tee(), [await client.emoteIx(other.session.publicKey, tableId, throwCode(0, otherSeat))], [other.session]).catch(() => (refused = true));
    expect(refused, "throwing at yourself refused").to.eq(true);

    // Rabbit hunt: the hand ended pre-flop, so all five cards that would have
    // come are turned over from the sealed deck, marked as rabbit cards.
    await sendIxs(other.tee(), [await client.rabbitHuntIx(other.session.publicKey, tableId)], [other.session]);
    const hunted = await erTable();
    expect(hunted.rabbit.every((c) => c !== 255)).to.eq(true);
    expect(hunted.community.every((c) => c === 255), "the real board stays empty").to.eq(true);
    const rabbit = hunted.rabbit;
    const mine = client.decodeHand((await other.tee().getAccountInfo(handPda(tableId, other.wallet.publicKey)))!.data).cards;
    expect(new Set([...rabbit, ...mine, ...client.decodeHand(shown!.data).cards]).size).to.eq(9);
    console.log(`    rabbit hunt: ${rabbit.map(cardCode).join(" ")}`);
    refused = false;
    await sendIxs(other.tee(), [await client.rabbitHuntIx(other.session.publicKey, tableId)], [other.session]).catch(() => (refused = true));
    expect(refused, "only one hunt per hand").to.eq(true);
  });

  it("re-privatizes hands and plays all-in hands until someone busts", async () => {
    let t = await erTable();
    for (let hand = 0; hand < 25 && t.status === "playing"; hand++) {
      t = await waitFor((x) => Date.now() / 1000 >= x.nextHandAt, "next hand window");
      await startHand(tee1, s1, t);
      await waitFor((x) => x.phase !== "shuffling", "VRF deal");
      // New hand: opponent's cards are private again.
      expect(await tee1.getAccountInfo(handPda(tableId, p2.publicKey))).to.be.null;
      t = await playStreetsUntilDone("shove");
      if (t.phase === "showdown") {
        await sendIxs(tee1, [await client.showdownIx(s1.publicKey, t)], [s1]);
        t = await erTable();
      }
      console.log(
        `    hand ${t.handNumber}: stacks ${t.seats[0].stack} / ${t.seats[1].stack} (${t.status})`,
      );
    }
    expect(t.status).to.eq("finished");
  });

  it("returns the table to Solana and pays the winner", async () => {
    const t = await erTable();
    const winner = t.seats.find((s) => s.place === 1)!;
    await sendIxs(tee1, [await client.finishGameIx(s1.publicKey, t)], [s1]);

    let onBase: TableState | null = null;
    for (let i = 0; i < (devnet ? 180 : 60); i++) {
      const info = await base.getAccountInfo(tablePda(tableId));
      if (info && info.owner.equals(PROGRAM_ID)) {
        onBase = client.decodeTable(tablePda(tableId), info.data);
        break;
      }
      await sleep(500);
    }
    expect(onBase, "table back on base layer").to.not.be.null;
    expect(onBase!.status).to.eq("finished");

    // Hands come back separately, already wiped.
    const players = onBase!.seats.filter((s) => s.status !== "empty").map((s) => s.player);
    for (const ix of await client.releaseHandsIxs(s1.publicKey, tableId, players)) {
      await sendIxs(tee1, [ix], [s1]);
    }
    for (let i = 0; i < (devnet ? 180 : 60); i++) {
      const infos = await base.getMultipleAccountsInfo(players.map((p) => handPda(tableId, p)));
      if (infos.every((a) => a?.owner.equals(PROGRAM_ID))) break;
      await sleep(500);
    }
    for (const p of players) {
      const info = await base.getAccountInfo(handPda(tableId, p));
      expect(info!.owner.equals(PROGRAM_ID), "hand back on Solana").to.eq(true);
      expect(client.decodeHand(info!.data).cards).to.deep.eq([255, 255]);
    }

    // Secrets were wiped before anything touched the public chain.
    const deck = await base.getAccountInfo(deckPda(tableId));
    const decoded = client.program.coder.accounts.decode("deck", deck!.data);
    expect((decoded.cards as number[]).every((c) => c === 255)).to.eq(true);

    // Settling while leaving out the players' records is refused, so nobody can
    // keep a result off the leaderboard.
    const bare = await client.settleIx(s1.publicKey, onBase!);
    const recordKeys = [p1, p2].map((p) => playerStatsPda(p.publicKey));
    bare.keys = bare.keys.filter((k) => !recordKeys.some((r) => r.equals(k.pubkey)));
    let refused = false;
    await sendIxs(base, [bare], [s1]).catch(() => (refused = true));
    expect(refused, "settle without records refused").to.eq(true);

    const before = await base.getBalance(winner.player);
    await sendIxs(base, [await client.settleIx(s1.publicKey, onBase!)], [s1]);
    const after = await base.getBalance(winner.player);
    const prize = 2 * BUY_IN * (1 - 0.025);
    expect(after - before).to.eq(prize);
    const settled = (await client.fetchTable(base, tableId))!;
    expect(settled.status).to.eq("settled");

    // Both lifetime records were updated by the settlement (local stack only).
    const records = (await client.listPlayerStats(base)).filter((r) =>
      [p1.publicKey, p2.publicKey].some((p) => p.equals(r.player)),
    );
    expect(records.length).to.eq(devnet ? 0 : 2);
    for (const r of records) {
      expect(r.address.equals(playerStatsPda(r.player))).to.eq(true);
      expect(r.games).to.eq(1);
      expect(r.hands).to.eq(settled.handNumber);
      expect(r.wins).to.eq(r.player.equals(winner.player) ? 1 : 0);
      expect(r.wonLamports).to.eq(r.player.equals(winner.player) ? prize : 0);
    }
    const global = (await client.fetchGlobalStats(base))!;
    expect(global.gamesSettled).to.be.greaterThan(0);
    expect(global.handsDealt).to.be.greaterThanOrEqual(settled.handNumber);

    // Every lamport of rent goes back: table + deck to the creator, hands to players.
    const creatorBefore = await base.getBalance(settled.creator);
    await sendIxs(base, [await client.closeTableIx(s1.publicKey, settled)], [s1]);
    for (const addr of [tablePda(tableId), deckPda(tableId), ...players.map((p) => handPda(tableId, p))]) {
      expect(await base.getAccountInfo(addr), `${addr.toBase58()} closed`).to.be.null;
    }
    expect(await base.getBalance(settled.creator)).to.be.greaterThan(creatorBefore);
  });
});
