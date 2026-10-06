"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useState } from "react";
import { NETWORK, PUBLIC_FAUCET_URL, faucetOpen } from "@/lib/config";
import { FriendlyError, airdrop } from "@/lib/send";

/** Shows an action error with a one-tap remedy where there is one. */
export function ErrorNote({ error, tone = "paper", onRetry }: { error: unknown; tone?: "paper" | "night"; onRetry?: () => void }) {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  if (!error) return null;
  const e = error instanceof FriendlyError ? error : new FriendlyError(String((error as Error)?.message ?? error), "failed");
  if (e.kind === "cancelled") return null;

  const fund = async () => {
    setState("busy");
    try {
      await airdrop(connection, wallet, 1);
      setState("done");
    } catch {
      setState("failed");
    }
  };

  const muted = tone === "night" ? "text-paper/70" : "text-ink-soft";
  return (
    <div className={`mt-3 border ${tone === "night" ? "border-seal/60" : "border-seal"} px-3 py-2.5 text-left`} role="alert">
      <p className="text-[14px] text-seal font-semibold leading-snug">{e.message}</p>
      {e.kind === "need-sol" && NETWORK !== "localnet" && !faucetOpen() && (
        <p className={`mt-1 text-[13px] ${muted}`}>
          Get free devnet SOL at{" "}
          <a className="underline" href={PUBLIC_FAUCET_URL} target="_blank" rel="noreferrer">
            faucet.solana.com
          </a>
          , then try again.
        </p>
      )}
      {e.kind === "need-sol" && NETWORK !== "localnet" && faucetOpen() && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {state !== "done" ? (
            <button onClick={fund} disabled={state === "busy"} className="t-label !text-[10px] border border-current px-2 py-1 hover:bg-seal hover:text-paper">
              {state === "busy" ? "Requesting…" : "Claim free test SOL"}
            </button>
          ) : (
            <span className="t-label !text-[10px] text-note">Airdrop received</span>
          )}
          {state === "done" && onRetry && (
            <button onClick={onRetry} className="t-label !text-[10px] border border-current px-2 py-1">
              Try again
            </button>
          )}
          <a className={`text-[13px] underline ${muted}`} href="https://faucet.solana.com" target="_blank" rel="noreferrer">
            {state === "failed" ? "Faucet busy — use faucet.solana.com" : "or faucet.solana.com"}
          </a>
        </div>
      )}
      {e.kind === "need-sol" && NETWORK === "localnet" && (
        <button onClick={fund} className="mt-2 t-label !text-[10px] border border-current px-2 py-1">
          {state === "done" ? "Airdrop received" : "Airdrop 1 local SOL"}
        </button>
      )}
      {e.kind === "wrong-network" && (
        <p className={`mt-1 text-[13px] ${muted}`}>In Phantom: Settings → Developer settings → Testnet mode → Solana Devnet.</p>
      )}
    </div>
  );
}
