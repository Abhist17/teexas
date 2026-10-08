"use client";

import { verifyTeeRpcIntegrity } from "@magicblock-labs/ephemeral-rollups-sdk";
import { deckPda, handPda, vaultPda, type TableState } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { NET, NETWORK, explorerAccount, explorerTx } from "@/lib/config";
import { chips, short, sol } from "@/lib/format";
import { viewerKey } from "@/lib/storage";
import { cachedToken, teeForKeypair } from "@/lib/tee";
import type { LedgerEntry } from "@/lib/useLedger";
import type { Activity } from "@/lib/useTableController";
import { speedLabel } from "../lobby/TableTicket";

type Tab = "ledger" | "proof" | "table";

export function SidePanel({
  table,
  entries,
  activity,
  nameOf,
  mySeat,
  layer,
}: {
  table: TableState;
  entries: LedgerEntry[];
  activity: Activity[];
  nameOf: (seat: number) => string;
  mySeat: number | null;
  layer: "base" | "er";
}) {
  const [tab, setTab] = useState<Tab>("ledger");
  return (
    <div className="h-full flex flex-col bg-paper text-ink border-l-2 border-ink">
      <div className="flex border-b-2 border-ink" role="tablist">
        {(
          [
            ["ledger", "Ledger"],
            ["proof", "Proof"],
            ["table", "Table"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`flex-1 py-3 font-display font-extrabold uppercase text-[18px] tracking-wide border-r last:border-r-0 border-ink transition-colors ${
              tab === k ? "bg-ink text-paper" : "hover:bg-paper-deep"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">
        {tab === "ledger" && <Ledger entries={entries} activity={activity} />}
        {tab === "proof" && <Proof table={table} nameOf={nameOf} mySeat={mySeat} layer={layer} />}
        {tab === "table" && <Info table={table} nameOf={nameOf} />}
      </div>
    </div>
  );
}

function Ledger({ entries, activity }: { entries: LedgerEntry[]; activity: Activity[] }) {
  const end = useRef<HTMLDivElement>(null);
  const feed: (LedgerEntry | Activity)[] = [...entries, ...activity].sort((a, b) => a.at - b.at);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [feed.length]);

  return (
    <div className="p-4 space-y-1.5 font-serif text-[15px]">
      {feed.length === 0 && <p className="italic text-ink-faint">The ledger fills in as the hand is played.</p>}
      <AnimatePresence initial={false}>
        {feed.map((item) =>
          "hand" in item ? (
            <motion.div key={`e${item.id}`} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }}>
              <LedgerRow e={item} />
            </motion.div>
          ) : (
            <motion.div key={`a${item.id}`} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }}>
              <ActivityRow a={item} />
            </motion.div>
          ),
        )}
      </AnimatePresence>
      <div ref={end} />
    </div>
  );
}

function LedgerRow({ e }: { e: LedgerEntry }) {
  if (e.kind === "system")
    return <div className="t-label !text-[10px] text-ink-faint pt-3 pb-1 border-b border-ink/15">{e.text}</div>;
  if (e.kind === "street") return <div className="font-display font-extrabold uppercase text-[16px] text-note pt-1">{e.text}</div>;
  if (e.kind === "result")
    return <div className="bg-ink text-paper px-2 py-1 font-semibold">{e.text}</div>;
  return <div className="pl-3 border-l-2 border-ink/20">{e.text}</div>;
}

function ActivityRow({ a }: { a: Activity }) {
  return (
    <div className={`flex items-start gap-2 t-label !text-[10px] ${a.kind === "error" ? "text-seal" : "text-ink-faint"}`}>
      <span>{a.kind === "error" ? "!" : "⛓"}</span>
      <span className="flex-1 normal-case tracking-normal font-mono">{a.text}</span>
      {a.sig && (
        <a className="underline hover:text-seal shrink-0" href={explorerTx(a.sig, a.layer, cachedToken(viewerKey().publicKey.toBase58()))} target="_blank" rel="noreferrer">
          {a.layer === "er" ? "rollup" : "solana"} tx
        </a>
      )}
    </div>
  );
}

type PeekState = Record<string, "idle" | "loading" | "denied" | "public" | "leaked" | "error">;

function Proof({ table, nameOf, mySeat, layer }: { table: TableState; nameOf: (s: number) => string; mySeat: number | null; layer: "base" | "er" }) {
  const [attested, setAttested] = useState<"checking" | "verified" | "local" | "failed">("checking");
  const [peek, setPeek] = useState<PeekState>({});

  useEffect(() => {
    if (NETWORK === "localnet") return setAttested("local");
    verifyTeeRpcIntegrity(NET.tee)
      .then(() => setAttested("verified"))
      .catch(() => setAttested("failed"));
  }, []);

  const tryPeek = async (key: string, address: import("@solana/web3.js").PublicKey, publicByRule = false) => {
    setPeek((p) => ({ ...p, [key]: "loading" }));
    try {
      const conn = await teeForKeypair(viewerKey());
      const info = await conn.getAccountInfo(address);
      setPeek((p) => ({ ...p, [key]: info ? (publicByRule ? "public" : "leaked") : "denied" }));
    } catch {
      setPeek((p) => ({ ...p, [key]: "error" }));
    }
  };

  const others = table.seats.filter((s) => s.status !== "empty" && s.index !== mySeat);

  return (
    <div className="p-5 space-y-6">
      <section>
        <h3 className="t-label text-ink-faint">The dealer</h3>
        <div className="mt-2 flex items-center gap-3 border border-ink p-3">
          <span className={`w-2.5 h-2.5 rounded-full ${attested === "verified" ? "bg-[#3f9e6c]" : attested === "failed" ? "bg-seal" : "bg-brass"}`} />
          <div className="text-[14px] leading-tight">
            <div className="font-semibold">
              {attested === "verified" && "Intel TDX attestation verified"}
              {attested === "checking" && "Verifying TEE attestation…"}
              {attested === "local" && "Local TEE emulation (QFS)"}
              {attested === "failed" && "Attestation check unavailable"}
            </div>
            <div className="t-num text-[11px] text-ink-faint mt-0.5">{NET.tee.replace(/^https?:\/\//, "")}</div>
          </div>
        </div>
        <p className="mt-2 text-[14px] text-ink-soft leading-snug">
          Game state is {layer === "er" ? "delegated to" : "waiting to be delegated to"} a MagicBlock Private Ephemeral Rollup. The program deals
          inside the enclave; access to every account is enforced at the enclave&apos;s gate.
        </p>
      </section>

      <section>
        <h3 className="t-label text-ink-faint">The shuffle · hand #{table.handNumber}</h3>
        <div className="mt-2 border border-ink p-3 font-mono text-[12px] leading-relaxed bg-paper-deep/50">
          seed = SHA-256(
          <br />
          &nbsp;&nbsp;VRF output,
          <br />
          &nbsp;&nbsp;entropy pool <span className="text-seal">(stirred {table.entropyStirs}× this hand)</span>,
          <br />
          &nbsp;&nbsp;hand #{table.handNumber})
        </div>
        <p className="mt-2 text-[14px] text-ink-soft leading-snug">
          The VRF oracle can&apos;t know the pool; players can&apos;t know the VRF output. Every action you take adds 32 fresh random bytes to the pool.
        </p>
      </section>

      <section>
        <h3 className="t-label text-ink-faint">Who can see what — test it</h3>
        <table className="mt-2 w-full text-[14px] border-collapse">
          <tbody>
            <VisRow label="Table, bets & board" who="Everyone" />
            {mySeat !== null && <VisRow label="Your hole cards" who="You + your session key" />}
            <VisRow
              label="The deck"
              who="Nobody"
              state={peek.deck}
              onTest={layer === "er" ? () => tryPeek("deck", deckPda(table.tableId)) : undefined}
            />
            {others.map((s) => (
              <VisRow
                key={s.index}
                label={`${nameOf(s.index)}'s cards`}
                who={s.revealed ? (s.shown ? "Everyone (they chose to show)" : "Everyone (shown at showdown)") : "Only them"}
                state={peek[`h${s.index}`]}
                onTest={layer === "er" ? () => tryPeek(`h${s.index}`, handPda(table.tableId, s.player), s.revealed) : undefined}
              />
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h3 className="t-label text-ink-faint">Accounts</h3>
        <ul className="mt-2 space-y-1.5 text-[13px]">
          {[
            ["Table", table.address],
            ["Deck (private)", deckPda(table.tableId)],
            ["Prize vault", vaultPda(table.tableId)],
          ].map(([label, addr]) => (
            <li key={label as string} className="flex justify-between gap-3">
              <span className="text-ink-soft">{label as string}</span>
              <a className="t-num underline decoration-ink/30 hover:text-seal" href={explorerAccount(addr.toString())} target="_blank" rel="noreferrer">
                {short(addr.toString(), 6)}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function VisRow({ label, who, state, onTest }: { label: string; who: string; state?: PeekState[string]; onTest?: () => void }) {
  return (
    <tr className="border-t border-ink/15 align-top">
      <td className="py-2 pr-2">
        <div className="font-semibold leading-tight">{label}</div>
        <div className="text-[12px] text-ink-faint">{who}</div>
      </td>
      <td className="py-2 text-right whitespace-nowrap">
        {onTest &&
          (state === "denied" ? (
            <span className="t-label !text-[10px] text-seal">Denied ✕</span>
          ) : state === "public" ? (
            <span className="t-label !text-[10px] text-note">Public ✓</span>
          ) : state === "leaked" ? (
            <span className="t-label !text-[10px] text-seal">Leaked!</span>
          ) : state === "loading" ? (
            <span className="t-label !text-[10px] text-ink-faint">asking TEE…</span>
          ) : (
            <button onClick={onTest} className="t-label !text-[10px] border border-ink px-2 py-1 hover:bg-ink hover:text-paper">
              Try to peek
            </button>
          ))}
      </td>
    </tr>
  );
}

function Info({ table, nameOf }: { table: TableState; nameOf: (s: number) => string }) {
  const pool = table.buyIn * table.seated;
  const prize = pool - (pool * table.rakeBps) / 10_000;
  const splits = table.seated >= 4 ? [0.65, 0.35] : [1];
  const level = table.blindIncreaseHands ? Math.floor(Math.max(0, table.handNumber - 1) / table.blindIncreaseHands) + 1 : 1;
  const nextIn = table.blindIncreaseHands ? table.blindIncreaseHands - ((Math.max(1, table.handNumber) - 1) % table.blindIncreaseHands) : null;
  const [copied, setCopied] = useState(false);
  const standings = table.seats
    .filter((s) => s.status !== "empty")
    .sort((a, b) => (a.place && b.place ? a.place - b.place : a.place ? 1 : b.place ? -1 : b.stack - a.stack));

  return (
    <div className="p-5 space-y-6">
      <section className="grid grid-cols-2 gap-3">
        <Stat k="Buy-in" v={table.buyIn ? sol(table.buyIn) : "Free"} />
        <Stat k="Prize pool" v={pool ? sol(prize) : "—"} />
        <Stat k={`Level ${level}`} v={`${table.smallBlind}/${table.bigBlind}`} />
        <Stat k="Blinds up in" v={nextIn ? `${nextIn} hand${nextIn > 1 ? "s" : ""}` : "Never"} />
      </section>
      <p className="t-label !text-[10px] text-ink-faint -mt-3">{speedLabel(table.blindIncreaseHands)} · {table.turnTime}s shot clock</p>
      <section>
        <h3 className="t-label text-ink-faint">Payouts</h3>
        <ul className="mt-2 space-y-1">
          {splits.map((s, i) => (
            <li key={i} className="flex justify-between border-b border-ink/15 py-1.5">
              <span className="font-display font-bold uppercase">{i === 0 ? "1st" : "2nd"}</span>
              <span className="t-num">{pool ? sol(prize * s) : `${Math.round(s * 100)}%`}</span>
            </li>
          ))}
        </ul>
        {table.rakeBps > 0 && <p className="mt-2 text-[12px] text-ink-faint">Includes a {table.rakeBps / 100}% protocol fee.</p>}
      </section>
      <section>
        <h3 className="t-label text-ink-faint">Standings</h3>
        <ol className="mt-2 space-y-1">
          {standings.map((s) => (
            <li key={s.index} className="flex justify-between py-1 border-b border-ink/10">
              <span>
                {s.place ? <span className="t-serial !text-[11px] mr-2">#{s.place}</span> : null}
                {nameOf(s.index)}
              </span>
              <span className="t-num">{s.status === "busted" ? "out" : chips(s.stack)}</span>
            </li>
          ))}
        </ol>
      </section>
      <button
        className="btn btn-paper w-full !text-[14px]"
        onClick={() => {
          navigator.clipboard.writeText(window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }}
      >
        {copied ? "Link copied" : "Copy invite link"}
      </button>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="border border-ink p-3">
      <div className="t-label !text-[10px] text-ink-faint">{k}</div>
      <div className="font-display font-extrabold uppercase text-[22px] leading-none mt-1">{v}</div>
    </div>
  );
}
