import { FREEROLL_UTC, NETWORKS, type Network } from "@teexas/sdk";

/** Production builds talk to devnet unless told otherwise; `next dev` defaults to the local stack. */
export const NETWORK: Network =
  (process.env.NEXT_PUBLIC_NETWORK as Network | undefined) ??
  (process.env.NODE_ENV === "production" ? "devnet" : "localnet");

export const NET = NETWORKS[NETWORK];

export const BASE_RPC = process.env.NEXT_PUBLIC_BASE_RPC ?? NET.base;

/**
 * Paid buy-ins move real money on mainnet, which is regulated in most places.
 * Mainnet builds run free rolls only unless NEXT_PUBLIC_REAL_MONEY=1.
 */
export const PAID_TABLES = NETWORK !== "mainnet" || process.env.NEXT_PUBLIC_REAL_MONEY === "1";

/**
 * Free test SOL runs until this time (NEXT_PUBLIC_FAUCET_CLOSES_AT, ISO);
 * after that, players bring their own devnet SOL.
 */
export const FAUCET_CLOSES_AT = Date.parse(process.env.NEXT_PUBLIC_FAUCET_CLOSES_AT ?? "2026-10-31T23:59:59Z");
export const faucetOpen = (now = Date.now()) => NETWORK !== "mainnet" && now < FAUCET_CLOSES_AT;
export const FAUCET_DRIP_SOL = 0.1;
/**
 * Wallets below this get topped up. A practice game against five robots needs
 * about 0.075 SOL up front (session, robots, rent; most of it comes back), so
 * anything less can't sit down.
 */
export const FAUCET_TOP_UP_BELOW = 100_000_000;
export const PUBLIC_FAUCET_URL = "https://faucet.solana.com";

/** Lamports each player sends to their session key at join (fees + delegation deposits). */
export const SESSION_FUNDING = 30_000_000;
/** Lamports given to each practice bot (rent for its hand + session). */
export const BOT_FUNDING = 6_000_000;
/** Rough rent for a new table + deck (with permission deposits), for balance checks. */
export const TABLE_RENT = 10_000_000;
/** Rough rent for a player's hand account (with permission deposit). */
export const HAND_RENT = 2_000_000;
/** Rough rent for a cash-table ticket, refunded at cash-out. */
export const TICKET_RENT = 1_800_000;
/** One-time rent for a wallet's lifetime record (leaderboard). */
export const STATS_RENT = 1_600_000;

/**
 * Explorer link for a transaction. Rollup transactions live behind the TEE's
 * token gate, so the link carries a read token (a spectator token can only
 * see public state).
 */
export function explorerTx(sig: string, layer: "base" | "er" = "base", token?: string) {
  if (layer === "er") {
    const rpc = token ? `${NET.tee}?token=${token}` : NET.tee;
    return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(rpc)}`;
  }
  if (NETWORK === "localnet") {
    return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(NET.base)}`;
  }
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

export function explorerAccount(address: string) {
  if (NETWORK === "localnet") {
    return `https://explorer.solana.com/address/${address}?cluster=custom&customUrl=${encodeURIComponent(NET.base)}`;
  }
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

/** Daily free-roll start (UTC "HH:MM"); NEXT_PUBLIC_FREEROLL_UTC overrides it for testing. */
export const FREEROLL_TIME = (() => {
  const m = (process.env.NEXT_PUBLIC_FREEROLL_UTC ?? "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : FREEROLL_UTC;
})();
