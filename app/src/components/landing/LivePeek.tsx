"use client";

import { verifyTeeRpcIntegrity } from "@magicblock-labs/ephemeral-rollups-sdk";
import { deckPda, handPda, type TableState } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { NET, NETWORK } from "@/lib/config";
import { short } from "@/lib/format";
import { viewerKey } from "@/lib/storage";
import { teeForKeypair } from "@/lib/tee";
import { useClient } from "@/lib/useTable";
import { PlayingCard } from "../cards/PlayingCard";
import { Attacks } from "./Sections";

type Line = { t: number; dir: ">" | "<"; text: string; tone?: "ok" | "deny" | "dim" };

export function LivePeek() {
  const client = useClient();
  const [tables, setTables] = useState<TableState[] | null>(null);
  const [attested, setAttested] = useState<"checking" | "verified" | "local" | "failed">("checking");
  const [lines, setLines] = useState<Line[]>([]);
  const [running, setRunning] = useState(false);
  const [viewer, setViewer] = useState("");

  useEffect(() => {
    let live = true;
    setViewer(short(viewerKey().publicKey));
    (async () => {
      try {
        const conn = await teeForKeypair(viewerKey());
        const list = await client.listTables(conn);
        if (live) setTables(list.filter((t) => t.status === "playing" && t.handNumber > 0));
      } catch {
        if (live) setTables([]);
      }
    })();
    if (NETWORK === "localnet") setAttested("local");
    else
      // Throws unless the endpoint presents a valid Intel TDX quote.
      verifyTeeRpcIntegrity(NET.tee)
        .then(() => live && setAttested("verified"))
        .catch(() => live && setAttested("failed"));
    return () => {
      live = false;
    };
  }, [client]);

  const target = tables?.[0];

  const peek = async () => {
    if (!target) return;
    setRunning(true);
    setLines([]);
    const push = (l: Omit<Line, "t">) => setLines((ls) => [...ls, { ...l, t: Date.now() }]);
    try {
      const conn = await teeForKeypair(viewerKey());
      const seat = target.seats.find((s) => s.status === "active" || s.status === "allIn" || s.status === "folded")!;
      const host = new URL(NET.tee).host;
      push({ dir: ">", text: `POST ${host}  getAccountInfo(table ${short(target.address)})`, tone: "dim" });
      let t0 = performance.now();
      const table = await conn.getAccountInfo(target.address);
      push({
        dir: "<",
        text: table ? `200 · ${table.data.length} bytes · pot, bets and board are public (${Math.round(performance.now() - t0)} ms)` : "null",
        tone: "ok",
      });
      await new Promise((r) => setTimeout(r, 450));
      push({ dir: ">", text: `POST ${host}  getAccountInfo(deck ${short(deckPda(target.tableId))})`, tone: "dim" });
      t0 = performance.now();
      const deck = await conn.getAccountInfo(deckPda(target.tableId)).catch(() => null);
      push({
        dir: "<",
        text: deck ? "200 · DECK LEAKED" : `value: null · the deck has no readers (${Math.round(performance.now() - t0)} ms)`,
        tone: deck ? "ok" : "deny",
      });
      await new Promise((r) => setTimeout(r, 450));
      const hand = handPda(target.tableId, seat.player);
      push({ dir: ">", text: `POST ${host}  getAccountInfo(hand of seat ${seat.index + 1})`, tone: "dim" });
      t0 = performance.now();
      const h = await conn.getAccountInfo(hand).catch(() => null);
      push({
        dir: "<",
        text: h
          ? seat.revealed
            ? "200 · shown at the last showdown — public by the rules"
            : "200 · HAND LEAKED"
          : `value: null · readable only by seat ${seat.index + 1}'s key (${Math.round(performance.now() - t0)} ms)`,
        tone: h && !seat.revealed ? "ok" : "deny",
      });
    } catch (e) {
      push({ dir: "<", text: `error: ${(e as Error).message}`, tone: "deny" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <section id="proof" className="night text-paper border-b-2 border-ink">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28 grid grid-cols-12 gap-y-10 lg:gap-x-10">
        <div className="col-span-12 lg:col-span-5 min-w-0">
          <div className="t-label text-brass-light">Live proof</div>
          <h2 className="t-display text-[clamp(48px,6.4vw,92px)] mt-4">
            Go ahead.
            <br />
            Try to peek.
          </h2>
          <p className="mt-6 text-[19px] text-paper/75 max-w-[40ch] leading-snug">
            This button sends real requests to the private rollup for a live table&apos;s deck and a player&apos;s
            cards. The public table is served. The secrets are not.
          </p>
          <div className="mt-8 flex items-center gap-4 border border-paper/20 p-4">
            <div
              className={`w-3 h-3 rounded-full ${
                attested === "verified" ? "bg-[#4caf7d]" : attested === "failed" ? "bg-seal" : "bg-brass-light"
              }`}
            />
            <div>
              <div className="t-label !text-[11px] text-paper">
                {attested === "verified" && "TEE attestation verified · Intel TDX"}
                {attested === "checking" && "Verifying TEE attestation…"}
                {attested === "local" && "Local TEE emulation (QFS) · no hardware quote"}
                {attested === "failed" && "Attestation check unavailable"}
              </div>
              <div className="text-[14px] text-paper/60 mt-1">{NET.tee}</div>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-7 min-w-0">
          <div data-mono className="frame-light border bg-[#06130d]">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 border-b border-paper/15">
              <span className="t-label text-paper/60">
                {tables === null
                  ? "Looking for live tables…"
                  : target
                    ? `Target · table ${short(target.address)} · hand #${target.handNumber}`
                    : "No live tables right now"}
              </span>
              <span className="t-label text-paper/65">viewer key {viewer || "…"}</span>
            </div>
            <div className="grid sm:grid-cols-[200px_1fr]">
              <div className="p-6 flex flex-col items-center justify-center gap-5 border-b sm:border-b-0 sm:border-r border-paper/15">
                <div className="flex -space-x-5">
                  <PlayingCard card={null} size="lg" backSeed="peek-a" className="-rotate-6" />
                  <PlayingCard card={null} size="lg" backSeed="peek-b" className="rotate-6" />
                </div>
                {target ? (
                  <button onClick={peek} disabled={running} className="btn btn-seal !text-[15px] !py-3">
                    {running ? "Peeking…" : "Try to peek"}
                  </button>
                ) : (
                  <Link href="/lobby?practice=1" className="btn btn-paper !text-[14px] !py-3 text-center">
                    Start a table first
                  </Link>
                )}
              </div>
              <div className="p-5 min-h-[120px] sm:min-h-[260px] font-mono text-[13px] leading-relaxed">
                {lines.length === 0 && (
                  <p className="text-paper/65">
                    {target
                      ? "› press the button to request this table's secrets from the TEE"
                      : "› once a game is running, this console will try to read its deck and hands"}
                  </p>
                )}
                <AnimatePresence>
                  {lines.map((l, i) => (
                    <motion.div
                      key={l.t + i}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className={`flex gap-3 ${
                        l.tone === "deny" ? "text-seal" : l.tone === "ok" ? "text-mint" : "text-paper/65"
                      }`}
                    >
                      <span className="opacity-60">{l.dir}</span>
                      <span className="break-words min-w-0">{l.text}</span>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {lines.some((l) => l.tone === "deny") && !running && (
                  <motion.div initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} className="mt-6 t-display text-[34px] text-seal">
                    Access denied
                  </motion.div>
                )}
              </div>
            </div>
          </div>
          <div className="mt-6">
            <Attacks />
          </div>
        </div>
      </div>
    </section>
  );
}
