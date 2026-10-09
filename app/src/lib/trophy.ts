/** Shared by the trophy routes: who signs, which collection, and how assets are addressed. */
import { createHash } from "node:crypto";
import { Keypair } from "@solana/web3.js";
import { utils } from "@coral-xyz/anchor";

/** The "Teexas Trophies" Metaplex Core collection on devnet (scripts/trophy-collection.mjs). */
export const TROPHY_COLLECTION = process.env.TROPHY_COLLECTION ?? "HzYxKZQEux3J9NhEkcRaQ1Cc1J6toSvmnm2LhLk1TxCH";

/** The server key that pays for and signs trophies (the devnet faucet key). */
export function trophyAuthority(): Keypair | null {
  const raw = process.env.FAUCET_SECRET_KEY?.trim();
  if (!raw) return null;
  try {
    return Keypair.fromSecretKey(raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : utils.bytes.bs58.decode(raw));
  } catch {
    return null;
  }
}

/**
 * The k-th trophy of a wallet lives at a fixed address derived from a server
 * secret, so the server can tell which trophies already exist and never mints
 * more than one per recorded win.
 */
export function trophySeed(authority: Keypair, wallet: string, k: number) {
  return createHash("sha256").update(authority.secretKey).update(`teexas-trophy|${wallet}|${k}`).digest();
}
