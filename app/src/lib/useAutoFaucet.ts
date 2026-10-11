"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useEffect, useState } from "react";
import { FAUCET_TOP_UP_BELOW, NETWORK, faucetOpen } from "./config";
import { airdrop } from "./send";

/** Wallets with a top-up in flight, so a remount never asks twice. */
const inFlight = new Set<string>();

/** Tops up a low test-network wallet once per browser session, so first-time players can just play. */
export function useAutoFaucet() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [status, setStatus] = useState<"idle" | "funding" | "funded" | "failed">("idle");
  const key = wallet.publicKey?.toBase58();

  useEffect(() => {
    if (!key || !faucetOpen()) return;
    const flag = `teexas:${NETWORK}:auto-faucet:${key}`;
    try {
      if (window.sessionStorage.getItem(flag) || inFlight.has(key)) return;
    } catch {
      return;
    }
    inFlight.add(key);
    let live = true;
    (async () => {
      // Read the balance through RPC rate limits; only a real answer marks this session as checked.
      let balance: number | null = null;
      for (let i = 0; i < 4 && balance === null; i++) {
        balance = await connection.getBalance(wallet.publicKey!).catch(() => null);
        if (balance === null) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
      }
      if (balance === null) return;
      try {
        window.sessionStorage.setItem(flag, "1");
      } catch {
        /* private mode: the in-flight set still prevents repeats */
      }
      if (balance >= FAUCET_TOP_UP_BELOW) return;
      if (live) setStatus("funding");
      try {
        await airdrop(connection, wallet, 1);
        if (live) setStatus("funded");
      } catch {
        if (live) setStatus("failed");
      }
    })().finally(() => inFlight.delete(key));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return status;
}
