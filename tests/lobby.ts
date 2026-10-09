/**
 * Lobby rules on Solana: leaving and rejoining a seat, and who may start a
 * table early once its creator has left.
 */
import { BN } from "@coral-xyz/anchor";
import { Keypair } from "@solana/web3.js";
import { expect } from "chai";
import { sendIxs } from "../sdk";
import { airdrop, base, client } from "./helpers";

describe("lobby: leave, rejoin, and starting without the creator", () => {
  const creator = Keypair.generate();
  const friend = Keypair.generate();
  const stranger = Keypair.generate();
  const friendSession = Keypair.generate();
  const tableId = new BN(Date.now());

  before(async () => {
    for (const kp of [creator, friend, stranger]) await airdrop(kp, 2, 0.03);
  });

  it("lets a player leave and take a seat again", async () => {
    const params = {
      buyIn: new BN(0),
      startingStack: new BN(1000),
      smallBlind: new BN(10),
      blindIncreaseHands: 10,
      turnTime: 30,
      maxPlayers: 3,
    };
    await sendIxs(
      base,
      [await client.createTableIx(creator.publicKey, tableId, params), await client.joinTableIx(creator.publicKey, tableId, creator.publicKey)],
      [creator],
    );
    await sendIxs(base, [await client.joinTableIx(friend.publicKey, tableId, friendSession.publicKey)], [friend]);
    await sendIxs(base, [await client.leaveTableIx(friend.publicKey, tableId)], [friend]);
    expect((await client.fetchTable(base, tableId))!.seated).to.eq(1);
    await sendIxs(base, [await client.joinTableIx(friend.publicKey, tableId, friendSession.publicKey)], [friend]);
    expect((await client.fetchTable(base, tableId))!.seated).to.eq(2);
  });

  it("only the creator can start early while they are seated", async () => {
    let refused = false;
    await sendIxs(base, [await client.startGameIx(friend.publicKey, tableId)], [friend]).catch(() => (refused = true));
    expect(refused, "friend cannot start while the creator is seated").to.eq(true);
  });

  it("once the creator leaves, a seated player can start but a stranger cannot", async () => {
    await sendIxs(base, [await client.leaveTableIx(creator.publicKey, tableId)], [creator]);
    await sendIxs(base, [await client.joinTableIx(stranger.publicKey, tableId, stranger.publicKey)], [stranger]);
    // Leave the stranger seated, then try from an unseated key.
    const outsider = Keypair.generate();
    await airdrop(outsider, 1, 0.005);
    let refused = false;
    await sendIxs(base, [await client.startGameIx(outsider.publicKey, tableId)], [outsider]).catch(() => (refused = true));
    expect(refused, "an unseated key cannot start").to.eq(true);

    // The friend's session key is enough: no wallet popup needed.
    await sendIxs(base, [await client.startGameIx(friendSession.publicKey, tableId)], [friendSession, friend], friend.publicKey);
    const t = (await client.fetchTable(base, tableId))!;
    expect(t.status).to.eq("playing");
    expect(t.seated).to.eq(2);
  });

  it("lets a player choose a table name, and rejects bad ones", async () => {
    await sendIxs(base, [await client.setNameIx(friend.publicKey, "River Rat_7")], [friend]);
    expect((await client.fetchNames(base, [friend.publicKey]))[friend.publicKey.toBase58()]).to.eq("River Rat_7");
    await sendIxs(base, [await client.setNameIx(friend.publicKey, "Ace")], [friend]);
    expect((await client.fetchNames(base, [friend.publicKey]))[friend.publicKey.toBase58()]).to.eq("Ace");
    for (const bad of ["ab", "this name is far too long", "<script>"]) {
      let refused = false;
      await sendIxs(base, [await client.setNameIx(friend.publicKey, bad)], [friend]).catch(() => (refused = true));
      expect(refused, `"${bad}" refused`).to.eq(true);
    }
  });
});
