"use client";

import { chips } from "@/lib/format";
import { handsDealt, type Stats } from "@/lib/useStats";
import { isStale } from "@/lib/useTables";

/** People (not robots) at tables with a move in the last 20 minutes. */
export function livePlayers(stats: Stats | null) {
  if (!stats) return null;
  const live = stats.live.filter((t) => !isStale(t));
  const players = live.reduce((n, t) => n + t.seats.filter((s) => s.status !== "empty" && s.status !== "busted" && !s.player.equals(s.sessionKey)).length, 0);
  return { players, tables: live.filter((t) => t.seats.some((s) => s.status !== "empty" && !s.player.equals(s.sessionKey))).length };
}

/** Real usage, read from the program's own counters on Solana. */
export function LiveCounters({ stats }: { stats: Stats | null }) {
  // Counters that read zero make a new product look empty; show them once there is real play.
  if (!stats || handsDealt(stats) < 25) return null;
  const items: [string, string][] = stats
    ? [
        [chips(handsDealt(stats)), "hands dealt in the TEE"],
        [chips(stats.players.length), "players on the board"],
        [chips(stats.global.tablesCreated), "tables opened"],
        // An empty "0 playing" reads as a dead site; show finished games instead until someone sits down.
        (livePlayers(stats)?.players ?? 0) > 0
          ? [chips(livePlayers(stats)!.players), "playing right now"]
          : [chips(stats.global.gamesSettled), "games finished"],
      ]
    : [];
  return (
    <section className="mx-auto max-w-[1360px] px-4 sm:px-8 py-10" aria-label="Live usage">
      <dl className="grid grid-cols-2 lg:grid-cols-4 border-t border-ink/80">
        {(items.length ? items : [["—", "hands dealt in the TEE"], ["—", "players on the board"], ["—", "tables opened"], ["—", "playing right now"]]).map(
          ([k, v], i) => (
            <div key={v} className={`pt-3 pr-3 pb-1 border-r last:border-r-0 border-ink/20 [&:nth-child(2)]:border-r-0 lg:[&:nth-child(2)]:border-r ${i === 0 ? "" : i === 2 ? "lg:pl-3" : "pl-3"}`}>
              <dt className={`font-display font-extrabold text-[clamp(40px,5vw,64px)] leading-none ${items.length ? "" : "text-ink/25"}`}>{k}</dt>
              <dd className="t-label text-ink-faint mt-1.5">{v}</dd>
            </div>
          ),
        )}
      </dl>
    </section>
  );
}
