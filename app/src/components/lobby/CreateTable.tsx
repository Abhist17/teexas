"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NETWORK, PAID_TABLES } from "@/lib/config";
import { BOT_NAMES, useCreateTable } from "@/lib/useTables";
import { PERSONALITY } from "@/lib/useTableController";
import { Rosette } from "../brand/Rosette";
import { ErrorNote } from "../ui/ErrorNote";
import { useWalletModal } from "../ui/WalletModal";

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="t-label text-ink-faint">{label}</legend>
      <div className="mt-2 flex border border-ink" role="radiogroup">
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            role="radio"
            aria-checked={value === o.v}
            onClick={() => onChange(o.v)}
            className={`flex-1 py-2.5 px-1 font-display font-bold uppercase text-[17px] whitespace-nowrap border-r last:border-r-0 border-ink transition-colors ${
              value === o.v ? "bg-ink text-paper" : "hover:bg-paper-deep"
            }`}
            title={o.hint}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function CreateTable() {
  const { publicKey } = useWallet();
  const { open } = useWalletModal();
  const { create } = useCreateTable();
  const router = useRouter();
  const [game, setGame] = useState<"cash" | "sng">("cash");
  const cashGame = game === "cash";
  const [seats, setSeats] = useState(4);
  // Small stakes by default, so a player's test SOL lasts for many games.
  const [buyIn, setBuyIn] = useState(PAID_TABLES ? 0.01 : 0);
  const [speed, setSpeed] = useState(6);
  const [clock, setClock] = useState(30);
  const [stack, setStack] = useState(1500);
  // Cash tables: 10 to 1,000 big blinds at 10/20.
  const maxStack = cashGame ? 20_000 : 100_000;
  const stackOk = Number.isInteger(stack) && stack >= 200 && stack <= maxStack;
  const [state, setState] = useState<"idle" | "busy">("idle");
  const [error, setError] = useState<unknown>(null);

  const submit = async () => {
    if (!publicKey) return open();
    setState("busy");
    setError(null);
    try {
      const id = await create({
        maxPlayers: seats,
        buyInLamports: Math.round(buyIn * LAMPORTS_PER_SOL),
        blindIncreaseHands: cashGame ? 0 : speed,
        turnTime: clock,
        startingStack: stack,
      });
      router.push(`/table?id=${id}`);
    } catch (e) {
      setError(e);
      setState("idle");
    }
  };

  const pool = buyIn * seats;
  return (
    <div className="paper frame p-6 sm:p-7 relative overflow-hidden">
      <Rosette seed="certificate" variant="ring" className="hidden sm:block absolute -right-28 -top-28 w-72 h-72 text-seal/25 pointer-events-none" />
      <div className="relative">
        <div className="t-label text-ink-faint">Certificate of table</div>
        <h2 className="t-display text-[40px] mt-1">Open a table</h2>
        <div className="mt-6 space-y-5">
          <Segmented
            label="Game"
            value={game}
            onChange={setGame}
            options={[
              { v: "cash", label: "Cash game", hint: "Join and leave any time; chips are paid back in SOL" },
              { v: "sng", label: "Sit & Go", hint: "Tournament: rising blinds, last one standing wins" },
            ]}
          />
          <p className="-mt-2 text-[14px] text-ink-soft leading-snug">
            {cashGame
              ? "Anyone can sit in an empty seat with the chips they choose, and leave whenever they like. Your chips are paid back to your wallet in SOL."
              : "A tournament: everyone starts with the same chips, blinds rise, and the last player standing wins the pool."}
          </p>
          <Segmented label="Seats" value={seats} onChange={setSeats} options={[2, 3, 4, 5, 6].map((n) => ({ v: n, label: String(n) }))} />
          <Segmented
            label={
              !PAID_TABLES
                ? "Buy-in · free rolls only"
                : cashGame
                  ? `Value of your chips (${NETWORK === "mainnet" ? "SOL" : "test SOL"})`
                  : `Buy-in (${NETWORK === "mainnet" ? "SOL" : "test SOL"})`
            }
            value={buyIn}
            onChange={setBuyIn}
            options={
              PAID_TABLES
                ? [
                    { v: 0, label: "Free" },
                    { v: 0.01, label: "0.01" },
                    { v: 0.05, label: "0.05" },
                    { v: 0.1, label: "0.1" },
                  ]
                : [{ v: 0, label: "Free roll" }]
            }
          />
          {!cashGame && (
            <Segmented
              label="Blind structure"
              value={speed}
              onChange={setSpeed}
              options={[
                { v: 4, label: "Turbo", hint: "Blinds double every 4 hands" },
                { v: 6, label: "Standard", hint: "Blinds double every 6 hands" },
                { v: 10, label: "Deep", hint: "Blinds double every 10 hands" },
              ]}
            />
          )}
          <fieldset>
            <legend className="t-label text-ink-faint">
              {cashGame ? "Your buy-in · others pick their own" : "Starting chips · everyone gets the same"}
            </legend>
            <div className="mt-2 flex border border-ink">
              {[1000, 1500, 3000, 5000].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={stack === v}
                  onClick={() => setStack(v)}
                  className={`flex-1 py-2.5 px-1 font-display font-bold uppercase text-[17px] whitespace-nowrap border-r border-ink transition-colors ${
                    stack === v ? "bg-ink text-paper" : "hover:bg-paper-deep"
                  }`}
                >
                  {v.toLocaleString("en-US")}
                </button>
              ))}
              <input
                type="number"
                inputMode="numeric"
                min={200}
                max={maxStack}
                step={100}
                value={stack}
                onChange={(e) => setStack(Math.round(Number(e.target.value)))}
                aria-label="Starting chips (custom)"
                className={`w-[92px] min-w-0 px-2 font-display font-bold text-[17px] text-center bg-paper ${stackOk ? "" : "text-seal"}`}
              />
            </div>
            {!stackOk && <p className="mt-1 t-fine text-seal">Between 200 and {maxStack.toLocaleString("en-US")} chips.</p>}
          </fieldset>
          <Segmented
            label="Shot clock"
            value={clock}
            onChange={setClock}
            options={[
              { v: 15, label: "15 sec" },
              { v: 30, label: "30 sec" },
              { v: 60, label: "60 sec" },
            ]}
          />
        </div>
        {cashGame ? (
          <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 border-t border-ink/30 pt-4 t-label !text-[12px]">
            <dt className="text-ink-faint">Blinds</dt>
            <dd className="text-right">10/20 · fixed</dd>
            <dt className="text-ink-faint">Buy-ins</dt>
            <dd className="text-right">200 to 20,000 chips · each player picks</dd>
            {buyIn > 0 && stackOk && (
              <>
                <dt className="text-ink-faint">Chip value</dt>
                <dd className="text-right">
                  {stack.toLocaleString("en-US")} chips = {buyIn} SOL
                  <span className="block text-ink-faint">1 chip = {(buyIn / stack).toPrecision(2)} SOL</span>
                </dd>
              </>
            )}
            <dt className="text-ink-faint">Leaving</dt>
            <dd className="text-right">Any time between hands · {buyIn > 0 ? "chips paid in SOL" : "free chips"}</dd>
            <dt className="text-ink-faint">Fee</dt>
            <dd className="text-right">None</dd>
          </dl>
        ) : (
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 border-t border-ink/30 pt-4 t-label !text-[12px]">
          <dt className="text-ink-faint">Starting stack</dt>
          <dd className="text-right">{stackOk ? stack.toLocaleString("en-US") : "—"} chips · blinds 10/20</dd>
          {buyIn > 0 && stackOk && (
            <>
              <dt className="text-ink-faint">Chip value</dt>
              <dd className="text-right">
                {stack.toLocaleString("en-US")} chips = {buyIn} SOL
                <span className="block text-ink-faint">1 chip = {(buyIn / stack).toPrecision(2)} SOL</span>
              </dd>
            </>
          )}
          <dt className="text-ink-faint">Prize pool</dt>
          <dd className="text-right">{pool ? `${+pool.toFixed(3)} SOL` : "Bragging rights"}</dd>
          <dt className="text-ink-faint">Paid places</dt>
          <dd className="text-right">{seats >= 4 ? "1st 65% · 2nd 35%" : "Winner takes all"}</dd>
          {pool > 0 && (
            <>
              <dt className="text-ink-faint">Protocol fee</dt>
              <dd className="text-right">2.5% of the pool</dd>
            </>
          )}
        </dl>
        )}
        <button onClick={submit} disabled={state === "busy" || !stackOk} className="btn btn-ink w-full mt-6">
          {state === "busy" ? "Signing…" : !publicKey ? "Connect to open a table" : cashGame ? "Open table & sit down" : "Open table & take seat 1"}
        </button>
        <ErrorNote error={error} onRetry={submit} />
      </div>
    </div>
  );
}

