"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import type { PlayerStatsState } from "@teexas/sdk";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Rosette } from "@/components/brand/Rosette";
import { Footer } from "@/components/landing/Sections";
import { Nav } from "@/components/ui/Nav";
import { alias, chips, ordinal, sol } from "@/lib/format";
import { useNames } from "@/lib/useNames";
import { handsDealt, rankHumans, rankPractice, useStats } from "@/lib/useStats";
import { isStale } from "@/lib/useTables";

type Board = "humans" | "robots";

export default function Leaderboard() {
  const { stats, error } = useStats();
  const { publicKey } = useWallet();
  const [board, setBoard] = useState<Board>("humans");

  const rows = useMemo(() => {
    if (!stats) return null;
    return board === "humans" ? rankHumans(stats.players) : rankPractice(stats.players);
  }, [stats, board]);
  const me = publicKey?.toBase58();
  const names = useNames(rows ? rows.slice(0, 100).map((r) => r.player.toBase58()) : []);
  const myRank = rows && me ? rows.findIndex((r) => r.player.toBase58() === me) : -1;

  const counters = stats
    ? [
        ["Hands dealt", chips(handsDealt(stats))],
        ["Tables opened", chips(stats.global.tablesCreated)],
        ["Games settled", chips(stats.global.gamesSettled)],
        ["Players", chips(stats.players.length)],
        ["Prizes paid", sol(stats.global.prizePaid)],
      ]
    : null;

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1360px] px-4 sm:px-8 pb-24">
        <section className="pt-6 sm:pt-10 pb-10 grid grid-cols-12 gap-y-8 lg:gap-x-8 items-end">
          <div className="col-span-12 lg:col-span-8">
            <div className="t-label text-seal">Launch season · recorded on Solana</div>
            <h1 className="t-inline text-[clamp(64px,10vw,140px)] mt-3">Leaderboard</h1>
          </div>
          <p className="col-span-12 lg:col-span-4 text-[18px] text-ink-soft leading-snug">
            Every result is written by the program itself when a table settles, into an account per player. Nobody
            submits a score, and nobody can edit one.
          </p>
        </section>

        {/* Live counters */}
        <dl className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-t-2 border-ink">
          {(counters ?? Array.from({ length: 5 }, (_, i) => [["Hands dealt", "Tables opened", "Games settled", "Players", "Prizes paid"][i], "—"])).map(
            ([label, value]) => (
              <div key={label} className="pt-4 pb-5 pr-4 border-b border-ink/20 lg:border-b-0 lg:border-r last:border-r-0 lg:pl-4 first:pl-0">
                <dt className="t-label text-ink-faint">{label}</dt>
                <dd className={`font-display font-extrabold text-[clamp(34px,4vw,52px)] leading-none mt-2 ${stats ? "" : "animate-pulse text-ink/30"}`}>
                  {value}
                </dd>
              </div>
            ),
          )}
        </dl>
        {stats && (() => {
          // Tables with a move in the last 20 minutes, and the people (not robots) at them.
          const live = stats.live.filter((t) => !isStale(t));
          const people = live.reduce((n, t) => n + t.seats.filter((s) => s.status !== "empty" && s.status !== "busted" && !s.player.equals(s.sessionKey)).length, 0);
          if (!live.length) return null;
          return (
            <p className="mt-3 t-label !text-[11px] text-note flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4caf7d] animate-pulse" />
              Live now: {people} {people === 1 ? "player" : "players"} at {live.length} table{live.length > 1 ? "s" : ""} inside the TEE
            </p>
          );
        })()}

        <div className="mt-12 flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink">
          <div className="flex items-center gap-1" role="tablist">
            {(
              [
                ["humans", "vs. Humans"],
                ["robots", "vs. Robots"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={board === k}
                onClick={() => setBoard(k)}
                className={`px-4 py-3 font-display font-extrabold uppercase text-[20px] tracking-wide transition-colors ${
                  board === k ? "bg-ink text-paper" : "hover:bg-paper-deep"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {myRank >= 0 && (
            <span className="t-label !text-[11px] text-seal pb-3">You are {ordinal(myRank + 1)} on this board</span>
          )}
        </div>
        {error && <p className="mt-4 text-seal text-[15px]">Couldn&apos;t reach the cluster: {error}</p>}

        {rows === null ? (
          <ul className="mt-6 space-y-2" aria-busy>
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="h-[64px] border border-ink/30 bg-paper-deep/60 animate-pulse" />
            ))}
          </ul>
        ) : rows.length === 0 ? (
          <div className="mt-6 border border-dashed border-ink/50 p-10 text-center">
            <div className="t-display text-[40px]">No names yet</div>
            <p className="mt-2 text-ink-soft text-[17px]">
              {board === "humans"
                ? "Win a table against another person and your wallet goes to the top."
                : "Beat the robots and you're on the board."}
            </p>
            <Link href={board === "humans" ? "/lobby" : "/lobby?practice=1"} className="btn btn-ink mt-6">
              {board === "humans" ? "Open a table" : "Play the robots"}
            </Link>
          </div>
        ) : (
          <ol className="mt-4">
            <li className="hidden sm:grid grid-cols-[64px_1fr_repeat(4,100px)] gap-3 px-4 py-2 t-label !text-[10px] text-ink-faint">
              <span>Rank</span>
              <span>Player</span>
              <span className="text-right">Wins</span>
              <span className="text-right">Games</span>
              <span className="text-right">{board === "humans" ? "In the money" : "Win rate"}</span>
              <span className="text-right">{board === "humans" ? "Won" : "Hands"}</span>
            </li>
            {rows.slice(0, 100).map((r, i) => (
              <Row key={r.player.toBase58()} r={r} rank={i + 1} board={board} mine={r.player.toBase58() === me} name={names[r.player.toBase58()]} />
            ))}
          </ol>
        )}
      </main>
      <Footer />
    </>
  );
}

function Row({ r, rank, board, mine, name }: { r: PlayerStatsState; rank: number; board: Board; mine: boolean; name?: string }) {
  const humans = board === "humans";
  const wins = humans ? r.wins : r.practiceWins;
  const games = humans ? r.games : r.practiceGames;
  const top = rank <= 3;
  return (
    <li
      className={`grid grid-cols-[48px_1fr_auto] sm:grid-cols-[64px_1fr_repeat(4,100px)] items-center gap-3 px-4 py-3 border-b border-ink/20 ${
        mine ? "bg-seal/10 outline outline-2 outline-seal -outline-offset-2" : rank === 1 ? "bg-ink text-paper" : ""
      }`}
    >
      <span className={`font-display font-black ${top ? "text-[30px]" : "text-[22px]"} leading-none ${rank === 1 && !mine ? "text-brass-light" : ""}`}>
        {String(rank).padStart(2, "0")}
      </span>
      <span className="flex items-center gap-3 min-w-0">
        <Rosette seed={r.player.toBase58()} variant="medallion" lines={7} className={`w-8 h-8 shrink-0 ${rank === 1 && !mine ? "text-brass-light" : "text-note"}`} />
        <span className="min-w-0">
          <span className="block truncate font-display font-extrabold uppercase text-[19px] leading-none">
            {name ?? alias(r.player)}
            {mine && <span className="ml-2 t-label !text-[10px] text-seal">You</span>}
          </span>
          <span className={`block t-label !text-[10px] mt-1 ${rank === 1 && !mine ? "text-paper/60" : "text-ink-faint"}`}>
            {r.player.toBase58().slice(0, 4)}…{r.player.toBase58().slice(-4)}
            {r.bestPlace === 1 ? " · champion" : ""}
          </span>
        </span>
      </span>
      <span className="sm:hidden t-num text-[14px] text-right">
        {wins}W · {games}G
      </span>
      <span className="hidden sm:block t-num text-[17px] text-right font-semibold">{wins}</span>
      <span className="hidden sm:block t-num text-[15px] text-right">{games}</span>
      <span className="hidden sm:block t-num text-[15px] text-right">
        {humans ? r.cashes : `${Math.round((wins / Math.max(1, games)) * 100)}%`}
      </span>
      <span className="hidden sm:block t-num text-[15px] text-right">{humans ? (r.wonLamports ? sol(r.wonLamports) : "—") : chips(r.hands)}</span>
    </li>
  );
}
