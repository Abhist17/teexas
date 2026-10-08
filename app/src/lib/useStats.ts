"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import type { GlobalStatsState, PlayerStatsState, TableState } from "@teexas/sdk";
import { useCallback, useEffect, useState } from "react";
import hiddenPlayers from "./hidden-players.json";
import { viewerKey } from "./storage";
import { teeForKeypair } from "./tee";
import { useClient } from "./useTable";

/** Test wallets (see scripts/hidden-players.mjs). */
const HIDDEN = new Set<string>(hiddenPlayers);

export interface Stats {
  global: GlobalStatsState;
  players: PlayerStatsState[];
  /** Tables being played inside the rollup right now. */
  live: TableState[];
}

const ZERO: GlobalStatsState = {
  tablesCreated: 0,
  gamesSettled: 0,
  rankedGames: 0,
  handsDealt: 0,
  seatsFilled: 0,
  prizePaid: 0,
  feesPaid: 0,
};

/** Protocol counters and every player's record, read straight from Solana. */
export function useStats(refreshMs = 15_000) {
  const { connection: base } = useConnection();
  const client = useClient();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [global, players, live] = await Promise.all([
        client.fetchGlobalStats(base),
        client.listPlayerStats(base),
        teeForKeypair(viewerKey())
          .then((c) => client.listTables(c))
          .then((ts) => ts.filter((t) => t.status === "playing"))
          .catch(() => [] as TableState[]),
      ]);
      // Records from our own automated test runs stay on-chain but off the board.
      setStats({ global: global ?? ZERO, players: players.filter((p) => !HIDDEN.has(p.player.toBase58())), live });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [base, client]);

  useEffect(() => {
    load();
    const t = setInterval(load, refreshMs);
    return () => clearInterval(t);
  }, [load, refreshMs]);

  return { stats, error };
}

/** Hands dealt so far, including games still being played in the rollup. */
export const handsDealt = (s: Stats) => s.global.handsDealt + s.live.reduce((n, t) => n + t.handNumber, 0);

/** Ranking for games against humans: wins, then paid finishes, then fewer games. */
export const rankHumans = (ps: PlayerStatsState[]) =>
  ps
    .filter((p) => p.games > 0)
    .sort((a, b) => b.wins - a.wins || b.cashes - a.cashes || b.wonLamports - a.wonLamports || a.games - b.games);

export const rankPractice = (ps: PlayerStatsState[]) =>
  ps
    .filter((p) => p.practiceGames > 0)
    .sort((a, b) => b.practiceWins - a.practiceWins || a.practiceGames - b.practiceGames || b.hands - a.hands);
