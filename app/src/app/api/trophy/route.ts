/**
 * Mint a trophy NFT (Metaplex Core, devnet) for a win recorded on-chain.
 *
 * The caller names their wallet; the server reads that wallet's PlayerStats
 * (written by the Teexas program at settlement) and allows one trophy per
 * recorded win. Trophy k of a wallet has a fixed address, so asking twice
 * never mints twice. The server key pays and signs; the trophy goes to the
 * winner, or to another address they choose (e.g. from a Guest pass to their
 * own wallet).
 */
import { PublicKey } from "@solana/web3.js";
import { create, fetchCollection, mplCore } from "@metaplex-foundation/mpl-core";
import { createSignerFromKeypair, keypairIdentity, publicKey as umiKey } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { TeexasClient, playerStatsPda, readonlyProgram } from "@teexas/sdk";
import { Connection } from "@solana/web3.js";
import { BASE_RPC, NETWORK } from "@/lib/config";
import { shareQuery, type ShareResult } from "@/lib/share";
import { TROPHY_COLLECTION, trophyAuthority, trophySeed } from "@/lib/trophy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

export async function POST(req: Request) {
  if (NETWORK === "mainnet") return reply(403, { error: "Trophies are devnet-only for now." });
  const authority = trophyAuthority();
  if (!authority || !TROPHY_COLLECTION) return reply(503, { error: "Trophies aren't set up on this site." });

  let body: { wallet?: string; to?: string; result?: ShareResult };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Bad request." });
  }
  let wallet: PublicKey;
  let to: PublicKey;
  try {
    wallet = new PublicKey(body.wallet ?? "");
    to = new PublicKey(body.to || body.wallet || "");
  } catch {
    return reply(400, { error: "That isn't a Solana address." });
  }

  // How many wins has the program recorded for this wallet?
  const connection = new Connection(BASE_RPC, "confirmed");
  const client = new TeexasClient(readonlyProgram(connection), NETWORK);
  const info = await connection.getAccountInfo(playerStatsPda(wallet), "confirmed");
  if (!info) return reply(403, { error: "No wins recorded for this wallet yet." });
  const stats = client.program.coder.accounts.decode("playerStats", info.data);
  const wins = Number(stats.wins) + Number(stats.practiceWins);
  if (wins < 1) return reply(403, { error: "No wins recorded for this wallet yet." });

  const umi = createUmi(BASE_RPC).use(mplCore());
  umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(authority.secretKey)));

  // The first trophy slot (1..wins) that hasn't been minted yet.
  let k = 0;
  let asset = null as ReturnType<typeof createSignerFromKeypair> | null;
  for (let i = 1; i <= Math.min(wins, 500); i++) {
    const signer = createSignerFromKeypair(umi, umi.eddsa.createKeypairFromSeed(trophySeed(authority, wallet.toBase58(), i)));
    if (!(await umi.rpc.accountExists(signer.publicKey))) {
      k = i;
      asset = signer;
      break;
    }
  }
  if (!asset) return reply(409, { error: "You already have a trophy for every win. Win again to earn another." });

  const origin = new URL(req.url).origin;
  const r = body.result;
  const query = r ? shareQuery({ ...r, place: 1 }) : "p=1&n=2&h=1";
  const uri = `${origin}/api/trophy/meta?k=${k}&${query}`;
  try {
    const collection = await fetchCollection(umi, umiKey(TROPHY_COLLECTION));
    await create(umi, {
      asset,
      collection,
      name: `Teexas Trophy #${k}`,
      uri,
      owner: umiKey(to.toBase58()),
    }).sendAndConfirm(umi, { confirm: { commitment: "confirmed" } });
  } catch (e) {
    console.error("trophy", (e as Error).message);
    return reply(503, { error: "Minting failed. Try again in a minute." });
  }
  return reply(200, { asset: asset.publicKey.toString(), k, to: to.toBase58() });
}
