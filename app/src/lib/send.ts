"use client";

import type { WalletContextState } from "@solana/wallet-adapter-react";
import {
  Connection,
  LAMPORTS_PER_SOL,
  type PublicKey,
  SendTransactionError,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";
import { submitRaw } from "@teexas/sdk";
import { NETWORK, faucetOpen } from "./config";

/** An error the UI can show as-is, optionally with a remedy. */
export class FriendlyError extends Error {
  constructor(
    message: string,
    readonly kind: "need-sol" | "wrong-network" | "cancelled" | "failed",
    readonly detail?: string,
  ) {
    super(message);
  }
}

const fmt = (lamports: number) => `${(lamports / LAMPORTS_PER_SOL).toFixed(3)} SOL`;

/** Turn RPC / wallet errors into something a player can act on. */
export async function explain(e: unknown, connection: Connection): Promise<FriendlyError> {
  if (e instanceof FriendlyError) return e;
  const err = e as Error & { error?: unknown; logs?: string[] };
  let text = `${err?.message ?? e}`;
  if (err?.error instanceof Error) text += ` ${err.error.message}`;
  if (e instanceof SendTransactionError) {
    const logs = await e.getLogs(connection).catch(() => []);
    text += ` ${(logs ?? []).join(" ")}`;
  }
  if (/reject|denied by user|User rejected|cancel/i.test(text)) {
    return new FriendlyError("You cancelled the signature.", "cancelled");
  }
  if (/no record of a prior credit|insufficient (funds|lamports)|0x1\b/i.test(text)) {
    return new FriendlyError(`Your wallet needs some ${NETWORK} SOL first.`, "need-sol");
  }
  if (/program that does not exist|ProgramAccountNotFound|Program .* not found|invalid program/i.test(text)) {
    return new FriendlyError(`Teexas runs on ${NETWORK}. Switch your wallet to ${NETWORK} and try again.`, "wrong-network");
  }
  const anchor = text.match(/Error Message: ([^.]+)\./);
  return new FriendlyError(anchor ? anchor[1] : "The transaction didn't go through. Please try again.", "failed", text);
}

/**
 * Sign with the wallet and submit through *our* connection, so the wallet's own
 * network setting (e.g. Phantom left on mainnet) can't break the transaction.
 * Checks the balance first so a missing airdrop gets a clear message.
 */
export async function signAndSend(
  wallet: WalletContextState,
  connection: Connection,
  ixs: TransactionInstruction[],
  opts: { needLamports?: number } = {},
): Promise<string> {
  if (!wallet.publicKey) throw new FriendlyError("Connect a wallet first.", "failed");
  const balance = await connection.getBalance(wallet.publicKey, "confirmed");
  const need = (opts.needLamports ?? 0) + 10_000;
  if (balance < need) {
    throw new FriendlyError(
      `You need about ${fmt(need)} on ${NETWORK}; this wallet has ${fmt(balance)}.`,
      "need-sol",
    );
  }
  try {
    const tx = new Transaction().add(...ixs);
    tx.feePayer = wallet.publicKey;
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    if (wallet.signTransaction) {
      const signed = await wallet.signTransaction(tx);
      return await submitRaw(connection, signed.serialize(), { blockhash, lastValidBlockHeight });
    }
    const sig = await wallet.sendTransaction(tx, connection);
    const res = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
    if (res.value.err) throw new Error(`Transaction failed: ${JSON.stringify(res.value.err)}`);
    return sig;
  } catch (e) {
    throw await explain(e, connection);
  }
}

/** Solana's own devnet faucet. Called from the player's browser, so each player uses their own IP's allowance. */
const PUBLIC_DEVNET_RPC = "https://api.devnet.solana.com";

/** Resolve with `p`, or reject after `ms`. */
const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

/** Wait (briefly) until our RPC shows the wallet's balance above `before`. */
async function balanceAbove(connection: Connection, to: PublicKey, before: number) {
  for (let i = 0; i < 10 && (await connection.getBalance(to, "confirmed").catch(() => 0)) <= before; i++) {
    await new Promise((r) => setTimeout(r, 700));
  }
}

/**
 * Get test SOL. First our faucet (0.1 SOL, one transfer, about 2 s); then the
 * cluster's own airdrop, requested from the player's browser (their IP, their
 * allowance) as a fallback. Throws a FriendlyError when both are unavailable.
 */
export async function airdrop(connection: Connection, wallet: WalletContextState, sol = 1) {
  if (!wallet.publicKey) return;
  if (NETWORK === "mainnet") throw new FriendlyError("Test SOL only exists on devnet.", "failed");
  if (!faucetOpen()) {
    throw new FriendlyError("The free test SOL window has closed. Get devnet SOL at faucet.solana.com.", "failed");
  }
  const to = wallet.publicKey;
  const before = await connection.getBalance(to, "confirmed").catch(() => 0);
  const res = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address: to.toBase58() }),
  }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { error?: string; skipped?: boolean } | null;
  if (res?.ok) {
    // Our RPC may lag the faucet's by a moment.
    if (!body?.skipped) await balanceAbove(connection, to, before);
    return;
  }
  // Faucet busy or this wallet claimed recently: try the cluster's own airdrop.
  try {
    const cluster = NETWORK === "devnet" ? new Connection(PUBLIC_DEVNET_RPC, "confirmed") : connection;
    const sig = await within(cluster.requestAirdrop(to, sol * LAMPORTS_PER_SOL), 6000);
    await within(cluster.confirmTransaction(sig, "confirmed"), 15000);
    await balanceAbove(connection, to, before);
    return;
  } catch {
    /* rate-limited or dry */
  }
  throw new FriendlyError(body?.error ?? "The faucet is busy right now. Use faucet.solana.com instead.", "failed");
}
