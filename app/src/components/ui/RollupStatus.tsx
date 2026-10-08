"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRollupHealth } from "@/lib/useRollupHealth";

/** Says so plainly when the private rollup is slow or not answering. */
export function RollupStatus({ tone = "paper", className = "" }: { tone?: "paper" | "night"; className?: string }) {
  const health = useRollupHealth();
  const show = health === "down" || health === "slow";
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className={`overflow-hidden ${className} ${tone === "night" ? "bg-[#2a1a10] text-paper border-b border-brass/40" : "bg-brass-light/40 text-ink border border-brass"}`}
        >
          <div className="px-4 sm:px-6 py-2.5 flex items-center gap-3 text-[15px] leading-snug">
            <span className={`w-2 h-2 rounded-full shrink-0 ${health === "down" ? "bg-seal animate-pulse" : "bg-brass"}`} />
            {health === "down" ? (
              <span>
                <strong className="font-semibold">The private rollup isn&apos;t answering right now.</strong> Live games pause
                until it&apos;s back. Your chips and buy-ins are safe on Solana.
              </span>
            ) : (
              <span>
                <strong className="font-semibold">The private rollup is slow right now.</strong> Moves may take a few seconds
                to land.
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
