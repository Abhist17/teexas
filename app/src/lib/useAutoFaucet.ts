"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { NETWORK, faucetOpen } from "./config";
import { airdrop } from "./send";

/** Tops up an empty test-network wallet once per browser session, so first-time players can just play. */
export function useAutoFaucet() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [status, setStatus] = useState<"idle" | "funding" | "funded" | "failed">("idle");
  const key = wallet.publicKey?.toBase58();

  useEffect(() => {
    if (!key || !faucetOpen()) return;
    const flag = `teexas:${NETWORK}:auto-faucet:${key}`;
    try {
      if (window.sessionStorage.getItem(flag)) return;
      window.sessionStorage.setItem(flag, "1");
    } catch {
      return;
    }
    let live = true;
    (async () => {
      const balance = await connection.getBalance(wallet.publicKey!).catch(() => null);
      if (balance === null || balance >= 0.05 * LAMPORTS_PER_SOL) return;
      setStatus("funding");
      try {
        await airdrop(connection, wallet, 1);
        if (live) setStatus("funded");
      } catch {
        if (live) setStatus("failed");
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return status;
}
