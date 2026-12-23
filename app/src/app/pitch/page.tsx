"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { GuillocheBand, Rosette } from "@/components/brand/Rosette";
import { Seal } from "@/components/brand/Seal";
import { LogoMark } from "@/components/brand/Logo";
import { PlayingCard } from "@/components/cards/PlayingCard";

const REPO = "https://github.com/Abhist17/teexas";
const PROGRAM = "6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme";

function Kicker({ n, children, light }: { n: number; children: React.ReactNode; light?: boolean }) {
  return (
    <div className={`flex items-center gap-4 t-label ${light ? "text-brass-light" : "text-seal"}`}>
      <span className="t-serial !text-[12px]">{String(n).padStart(2, "0")}</span>
      <span>{children}</span>
    </div>
  );
}

const slides: { tone: "paper" | "night" | "ink"; body: React.ReactNode }[] = [
  {
    tone: "paper",
    body: (
      <div className="h-full grid grid-cols-[1.1fr_0.9fr] items-center gap-10">
        <div>
          <div className="flex items-center gap-4">
            <LogoMark className="w-14 h-14" />
            <div className="t-label text-ink-faint">Trustless poker on Solana</div>
          </div>
          <h1 className="t-inline text-[120px] mt-6">Teexas Hold&apos;em</h1>
          <p className="font-serif italic font-medium text-seal text-[48px] leading-[1.05] mt-6">Nobody sees your cards.</p>
          <p className="font-serif italic font-medium text-ink text-[48px] leading-[1.05]">Not even the house.</p>
          <p className="mt-8 text-[24px] text-ink-soft max-w-[34ch] leading-snug">
            No-Limit Hold&apos;em dealt inside a MagicBlock Private Ephemeral Rollup on Solana.
          </p>
        </div>
        <div className="relative aspect-square">
          <Rosette seed="hero" variant="lace" className="absolute inset-0 w-full h-full text-note" opacity={0.85} />
          <Rosette seed="hero-ring" variant="ring" className="absolute inset-[-4%] w-[108%] h-[108%] text-seal/50" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative flex">
              <div style={{ transform: "rotate(-9deg) translateX(18px)" }}>
                <PlayingCard card={null} size="xl" backSeed="hero-a" />
              </div>
              <div style={{ transform: "rotate(7deg) translateX(-18px) translateY(10px)" }}>
                <PlayingCard card={null} size="xl" backSeed="hero-b" />
              </div>
              <Seal word="SEALED" className="absolute -right-16 -bottom-14 w-[150px] h-[150px]" />
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={1}>The problem</Kicker>
        <h2 className="t-display text-[96px] mt-6 max-w-[16ch]">The dealer is a server. The server sees every card.</h2>
        <div className="mt-auto grid grid-cols-3 gap-8">
          {[
            ["2007", "An Absolute Poker insider used a “superuser” account to watch every player’s hole cards."],
            ["2008", "The same scheme surfaced at UltimateBet."],
            ["Today", "Players still trust a database they can’t read, a shuffle they can’t audit, and a withdrawal desk."],
          ].map(([y, t]) => (
            <div key={y} className="border-t-2 border-ink pt-5">
              <div className="font-display font-extrabold text-[54px] leading-none">{y}</div>
              <p className="mt-3 text-[21px] text-ink-soft leading-snug">{t}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={2}>Why it hasn&apos;t been fixed</Kicker>
        <h2 className="t-display text-[88px] mt-6">Two bad options</h2>
        <div className="my-auto grid grid-cols-2 gap-8">
          <div className="frame paper-deep p-10 min-h-[340px]">
            <div className="t-label text-ink-faint">Put poker on a public chain</div>
            <p className="font-serif italic text-[46px] leading-tight mt-4">Every account is readable by anyone. Your cards are public.</p>
          </div>
          <div className="frame paper-deep p-10 min-h-[340px]">
            <div className="t-label text-ink-faint">Cryptographic “mental poker” (ZK / MPC)</div>
            <p className="font-serif italic text-[46px] leading-tight mt-4">Private, but seconds and many round-trips per action. Nobody plays it.</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    tone: "night",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={3} light>
          The solution
        </Kicker>
        <h2 className="t-display text-[84px] mt-6 text-paper max-w-[18ch]">The dealer is a hardware-sealed vault on Solana</h2>
        <div className="mt-auto grid grid-cols-3 gap-6">
          {[
            ["01", "Sealed", "Table, deck and hands are delegated to a MagicBlock Private Ephemeral Rollup on Intel TDX."],
            ["02", "Shuffled", "MagicBlock VRF mixed with an entropy pool every player stirs. Nobody can predict a deal."],
            ["03", "Settled", "Buy-ins sit in a Solana vault. The winner is paid automatically when the table returns."],
          ].map(([n, w, t]) => (
            <div key={w} className="frame-light border p-7">
              <div className="t-label text-brass-light">{n}</div>
              <div className="t-display text-[48px] text-paper mt-3">{w}</div>
              <p className="mt-3 text-[19px] text-paper/75 leading-snug">{t}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={4}>Who can see what</Kicker>
        <h2 className="t-display text-[84px] mt-6">Privacy enforced by the enclave</h2>
        <table className="mt-auto w-full text-left border-collapse">
          <tbody>
            {[
              ["Table, bets, board, pot", "Everyone, including spectators", "Public account"],
              ["Your two hole cards", "Your wallet + your session key", "Permission with 2 members"],
              ["The deck", "Nobody — only the program inside the TEE", "Permission with 0 members"],
              ["Hands at showdown", "Everyone", "Flipped public by the program"],
              ["A hand you choose to show", "Everyone, after the hand", "Only your key can flip it public"],
              ["Folded hands", "Only their owner", "Stay private, wiped at the end"],
            ].map(([what, who, how]) => (
              <tr key={what} className="border-t-2 border-ink/80">
                <td className="py-5 pr-6 font-display font-extrabold uppercase text-[30px] leading-none">{what}</td>
                <td className="py-5 pr-6 text-[24px]">{who}</td>
                <td className="py-5 t-label text-ink-faint">{how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  },
  {
    tone: "ink",
    body: (
      <div className="h-full flex flex-col justify-center">
        <Kicker n={5} light>
          The shuffle nobody can predict
        </Kicker>
        <div className="mt-10 font-mono text-[44px] leading-[1.5] text-paper">
          seed = SHA-256(
          <br />
          &nbsp;&nbsp;<span className="text-brass-light">MagicBlock VRF output</span>,
          <br />
          &nbsp;&nbsp;<span className="text-seal">private entropy pool</span>,
          <br />
          &nbsp;&nbsp;hand number)
        </div>
        <p className="mt-10 text-[26px] text-paper/75 max-w-[48ch] leading-snug">
          Every action adds 32 random bytes from the player&apos;s browser to a pool that lives in the member-less deck account. The
          oracle never learns the pool; players never learn the VRF output.
        </p>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={6}>Feels like a real card room</Kicker>
        <h2 className="t-display text-[84px] mt-6">Fast, free, popup-free</h2>
        <div className="mt-14 grid grid-cols-4 gap-6">
          {[
            ["~50 ms", "per action on the rollup"],
            ["0", "gas per hand"],
            ["1", "signature to sit down"],
            ["∞", "spectators can keep a game alive"],
          ].map(([k, v]) => (
            <div key={v} className="border-t-4 border-ink pt-4">
              <div className="font-display font-black text-[88px] leading-none">{k}</div>
              <div className="t-label text-ink-faint mt-3">{v}</div>
            </div>
          ))}
        </div>
        <GuillocheBand className="w-full h-8 text-note/50 mt-auto" waves={40} lines={6} />
        <p className="mt-6 text-[26px] leading-snug max-w-[60ch]">
          A table-scoped <strong>session key</strong> plays for you: no popups mid-hand, and it can never move your funds. Every
          step that advances a game is permissionless, so players, spectators, or a public keeper bot can drive any table to
          the end.
        </p>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={7}>A table that feels alive</Kicker>
        <h2 className="t-display text-[84px] mt-6 max-w-[20ch]">Privacy you control, play that&apos;s social</h2>
        <div className="mt-auto grid grid-cols-3 gap-x-10 gap-y-9">
          {[
            ["Show your cards", "After a hand, flip your own hand public, say to show a bluff. It is a permission update only your key can make; the next deal seals it again."],
            ["Throw a tomato", "Emotes, quick chat and throwables that fly across the table and splat. Each one is a rollup transaction: free, about 50 ms."],
            ["Rabbit hunt", "Hand over early? See the cards that would have come, read straight from the sealed deck and nothing more."],
            ["Profiles & leaderboard", "Settlement writes every result into a per-wallet account, shown at teexas.fun/p/name. Nobody can edit a score."],
            ["Trophies & share card", "Wins mint as Metaplex Core trophies; one tap posts a collectible card to X."],
            ["Five robot styles", "A maniac who shows his bluffs, a rock, a calling station, a gambler and a machine, all under the same TEE rules."],
          ].map(([t, d]) => (
            <div key={t} className="border-t-2 border-ink pt-4">
              <div className="font-display font-extrabold uppercase text-[30px] leading-none">{t}</div>
              <p className="mt-2 text-[19px] text-ink-soft leading-snug">{d}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    tone: "night",
    body: (
      <div className="h-full grid grid-cols-[0.9fr_1.1fr] gap-10 items-center">
        <div>
          <Kicker n={8} light>
            Proof, not promises
          </Kicker>
          <h2 className="t-display text-[78px] mt-6 text-paper">We attacked our own tables</h2>
          <p className="mt-6 text-[22px] text-paper/75 leading-snug">
            On devnet, against MagicBlock&apos;s production TEE. The browser also verifies the enclave&apos;s Intel TDX
            attestation before you play.
          </p>
        </div>
        <table className="w-full text-left">
          <tbody>
            {[
              ["Opponent asks for your hand", "null"],
              ["Stranger with a valid token", "null"],
              ["No token at all", "refused"],
              ["Rogue program copies your hand on-chain", "403 · access denied"],
              ["Read the deck after the game", "wiped"],
              ["Stranger hijacks a hand before the deal", "refused"],
            ].map(([a, r]) => (
              <tr key={a} className="border-t border-paper/20">
                <td className="py-4 pr-4 text-[22px] text-paper/85">{a}</td>
                <td className="py-4 t-display text-[24px] text-seal text-right whitespace-nowrap">✕ {r}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  },
  {
    tone: "night",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={9} light>
          The product
        </Kicker>
        <div className="mt-6 grid grid-cols-2 gap-6 flex-1 min-h-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/table-midhand.jpg" alt="A five-seat table mid-hand, with the shot clock running on your move" className="w-full h-full object-cover object-left-top border border-paper/30" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/table-proof.jpg" alt="The Proof panel: every request for the deck or an opponent's cards is denied" className="w-full h-full object-cover object-right-top border border-paper/30" />
        </div>
        <p className="mt-5 t-label text-paper/65">Live at teexas.fun and teexas.vercel.app · practice against the house robots or play friends with an invite link</p>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={10}>Live and played</Kicker>
        <h2 className="t-display text-[84px] mt-6 max-w-[20ch]">Three ways to play, open to anyone</h2>
        <div className="mt-10 grid grid-cols-3 gap-x-10">
          {[
            ["Cash tables", "Sit down any time with the chips you choose, leave between hands, and the vault pays your chips straight back."],
            ["Sit & Go", "Two to six players, rising blinds, last one standing. The vault pays 65/35 the moment the game ends."],
            ["Daily free-roll", "Every night at 9 PM IST. Free to enter, starts on time, and every finish scores on its own points board."],
          ].map(([t, d]) => (
            <div key={t} className="border-t-2 border-ink pt-4">
              <div className="font-display font-extrabold uppercase text-[32px] leading-none">{t}</div>
              <p className="mt-2 text-[20px] text-ink-soft leading-snug">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-auto grid grid-cols-4 gap-8">
          {[
            ["100+", "new wallets in the first week"],
            ["70", "players on the leaderboard"],
            ["144", "tables opened"],
            ["5,000+", "hands dealt in the TEE"],
          ].map(([k, v]) => (
            <div key={v} className="border-t-4 border-ink pt-4">
              <div className="font-display font-black text-[80px] leading-none">{k}</div>
              <div className="t-label text-ink-faint mt-3">{v}</div>
            </div>
          ))}
        </div>
        <p className="mt-5 t-label text-ink-faint">Devnet, free play, no real money · counted from the program&apos;s own accounts, 11 Oct 2026</p>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={11}>Business model</Kicker>
        <div className="flex items-start justify-between gap-10">
          <h2 className="t-display text-[84px] mt-6 max-w-[14ch]">The house takes a fee, not your trust</h2>
          <div className="text-right">
            <div className="t-inline text-[170px] text-seal leading-none">2.5%</div>
            <div className="t-label text-ink-faint">of every prize pool</div>
          </div>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-x-10 gap-y-7">
          {[
            ["2.5% protocol fee", "On every paid prize pool, collected on-chain at settlement. Live today."],
            ["Tournaments", "Scheduled multi-table events, sponsored freerolls, guaranteed prize pools."],
            ["Private-game engine", "The member-less deck + owner-only hands pattern licensed to studios: Blackjack, Liar’s Dice, Mahjong, TCGs."],
            ["Compliance-ready", "MagicBlock’s private rollup enforces geofencing and sanctions screening at ingress."],
          ].map(([t, d]) => (
            <div key={t} className="border-t-2 border-ink pt-4">
              <div className="font-display font-extrabold uppercase text-[32px] leading-none">{t}</div>
              <p className="mt-2 text-[20px] text-ink-soft leading-snug">{d}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={12}>Built and tested</Kicker>
        <h2 className="t-display text-[84px] mt-6">What&apos;s inside</h2>
        <div className="mt-16 grid grid-cols-3 gap-10 text-[26px] leading-snug">
          <div>
            <div className="t-label text-ink-faint">MagicBlock</div>
            <ul className="mt-4 space-y-2.5">
              <li>Private Ephemeral Rollup (TEE)</li>
              <li>Ephemeral permissions via CPI</li>
              <li>Player-controlled reveals</li>
              <li>VRF inside the rollup</li>
              <li>Delegate · commit · undelegate</li>
              <li>TEE auth tokens &amp; attestation</li>
            </ul>
          </div>
          <div>
            <div className="t-label text-ink-faint">Program</div>
            <ul className="mt-4 space-y-2.5">
              <li>Anchor 1.0, NLHE engine in Rust</li>
              <li>Side pots, blinds, timeouts, places</li>
              <li>Fuzz: 400 random tournaments</li>
              <li>On-chain player records</li>
              <li>TEE-only delegation, grief-proof steps</li>
              <li>Deployed on devnet</li>
            </ul>
          </div>
          <div>
            <div className="t-label text-ink-faint">Tests</div>
            <ul className="mt-4 space-y-2.5">
              <li>13 Rust tests incl. fuzz</li>
              <li>29 integration tests on the devnet TEE</li>
              <li>Cash: buy in, leave, re-buy, exact payouts</li>
              <li>Six-max tournament end to end</li>
              <li>Attack suites: rogue program, griefing</li>
              <li>Browser: full games, rejoin, layout</li>
            </ul>
          </div>
        </div>
      </div>
    ),
  },
  {
    tone: "paper",
    body: (
      <div className="h-full flex flex-col">
        <Kicker n={13}>Roadmap</Kicker>
        <h2 className="t-display text-[84px] mt-6 max-w-[18ch]">From a card room to a private-game platform</h2>
        <div className="mt-auto grid grid-cols-4 gap-6">
          {[
            ["Now", "Cash tables, Sit & Go, a daily free-roll, profiles and trophies, live on devnet"],
            ["Next", "Mainnet beta: USDC buy-ins via Ephemeral SPL Token, where it's allowed"],
            ["Then", "Multi-table tournaments and sponsored free-rolls"],
            ["Later", "Seeker app and the private-game SDK for studios"],
          ].map(([w, t], i) => (
            <div key={w} className="relative">
              <div className="h-1 bg-ink" />
              <div className="absolute -top-2 left-0 w-5 h-5 rounded-full bg-seal border-2 border-ink" />
              <div className="font-display font-extrabold uppercase text-[40px] mt-8">{w}</div>
              <p className="mt-2 text-[22px] text-ink-soft leading-snug">{t}</p>
              <span className="t-serial !text-[11px]">0{i + 1}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    tone: "ink",
    body: (
      <div className="h-full flex flex-col items-center justify-center text-center">
        <LogoMark className="w-20 h-20" />
        <h2 className="t-inline text-[110px] mt-6 text-paper">Take a seat</h2>
        <p className="mt-6 text-[26px] text-paper/75">Nobody sees your cards. Not even the house.</p>
        <div className="mt-10 grid grid-cols-3 gap-6 text-left">
          <div className="frame-light border px-6 py-4">
            <div className="t-label text-brass-light">Play</div>
            <div className="font-mono text-[18px] text-paper mt-1">teexas.fun</div>
            <div className="font-mono text-[13px] text-paper/60">teexas.vercel.app</div>
          </div>
          <div className="frame-light border px-6 py-4">
            <div className="t-label text-brass-light">Code</div>
            <div className="font-mono text-[18px] text-paper mt-1">github.com/Abhist17/teexas</div>
          </div>
          <div className="frame-light border px-6 py-4">
            <div className="t-label text-brass-light">Program · devnet</div>
            <div className="font-mono text-[13px] text-paper mt-1 break-all">{PROGRAM}</div>
          </div>
        </div>
      </div>
    ),
  },
];

export default function Pitch() {
  const [i, setI] = useState(0);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown", " "].includes(e.key)) go(1);
      if (["ArrowLeft", "PageUp"].includes(e.key)) go(-1);
      if (e.key === "Home") setI(0);
      if (e.key === "End") setI(slides.length - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const bg = (tone: string) => (tone === "night" ? "night text-paper" : tone === "ink" ? "bg-ink text-paper" : "paper text-ink");

  return (
    <>
      {/* Screen: one slide at a time, scaled to fit. */}
      <div className="print:hidden fixed inset-0 bg-ink flex items-center justify-center">
        <div className="relative w-[min(100vw,177.78svh)] aspect-video overflow-hidden" onClick={(e) => go(e.clientX > window.innerWidth / 2 ? 1 : -1)}>
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <SlideFrame tone={slides[i].tone} bg={bg(slides[i].tone)} index={i}>
                {slides[i].body}
              </SlideFrame>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
          {slides.map((_, k) => (
            <button key={k} aria-label={`Slide ${k + 1}`} onClick={() => setI(k)} className={`h-1.5 transition-colors ${k === i ? "w-8 bg-seal" : "w-3 bg-paper/30"}`} />
          ))}
        </div>
        <Link href="/" className="absolute top-3 left-4 t-label !text-[10px] text-paper/65 hover:text-paper">
          ← teexas
        </Link>
        <span className="absolute top-3 right-4 t-label !text-[10px] text-paper/65 hidden sm:inline">← → to navigate · print for PDF</span>
        {/* Upright phones: the 16:9 slides are tiny. */}
        <span className="hidden max-sm:portrait:block absolute top-[22%] left-0 right-0 text-center t-label !text-[11px] text-brass-light px-6">
          Turn your phone sideways · tap the right or left half to move between slides
        </span>
      </div>
      {/* Print: every slide on its own landscape page. */}
      <div className="hidden print:block">
        {slides.map((s, k) => (
          <div key={k} className="relative w-[1600px] h-[900px] overflow-hidden break-after-page">
            <SlideFrame tone={s.tone} bg={bg(s.tone)} index={k} fixed>
              {s.body}
            </SlideFrame>
          </div>
        ))}
      </div>
    </>
  );
}

/** Slides are authored at 1600×900 and scaled to the viewport. */
function SlideFrame({
  children,
  bg,
  index,
  fixed = false,
}: {
  children: React.ReactNode;
  tone: string;
  bg: string;
  index: number;
  fixed?: boolean;
}) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (fixed) return;
    // The stage is min(100vw, 16/9 · 100vh) wide.
    const fit = () => setScale(Math.min(window.innerWidth, (window.innerHeight * 16) / 9) / 1600);
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fixed]);
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className={`${bg} absolute left-0 top-0 w-[1600px] h-[900px] origin-top-left`} style={fixed ? undefined : { transform: `scale(${scale})` }}>
        <div className="absolute inset-[22px] border border-current opacity-30 pointer-events-none" />
        <div className="relative h-full px-[90px] pt-[80px] pb-[90px]">{children}</div>
        <div className="absolute left-[90px] right-[90px] bottom-[34px] flex items-center justify-between t-label !text-[11px] opacity-60">
          <span>Teexas Hold&apos;em</span>
          <GuillocheBand className="w-[420px] h-4" waves={30} lines={4} />
          <span>{String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
        </div>
      </div>
    </div>
  );
}
