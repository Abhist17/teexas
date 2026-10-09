"use client";

import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useCallback, useEffect, useState } from "react";
import { useClient } from "./useTable";

/** Names already read this session, so tables and the leaderboard share one cache. */
const cache: Record<string, string | null> = {};
const listeners = new Set<() => void>();

/** Remember a name the player just set, without waiting for a refetch. */
export function rememberName(player: string, name: string) {
  cache[player] = name;
  listeners.forEach((l) => l());
}

/**
 * Chosen table names (on-chain `Profile` accounts) for `players`, keyed by
 * wallet. Refreshed every 30 s; players without a name are absent.
 */
export function useNames(players: string[]) {
  const { connection } = useConnection();
  const client = useClient();
  const key = [...new Set(players)].sort().join(",");
  const [, bump] = useState(0);

  const load = useCallback(async () => {
    const list = key ? key.split(",") : [];
    if (!list.length) return;
    try {
      const found = await client.fetchNames(connection, list.map((p) => new PublicKey(p)));
      for (const p of list) cache[p] = found[p] ?? null;
      bump((n) => n + 1);
    } catch {
      /* keep what we had */
    }
  }, [key, client, connection]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => {
      clearInterval(t);
      listeners.delete(l);
    };
  }, [load]);

  const out: Record<string, string> = {};
  for (const p of key ? key.split(",") : []) if (cache[p]) out[p] = cache[p]!;
  return out;
}

/** Names that would embarrass the leaderboard. Not exhaustive; the program enforces the charset. */
const BLOCKED = ["fuck", "shit", "nigg", "fag", "cunt", "rape", "nazi", "hitler", "porn", "bitch", "whore", "slut"];
export const nameProblem = (name: string) => {
  const n = name.trim();
  if (n.length < 3 || n.length > 16) return "Use 3 to 16 characters.";
  if (!/^[A-Za-z0-9 _-]+$/.test(n)) return "Letters, digits, spaces, - and _ only.";
  if (BLOCKED.some((w) => n.toLowerCase().replace(/[^a-z]/g, "").includes(w))) return "Please pick another name.";
  return null;
};
