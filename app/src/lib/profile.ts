/** Server-side: everything the profile page shows, read from Solana. */
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { TeexasClient, readonlyProgram, type PlayerStatsState } from "@teexas/sdk";
import { cache } from "react";
import { BASE_RPC, NETWORK } from "./config";
import { alias } from "./format";
import hiddenPlayers from "./hidden-players.json";
import { trophyAuthority, trophySeed } from "./trophy";

export interface ProfileData {
  wallet: string;
  name: string;
  /** The name the player chose on-chain (null: we show their alias). */
  chosen: string | null;
  stats: PlayerStatsState | null;
  /** One per recorded win (vs people or robots). */
  trophiesEarned: number;
  /** Trophy NFTs actually minted. */
  trophiesMinted: number;
  /** Place on the vs-people board, if ranked. */
  rank: number | null;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, " ");
const HIDDEN = new Set<string>(hiddenPlayers);

/** A player by wallet address or by chosen name (deduplicated per request). */
export const loadProfile = cache(async (id: string): Promise<ProfileData | null> => {
  const conn = new Connection(BASE_RPC, "confirmed");
  const client = new TeexasClient(readonlyProgram(conn), NETWORK);
  const all = await client.listPlayerStats(conn);
  const raw = decodeURIComponent(id).trim();
  let wallet: PublicKey | null = null;
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw)) {
    try {
      wallet = new PublicKey(raw);
    } catch {
      wallet = null;
    }
  }
  if (!wallet) {
    // Names aren't unique: the most active player with that name wins the URL.
    const matches = (await client.listProfiles(conn)).filter((p) => norm(p.name) === norm(raw));
    if (!matches.length) return null;
    const activity = (pk: PublicKey) => {
      const s = all.find((x) => x.player.equals(pk));
      return s ? s.games * 1000 + s.practiceGames : -1;
    };
    wallet = matches.sort((a, b) => activity(b.player) - activity(a.player))[0].player;
  }
  const w = wallet;
  const stats = all.find((s) => s.player.equals(w)) ?? null;
  const chosen = (await client.fetchNames(conn, [w]))[w.toBase58()] ?? null;
  const earned = stats ? stats.wins + stats.practiceWins : 0;
  let minted = 0;
  const authority = trophyAuthority();
  if (authority && earned > 0) {
    const addrs = Array.from({ length: Math.min(earned, 100) }, (_, i) => Keypair.fromSeed(trophySeed(authority, w.toBase58(), i + 1)).publicKey);
    minted = (await conn.getMultipleAccountsInfo(addrs).catch(() => [])).filter(Boolean).length;
  }
  // Same order as the leaderboard's vs-people board.
  const board = all
    .filter((p) => !HIDDEN.has(p.player.toBase58()) && p.games > 0)
    .sort((a, b) => b.wins - a.wins || b.cashes - a.cashes || b.wonLamports - a.wonLamports || a.games - b.games);
  const idx = board.findIndex((p) => p.player.equals(w));
  return {
    wallet: w.toBase58(),
    name: chosen ?? alias(w),
    chosen,
    stats,
    trophiesEarned: earned,
    trophiesMinted: minted,
    rank: idx >= 0 ? idx + 1 : null,
  };
});

/** The profile's share-image query. */
export function profileQuery(p: ProfileData) {
  const s = p.stats;
  const q = new URLSearchParams({
    who: p.name,
    k: p.wallet,
    w: String(s?.wins ?? 0),
    g: String(s?.games ?? 0),
    b: String(s?.bestPlace ?? 0),
    pw: String(s?.practiceWins ?? 0),
    pg: String(s?.practiceGames ?? 0),
    h: String(s?.hands ?? 0),
    t: String(p.trophiesEarned),
  });
  if (p.rank) q.set("r", String(p.rank));
  return q.toString();
}

/** The short link to share: by chosen name when there is one. */
export const profilePath = (p: Pick<ProfileData, "chosen" | "wallet">) => `/p/${p.chosen ? encodeURIComponent(p.chosen) : p.wallet}`;
