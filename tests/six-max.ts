/**
 * Six-handed Sit & Go from first deal to payout: exercises side pots between
 * many all-ins, busting order, and returning seven accounts to Solana in
 * size-limited intents.
 */
import { expect } from "chai";
import { Actions, PROGRAM_ID, handPda, isBetting, sendIxs, tablePda, type TableState } from "../sdk";
import { base, client, dealtTable, devnet, sleep, waitFor, type Player } from "./helpers";

describe("six-max: a full six-player tournament", () => {
  it("plays to a single winner, settles, and returns every hand", async () => {
    const { tableId, players } = await dealtTable(6);
    const tee = players[0].tee;
    const bySeat = (t: TableState, i: number) => players.find((p) => p.wallet.publicKey.equals(t.seats[i].player)) as Player;
    let t = (await client.fetchTable(tee, tableId))!;
    const total = t.seats.reduce((s, x) => s + x.stack, 0) + t.pot;

    for (let guard = 0; guard < 400 && t.status === "playing"; guard++) {
      if (isBetting(t.phase)) {
        const actor = bySeat(t, t.turn);
        // Mostly shove, sometimes fold, so side pots and busts happen fast.
        const action = Math.random() < 0.2 ? Actions.fold() : Actions.allIn();
        await sendIxs(actor.tee, [await client.actIx(actor.session.publicKey, tableId, action)], [actor.session]).catch(() => {});
      } else if (t.phase === "showdown") {
        await sendIxs(tee, [await client.showdownIx(players[0].session.publicKey, t)], [players[0].session]).catch(() => {});
      } else if ((t.phase === "handOver" || t.phase === "idle") && Date.now() / 1000 >= t.nextHandAt) {
        await sendIxs(tee, [await client.startHandIx(players[0].session.publicKey, t)], [players[0].session]).catch(() => {});
        await waitFor(tee, tableId, (x) => x.phase !== "shuffling", "VRF deal");
      } else {
        await sleep(400);
      }
      t = (await client.fetchTable(tee, tableId))!;
      expect(t.seats.reduce((s, x) => s + x.stack, 0) + t.pot).to.eq(total);
    }
    expect(t.status).to.eq("finished");
    const places = t.seats.filter((s) => s.status !== "empty").map((s) => s.place).sort();
    expect(places).to.deep.eq([1, 2, 3, 4, 5, 6]);
    console.log(`    finished after ${t.handNumber} hands`);

    const signer = players[0].session;
    console.log("    finish_game…");
    await sendIxs(tee, [await client.finishGameIx(signer.publicKey, t)], [signer]);
    let onBase: TableState | null = null;
    for (let i = 0; i < (devnet ? 180 : 60) && !onBase; i++) {
      const info = await base.getAccountInfo(tablePda(tableId));
      if (info?.owner.equals(PROGRAM_ID)) onBase = client.decodeTable(tablePda(tableId), info.data);
      else await sleep(500);
    }
    expect(onBase?.status).to.eq("finished");
    console.log("    settle…");
    await sendIxs(base, [await client.settleIx(signer.publicKey, onBase!)], [signer]);
    console.log("    release_hands…");

    const keys = players.map((p) => p.wallet.publicKey);
    for (const ix of await client.releaseHandsIxs(signer.publicKey, tableId, keys)) {
      await sendIxs(tee, [ix], [signer]);
    }
    for (let i = 0; i < (devnet ? 180 : 60); i++) {
      const infos = await base.getMultipleAccountsInfo(keys.map((k) => handPda(tableId, k)));
      if (infos.every((a) => a?.owner.equals(PROGRAM_ID))) break;
      await sleep(500);
    }
    const infos = await base.getMultipleAccountsInfo(keys.map((k) => handPda(tableId, k)));
    expect(infos.every((a) => a?.owner.equals(PROGRAM_ID))).to.eq(true);
    const settled = (await client.fetchTable(base, tableId))!;
    expect(settled.status).to.eq("settled");
    await sendIxs(base, [await client.closeTableIx(signer.publicKey, settled)], [signer]);
    expect(await base.getAccountInfo(tablePda(tableId))).to.be.null;
    const closed = await base.getMultipleAccountsInfo(keys.map((k) => handPda(tableId, k)));
    expect(closed.every((a) => a === null)).to.eq(true);
  });
});
