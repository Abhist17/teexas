"use client";

import { CASH_MAX_BB, CASH_MIN_BB, type TableState } from "@teexas/sdk";
import { motion } from "motion/react";
import { useState } from "react";
import { chips, sol } from "@/lib/format";
import { ErrorNote } from "../ui/ErrorNote";

/**
 * Buy in at a cash table: pick your chips (10 to 1,000 big blinds), see what
 * they cost at the table's chip value, and sit down. One wallet signature;
 * everything after it is signed by the table key.
 */
export function BuyInDialog({
  table,
  seat,
  onConfirm,
  onClose,
}: {
  table: TableState;
  /** The seat the player tapped (255 = any free seat). */
  seat: number;
  onConfirm: (chips: number) => Promise<unknown>;
  onClose: () => void;
}) {
  const bb = table.bigBlind;
  const min = bb * CASH_MIN_BB;
  const max = bb * CASH_MAX_BB;
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n / bb) * bb));
  const [amount, setAmount] = useState(clamp(table.startingStack));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const presets = [...new Set([min, clamp(table.startingStack), clamp(table.startingStack * 2), max])].sort((a, b) => a - b);
  const valid = Number.isInteger(amount) && amount >= min && amount <= max;
  const cost = amount * table.buyIn;

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm(amount);
      onClose();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-40 flex overflow-y-auto bg-felt-night/70 backdrop-blur-[2px] p-3 sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <motion.div
        initial={{ y: 20 }}
        animate={{ y: 0 }}
        role="dialog"
        aria-label="Buy in"
        onClick={(e) => e.stopPropagation()}
        className="relative m-auto w-[min(92vw,420px)] paper frame text-ink p-5 sm:p-7"
      >
        <div className="t-label text-ink-faint">
          Buy in{seat !== 255 ? ` · seat ${seat + 1}` : ""} · blinds {table.smallBlind}/{table.bigBlind}
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={bb}
            value={amount}
            onChange={(e) => setAmount(Math.round(Number(e.target.value)))}
            aria-label="Chips to buy"
            className={`w-full min-w-0 t-display text-[52px] leading-none bg-transparent outline-none border-b-2 ${valid ? "border-ink" : "border-seal text-seal"}`}
          />
          <span className="t-label text-ink-soft shrink-0">chips</span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={bb}
          value={valid ? amount : min}
          onChange={(e) => setAmount(Number(e.target.value))}
          aria-label="Chips to buy"
          className="mt-4 w-full accent-[var(--color-seal)]"
        />
        <div className="mt-3 grid grid-cols-4 border border-ink">
          {presets.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={amount === v}
              onClick={() => setAmount(v)}
              className={`py-2 font-display font-bold text-[15px] border-r last:border-r-0 border-ink ${amount === v ? "bg-ink text-paper" : "hover:bg-paper-deep"}`}
            >
              {v === max ? "Max" : chips(v)}
            </button>
          ))}
        </div>
        {!valid && (
          <p className="mt-2 text-[13px] text-seal">
            Between {chips(min)} and {chips(max)} chips ({CASH_MIN_BB} to {CASH_MAX_BB.toLocaleString("en-US")} big blinds).
          </p>
        )}
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border-t border-ink/30 pt-3 t-label !text-[11px]">
          <dt className="text-ink-faint">You pay</dt>
          <dd className="text-right">{table.buyIn ? (valid ? sol(cost, 5) : "—") : "Nothing · free chips"}</dd>
          {table.buyIn > 0 && (
            <>
              <dt className="text-ink-faint">Chip value</dt>
              <dd className="text-right">1,000 chips = {sol(table.buyIn * 1000, 5)}</dd>
            </>
          )}
          <dt className="text-ink-faint">Leaving</dt>
          <dd className="text-right">Any time between hands</dd>
        </dl>
        <p className="mt-3 text-[14px] text-ink-soft leading-snug">
          You&apos;re dealt in from the next hand. When you leave, whatever chips you have are paid back to your wallet
          {table.buyIn ? " in SOL" : ""}.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button className="btn btn-ink" onClick={submit} disabled={busy || !valid}>
            {busy ? "Signing…" : `Buy in & sit down${table.buyIn && valid ? ` · ${sol(cost, 4)}` : ""}`}
          </button>
          <button className="btn btn-paper !text-[14px]" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
        <ErrorNote error={error} onRetry={submit} />
      </motion.div>
    </motion.div>
  );
}
