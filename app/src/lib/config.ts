import { NETWORKS, type Network } from "@teexas/sdk";

/** Production builds talk to devnet unless told otherwise; `next dev` defaults to the local stack. */
export const NETWORK: Network =
  (process.env.NEXT_PUBLIC_NETWORK as Network | undefined) ??
  (process.env.NODE_ENV === "production" ? "devnet" : "localnet");

export const NET = NETWORKS[NETWORK];

export const BASE_RPC = process.env.NEXT_PUBLIC_BASE_RPC ?? NET.base;

/** Lamports each player sends to their session key at join (fees + delegation deposits). */
export const SESSION_FUNDING = 30_000_000;
/** Lamports given to each practice bot (rent for its hand + session). */
export const BOT_FUNDING = 25_000_000;

export function explorerTx(sig: string, layer: "base" | "er" = "base") {
  if (NETWORK === "localnet") {
    const url = layer === "base" ? NET.base : NET.tee;
    return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(url)}`;
  }
  if (layer === "er") {
    return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(NET.tee)}`;
  }
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

export function explorerAccount(address: string) {
  if (NETWORK === "localnet") {
    return `https://explorer.solana.com/address/${address}?cluster=custom&customUrl=${encodeURIComponent(NET.base)}`;
  }
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}
