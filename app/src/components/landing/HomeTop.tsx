"use client";

import { useStats } from "@/lib/useStats";
import { Hero, Marquee } from "./Hero";
import { LiveCounters, livePlayers } from "./LiveCounters";

/** Hero, ticker and live counters, sharing one read of the chain. */
export function HomeTop() {
  const { stats } = useStats(20_000);
  return (
    <>
      <Hero live={livePlayers(stats)} />
      <Marquee />
      <LiveCounters stats={stats} />
    </>
  );
}
