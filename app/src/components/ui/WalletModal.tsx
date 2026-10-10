"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { NETWORK, PUBLIC_FAUCET_URL, faucetOpen } from "@/lib/config";
import { GuestWalletName } from "@/lib/guest-wallet";
import { alias, short, sol } from "@/lib/format";
import { airdrop as requestTestSol, signAndSend } from "@/lib/send";
import { nameProblem, rememberName, useNames } from "@/lib/useNames";
import { useClient } from "@/lib/useTable";
import { ErrorNote } from "./ErrorNote";
import { useAutoFaucet } from "@/lib/useAutoFaucet";
import { useLeftovers } from "@/lib/useLeftovers";
import { Rosette } from "../brand/Rosette";

const Ctx = createContext<{ open: () => void }>({ open: () => {} });
export const useWalletModal = () => useContext(Ctx);

export function WalletModalProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const { wallets, select, wallet, connected, connecting } = useWallet();
  const pending = useRef<WalletName | null>(null);

  // Connect through the adapter itself once the selection has propagated, so we
  // never call a `connect` closure captured before the wallet was selected.
  useEffect(() => {
    if (wallet && pending.current === wallet.adapter.name && !connected && !connecting) {
      pending.current = null;
      wallet.adapter.connect().catch((e) => console.warn("wallet connect failed", e));
    }
  }, [wallet, connected, connecting]);

  const choose = useCallback(
    (name: WalletName) => {
      pending.current = name;
      select(name);
      setVisible(false);
    },
    [select],
  );

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setVisible(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  const installed = wallets.filter(
    (w) => w.adapter.name !== GuestWalletName && w.readyState === WalletReadyState.Installed,
  );
  const guest = wallets.find((w) => w.adapter.name === GuestWalletName);

  return (
    <Ctx.Provider value={{ open: () => setVisible(true) }}>
      {children}
      <AnimatePresence>
        {visible && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-ink/60 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVisible(false)}
          >
            <motion.div
              role="dialog"
              aria-modal
              aria-label="Choose a wallet"
              className="paper frame relative w-full max-w-[460px] p-7 sm:p-8 overflow-hidden"
              initial={{ y: 40, rotate: -1.5, opacity: 0 }}
              animate={{ y: 0, rotate: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
            >
              <Rosette seed="wallet" variant="ring" className="hidden sm:block absolute -right-24 -top-24 w-64 h-64 text-note/25 pointer-events-none" />
              <div className="t-label text-ink-faint">Admission · {NETWORK}</div>
              <h2 className="t-display text-[44px] mt-2">Show your pass</h2>
              <p className="mt-3 text-[17px] text-ink-soft leading-snug">
                Your wallet signs once to buy in. After that a table-only session key plays for you — no more popups.
              </p>
              <div className="mt-6 space-y-2.5">
                {installed.map((w) => (
                  <button
                    key={w.adapter.name}
                    onClick={() => choose(w.adapter.name)}
                    className="w-full flex items-center gap-4 border border-ink bg-paper hover:bg-paper-deep px-4 py-3 text-left transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={w.adapter.icon} alt="" className="w-8 h-8" />
                    <span className="font-display text-xl font-bold uppercase tracking-wide">{w.adapter.name}</span>
                    <span className="ml-auto t-label text-note">Detected</span>
                  </button>
                ))}
                {installed.length === 0 && (
                  <div className="border border-dashed border-ink/40 px-4 py-3 text-[15px] text-ink-soft">
                    No wallet extension found. Install{" "}
                    <a className="underline decoration-seal" href="https://phantom.com" target="_blank" rel="noreferrer">
                      Phantom
                    </a>{" "}
                    or take a guest pass below.
                  </div>
                )}
                {guest && (
                  <button
                    onClick={() => choose(guest.adapter.name)}
                    className="w-full flex items-center gap-4 border border-ink bg-ink text-paper hover:bg-ink-soft px-4 py-3 text-left transition-colors"
                  >
                    <span className="w-8 h-8 rounded-full border-2 border-seal flex items-center justify-center font-display font-extrabold text-seal text-[15px]">G</span>
                    <span>
                      <span className="block font-display text-xl font-bold uppercase tracking-wide">Guest pass</span>
                      <span className="block text-[13px] opacity-75 -mt-0.5">A burner wallet kept in this browser</span>
                    </span>
                    <span className="ml-auto t-label text-brass-light">Instant</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}

export function WalletButton({ tone = "paper" }: { tone?: "paper" | "night" }) {
  const { publicKey, disconnect, wallet } = useWallet();
  const { connection } = useConnection();
  const { open } = useWalletModal();
  const [balance, setBalance] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();

  // Close the account panel on an outside click, Escape, or navigation.
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  useEffect(() => {
    if (!publicKey) return;
    let live = true;
    const load = () => connection.getBalance(publicKey).then((b) => live && setBalance(b)).catch(() => {});
    load();
    const t = setInterval(load, 6000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [publicKey, connection]);

  const walletCtx = useWallet();
  const auto = useAutoFaucet();
  const returned = useLeftovers();
  useEffect(() => {
    if (returned && publicKey) connection.getBalance(publicKey).then(setBalance).catch(() => {});
  }, [returned, publicKey, connection]);
  const topUp = async () => {
    if (!publicKey) return;
    setNote("Requesting test SOL…");
    try {
      const before = await connection.getBalance(publicKey);
      await requestTestSol(connection, walletCtx, 1);
      const after = await connection.getBalance(publicKey);
      setBalance(after);
      setNote(after > before ? "Test SOL received" : "You already have enough test SOL");
    } catch (e) {
      setNote((e as Error).message);
    }
  };
  useEffect(() => {
    if (auto === "funded" && publicKey) connection.getBalance(publicKey).then(setBalance).catch(() => {});
  }, [auto, publicKey, connection]);

  const night = tone === "night";
  if (!publicKey) {
    return (
      <button onClick={open} className={`btn ${night ? "btn-paper" : "btn-ink"} !py-2.5 !px-4 !text-[15px]`}>
        Connect
      </button>
    );
  }
  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setMenu((m) => !m)}
        aria-expanded={menu}
        aria-haspopup="dialog"
        className={`flex items-center gap-2 sm:gap-3 border px-2 sm:px-3 py-2 ${night ? "border-paper/40 text-paper hover:border-paper" : "border-ink hover:bg-paper-deep"} transition-colors`}
      >
        <Rosette seed={publicKey.toBase58()} variant="medallion" lines={6} className={`hidden min-[400px]:block w-7 h-7 ${night ? "text-brass-light" : "text-note"}`} />
        <span className="text-left leading-tight">
          <span className="block t-num text-[13px] font-semibold whitespace-nowrap">
            <span className="sm:hidden">{short(publicKey, 3)}</span>
            <span className="hidden sm:inline">{short(publicKey)}</span>
          </span>
          <span className="block t-label !text-[10px] opacity-70 whitespace-nowrap">
            {auto === "funding" ? "Adding test SOL…" : balance === null ? "…" : sol(balance)}
          </span>
        </span>
      </button>
      <AnimatePresence>
        {menu && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-1.5rem))] paper frame p-4 z-[60] text-ink max-h-[80dvh] overflow-y-auto"
            role="dialog"
            aria-label="Your account"
          >
            <button
              onClick={() => setMenu(false)}
              aria-label="Close"
              className="absolute right-2 top-2 w-8 h-8 flex items-center justify-center text-[20px] leading-none text-ink-faint hover:text-seal"
            >
              ×
            </button>
            <div className="t-label text-ink-faint">{wallet?.adapter.name}</div>
            <NameEditor />
            {publicKey && (
              <a href={`/p/${publicKey.toBase58()}`} className="mt-1 inline-block t-label !text-[10px] text-seal underline">
                Your profile →
              </a>
            )}
            <button
              className="mt-2 block w-full text-left t-num text-[12px] break-all hover:text-seal"
              onClick={() => {
                navigator.clipboard.writeText(publicKey.toBase58()).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              title="Copy address"
            >
              {copied ? "Address copied" : publicKey.toBase58()}
            </button>
            {NETWORK !== "mainnet" &&
              (faucetOpen() ? (
                <button onClick={topUp} className="btn btn-paper w-full mt-4 !text-sm !py-2.5">
                  Claim free test SOL
                </button>
              ) : (
                <a href={PUBLIC_FAUCET_URL} target="_blank" rel="noreferrer" className="btn btn-paper w-full mt-4 !text-sm !py-2.5">
                  Get devnet SOL ↗
                </a>
              ))}
            {note && <p className="mt-2 text-[13px] text-ink-soft">{note}</p>}
            {returned > 0 && (
              <p className="mt-2 text-[13px] text-note">
                Returned {sol(returned, 4)} of unused table funds to this wallet.
              </p>
            )}
            <SendFunds balance={balance} onSent={(b) => setBalance(b)} guest={wallet?.adapter.name === GuestWalletName} />
            <button
              onClick={() => {
                setMenu(false);
                disconnect();
              }}
              className="mt-3 w-full text-left t-label text-seal hover:underline"
            >
              Disconnect
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Your table name: a chosen one (stored on Solana) or the default alias. */
function NameEditor() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const client = useClient();
  const me = wallet.publicKey?.toBase58() ?? "";
  const chosen = useNames(me ? [me] : [])[me];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  if (!wallet.publicKey) return null;
  const problem = draft ? nameProblem(draft) : null;

  const save = async () => {
    const name = draft.trim();
    if (nameProblem(name)) return;
    setBusy(true);
    setError(null);
    try {
      await signAndSend(wallet, connection, [await client.setNameIx(wallet.publicKey!, name)], { needLamports: 2_000_000 });
      rememberName(me, name);
      setEditing(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <>
        <div className="flex items-baseline gap-2 mt-2 pr-6">
          <div className="font-display font-extrabold uppercase text-[22px] leading-none truncate">{chosen ?? alias(wallet.publicKey)}</div>
          <button
            onClick={() => {
              setDraft(chosen ?? "");
              setEditing(true);
            }}
            className="t-label !text-[10px] text-seal underline shrink-0"
          >
            {chosen ? "Change" : "Pick a name"}
          </button>
        </div>
        <div className="text-[12px] text-ink-faint">Your table name, saved on Solana</div>
      </>
    );
  }
  return (
    <div className="mt-2">
      <label className="t-label !text-[10px] text-ink-faint" htmlFor="teexas-name">
        Table name
      </label>
      <input
        id="teexas-name"
        value={draft}
        maxLength={16}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && save()}
        className="mt-1 w-full border border-ink bg-paper px-2 py-1.5 font-display font-bold uppercase text-[18px] outline-none focus:border-seal"
        placeholder="e.g. River Rat"
      />
      <p className="text-[12px] mt-1 min-h-[16px] text-seal">{problem}</p>
      <div className="mt-1 flex gap-2">
        <button onClick={save} disabled={busy || !!problem || !draft.trim()} className="btn btn-ink !text-[13px] !py-2 !px-3 flex-1">
          {busy ? "Signing…" : "Save"}
        </button>
        <button onClick={() => setEditing(false)} className="btn btn-paper !text-[13px] !py-2 !px-3">
          Cancel
        </button>
      </div>
      <ErrorNote error={error} />
    </div>
  );
}

/**
 * Move SOL out of this wallet, e.g. from a Guest pass (a burner kept in the
 * browser) to your own Phantom / Solflare address.
 */
function SendFunds({ balance, onSent, guest }: { balance: number | null; onSent: (b: number) => void; guest: boolean }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  if (!wallet.publicKey) return null;

  const FEE = 5_000;
  const max = Math.max(0, (balance ?? 0) - FEE);
  let dest: PublicKey | null = null;
  try {
    dest = to.trim() ? new PublicKey(to.trim()) : null;
  } catch {
    dest = null;
  }
  const lamports = Math.round(Number(amount) * LAMPORTS_PER_SOL);
  const problem = !to.trim()
    ? null
    : !dest
      ? "That isn't a Solana address."
      : dest.equals(wallet.publicKey)
        ? "That's this wallet."
        : amount && (!Number.isFinite(lamports) || lamports <= 0 || lamports > max)
          ? `You can send up to ${sol(max, 4)}.`
          : null;

  const send = async () => {
    if (!dest || problem || !lamports) return;
    setBusy(true);
    setError(null);
    try {
      await signAndSend(wallet, connection, [SystemProgram.transfer({ fromPubkey: wallet.publicKey!, toPubkey: dest, lamports })]);
      setDone(`Sent ${sol(lamports, 4)} to ${dest.toBase58().slice(0, 4)}…${dest.toBase58().slice(-4)}`);
      setAmount("");
      onSent(await connection.getBalance(wallet.publicKey!));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <>
        <button onClick={() => setOpen(true)} className="btn btn-ink w-full mt-3 !text-sm !py-2.5">
          {guest ? "Send to my wallet" : "Send SOL"}
        </button>
        {done && <p className="mt-2 text-[13px] text-note">{done}</p>}
      </>
    );
  }
  return (
    <div className="mt-3 border-t border-ink/20 pt-3">
      <div className="t-label !text-[10px] text-ink-faint">{guest ? "Move your SOL to your own wallet" : "Send SOL"}</div>
      <input
        value={to}
        onChange={(e) => setTo(e.target.value)}
        placeholder="Your wallet address"
        aria-label="Destination address"
        spellCheck={false}
        className="mt-1.5 w-full border border-ink bg-paper px-2 py-1.5 t-num text-[12px] outline-none focus:border-seal"
      />
      <div className="mt-1.5 flex gap-1.5">
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="Amount in SOL"
          aria-label="Amount in SOL"
          className="min-w-0 flex-1 border border-ink bg-paper px-2 py-1.5 t-num text-[13px] outline-none focus:border-seal"
        />
        <button onClick={() => setAmount((max / LAMPORTS_PER_SOL).toFixed(6))} className="t-label !text-[10px] border border-ink px-2">
          Max
        </button>
      </div>
      <p className="text-[12px] mt-1 min-h-[16px] text-seal">{problem}</p>
      <div className="flex gap-2">
        <button onClick={send} disabled={busy || !!problem || !dest || !lamports} className="btn btn-ink !text-[13px] !py-2 !px-3 flex-1">
          {busy ? "Sending…" : "Send"}
        </button>
        <button onClick={() => setOpen(false)} className="btn btn-paper !text-[13px] !py-2 !px-3">
          Close
        </button>
      </div>
      {guest && <p className="mt-2 text-[12px] text-ink-faint leading-snug">This is test SOL on devnet. Set your wallet to devnet to see it arrive.</p>}
      {done && <p className="mt-2 text-[13px] text-note">{done}</p>}
      <ErrorNote error={error} />
    </div>
  );
}
