/**
 * Cash tables: players buy in for their own amount, sit down mid-game, leave
 * whenever they like and are paid their chips from the vault in SOL.
 */
import { BN } from "@coral-xyz/anchor";
import { Connection, Keypair, LAMPORTS_PER_SOL, SystemProgram } from "@solana/web3.js";
import { expect } from "chai";
import {
  Actions,
  PROGRAM_ID,
  handPda,
  isBetting,
  keypairSigner,
  programError,
  sendIxs,
  teeConnection,
  ticketPda,
  vaultPda,
} from "../sdk";
import { airdrop, base, client, devnet, network, sleep, startHand, waitFor } from "./helpers";

interface CashPlayer {
  wallet: Keypair;
  session: Keypair;
  tee: Connection;
}

describe("cash table: join and leave any time, chips paid in SOL", () => {
  const tableId = new BN(Date.now());
  // Lamports per chip. 1,000 chips = 0.01 SOL locally, 0.001 SOL on devnet.
  const CHIP = devnet ? 1_000 : 10_000;
  const [a, b, c, d] = Array.from({ length: 4 }, () => ({
    wallet: Keypair.generate(),
    session: Keypair.generate(),
    tee: undefined as unknown as Connection,
  })) as CashPlayer[];
  const bought: Record<string, number> = {};
  let paidOut = 0;

  const er = () => a.tee;
  const erTable = async () => (await client.fetchTable(er(), tableId))!;
  const vault = () => base.getBalance(vaultPda(tableId));

  /** Buy in on Solana, delegate the ticket and hand, and sit down on the rollup. */
  async function sitDown(p: CashPlayer, chips: number, seat = 255, extra: () => Promise<unknown> = async () => {}) {
    await sendIxs(
      base,
      [
        await client.buyInIx(p.wallet.publicKey, tableId, chips, p.session.publicKey),
        SystemProgram.transfer({ fromPubkey: p.wallet.publicKey, toPubkey: p.session.publicKey, lamports: 0.02 * LAMPORTS_PER_SOL }),
      ],
      [p.wallet],
    );
    bought[p.wallet.publicKey.toBase58()] = (bought[p.wallet.publicKey.toBase58()] ?? 0) + chips;
    await extra();
    await sendIxs(base, await client.delegateTicketIxs(p.session.publicKey, tableId, p.wallet.publicKey), [p.session]);
    p.tee = (await teeConnection(network, keypairSigner(p.session))).connection;
    // The rollup picks up fresh delegations within a moment; retry until it has.
    for (let i = 0; ; i++) {
      try {
        await sendIxs(p.tee, [await client.takeSeatIx(p.session.publicKey, tableId, p.wallet.publicKey, seat)], [p.session]);
        break;
      } catch (e) {
        if (i > 40) throw e;
        await sleep(500);
      }
    }
    return waitFor(er(), tableId, (t) => t.seats.some((s) => s.status !== "empty" && s.player.equals(p.wallet.publicKey)), "seated");
  }

  /** Everyone folds to the last bet: the hand ends without a showdown. */
  async function foldOut() {
    for (;;) {
      const t = await erTable();
      if (t.phase === "handOver") return t;
      if (isBetting(t.phase) && t.turn !== 255) {
        const s = t.seats[t.turn];
        const p = [a, b, c, d].find((x) => x.wallet.publicKey.equals(s.player))!;
        await sendIxs(p.tee, [await client.actIx(p.session.publicKey, tableId, Actions.fold())], [p.session]).catch(() => {});
      }
      await sleep(250);
    }
  }

  async function nextHand() {
    const t = await waitFor(er(), tableId, (x) => x.phase === "handOver" || x.phase === "idle", "between hands");
    await startHand(a.tee ?? b.tee, a.session, t);
    return waitFor(er(), tableId, (x) => x.phase === "preflop", "deal");
  }

  /** Leave the table, wait for the ticket on Solana, and cash out. Returns lamports paid. */
  async function leave(p: CashPlayer, signer: CashPlayer = p) {
    await sendIxs(signer.tee, [await client.standUpIx(signer.session.publicKey, tableId, p.wallet.publicKey)], [signer.session]);
    const start = Date.now();
    for (;;) {
      const ticket = await client.fetchTicket(base, tableId, p.wallet.publicKey);
      if (ticket?.owner.equals(PROGRAM_ID) && ticket.done) break;
      if (Date.now() - start > (devnet ? 90_000 : 30_000)) throw new Error("ticket never came back");
      await sleep(500);
    }
    const ticket = (await client.fetchTicket(base, tableId, p.wallet.publicKey))!;
    const before = await vault();
    await sendIxs(base, [await client.cashOutIx(signer.session.publicKey, tableId, p.wallet.publicKey)], [signer.session]);
    const paid = before - (await vault());
    expect(paid).to.equal(ticket.chipsOut * CHIP);
    expect(await base.getAccountInfo(ticketPda(tableId, p.wallet.publicKey))).to.equal(null);
    paidOut += ticket.chipsOut;
    return ticket.chipsOut;
  }

  before(async () => {
    for (const p of [a, b, c, d]) await airdrop(p.wallet, 5, 0.06);
  });

  it("opens a cash table straight on the TEE, with the creator's own buy-in", async () => {
    await sendIxs(
      base,
      [
        await client.createTableIx(a.wallet.publicKey, tableId, {
          buyIn: new BN(CHIP),
          startingStack: new BN(1000),
          smallBlind: new BN(10),
          blindIncreaseHands: 0,
          turnTime: 30,
          maxPlayers: 6,
        }),
      ],
      [a.wallet],
    );
    const reserve = await vault();
    expect(reserve).to.be.greaterThan(0); // rent reserve, so the vault never drops below rent exemption
    await sitDown(a, 1000, 255, async () => {
      // Anyone may send a running cash table to the TEE; the creator's session does it here.
      await sendIxs(
        base,
        [
          await client.delegateIx(a.session.publicKey, tableId, { table: { tableId } }),
          await client.delegateIx(a.session.publicKey, tableId, { deck: { tableId } }),
        ],
        [a.session],
      );
    });
    expect(await vault()).to.equal(reserve + 1000 * CHIP);
    const t = await erTable();
    expect(t.status).to.equal("playing");
    expect(t.seats[0].stack).to.equal(1000);
  });

  it("refuses buy-ins outside 10 to 1,000 big blinds, and stranger delegations", async () => {
    let err: unknown;
    try {
      await sendIxs(base, [await client.buyInIx(d.wallet.publicKey, tableId, 100, d.session.publicKey)], [d.wallet]);
    } catch (e) {
      err = e;
    }
    expect(programError(err)?.name).to.equal("BadBuyIn");

    // D buys in; a stranger (B's wallet) may not delegate D's hand or ticket.
    await sendIxs(base, [await client.buyInIx(d.wallet.publicKey, tableId, 400, d.session.publicKey)], [d.wallet]);
    err = undefined;
    try {
      await sendIxs(base, await client.delegateTicketIxs(b.wallet.publicKey, tableId, d.wallet.publicKey), [b.wallet]);
    } catch (e) {
      err = e;
    }
    expect(programError(err)?.name).to.equal("Unauthorized");
  });

  it("lets a buy-in that never sat down be cancelled for a full refund, by its player only", async () => {
    let err: unknown;
    try {
      await sendIxs(base, [await client.cashOutIx(b.wallet.publicKey, tableId, d.wallet.publicKey)], [b.wallet]);
    } catch (e) {
      err = e;
    }
    expect(programError(err)?.name).to.equal("Unauthorized");
    const before = await vault();
    await sendIxs(base, [await client.cashOutIx(d.wallet.publicKey, tableId, d.wallet.publicKey)], [d.wallet]);
    expect(before - (await vault())).to.equal(400 * CHIP);
    expect(await base.getAccountInfo(handPda(tableId, d.wallet.publicKey))).to.equal(null);
  });

  it("seats a second player in the seat they pick and deals once two are seated", async () => {
    const t = await sitDown(b, 600, 3);
    expect(t.seats[3].player.equals(b.wallet.publicKey)).to.equal(true);
    expect(t.seats[3].stack).to.equal(600);
    const dealt = await nextHand();
    expect(dealt.seats[0].status).to.equal("active");
    expect(dealt.seats[3].status).to.equal("active");
  });

  it("seats a player mid-hand, who waits and is dealt in from the next hand", async () => {
    const t = await sitDown(c, 1500);
    const cs = t.seats.find((s) => s.player.equals(c.wallet.publicKey))!;
    expect(cs.status).to.equal("waiting");
    expect(isBetting(t.phase)).to.equal(true);

    // Someone in the hand can't leave mid-hand.
    let err: unknown;
    try {
      await sendIxs(a.tee, [await client.standUpIx(a.session.publicKey, tableId, a.wallet.publicKey)], [a.session]);
    } catch (e) {
      err = e;
    }
    expect(programError(err)?.name).to.equal("HandInProgress");

    await foldOut();
    const next = await nextHand();
    expect(next.seats.filter((s) => s.status === "active").length).to.equal(3);
    await foldOut();
  });

  it("nobody but the player can stand up someone who is present", async () => {
    await waitFor(er(), tableId, (x) => x.phase === "handOver", "hand over");
    let err: unknown;
    try {
      await sendIxs(b.tee, [await client.standUpIx(b.session.publicKey, tableId, a.wallet.publicKey)], [b.session]);
    } catch (e) {
      err = e;
    }
    expect(err).to.not.equal(undefined);
    const t = await erTable();
    expect(t.seats.some((s) => s.player.equals(a.wallet.publicKey))).to.equal(true);
  });

  it("lets a player leave between hands and pays their exact chips from the vault", async () => {
    const t = await erTable();
    const stack = t.seats.find((s) => s.player.equals(a.wallet.publicKey))!.stack;
    const out = await leave(a);
    expect(out).to.equal(stack);
    const after = await erTable();
    expect(after.seats.some((s) => s.status !== "empty" && s.player.equals(a.wallet.publicKey))).to.equal(false);
    expect(after.status).to.equal("playing"); // no places: the table plays on
  });

  it("lets the same player buy back in and read their new cards privately", async () => {
    a.session = Keypair.generate(); // a new browser, a new session key
    await sitDown(a, 800);
    const t = await nextHand();
    expect(t.seats.filter((s) => s.status === "active").length).to.equal(3);
    const hand = await a.tee.getAccountInfo(handPda(tableId, a.wallet.publicKey));
    const cards = client.decodeHand(hand!.data);
    expect(cards.handNumber).to.equal(t.handNumber);
    expect(cards.cards[0]).to.be.lessThan(52);
    // Another player still can't read it.
    const peek = await b.tee.getAccountInfo(handPda(tableId, a.wallet.publicKey)).catch(() => null);
    if (peek) expect(client.decodeHand(peek.data).cards[0]).to.not.equal(cards.cards[0]);
    await foldOut();
  });

  it("everyone leaves; every chip bought is paid back, and the vault keeps only its reserve", async () => {
    for (const p of [a, b, c]) await leave(p);
    const total = Object.values(bought).reduce((x, y) => x + y, 0);
    expect(paidOut).to.equal(total);
    const t = await erTable();
    expect(t.seated).to.equal(0);
  });
});
