"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FAUCET_CLOSES_AT, FAUCET_DRIP_SOL, NETWORK, PUBLIC_FAUCET_URL, faucetOpen } from "@/lib/config";
import { airdrop } from "@/lib/send";
import { useWalletModal } from "./WalletModal";

function useCountdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return { open: false, label: "", ready: false };
  const left = FAUCET_CLOSES_AT - now;
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const label = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  return { open: faucetOpen(now), label, ready: true };
}

/** Card-room banner: claim free test SOL while the faucet is open, or where to get it after. */
export function FaucetBanner() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const { open: openWallet } = useWalletModal();
  const { open, label, ready } = useCountdown();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  if (!ready || NETWORK === "mainnet") return null;

  const claim = async () => {
    if (!wallet.publicKey) return openWallet();
    setState("busy");
    try {
      const before = await connection.getBalance(wallet.publicKey);
      await airdrop(connection, wallet, 1);
      const after = await connection.getBalance(wallet.publicKey);
      setState("done");
      setMsg(after > before ? `Added ${((after - before) / 1e9).toFixed(2)} test SOL. Take a seat!` : "You already have enough test SOL to play.");
    } catch (e) {
      setState("error");
      setMsg((e as Error).message);
    }
  };

  if (!open) {
    return (
      <div className="mt-8 border border-ink bg-paper-deep px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[16px]">
          <span className="t-label text-seal mr-3">Devnet</span>
          Teexas runs on Solana devnet. Grab free devnet SOL, then take a seat.
        </p>
        <a href={PUBLIC_FAUCET_URL} target="_blank" rel="noreferrer" className="btn btn-paper !text-[14px] !py-2.5">
          Get devnet SOL ↗
        </a>
      </div>
    );
  }
  return (
    <div className="mt-8 bg-navy text-paper px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-2 border-ink">
      <div>
        <div className="t-label text-brass-light">Free test SOL this month</div>
        <p className="text-[17px] mt-1">
          Every wallet can claim test SOL to play, free (at least {FAUCET_DRIP_SOL} SOL). <span className="text-paper/70">Closes in {label}.</span>
        </p>
        {msg && <p className={`text-[14px] mt-1 ${state === "error" ? "text-[#ff8b78]" : "text-mint"}`}>{msg}</p>}
      </div>
      <button onClick={claim} disabled={state === "busy"} className="btn btn-seal !text-[15px] !py-3">
        {state === "busy" ? "Claiming…" : wallet.publicKey ? "Claim free SOL" : "Connect to claim"}
      </button>
    </div>
  );
}

/** Slim announcement bar for the landing page while the faucet is open. */
export function LaunchBar() {
  const { open, label, ready } = useCountdown();
  if (!ready || !open) return null;
  return (
    <Link href="/lobby" className="block bg-seal text-paper text-center py-2 px-4 t-label !text-[11px] hover:bg-seal-deep transition-colors">
      Free test SOL for every player this month · closes in {label} · Play now →
    </Link>
  );
}
