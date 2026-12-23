"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { currentFreeroll, type TableState } from "@teexas/sdk";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FREEROLL_TIME } from "@/lib/config";
import { alias } from "@/lib/format";
import { countdown, freerollWhen } from "@/lib/useFreerolls";
import { useNames } from "@/lib/useNames";
import { Rosette } from "../brand/Rosette";
import { ErrorNote } from "../ui/ErrorNote";
import { useWalletModal } from "../ui/WalletModal";

/** The daily free-roll: when it starts, who's in, and a way to register. */
export function FreerollCard({ tables }: { tables: TableState[] | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const { publicKey } = useWallet();
  const { open } = useWalletModal();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const fr = currentFreeroll(now ?? Date.now(), FREEROLL_TIME);
  const t = tables?.find((x) => x.tableId.eq(fr.tableId)) ?? null;
  const winner = t && (t.status === "finished" || t.status === "settled") ? t.seats.find((s) => s.place === 1) : undefined;
  const names = useNames(winner ? [winner.player.toBase58()] : []);
  if (now === null) return null;
  const { time, day } = freerollWhen(fr.startsAt, now);
  const started = now >= fr.startsAt;
  const href = `/table?id=${fr.tableId.toString()}`;

  const register = async () => {
    if (!publicKey) return open();
    setBusy(true);
    setError(null);
    try {
      if (!t) {
        const res = await fetch("/api/freeroll", { method: "POST" });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(body.error ?? "Couldn't open the free-roll.");
      }
      router.push(href);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  const status = winner
    ? `Won by ${names[winner.player.toBase58()] ?? alias(winner.player)}`
    : t?.status === "playing"
      ? `In play · hand #${t.handNumber}`
      : `${t?.seated ?? 0}/6 registered · ${started ? "starting" : `starts in ${countdown(fr.startsAt - now)}`}`;

  return (
    <div className="mt-8 relative overflow-hidden bg-ink text-paper border-2 border-ink px-5 sm:px-7 py-5 flex flex-wrap items-center justify-between gap-4">
      <Rosette seed="freeroll" variant="lace" className="absolute -left-24 -top-24 w-72 h-72 text-brass-light/15 pointer-events-none" />
      <div className="relative">
        <div className="t-label text-brass-light">Daily free-roll · {day} {time}</div>
        <p className="font-display font-extrabold uppercase text-[30px] sm:text-[36px] leading-none mt-2">Six seats. One winner a day.</p>
        <p className="t-label !text-[12px] text-paper/75 mt-2">
          {t?.status === "playing" && <span className="inline-block align-middle mr-2 w-1.5 h-1.5 rounded-full bg-live animate-pulse" />}
          {status} · points on the{" "}
          <Link href="/leaderboard?board=freeroll" className="underline">
            free-roll board
          </Link>
        </p>
      </div>
      <div className="relative flex flex-col items-stretch gap-2">
        {winner || t?.status === "playing" ? (
          <Link href={href} className="btn btn-paper !text-[15px]">
            {winner ? "See the result" : "Watch"}
          </Link>
        ) : (
          <button onClick={register} disabled={busy || (started && !t)} className="btn btn-seal !text-[15px]">
            {busy ? "Opening…" : !publicKey ? "Connect to register" : "Register free"}
          </button>
        )}
        <ErrorNote error={error} tone="night" />
      </div>
    </div>
  );
}
