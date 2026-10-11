/**
 * Test-SOL faucet so first-time players can sit down instantly.
 *
 * Devnet/localnet only. Sends DRIP (0.1 SOL) to wallets holding less than
 * FAUCET_TOP_UP_BELOW, at most once per wallet every 45 minutes. A whole venue
 * (a meetup, a conference Wi-Fi) can share one IP, so the per-IP limit is
 * generous; an hourly budget per server instance keeps a script from draining it. The keeper refills the faucet
 * from the cluster airdrop around the clock (scripts/keeper.ts --refill). The paying key
 * comes from FAUCET_SECRET_KEY (JSON byte array or base58) and never reaches
 * the browser.
 */
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { submitRaw } from "@teexas/sdk";
import { utils } from "@coral-xyz/anchor";
import { BASE_RPC, FAUCET_TOP_UP_BELOW, NETWORK, faucetOpen } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DRIP = 0.1 * LAMPORTS_PER_SOL;
const REFILL_BELOW = 2 * LAMPORTS_PER_SOL;
const WALLET_COOLDOWN_MS = 45 * 60 * 1000;
const IP_WINDOW_MS = 60 * 60 * 1000;
const IP_MAX = 100;
/** At most this much SOL leaves the faucet per hour (per server instance). */
const HOURLY_BUDGET = 10 * LAMPORTS_PER_SOL;
/** Below this the faucet keeps what it has for the next refill. */
const RESERVE = 0.3 * LAMPORTS_PER_SOL;

// Best-effort limits; a serverless instance keeps these while it is warm.
const byWallet = new Map<string, number>();
const byIp = new Map<string, number[]>();
const sent: number[] = [];

function faucetKey(): Keypair | null {
  const raw = process.env.FAUCET_SECRET_KEY?.trim();
  if (!raw) return null;
  try {
    const bytes = raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : utils.bytes.bs58.decode(raw);
    return Keypair.fromSecretKey(bytes);
  } catch {
    return null;
  }
}

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

export async function POST(request: Request) {
  if (NETWORK === "mainnet") return reply(403, { error: "The faucet only runs on test networks." });
  if (!faucetOpen()) {
    return reply(410, { error: "The free test SOL window has closed. Get devnet SOL at faucet.solana.com.", closed: true });
  }
  let address: PublicKey;
  try {
    const body = (await request.json()) as { address?: string };
    address = new PublicKey(body.address ?? "");
  } catch {
    return reply(400, { error: "Send { address } with a Solana address." });
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (byIp.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS);
  const busy = "Lots of players just claimed. Try again in a few minutes, or get devnet SOL at faucet.solana.com.";
  if (recent.length >= IP_MAX) return reply(429, { error: busy });
  const last = byWallet.get(address.toBase58());
  if (last && now - last < WALLET_COOLDOWN_MS) {
    const mins = Math.ceil((WALLET_COOLDOWN_MS - (now - last)) / 60_000);
    return reply(429, { error: `This wallet was topped up recently. More in ${mins} min, or get devnet SOL at faucet.solana.com.` });
  }
  while (sent.length && now - sent[0] > IP_WINDOW_MS) sent.shift();
  if (sent.length * DRIP >= HOURLY_BUDGET) return reply(429, { error: busy });

  const connection = new Connection(BASE_RPC, "confirmed");
  // A rate-limited balance read must not turn into an error page: treat it as empty (the cooldown still applies).
  const balance = await connection.getBalance(address).catch(() => 0);
  if (balance >= FAUCET_TOP_UP_BELOW) return reply(200, { skipped: true, balance });

  const payer = faucetKey();
  try {
    let signature: string;
    if (payer && (await connection.getBalance(payer.publicKey)) > DRIP + RESERVE) {
      // Re-broadcast until confirmed: devnet drops transactions under load.
      const latest = await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: payer.publicKey, ...latest }).add(
        SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: address, lamports: DRIP }),
      );
      tx.sign(payer);
      signature = await submitRaw(connection, tx.serialize(), latest);
    } else {
      // No funded faucet key: fall back to the cluster's own airdrop.
      signature = await connection.requestAirdrop(address, Math.min(DRIP, LAMPORTS_PER_SOL));
      await connection.confirmTransaction(signature, "confirmed");
    }
    byWallet.set(address.toBase58(), now);
    byIp.set(ip, [...recent, now]);
    sent.push(now);
    // Keep the faucet itself topped up from the cluster airdrop (best effort, not awaited by the player).
    if (payer) {
      connection
        .getBalance(payer.publicKey)
        .then((b) => (b < REFILL_BELOW ? connection.requestAirdrop(payer.publicKey, LAMPORTS_PER_SOL) : null))
        .catch(() => {});
    }
    return reply(200, { signature, lamports: DRIP });
  } catch (e) {
    console.error("faucet", (e as Error).message);
    return reply(503, { error: "The faucet is busy right now. Try again in a minute, or use faucet.solana.com." });
  }
}
