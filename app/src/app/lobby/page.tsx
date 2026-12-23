"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { CreateTable, PracticeTable } from "@/components/lobby/CreateTable";
import { FreerollCard } from "@/components/lobby/Freeroll";
import { TableTicket } from "@/components/lobby/TableTicket";
import { Footer } from "@/components/landing/Sections";
import { FaucetBanner } from "@/components/ui/FaucetBanner";
import { RollupStatus } from "@/components/ui/RollupStatus";
import { Nav } from "@/components/ui/Nav";
import { isOpenCash, isStale, useTables } from "@/lib/useTables";

type Filter = "open" | "playing" | "closed";

function LobbyInner() {
  const params = useSearchParams();
  const practice = params.get("practice") === "1";
  const { tables, error } = useTables();
  const [filter, setFilter] = useState<Filter>("open");

  const groups = useMemo(() => {
    const all = tables ?? [];
    return {
      // Boarding tournaments, and cash games with a free seat (join any time).
      open: all.filter((t) => t.status === "lobby" || isOpenCash(t)),
      playing: all.filter(
        (t) => (t.status === "playing" && !isStale(t) && !isOpenCash(t) && t.seated > 0) || t.status === "finished",
      ),
      closed: all.filter((t) => t.status === "settled" || t.status === "cancelled"),
    };
  }, [tables]);
  const shown = groups[filter];

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1360px] px-4 sm:px-8 pb-24">
        <section className="pt-6 sm:pt-10 pb-10 grid grid-cols-12 gap-y-8 lg:gap-x-8 items-end">
          <div className="col-span-12 lg:col-span-8">
            <div className="t-label text-seal">Departures · live from Solana &amp; the TEE</div>
            <h1 className="t-inline text-[clamp(64px,10vw,140px)] mt-3">The card room</h1>
          </div>
          <p className="col-span-12 lg:col-span-4 text-[18px] text-ink-soft leading-snug">
            Every table here is an account on Solana that plays inside the private rollup at 50 ms a move. Cash games
            take players any time; Sit &amp; Go tournaments deal once their seats fill.
          </p>
        </section>
        <FreerollCard tables={tables} />
        <FaucetBanner />
        <RollupStatus className="mt-4" />

        <div className="mt-10 grid grid-cols-12 gap-y-8 lg:gap-x-8 items-start">
          <section className="col-span-12 lg:col-span-8 order-2 lg:order-1">
            <div className="flex items-center gap-1 border-b-2 border-ink" role="tablist">
              {(
                [
                  ["open", "Open seats", groups.open.length],
                  ["playing", "In play", groups.playing.length],
                  ["closed", "Closed", groups.closed.length],
                ] as const
              ).map(([k, label, n]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={filter === k}
                  onClick={() => setFilter(k)}
                  className={`relative px-3 sm:px-4 py-3 font-display font-extrabold uppercase text-[17px] max-[359px]:text-[15px] sm:text-[20px] whitespace-nowrap tracking-wide transition-colors ${
                    filter === k ? "bg-ink text-paper" : "hover:bg-paper-deep"
                  }`}
                >
                  {label}
                  <span className={`ml-1.5 sm:ml-2 t-num text-[13px] ${filter === k ? "text-brass-light" : "text-ink-faint"}`}>{n}</span>
                </button>
              ))}
            </div>
            {error && <p className="mt-4 text-seal text-[15px]">Couldn&apos;t reach the cluster: {error}</p>}
            {tables === null ? (
              <ul className="mt-6 space-y-3" aria-busy>
                {[0, 1, 2].map((i) => (
                  <li key={i} className="h-[132px] border border-ink/30 bg-paper-deep/60 animate-pulse" />
                ))}
              </ul>
            ) : shown.length === 0 ? (
              <div className="mt-6 border border-dashed border-ink/50 p-10 text-center">
                <p className="font-serif italic text-[24px]">
                  {filter === "open" ? "No open seats right now. Open a table — or deal yourself in against the robots." : "Nothing here yet."}
                </p>
              </div>
            ) : (
              <ul className="mt-6 space-y-3">
                {shown.map((t, i) => (
                  <TableTicket key={t.address.toBase58()} t={t} index={i} />
                ))}
              </ul>
            )}
          </section>
          <aside className="col-span-12 lg:col-span-4 order-1 lg:order-2 space-y-6 lg:sticky lg:top-6">
            <PracticeTable highlight={practice} />
            <CreateTable />
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function LobbyPage() {
  return (
    <Suspense>
      <LobbyInner />
    </Suspense>
  );
}
