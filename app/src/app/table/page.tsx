"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { freerollStartsAt, isBetting, isCash, isFreeroll, type TableState } from "@teexas/sdk";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Rosette } from "@/components/brand/Rosette";
import { Seal } from "@/components/brand/Seal";
import { ActionBar } from "@/components/table/ActionBar";
import { BuyInDialog } from "@/components/table/BuyIn";
import { EmoteTray } from "@/components/table/EmoteTray";
import { HowToPlay } from "@/components/table/HowToPlay";
import { InviteButton } from "@/components/table/InviteButton";
import { TrophyButton } from "@/components/table/TrophyButton";
import { SidePanel } from "@/components/table/SidePanel";
import { TableScene } from "@/components/table/TableScene";
import { Nav } from "@/components/ui/Nav";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { RollupStatus } from "@/components/ui/RollupStatus";
import { useWalletModal } from "@/components/ui/WalletModal";
import { FREEROLL_TIME, PAID_TABLES } from "@/lib/config";
import { countdown, freerollWhen } from "@/lib/useFreerolls";
import { FELT_SWATCH, useFelt } from "@/lib/felt";
import { alias, chips, ordinal, sol } from "@/lib/format";
import { BOT_NAMES, useCreateTable } from "@/lib/useTables";
import { buzz, isMuted, setMuted, sfx } from "@/lib/sounds";
import { getSessionKey, loadBots } from "@/lib/storage";
import { shareQuery, tweetUrl, type ShareResult } from "@/lib/share";
import { useLedger } from "@/lib/useLedger";
import { useNames } from "@/lib/useNames";
import { useTable } from "@/lib/useTable";
import { PERSONALITY, useTableController, type Activity, type Bot, type CashedOut, type CashStep } from "@/lib/useTableController";
import { Stop } from "@/components/brand/Stop";

