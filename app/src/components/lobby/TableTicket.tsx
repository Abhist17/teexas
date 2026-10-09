"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { isCash, type TableState } from "@teexas/sdk";
import Link from "next/link";
import { motion } from "motion/react";
import { sol } from "@/lib/format";
import { Rosette } from "../brand/Rosette";

const STATUS: Record<TableState["status"], { label: string; tone: string }> = {
  lobby: { label: "Boarding", tone: "bg-note text-paper" },
  playing: { label: "In play", tone: "bg-seal text-paper" },
  finished: { label: "Settling", tone: "bg-brass text-ink" },
  settled: { label: "Closed", tone: "bg-ink/15 text-ink-soft" },
  cancelled: { label: "Cancelled", tone: "bg-ink/15 text-ink-soft" },
};

export function speedLabel(hands: number) {
  if (!hands) return "Fixed blinds";
  if (hands <= 4) return `Turbo · ×2 every ${hands}`;
  if (hands <= 8) return `Standard · ×2 every ${hands}`;
  return `Deep · ×2 every ${hands}`;
}

export function TableTicket({ t, index }: { t: TableState; index: number }) {
  const { publicKey } = useWallet();
  const seatedHere = !!publicKey && t.seats.some((s) => s.status !== "empty" && s.player.equals(publicKey));
  const cash = isCash(t);
  const open = (t.status === "lobby" || (cash && t.status === "playing")) && t.seated < t.maxPlayers;
  const st = cash && t.status === "playing" ? { label: "Cash game", tone: "bg-note text-paper" } : STATUS[t.status];
  const cta =
    seatedHere && (t.status === "lobby" || t.status === "playing" || t.status === "finished")
      ? "Return to seat"
      : open
        ? cash
          ? "Sit down"
          : "Take a seat"
        : t.status === "playing"
          ? "Watch"
          : "View";
  const alive = t.seats.filter((s) => s.status !== "empty" && s.status !== "busted").length;

  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3) }}
      className="group relative grid grid-cols-[86px_1fr] sm:grid-cols-[120px_1fr_auto] border border-ink bg-paper hover:bg-[#f3ecdc] transition-colors"
    >
      <div className="relative border-r-2 border-dashed border-ink/50 flex flex-col items-center justify-center py-4 overflow-hidden">
        <Rosette seed={t.address.toBase58()} variant="medallion" lines={8} className="absolute w-28 h-28 text-note/15" />
        <span className="relative font-display font-extrabold text-[40px] leading-none">
          {t.seated}/{t.maxPlayers}
        </span>
        <span className="relative t-label !text-[10px] text-ink-soft mt-1.5">seated</span>
      </div>
      <div className="p-4 sm:p-5 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`t-label !text-[10px] px-2 py-1 ${st.tone}`}>{st.label}</span>
          {seatedHere && <span className="t-label !text-[10px] px-2 py-1 border border-ink">Your seat</span>}
          {t.status === "playing" && (
            <span className="t-label !text-[10px] text-ink-faint">
              {cash ? (t.handNumber ? `Hand #${t.handNumber} · join any time` : "Join any time") : `Hand #${t.handNumber} · ${alive} left`}
            </span>
          )}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-4 max-w-[520px]">
          {cash ? (
            <Field k={t.buyIn ? "1K chips · SOL" : "Chips"} v={t.buyIn ? sol(t.buyIn * 1000, 4).replace(" SOL", "") : "Free"} />
          ) : (
            <Field k="Buy-in" v={t.buyIn ? sol(t.buyIn) : "Free"} />
          )}
          <Field k="Blinds" v={`${t.smallBlind}/${t.bigBlind}`} />
          <Field k="Clock" v={`${t.turnTime} sec`} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1" aria-label={`${t.seated} of ${t.maxPlayers} seats taken`}>
          {Array.from({ length: t.maxPlayers }).map((_, i) => {
            const s = t.seats[i];
            const filled = s && s.status !== "empty";
            const busted = s?.status === "busted";
            return (
              <span
                key={i}
                className={`w-3.5 h-3.5 rounded-full border border-ink ${busted ? "bg-ink/20" : filled ? "bg-ink" : "bg-transparent"}`}
              />
            );
          })}
          <span className="ml-2 t-label !text-[10px] text-ink-faint whitespace-nowrap">{cash ? "Fixed blinds · leave any time" : speedLabel(t.blindIncreaseHands)}</span>
        </div>
      </div>
      <div className="col-span-2 sm:col-span-1 border-t sm:border-t-0 sm:border-l border-ink/20 p-4 flex items-center justify-end">
        <Link
          href={`/table?id=${t.tableId.toString()}`}
          className={`btn ${open || seatedHere ? "btn-ink" : "btn-paper"} !text-[14px] !py-2.5 !px-4 w-full sm:w-auto`}
        >
          {cta}
        </Link>
      </div>
    </motion.li>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="t-label !text-[10px] text-ink-faint">{k}</div>
      <div className="font-display font-bold text-[21px] leading-none mt-1 uppercase">{v}</div>
    </div>
  );
}