export function PracticeTable({ highlight = false }: { highlight?: boolean }) {
  const { publicKey } = useWallet();
  const { open } = useWalletModal();
  const { create } = useCreateTable();
  const router = useRouter();
  const [bots, setBots] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const start = async () => {
    if (!publicKey) return open();
    setBusy(true);
    setError(null);
    try {
      const id = await create({ maxPlayers: bots + 1, buyInLamports: 0, blindIncreaseHands: 5, turnTime: 30 }, bots);
      router.push(`/table?id=${id}`);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <div className={`bg-ink text-paper p-6 sm:p-7 relative overflow-hidden ${highlight ? "ring-4 ring-seal" : ""}`}>
      <Rosette seed="practice" variant="lace" className="absolute -right-32 -bottom-32 w-80 h-80 text-brass-light/15 pointer-events-none" />
      <div className="relative">
        <div className="t-label text-brass-light">Practice room · free</div>
        <h2 className="t-display text-[40px] mt-1">Play the robots</h2>
        <p className="mt-3 text-[16px] text-paper/75 leading-snug">
          Five house robots, five styles: a maniac who shows his bluffs, a rock, a calling station, a gambler and a
          machine. They run in your browser and read only their own cards. The TEE holds them to the same rules as you.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {BOT_NAMES.map((name, i) => (
            <button
              key={name}
              onClick={() => setBots(i + 1)}
              className={`relative flex items-center gap-2 border px-2.5 py-1.5 transition-colors ${
                i < bots ? "border-brass-light bg-brass-light/15 text-paper" : "border-paper/30 bg-ink text-paper/70 hover:border-paper/60 hover:text-paper"
              }`}
              aria-pressed={i < bots}
            >
              <Rosette seed={`bot-${name}`} variant="medallion" lines={6} className="w-5 h-5 text-brass-light" />
              <span className="flex flex-col items-start leading-none">
                <span className="font-display font-bold uppercase text-[15px] tracking-wide">{name}</span>
                <span className="t-label !text-[12px] opacity-80 mt-1">{PERSONALITY[name]?.style}</span>
              </span>
            </button>
          ))}
        </div>
        <button onClick={start} disabled={busy} className="btn btn-seal w-full mt-6">
          {busy ? "Seating the robots…" : `Deal me in vs. ${bots} robot${bots > 1 ? "s" : ""}`}
        </button>
        <ErrorNote error={error} tone="night" onRetry={start} />
      </div>
    </div>
  );
}