function TableInner() {
  const id = useSearchParams().get("id");
  const { publicKey } = useWallet();
  const { open: openWallet } = useWalletModal();
  const [sessionNonce, setSessionNonce] = useState(0);
  const session = useMemo(
    () => (id && publicKey ? getSessionKey(id, publicKey) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, publicKey?.toBase58(), sessionNonce],
  );
  const [bots, setBots] = useState<Bot[]>([]);
  useEffect(() => setBots(id ? loadBots(id) : []), [id]);

  // Seated from another browser: optionally let the wallet stand in for the session key.
  const { signMessage } = useWallet();
  const [walletMode, setWalletMode] = useState(false);
  const walletSigner = useMemo(
    () => (walletMode && publicKey && signMessage ? { publicKey, signMessage } : null),
    [walletMode, publicKey, signMessage],
  );
  const view = useTable(id, { wallet: publicKey, session, walletSigner });
  const [activity, setActivity] = useState<Activity[]>([]);
  const onActivity = useCallback((a: Activity) => setActivity((xs) => [...xs, a].slice(-80)), []);
  const ctl = useTableController(id, view, { session, bots, onActivity, walletSigner });
  const t = view.table;

  const mySeat = useMemo(() => {
    if (!t || !publicKey) return null;
    const s = t.seats.find((x) => x.status !== "empty" && x.player.equals(publicKey));
    return s ? s.index : null;
  }, [t, publicKey]);

  const botAt = useCallback(
    (seat: number) => (t ? bots.find((b) => b.keypair.publicKey.equals(t.seats[seat].player)) : undefined),
    [t, bots],
  );
  // Chosen names of the humans at the table (robots keep their own).
  const names = useNames(
    t ? t.seats.filter((s) => s.status !== "empty" && !s.player.equals(s.sessionKey)).map((s) => s.player.toBase58()) : [],
  );
  const nameOf = useCallback(
    (seat: number) => {
      if (!t) return "";
      if (seat === mySeat) return "You";
      const local = botAt(seat)?.name;
      if (local) return local;
      // Robots act with their own wallet; practice tables seat them right after the creator.
      const s = t.seats[seat];
      if (s.player.equals(s.sessionKey)) return BOT_NAMES[(seat - 1 + BOT_NAMES.length) % BOT_NAMES.length];
      return names[s.player.toBase58()] ?? alias(s.player);
    },
    [t, mySeat, botAt, names],
  );
  const isBotSeat = useCallback(
    (seat: number) => !!t && (!!botAt(seat) || t.seats[seat].player.equals(t.seats[seat].sessionKey)),
    [t, botAt],
  );

  const throwTargets = useMemo(
    () => (t ? t.seats.filter((s) => s.status !== "empty" && s.index !== mySeat).map((s) => ({ seat: s.index, name: nameOf(s.index) })) : []),
    [t, mySeat, nameOf],
  );
  // Your own chosen name (for the share card), even while spectating.
  const myOwnName = useNames(publicKey ? [publicKey.toBase58()] : []);

  const styleOf = useCallback(
    (seat: number) => (isBotSeat(seat) ? PERSONALITY[nameOf(seat)]?.style : undefined),
    [isBotSeat, nameOf],
  );

  const [muted, setMutedState] = useState(false);
  const [felt, nextFelt] = useFelt();
  useEffect(() => setMutedState(isMuted()), []);
  const entries = useLedger(t, nameOf, !muted);

  // Audio cues for the player's own turn and wins.
  const lastTurn = useRef<string>("");
  useEffect(() => {
    if (!t || mySeat === null || muted) return;
    const key = `${t.handNumber}-${t.phase}-${t.turn}`;
    if (t.turn === mySeat && isBetting(t.phase) && lastTurn.current !== key) {
      sfx.turn();
      buzz([40, 60, 40]);
    }
    lastTurn.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.turn, t?.phase, t?.handNumber]);
  useEffect(() => {
    if (t && mySeat !== null && t.phase === "handOver" && t.seats[mySeat].lastWon > 0 && !muted) sfx.win();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.phase === "handOver" && t?.handNumber]);

  // A card flip whenever someone chooses to show.
  const shownSeen = useRef<string>("");
  useEffect(() => {
    if (!t) return;
    const key = `${t.handNumber}:${t.seats.filter((s) => s.shown).map((s) => s.index).join(",")}`;
    if (key !== shownSeen.current && t.seats.some((s) => s.shown) && shownSeen.current.startsWith(`${t.handNumber}:`) && !muted) sfx.flip();
    shownSeen.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.seq]);

  // Tournament end for this player: fanfare for 1st, a sting on busting.
  const endSound = useRef(false);
  useEffect(() => {
    if (!t || mySeat === null || endSound.current || muted) return;
    const me = t.seats[mySeat];
    if (me.status === "busted") {
      endSound.current = true;
      sfx.bust();
      buzz(200);
    } else if (me.place === 1 && (t.status === "finished" || t.status === "settled")) {
      endSound.current = true;
      sfx.fanfare();
      buzz([60, 40, 60, 40, 120]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t?.seq, t?.status, mySeat]);

  // Show your own cards once the hand is over (by button, key or pre-armed toggle).
  const [autoShow, setAutoShow] = useState(false);
  // The hand number we asked to show, so the button stays gone until the table catches up.
  const [showing, setShowing] = useState<number | null>(null);
  useEffect(() => setAutoShow(false), [t?.handNumber]);
  const canShow =
    !!t &&
    mySeat !== null &&
    t.phase === "handOver" &&
    !!view.myHand &&
    !t.seats[mySeat].revealed &&
    showing !== t.handNumber;
  const show = useCallback(() => {
    const hand = t?.handNumber ?? null;
    setShowing(hand);
    ctl.show().catch(() => setShowing(null));
  }, [ctl, t?.handNumber]);
  useEffect(() => {
    if (canShow && autoShow) {
      setAutoShow(false);
      show();
    }
  }, [canShow, autoShow, show]);

  useEffect(() => {
    if (!t) return;
    const yours = mySeat !== null && t.turn === mySeat && isBetting(t.phase);
    document.title = yours ? "● Your move · Teexas" : "Table · Teexas";
  }, [t, mySeat]);

  // Same table settings (and the same robots) at a fresh table.
  const { create } = useCreateTable();
  const router = useRouter();
  const rematch = useCallback(async () => {
    if (!t) return;
    const robots = t.seats.filter((s, i) => s.status !== "empty" && isBotSeat(i)).length;
    const next = await create(
      // Blinds have risen by the end of a game; a rematch starts from the app's opening blinds.
      { maxPlayers: t.maxPlayers, buyInLamports: t.buyIn, blindIncreaseHands: t.blindIncreaseHands, turnTime: t.turnTime, startingStack: t.startingStack },
      robots,
    );
    router.push(`/table?id=${next}`);
  }, [t, isBotSeat, create, router]);

  const [panel, setPanel] = useState(false);
  // Out of chips: offer to leave; "Keep watching" hides the card for this table.
  const [watching, setWatching] = useState(false);
  const [help, setHelp] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // Cash tables: the seat being bought (255 = any free seat), and a rebuy waiting on the cash-out.
  const [buyFor, setBuyFor] = useState<number | null>(null);
  const [rebuy, setRebuy] = useState<number | null>(null);
  useEffect(() => {
    if (rebuy !== null && ctl.cashedOut) {
      setBuyFor(rebuy);
      setRebuy(null);
      ctl.clearCashedOut();
    }
  }, [rebuy, ctl]);
  const buyIn = async (chipCount: number) => {
    await ctl.buyIn(chipCount, buyFor ?? 255);
    setSessionNonce((n) => n + 1);
    setWatching(false);
  };
  const leaveCash = () => ctl.leaveCash().catch((e) => setError(e));

  const join = async () => {
    if (!publicKey) return openWallet();
    setError(null);
    try {
      await ctl.join();
      setSessionNonce((n) => n + 1);
      view.refresh();
    } catch (e) {
      setError(e);
    }
  };

  if (!id) return <Missing text="No table id in the link." />;
  if (view.layer === "missing") return <Missing text="This table doesn't exist on this cluster." />;
  if (!t) return <Loading />;

  const cash = isCash(t);
  const canSit = cash
    ? t.status === "playing" && mySeat === null && ctl.cashStep === "idle" && t.seated < t.maxPlayers
    : t.status === "lobby" && mySeat === null && t.seated < t.maxPlayers;
  const onSit = (seat: number) => {
    if (!publicKey) return openWallet();
    if (cash) setBuyFor(seat);
    else join();
  };
  const turnName = t.turn !== 255 && t.turn !== mySeat ? nameOf(t.turn) : null;

  return (
    <div className="h-dvh overflow-hidden night text-paper flex flex-col">
      <Nav tone="night" />
      <header className="shrink-0 border-y border-paper/15 bg-felt-night/60">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-6 py-1.5 sm:py-2.5 flex sm:flex-wrap items-center gap-x-3 sm:gap-x-6 gap-y-1.5 whitespace-nowrap">
          <span className="t-label !text-[11px] text-brass-light">
            {cash ? "Cash game" : isFreeroll(t.tableId) ? "Daily free-roll" : <>Sit &amp; Go</>}
            <span className="hidden sm:inline"> · {t.maxPlayers} seats</span>
          </span>
          <span className="t-label !text-[11px] text-paper/70">
            <span className="hidden sm:inline">Blinds </span>
            {t.smallBlind}/{t.bigBlind}
          </span>
          {t.handNumber > 0 && <span className="hidden sm:inline t-label !text-[11px] text-paper/70">Hand #{t.handNumber}</span>}
          <span className="hidden sm:inline t-label !text-[11px] text-paper/70">
            {cash ? (t.buyIn ? `1K chips = ${sol(t.buyIn * 1000, 5)}` : "Free chips") : t.buyIn ? `Buy-in ${sol(t.buyIn)}` : "Free roll"}
          </span>
          <span className="ml-auto flex items-center gap-2 t-label !text-[10px]">
            <span className={`w-1.5 h-1.5 rounded-full ${view.layer === "er" ? "bg-[#4caf7d]" : "bg-brass-light"}`} />
            <span className="hidden sm:inline text-paper/70">{view.layer === "er" ? "Private rollup · TEE" : "Solana base layer"}</span>

          </span>
          {cash && t.seated < t.maxPlayers && (
            <InviteButton className="hidden sm:inline t-label !text-[10px] text-brass-light hover:text-paper border border-brass-light/60 px-2 py-1" label="Invite" seatsLeft={t.maxPlayers - t.seated} />
          )}
          <button
            onClick={() => setHelp(true)}
            className="t-label !text-[10px] text-paper/80 hover:text-paper border border-paper/40 px-2 py-1"
            aria-label="How to play"
          >
            <span className="hidden sm:inline">How to play</span>
            <span className="sm:hidden">?</span>
          </button>
          <button
            onClick={nextFelt}
            className="t-label !text-[10px] text-paper/80 hover:text-paper border border-paper/40 px-2 py-1 flex items-center gap-1.5"
            aria-label={`Table colour: ${felt}. Tap for the next one.`}
            title="Table colour"
          >
            <span className="w-3 h-3 rounded-full border border-paper/60" style={{ background: FELT_SWATCH[felt] }} />
            <span className="hidden sm:inline">Felt</span>
          </button>
          <button
            onClick={() => {
              setMuted(!muted);
              setMutedState(!muted);
            }}
            className="t-label !text-[10px] text-paper/60 hover:text-paper border border-paper/25 px-2 py-1"
            aria-pressed={!muted}
          >
            <span className="hidden sm:inline">Sound {muted ? "off" : "on"}</span>
            <span className="sm:hidden">{muted ? "🔇" : "🔊"}</span>
          </button>
          {/* Phones: reactions live up here, clear of the seats. */}
          {t.status === "playing" && mySeat !== null && view.layer === "er" && (session || walletMode) && (
            <div className="sm:hidden">
              <EmoteTray onEmote={ctl.emote} targets={throwTargets} inHeader keys={false} />
            </div>
          )}
          <button onClick={() => setPanel(true)} className="lg:hidden t-label !text-[10px] border border-paper/40 px-2 py-1">
            <span className="hidden sm:inline">Ledger &amp; proof</span>
            <span className="sm:hidden">Ledger</span>
          </button>
        </div>
      </header>

      <RollupStatus tone="night" />
      <div className="flex-1 grid lg:grid-cols-[1fr_380px] min-h-0">
        <main className="relative flex flex-col min-h-0">
          {/* Sized as a container so the table can scale to whatever space is left. */}
          <div className="flex-1 min-h-0 flex items-center justify-center px-1 sm:px-10 pt-1 pb-5 sm:pt-14 sm:pb-16 [container-type:size]">
            <TableScene
              table={t}
              mySeat={mySeat}
              myHand={view.myHand}
              revealed={view.revealed}
              nameOf={nameOf}
              isBot={isBotSeat}
              styleOf={styleOf}
              chainNow={ctl.chainNow}
              onSit={onSit}
              canSit={canSit}
            />
          </div>
          {t.status === "playing" && mySeat !== null && !session && !walletMode && (
            <div className="shrink-0 relative z-30 bg-felt-night border-t-2 border-brass-light px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px] text-paper/85 max-w-[60ch]">
                You took this seat in another browser, which holds your table key. Continue there, or play here with your
                wallet approving each move.
              </p>
              <button className="btn btn-paper !text-[14px] !py-2.5" onClick={() => setWalletMode(true)}>
                Play here with my wallet
              </button>
            </div>
          )}
          {t.status === "playing" && mySeat !== null && view.layer === "er" && (session || walletMode) && (
            <div className="shrink-0 relative z-20">
              <ActionBar
                table={t}
                mySeat={mySeat}
                busy={ctl.busy === "act"}
                onAct={(a) => ctl.act(a).catch(() => {})}
                onSitIn={() => ctl.sitIn().catch(() => {})}
                waitingFor={turnName}
                canShow={canShow}
                onShow={show}
                autoShow={autoShow}
                onAutoShow={setAutoShow}
                chainNow={ctl.chainNow}
                onLeave={cash ? leaveCash : undefined}
                leaving={ctl.leaveAfterHand}
                onCancelLeave={ctl.cancelLeave}
              />
              <div className="hidden sm:block absolute right-0 bottom-full">
                <EmoteTray onEmote={ctl.emote} targets={throwTargets} />
              </div>
            </div>
          )}
          {cash && t.status === "playing" && mySeat === null && (
            <CashBar
              step={ctl.cashStep}
              seatsLeft={t.maxPlayers - t.seated}
              connected={!!publicKey}
              onSit={() => (publicKey ? setBuyFor(255) : openWallet())}
              onCancel={leaveCash}
            />
          )}
          {!cash && t.status === "playing" && mySeat === null && (
            <div className="shrink-0 relative z-20 border-t-2 border-paper/15 bg-felt-night/90 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 min-h-[64px]">
              <p className="text-[15px] text-paper/80 leading-snug max-w-[62ch]">
                <span className="t-label !text-[11px] text-brass-light mr-2">Watching</span>
                Every hand is hidden from you too. Open <strong className="font-semibold text-paper">Proof</strong> and try to peek.
              </p>
              <div className="flex gap-2">
                <button onClick={() => setPanel(true)} className="lg:hidden btn btn-ghost text-paper !border-paper/50 !text-[13px] !py-2 !px-3">
                  Proof
                </button>
                <Link href="/lobby" className="btn btn-paper !text-[13px] !py-2 !px-3">
                  Find a seat
                </Link>
              </div>
            </div>
          )}
          <AnimatePresence>
            {cash && t.status === "playing" && mySeat !== null && t.seats[mySeat].status === "busted" && !watching && rebuy === null && (
              <CashBusted
                onRebuy={() => {
                  setRebuy(mySeat);
                  leaveCash();
                }}
                onLeave={leaveCash}
                onWatch={() => setWatching(true)}
              />
            )}
            {cash && mySeat === null && ctl.cashedOut && rebuy === null && buyFor === null && (
              <CashedOutCard
                out={ctl.cashedOut}
                canSit={t.seated < t.maxPlayers}
                onSit={() => {
                  ctl.clearCashedOut();
                  setBuyFor(255);
                }}
                onClose={ctl.clearCashedOut}
              />
            )}
            {buyFor !== null && cash && (
              <BuyInDialog key="buyin" table={t} seat={buyFor} onConfirm={buyIn} onClose={() => setBuyFor(null)} />
            )}
            {!cash && t.status === "playing" && mySeat !== null && t.seats[mySeat].status === "busted" && !watching && (
              <Busted place={t.seats[mySeat].place} players={t.seated} practice={t.seats.some((s, i) => s.status !== "empty" && isBotSeat(i))} onWatch={() => setWatching(true)} onRematch={publicKey ? rematch : undefined} />
            )}
            {t.status === "lobby" && (
              <Boarding
                t={t}
                mySeat={mySeat}
                // Once the creator leaves, any seated player may start early.
                isCreator={!!publicKey && (t.creator.equals(publicKey) || !t.seats.some((s) => s.status !== "empty" && s.player.equals(t.creator)))}
                busy={ctl.busy}
                onJoin={join}
                onLeave={() => ctl.leave().catch((e) => setError(e))}
                onStart={() => ctl.startNow().catch((e) => setError(e))}
                error={error}
                connected={!!publicKey}
              />
            )}
            {(t.status === "finished" || t.status === "settled") && (
              <Results
                t={t}
                nameOf={nameOf}
                layer={view.layer}
                mySeat={mySeat}
                myName={publicKey ? (names[publicKey.toBase58()] ?? myOwnName[publicKey.toBase58()] ?? alias(publicKey)) : ""}
                practice={t.seats.some((s, i) => s.status !== "empty" && isBotSeat(i))}
                onSettle={publicKey ? ctl.settleWithWallet : undefined}
                onRematch={publicKey && (mySeat !== null || bots.length > 0) ? rematch : undefined}
              />
            )}
          </AnimatePresence>
        </main>
        <aside className="hidden lg:block min-h-0 overflow-hidden">
          <SidePanel table={t} entries={entries} activity={activity} nameOf={nameOf} mySeat={mySeat} layer={view.layer === "er" ? "er" : "base"} />
        </aside>
      </div>

      <HowToPlay open={help} onClose={() => setHelp(false)} cash={cash} />
      <AnimatePresence>
        {panel && (
          <motion.div className="lg:hidden fixed inset-0 z-50 bg-ink/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPanel(false)}>
            <motion.div
              className="absolute bottom-0 left-0 right-0 h-[78dvh]"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
            >
              <SidePanel table={t} entries={entries} activity={activity} nameOf={nameOf} mySeat={mySeat} layer={view.layer === "er" ? "er" : "base"} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Boarding({
  t,
  mySeat,
  isCreator,
  busy,
  onJoin,
  onLeave,
  onStart,
  error,
  connected,
}: {
  t: TableState;
  mySeat: number | null;
  isCreator: boolean;
  busy: string | null;
  onJoin: () => void;
  onLeave: () => void;
  onStart: () => void;
  error: unknown;
  connected: boolean;
}) {
  const full = t.seated === t.maxPlayers;
  // The daily free-roll starts at a fixed time with whoever is seated.
  const fr = isFreeroll(t.tableId) ? freerollStartsAt(t.tableId, FREEROLL_TIME) : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (fr === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [fr]);
  const frOpen = fr !== null && now < fr;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-[min(92vw,420px)] paper text-ink frame p-6 text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)]"
    >
      <div className="t-label text-ink-faint">{fr !== null ? "Daily free-roll · boarding" : "Boarding"}</div>
      <div className="t-display text-[54px] mt-1">
        {t.seated}/{t.maxPlayers} seated
      </div>
      <p className="mt-2 text-[16px] text-ink-soft leading-snug">
        {full
          ? "Table full — delegating to the private rollup…"
          : fr !== null
            ? frOpen
              ? `Starts ${freerollWhen(fr, now).day.toLowerCase()} at ${freerollWhen(fr, now).time} (in ${countdown(fr - now)}) with everyone seated. Free to enter; 2+ players needed.`
              : t.seated >= 2
                ? "Starting now with everyone seated…"
                : "Starts as soon as a second player sits down."
            : "The game moves into the TEE and deals automatically as soon as every seat is taken."}
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        {mySeat === null && t.buyIn > 0 && !PAID_TABLES ? (
          <p className="text-[14px] text-ink-soft">Paid tables are disabled on this site. Play a free roll instead.</p>
        ) : mySeat === null ? (
          <button className="btn btn-ink" onClick={onJoin} disabled={busy === "join" || full}>
            {busy === "join" ? "Signing…" : !connected ? "Connect to take a seat" : `Take a seat${t.buyIn ? ` · ${sol(t.buyIn)}` : ""}`}
          </button>
        ) : (
          <>
            {isCreator && t.seated >= 2 && !full && fr === null && (
              <button className="btn btn-seal" onClick={onStart} disabled={!!busy}>
                {busy === "start" ? "Delegating…" : `Start now with ${t.seated} players`}
              </button>
            )}
            <button className="btn btn-paper !text-[14px]" onClick={onLeave} disabled={!!busy}>
              {busy === "leave" ? "Refunding…" : "Leave & refund buy-in"}
            </button>
          </>
        )}
        <InviteButton className="btn btn-paper !text-[14px]" seatsLeft={t.maxPlayers - t.seated} />
      </div>
      <ErrorNote error={error} onRetry={onJoin} />
    </motion.div>
  );
}

function Results({
  t,
  nameOf,
  layer,
  mySeat,
  myName,
  practice,
  onSettle,
  onRematch,
}: {
  t: TableState;
  nameOf: (s: number) => string;
  layer: string;
  mySeat: number | null;
  myName: string;
  practice: boolean;
  onSettle?: () => Promise<unknown>;
  /** Open a new table with the same settings (and robots) and go there. */
  onRematch?: () => Promise<unknown>;
}) {
  const [settling, setSettling] = useState(false);
  const [rematching, setRematching] = useState(false);
  const [rematchError, setRematchError] = useState<unknown>(null);
  // Anyone may settle; offer it if the table has been waiting on Solana for a while.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (layer !== "base" || t.status !== "finished") return;
    const timer = setTimeout(() => setStuck(true), 8000);
    return () => clearTimeout(timer);
  }, [layer, t.status]);
  const pool = t.buyIn * t.seated;
  const prize = pool - (pool * t.rakeBps) / 10_000;
  const splits = t.seated >= 4 ? [0.65, 0.35] : [1];
  const ranked = t.seats.filter((s) => s.status !== "empty" && s.place > 0).sort((a, b) => a.place - b.place);
  const settled = t.status === "settled";
  // Five or six finishers: tighter rows so the card fits a laptop screen.
  const dense = ranked.length >= 5;
  const iWon = mySeat !== null && t.seats[mySeat].place === 1;
  const myPlace = mySeat !== null ? t.seats[mySeat].place : 0;
  const share: ShareResult | null =
    myPlace > 0
      ? {
          place: myPlace,
          players: t.seated,
          hands: t.handNumber,
          name: myName,
          tableId: t.tableId.toString(),
          won: pool && splits[myPlace - 1] ? Math.round(prize * splits[myPlace - 1]) : 0,
          practice,
        }
      : null;
  // Render the share card into the CDN cache now, so X finds it at once when
  // the post goes out (X shows a plain text link if the image is slow).
  const shareKey = share ? shareQuery(share) : "";
  useEffect(() => {
    if (!shareKey) return;
    fetch(`/api/card?${shareKey}`).catch(() => {});
    fetch(`/r?${shareKey}`).catch(() => {});
  }, [shareKey]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 z-30 flex overflow-y-auto bg-felt-night/75 backdrop-blur-[3px] p-3 sm:p-6"
    >
      <motion.div
        initial={{ y: 24, rotate: -1 }}
        animate={{ y: 0, rotate: 0 }}
        className={`relative m-auto w-[min(94vw,540px)] paper frame text-ink overflow-hidden ${dense ? "p-5 sm:p-6" : "p-6 sm:p-8"}`}
      >
        <Rosette seed={`result-${t.address.toBase58()}`} variant="lace" className="absolute -right-32 -top-32 w-80 h-80 text-note/20" />
        <div className="relative">
          <div className="t-label text-ink-faint">Final standings</div>
          <h2 className={`t-inline mt-2 ${dense ? "text-[clamp(36px,5vw,48px)]" : "text-[clamp(40px,6vw,58px)]"}`}>{iWon ? (
              <>
                You won<Stop />
              </>
            ) : (
              "Tournament over"
            )}</h2>
          <ol className={`space-y-1.5 ${dense ? "mt-3" : "mt-5"}`}>
            {ranked.map((s) => (
              <li key={s.index} className={`flex items-center gap-4 border border-ink px-4 ${dense ? "py-1" : "py-2"} ${s.place === 1 ? "bg-ink text-paper" : ""}`}>
                <span className="font-display font-black text-[24px] w-12 leading-none">{ordinal(s.place)}</span>
                <span className="font-display font-bold uppercase text-[18px] flex-1 truncate">{nameOf(s.index)}</span>
                <span className="t-num text-[14px]">
                  {pool && splits[s.place - 1] ? sol(prize * splits[s.place - 1]) : s.place === 1 ? `${chips(s.stack)} chips` : "—"}
                </span>
              </li>
            ))}
          </ol>
          <div className={`flex items-center gap-4 ${dense ? "mt-3" : "mt-5"}`}>
            {settled ? (
              <Seal word="PAID" rim="SETTLED ON SOLANA · PRIZE VAULT · " className={`${dense ? "w-14 h-14" : "w-20 h-20"} shrink-0 stamp-in`} />
            ) : (
              <span className="w-3 h-3 rounded-full bg-brass animate-pulse" />
            )}
            <p className="text-[15px] text-ink-soft leading-snug flex-1">
              {settled
                ? "The table returned to Solana, every secret was wiped, and the vault paid the winners."
                : layer === "er"
                  ? "Committing the final state from the private rollup back to Solana…"
                  : "Back on Solana · paying the winners from the vault…"}
            </p>
          </div>
          {stuck && !settled && onSettle && (
            <button
              className="btn btn-seal w-full mt-5"
              disabled={settling}
              onClick={() => {
                setSettling(true);
                onSettle().finally(() => setSettling(false));
              }}
            >
              {settling ? "Settling…" : "Settle now · pays the winners"}
            </button>
          )}
          {share && iWon && settled && <TrophyButton result={share} />}
          {share && (
            <div className={`flex gap-3 ${dense ? "mt-3" : "mt-5"}`}>
              <a
                href={tweetUrl(share, window.location.origin)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-seal flex-1"
              >
                Post to X
              </a>
              <a href={`/api/card?${shareQuery(share)}`} download={`teexas-${t.tableId.toString()}.png`} className="btn btn-paper flex-1">
                Save card
              </a>
            </div>
          )}
          <div className="mt-3 flex gap-3">
            <Link href="/lobby" className="btn btn-ink flex-1">
              Card room
            </Link>
            {onRematch ? (
              <button
                className="btn btn-paper flex-1"
                disabled={rematching}
                onClick={() => {
                  setRematching(true);
                  setRematchError(null);
                  onRematch().catch((e) => {
                    setRematchError(e);
                    setRematching(false);
                  });
                }}
              >
                {rematching ? "Dealing…" : practice ? "Play again" : "Rematch"}
              </button>
            ) : (
              <Link href="/lobby?practice=1" className="btn btn-paper flex-1">
                Play the robots
              </Link>
            )}
          </div>
          {!practice && onRematch && !rematching && (
            <p className="mt-2 text-[13px] text-ink-faint leading-snug">Rematch opens a new table with the same settings; share its link with your friends.</p>
          )}
          <ErrorNote error={rematchError} />
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Cash table, not seated: sit down, or follow a buy-in / cash-out in progress. */
function CashBar({
  step,
  seatsLeft,
  connected,
  onSit,
  onCancel,
}: {
  step: CashStep;
  seatsLeft: number;
  connected: boolean;
  onSit: () => void;
  onCancel: () => void;
}) {
  const progress: Partial<Record<CashStep, string>> = {
    moving: "Moving your chips and your sealed hand into the TEE…",
    seating: "Taking your seat…",
    leaving: "Standing up · your chips are on their way back to Solana…",
    collecting: "Paying your chips from the vault to your wallet…",
  };
  return (
    <div className="shrink-0 relative z-20 border-t-2 border-paper/15 bg-felt-night/90 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 min-h-[64px]">
      {progress[step] ? (
        <>
          <p className="flex items-center gap-3 text-[15px] text-paper/85">
            <span className="w-2 h-2 rounded-full bg-brass-light animate-pulse shrink-0" />
            {progress[step]}
          </p>
          {step === "moving" && (
            <button onClick={onCancel} className="t-label !text-[10px] border border-paper/40 text-paper/80 px-2.5 py-1.5">
              Cancel &amp; refund
            </button>
          )}
        </>
      ) : (
        <>
          <p className="text-[15px] text-paper/80 leading-snug max-w-[62ch]">
            <span className="t-label !text-[11px] text-brass-light mr-2">Cash game</span>
            {seatsLeft > 0
              ? "Tap an empty seat and buy in for the chips you want. Leave whenever you like; your chips are paid back."
              : "Every seat is taken. Watch, or wait for someone to leave."}
          </p>
          <div className="flex gap-2">
            <InviteButton className="btn btn-ghost text-paper !border-paper/50 !text-[13px] !py-2 !px-3" label="Invite" seatsLeft={seatsLeft} />
            {seatsLeft > 0 && (
              <button onClick={onSit} className="btn btn-paper !text-[13px] !py-2 !px-3">
                {connected ? "Sit down" : "Connect to sit"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Cash table, out of chips: buy back in, leave, or watch. */
function CashBusted({ onRebuy, onLeave, onWatch }: { onRebuy: () => void; onLeave: () => void; onWatch: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-30 flex overflow-y-auto bg-felt-night/70 backdrop-blur-[2px] p-4"
    >
      <motion.div initial={{ y: 20 }} animate={{ y: 0 }} role="dialog" aria-label="Out of chips" className="relative m-auto w-[min(92vw,420px)] paper frame text-ink p-6 sm:p-7 text-center">
        <div className="t-label text-ink-faint">Cash game</div>
        <div className="t-display text-[52px] mt-1">Out of chips</div>
        <p className="mt-2 text-[16px] text-ink-soft leading-snug">
          Buy back in to keep playing, or leave. Your seat is freed in a few seconds either way.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button className="btn btn-seal" onClick={onRebuy}>
            Buy back in
          </button>
          <button className="btn btn-ink" onClick={onLeave}>
            Leave table
          </button>
          <button className="btn btn-paper !text-[14px]" onClick={onWatch}>
            Keep watching
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Cash table: what you took home. */
function CashedOutCard({ out, canSit, onSit, onClose }: { out: CashedOut; canSit: boolean; onSit: () => void; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-30 flex overflow-y-auto bg-felt-night/70 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 20 }}
        animate={{ y: 0 }}
        role="dialog"
        aria-label="You left the table"
        onClick={(e) => e.stopPropagation()}
        className="relative m-auto w-[min(92vw,420px)] paper frame text-ink p-6 sm:p-7 text-center"
      >
        <div className="t-label text-ink-faint">You left the table</div>
        <div className="t-display text-[52px] mt-1">{chips(out.chips)} chips</div>
        <p className="mt-2 text-[16px] text-ink-soft leading-snug">
          {out.lamports > 0
            ? `${sol(out.lamports, 5)} was paid from the table's vault to your wallet.`
            : out.chips > 0
              ? "Free chips: nothing to pay out. Thanks for playing."
              : "Nothing left to pay out this time. Thanks for playing."}
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          {canSit && (
            <button className="btn btn-seal" onClick={onSit}>
              Sit down again
            </button>
          )}
          <Link href="/lobby" className="btn btn-ink">
            Card room
          </Link>
          <button className="btn btn-paper !text-[14px]" onClick={onClose}>
            Keep watching
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Shown once when you run out of chips: leave, play again, or keep watching. */
function Busted({
  place,
  players,
  practice,
  onWatch,
  onRematch,
}: {
  place: number;
  players: number;
  practice: boolean;
  onWatch: () => void;
  onRematch?: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-30 flex overflow-y-auto bg-felt-night/70 backdrop-blur-[2px] p-4"
    >
      <motion.div
        initial={{ y: 20 }}
        animate={{ y: 0 }}
        role="dialog"
        aria-label="You're out"
        className="relative m-auto w-[min(92vw,440px)] paper frame text-ink p-6 sm:p-7 text-center"
      >
        <div className="t-label text-ink-faint">Out of chips</div>
        <div className="t-display text-[52px] mt-1">
          {ordinal(place)} of {players}
        </div>
        <p className="mt-2 text-[16px] text-ink-soft leading-snug">
          Good game. Your finish is written on Solana when the table settles, and any unused table funds come back to your
          wallet automatically. You don&apos;t need to stay.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <Link href="/lobby" className="btn btn-ink">
            Leave table
          </Link>
          {onRematch && practice && (
            <button
              className="btn btn-seal"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setError(null);
                onRematch().catch((e) => {
                  setError(e);
                  setBusy(false);
                });
              }}
            >
              {busy ? "Dealing…" : "New game vs. the robots"}
            </button>
          )}
          <button className="btn btn-paper !text-[14px]" onClick={onWatch}>
            Keep watching
          </button>
        </div>
        <ErrorNote error={error} />
      </motion.div>
    </motion.div>
  );
}

function Loading() {
  return (
    <div className="min-h-dvh night text-paper flex flex-col">
      <Nav tone="night" />
      <div className="flex-1 flex flex-col items-center justify-center gap-6">
        <Rosette seed="loading" variant="lace" className="w-48 h-48 text-brass-light/60 spin-slow" />
        <p className="t-label text-paper/60">Finding the table on Solana and the TEE…</p>
      </div>
    </div>
  );
}

function Missing({ text }: { text: string }) {
  return (
    <div className="min-h-dvh night text-paper flex flex-col">
      <Nav tone="night" />
      <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-6">
        <div className="t-display text-[64px]">No such table</div>
        <p className="text-paper/70 text-[18px]">{text}</p>
        <Link href="/lobby" className="btn btn-paper">
          Back to the card room
        </Link>
      </div>
    </div>
  );
}

/** A fresh page per table: nothing (view, ledger, robots, timers) carries over on a rematch. */
function TableRoute() {
  const id = useSearchParams().get("id");
  return <TableInner key={id ?? "none"} />;
}

export default function TablePage() {
  return (
    <Suspense fallback={<Loading />}>
      <TableRoute />
    </Suspense>
  );
}
