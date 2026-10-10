"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import type { PublicKey } from "@solana/web3.js";
import { FREEROLL_POINTS, PROGRAM_ID, freerollOfDay, tablePda, type TableState } from "@teexas/sdk";
import { useEffect, useState } from "react";
import { FREEROLL_TIME } from "./config";
import { viewerKey } from "./storage";
import { teeForKeypair } from "./tee";
import { useClient } from "./useTable";

/** The daily free-roll tables of the last `days` days, newest first (Solana, or the rollup while in play). */
export function useFreerolls(days = 30) {
  const { connection: base } = useConnection();
  const client = useClient();
  const [tables, setTables] = useState<TableState[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const pdas = Array.from({ length: days }, (_, i) => tablePda(freerollOfDay(new Date(Date.now() - i * 86_400_000), FREEROLL_TIME).tableId));
        const infos = await base.getMultipleAccountsInfo(pdas, "confirmed");
        const out: TableState[] = [];
        const delegated: PublicKey[] = [];
        infos.forEach((info, i) => {
          if (!info) return;
          if (info.owner.equals(PROGRAM_ID)) out.push(client.decodeTable(pdas[i], info.data));
          else delegated.push(pdas[i]);
        });
        if (delegated.length) {
          const er = await teeForKeypair(viewerKey());
          (await er.getMultipleAccountsInfo(delegated)).forEach((info, i) => info && out.push(client.decodeTable(delegated[i], info.data)));
        }
        if (live) setTables(out.sort((a, b) => b.tableId.cmp(a.tableId)));
      } catch {
        /* keep the last good read */
      }
    };
    load();
    const t = setInterval(load, 20_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [base, client, days]);
  return tables;
}

export interface FreerollRow {
  player: PublicKey;
  points: number;
  wins: number;
  played: number;
}

/** Points by finishing place across finished free-rolls (people only). */
export function freerollStandings(tables: TableState[]): FreerollRow[] {
  const by = new Map<string, FreerollRow>();
  for (const t of tables) {
    if (t.status !== "finished" && t.status !== "settled") continue;
    for (const s of t.seats) {
      if (s.status === "empty" || s.place === 0 || s.player.equals(s.sessionKey)) continue;
      const k = s.player.toBase58();
      const row = by.get(k) ?? { player: s.player, points: 0, wins: 0, played: 0 };
      row.points += FREEROLL_POINTS[s.place] ?? 0;
      row.wins += s.place === 1 ? 1 : 0;
      row.played += 1;
      by.set(k, row);
    }
  }
  return [...by.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || a.played - b.played);
}

/** "9:00 PM" in the viewer's own time zone, with "today" / "tomorrow". */
export function freerollWhen(startsAt: number, now = Date.now()) {
  const time = new Date(startsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const day = new Date(startsAt).toDateString() === new Date(now).toDateString() ? "Today" : "Tomorrow";
  return { time, day };
}

export function countdown(ms: number) {
  if (ms <= 0) return "now";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}
