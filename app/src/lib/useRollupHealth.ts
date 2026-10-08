"use client";

import { useEffect, useState } from "react";
import { viewerKey } from "./storage";
import { teeForKeypair } from "./tee";

export type RollupHealth = "checking" | "ok" | "slow" | "down";

const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

/**
 * Pings MagicBlock's private rollup (TEE) every 20 s: an auth token (cached)
 * and a slot read. "slow" after a reply that took over 5 s, "down" after a
 * failure or no reply within 15 s.
 */
export function useRollupHealth(intervalMs = 20_000): RollupHealth {
  const [health, setHealth] = useState<RollupHealth>("checking");
  useEffect(() => {
    let live = true;
    const check = async () => {
      const started = Date.now();
      try {
        const conn = await within(teeForKeypair(viewerKey()), 15_000);
        await within(conn.getSlot(), 15_000);
        if (live) setHealth(Date.now() - started > 5_000 ? "slow" : "ok");
      } catch {
        if (live) setHealth("down");
      }
    };
    check();
    const timer = setInterval(check, intervalMs);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [intervalMs]);
  return health;
}
