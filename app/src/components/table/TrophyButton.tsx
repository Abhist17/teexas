"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useState } from "react";
import type { ShareResult } from "@/lib/share";

/** Mint a trophy NFT for a win the program recorded (devnet, paid by the site). */
export function TrophyButton({ result }: { result: ShareResult }) {
  const { publicKey } = useWallet();
  const [to, setTo] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [asset, setAsset] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!publicKey) return null;

  let toValid = true;
  try {
    if (to.trim()) new PublicKey(to.trim());
  } catch {
    toValid = false;
  }

  const mint = async () => {
    setState("busy");
    setError(null);
    try {
      const res = await fetch("/api/trophy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: publicKey.toBase58(), to: to.trim() || undefined, result }),
      });
      const body = (await res.json()) as { asset?: string; error?: string };
      if (!res.ok || !body.asset) throw new Error(body.error ?? "Minting failed.");
      setAsset(body.asset);
      setState("done");
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  };

  if (state === "done" && asset) {
    return (
      <a
        href={`https://explorer.solana.com/address/${asset}?cluster=devnet`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-paper w-full mt-3 !text-[14px]"
      >
        🏆 Trophy minted · view on Solana ↗
      </a>
    );
  }
  return (
    <div className="mt-3">
      <button onClick={mint} disabled={state === "busy" || !toValid} className="btn btn-paper w-full !text-[14px]">
        {state === "busy" ? "Minting your trophy…" : "🏆 Mint trophy NFT"}
      </button>
      <input
        value={to}
        onChange={(e) => setTo(e.target.value)}
        placeholder="Send to another wallet (optional)"
        aria-label="Trophy recipient"
        spellCheck={false}
        className="mt-1.5 w-full border border-ink/40 bg-paper px-2 py-1.5 t-num text-[11px] outline-none focus:border-seal"
      />
      {!toValid && <p className="mt-1 text-[12px] text-seal">That isn&apos;t a Solana address.</p>}
      {error && <p className="mt-1 text-[12px] text-seal">{error}</p>}
    </div>
  );
}
