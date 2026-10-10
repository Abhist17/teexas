/**
 * Opens today's daily free-roll table if nobody has yet. The table id comes
 * from the date, so every visitor lands on the same table; the house key
 * (the devnet faucet key) creates it and never sits down, so any seated player
 * can start it at the scheduled time.
 */
import { Connection, Keypair } from "@solana/web3.js";
import { utils } from "@coral-xyz/anchor";
import { FREEROLL_PARAMS, TeexasClient, currentFreeroll, readonlyProgram, sendIxs, tablePda } from "@teexas/sdk";
import { BN } from "@coral-xyz/anchor";
import { BASE_RPC, FREEROLL_TIME, NETWORK } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function houseKey(): Keypair | null {
  const raw = process.env.FAUCET_SECRET_KEY?.trim();
  if (!raw) return null;
  try {
    return Keypair.fromSecretKey(raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : utils.bytes.bs58.decode(raw));
  } catch {
    return null;
  }
}

export async function POST() {
  if (NETWORK === "mainnet") return Response.json({ error: "The free-roll runs on devnet." }, { status: 403 });
  const { tableId, startsAt } = currentFreeroll(Date.now(), FREEROLL_TIME);
  const connection = new Connection(BASE_RPC, "confirmed");
  const body = { tableId: tableId.toString(), startsAt };
  if (await connection.getAccountInfo(tablePda(tableId), "confirmed")) return Response.json({ ...body, created: false });
  if (Date.now() > startsAt) return Response.json({ ...body, error: "Today's free-roll has already started." }, { status: 409 });
  const house = houseKey();
  if (!house) return Response.json({ error: "The free-roll isn't set up on this server." }, { status: 503 });
  const client = new TeexasClient(readonlyProgram(connection), NETWORK);
  try {
    const p = FREEROLL_PARAMS;
    const ix = await client.createTableIx(house.publicKey, tableId, {
      buyIn: new BN(p.buyIn),
      startingStack: new BN(p.startingStack),
      smallBlind: new BN(p.smallBlind),
      blindIncreaseHands: p.blindIncreaseHands,
      turnTime: p.turnTime,
      maxPlayers: p.maxPlayers,
    });
    const signature = await sendIxs(connection, [ix], [house]);
    return Response.json({ ...body, created: true, signature });
  } catch (e) {
    // Someone else opened it a moment earlier.
    if (await connection.getAccountInfo(tablePda(tableId), "confirmed").catch(() => null)) return Response.json({ ...body, created: false });
    console.error("freeroll", (e as Error).message);
    return Response.json({ error: "Couldn't open the free-roll right now. Try again in a minute." }, { status: 503 });
  }
}
