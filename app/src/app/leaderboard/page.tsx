"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { currentFreeroll, freerollStartsAt, type PlayerStatsState } from "@teexas/sdk";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Rosette } from "@/components/brand/Rosette";
import { Footer } from "@/components/landing/Sections";
import { Nav } from "@/components/ui/Nav";
import { alias, chips, ordinal, sol } from "@/lib/format";
import { useNames } from "@/lib/useNames";
import { handsDealt, rankHumans, rankPractice, useStats } from "@/lib/useStats";
import { isStale } from "@/lib/useTables";
import { FREEROLL_TIME } from "@/lib/config";
import { freerollStandings, freerollWhen, useFreerolls } from "@/lib/useFreerolls";

type Board = "humans" | "robots" | "freeroll";

export default function Leaderboard() {
  const { stats, error } = useStats();
  const { publicKey } = useWallet();
  const [board, setBoard] = useState<Board>("humans");
  useEffect(() => {
    const b = new URLSearchParams(window.location.search).get("board");
    if (b === "freeroll" || b === "robots") setBoard(b);
  }, []);

  const rows = useMemo(() => {
    if (!stats || board === "freeroll") return null;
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
        <dl className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-7">
          {(counters ?? Array.from({ length: 5 }, (_, i) => [["Hands dealt", "Tables opened", "Games settled", "Players", "Prizes paid"][i], "—"])).map(
            ([label, value]) => (
              <div key={label}>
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
            <p className="mt-3 t-label !text-[12px] text-note flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-live animate-pulse" />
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
                ["freeroll", "Free-roll"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={board === k}
                onClick={() => setBoard(k)}
                className={`px-3 sm:px-4 py-3 font-display font-extrabold uppercase text-[17px] max-[359px]:text-[15px] sm:text-[20px] whitespace-nowrap tracking-wide transition-colors ${
                  board === k ? "bg-ink text-paper" : "hover:bg-paper-deep"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {myRank >= 0 && (
            <span className="t-label !text-[12px] text-seal pb-3">You are {ordinal(myRank + 1)} on this board</span>
          )}
        </div>
        {error && <p className="mt-4 text-seal text-[15px]">Couldn&apos;t reach the cluster: {error}</p>}

        {board === "freeroll" ? (
          <FreerollBoard me={me} />
        ) : rows === null ? (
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
          <ol className="mt-4 -mx-4">
            <li className="hidden sm:grid grid-cols-[64px_1fr_repeat(4,100px)] gap-3 px-4 py-2 t-label !text-[12px] text-ink-faint">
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
      className={`grid grid-cols-[48px_1fr_auto] sm:grid-cols-[64px_1fr_repeat(4,100px)] items-center gap-3 px-4 py-3 border-b last:border-b-0 border-ink/10 ${
        mine ? "bg-seal/10 outline outline-2 outline-seal -outline-offset-2" : rank === 1 ? "bg-ink text-paper" : ""
      }`}
    >
      <span className={`font-display font-black ${top ? "text-[30px]" : "text-[22px]"} leading-none ${rank === 1 && !mine ? "text-brass-light" : ""}`}>
        {String(rank).padStart(2, "0")}
      </span>
      <span className="flex items-center gap-3 min-w-0">
        <Rosette seed={r.player.toBase58()} variant="medallion" lines={7} className={`w-8 h-8 shrink-0 ${rank === 1 && !mine ? "text-brass-light" : "text-note"}`} />
        <span className="min-w-0">
          <Link href={`/p/${r.player.toBase58()}`} className="block truncate font-display font-extrabold uppercase text-[19px] leading-none hover:underline">
            {name ?? alias(r.player)}
            {mine && <span className="ml-2 t-label !text-[12px] text-seal">You</span>}
          </Link>
          <span className={`block t-label !text-[12px] mt-1 ${rank === 1 && !mine ? "text-paper/60" : "text-ink-faint"}`}>
            <span className="t-num">{r.player.toBase58().slice(0, 4)}…{r.player.toBase58().slice(-4)}</span>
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

/** Daily free-roll: points by finishing place over the last 30 days, and recent winners. */
function FreerollBoard({ me }: { me?: string }) {
  const tables = useFreerolls(30);
  const rows = useMemo(() => (tables ? freerollStandings(tables) : null), [tables]);
  const done = (tables ?? []).filter((t) => t.status === "finished" || t.status === "settled");
  const winners = done.map((t) => t.seats.find((s) => s.place === 1)).filter((s): s is NonNullable<typeof s> => !!s);
  const names = useNames([...(rows ?? []).map((r) => r.player.toBase58()), ...winners.map((s) => s.player.toBase58())]);
  const next = currentFreeroll(Date.now(), FREEROLL_TIME);
  const when = freerollWhen(next.startsAt);
  if (rows === null) {
    return (
      <ul className="mt-6 space-y-2" aria-busy>
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-[64px] border border-ink/30 bg-paper-deep/60 animate-pulse" />
        ))}
      </ul>
    );
  }
  return (
    <div className="mt-6 grid grid-cols-12 gap-y-8 lg:gap-x-8">
      <section className="col-span-12 lg:col-span-8">
        <p className="t-label !text-[12px] text-ink-faint">
          Last 30 days · points: 1st 10 · 2nd 6 · 3rd 4 · 4th 3 · 5th 2 · 6th 1
        </p>
        {rows.length === 0 ? (
          <div className="mt-4 border border-dashed border-ink/50 p-10 text-center">
            <div className="t-display text-[40px]">First one {when.day.toLowerCase()} at {when.time}</div>
            <p className="mt-2 text-ink-soft text-[17px]">Six seats, free to enter, one winner a day. Register in the card room.</p>
            <Link href="/lobby" className="btn btn-ink mt-6">
              Card room
            </Link>
          </div>
        ) : (
          <ol className="mt-3 -mx-4">
            {rows.map((r, i) => {
              const k = r.player.toBase58();
              return (
                <li key={k} className={`grid grid-cols-[48px_1fr_auto] items-center gap-3 px-4 py-3 border-b last:border-b-0 border-ink/10 ${k === me ? "bg-seal/10" : i === 0 ? "bg-ink text-paper" : ""}`}>
                  <span className={`font-display font-black text-[26px] leading-none ${i === 0 && k !== me ? "text-brass-light" : ""}`}>{String(i + 1).padStart(2, "0")}</span>
                  <Link href={`/p/${k}`} className="truncate font-display font-extrabold uppercase text-[19px] leading-none hover:underline">
                    {names[k] ?? alias(r.player)}
                  </Link>
                  <span className="t-num text-[15px] text-right whitespace-nowrap">
                    <strong className="text-[18px]">{r.points}</strong> pts · {r.wins}W · {r.played} played
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <aside className="col-span-12 lg:col-span-4">
        <div className="t-label text-ink-faint">Recent free-rolls</div>
        <ul className="mt-1">
          {done.length === 0 && <li className="py-3 text-ink-soft text-[15px]">None finished yet.</li>}
          {done.slice(0, 10).map((t) => {
            const w = t.seats.find((s) => s.place === 1);
            const day = new Date(freerollStartsAt(t.tableId, FREEROLL_TIME)).toLocaleDateString([], { day: "numeric", month: "short" });
            return (
              <li key={t.tableId.toString()} className="py-3 border-b last:border-b-0 border-ink/10 flex items-baseline justify-between gap-3">
                <span className="t-label !text-[12px] text-ink-faint">{day} · {t.seated} players</span>
                {w && (
                  <Link href={`/p/${w.player.toBase58()}`} className="font-display font-extrabold uppercase text-[17px] truncate hover:underline">
                    🏆 {names[w.player.toBase58()] ?? alias(w.player)}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
