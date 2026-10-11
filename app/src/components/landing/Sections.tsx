import Link from "next/link";
import { GuillocheBand, Rosette } from "../brand/Rosette";
import { Seal } from "../brand/Seal";
import { Reveal } from "./Reveal";

/** Line icons for the three exhibits: a keyhole vault, a shuffle, a stack of coins. */
function ExhibitIcon({ n }: { n: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <span className="relative w-14 h-14 rounded-full border-2 border-ink bg-paper flex items-center justify-center text-ink shadow-[3px_4px_0_var(--color-ink)]">
      <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden>
        {n === "01" && (
          <>
            <rect x="5" y="9" width="22" height="17" rx="2.5" {...p} />
            <path d="M11 9V7a5 5 0 0 1 10 0v2" {...p} />
            <circle cx="16" cy="16" r="2.4" {...p} />
            <path d="M16 18.4v3.6" {...p} />
          </>
        )}
        {n === "02" && (
          <>
            <path d="M4 10h5c4 0 6 12 10 12h7M22 18l4 4-4 4" {...p} />
            <path d="M4 22h5c1.6 0 2.8-1.6 3.8-3.6M17 13.6C18 11.6 19.2 10 21 10h5M22 6l4 4-4 4" {...p} />
          </>
        )}
        {n === "03" && (
          <>
            <ellipse cx="16" cy="8" rx="9" ry="3.2" {...p} />
            <path d="M7 8v5c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2V8M7 13v5c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2v-5M7 18v5c0 1.8 4 3.2 9 3.2s9-1.4 9-3.2v-5" {...p} />
          </>
        )}
      </svg>
    </span>
  );
}

export function Problem() {
  return (
    <section className="paper-deep border-b-2 border-ink">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28 grid grid-cols-12 gap-y-8 lg:gap-x-8">
        <Reveal className="col-span-12 lg:col-span-4">
          <div className="t-label text-seal">The problem</div>
          <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4">
            The dealer is a server.
            <br />
            The server sees every card.
          </h2>
        </Reveal>
        <div className="col-span-12 lg:col-span-7 lg:col-start-6 space-y-10">
          <blockquote className="font-serif text-[clamp(24px,2.6vw,34px)] leading-[1.25] italic">
            “In 2007 an insider at Absolute Poker used a <span className="not-italic font-semibold">superuser</span>{" "}
            account to watch every player&apos;s hole cards. A year later the same scheme surfaced at UltimateBet.”
          </blockquote>
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              ["The house sees your hand", "Hole cards live in the operator's database. Anyone with access can read them."],
              ["The shuffle is a black box", "You are asked to trust a random number generator you can never inspect."],
              ["Payouts are a promise", "Winnings sit in the site's bank account until a withdrawal is approved."],
            ].map(([title, body], i) => (
              <div key={title} className="border-t-2 border-ink pt-4">
                <div className="t-serial !text-[12px]">0{i + 1}</div>
                <h3 className="font-display font-extrabold uppercase text-[24px] leading-none mt-2">{title}</h3>
                <p className="mt-3 text-[17px] text-ink-soft leading-snug">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const EXHIBITS = [
  {
    n: "01",
    word: "Sealed",
    title: "Dealt inside a vault",
    body: "Your two cards are written to an account only your key may read, inside a MagicBlock Private Ephemeral Rollup running on Intel TDX. The deck's account has no readers at all — not players, not us.",
    tag: "Private Ephemeral Rollup",
  },
  {
    n: "02",
    word: "Shuffled",
    title: "Randomness nobody owns",
    body: "Each hand is shuffled from MagicBlock VRF output mixed with a secret entropy pool that every player stirs with every action. The oracle can't predict the deck, and neither can any player.",
    tag: "VRF × player entropy",
  },
  {
    n: "03",
    word: "Settled",
    title: "Paid by Solana, not by us",
    body: "Buy-ins sit in a program vault on Solana. When a tournament ends, or you leave a cash game, secrets are wiped, the table reports back to Solana, and the vault pays out automatically.",
    tag: "Base-layer escrow",
  },
];

export function Exhibits() {
  return (
    <section id="how" className="relative border-b-2 border-ink overflow-hidden">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="t-label text-seal">How it works</div>
            <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4">Sealed. Shuffled. Settled.</h2>
          </div>
          <p className="max-w-[44ch] text-[18px] text-ink-soft">
            Built on MagicBlock: a Private Ephemeral Rollup for secrecy and 50 ms gameplay, VRF for the shuffle, and
            Solana for the money.
          </p>
        </Reveal>
        <div className="mt-14 grid md:grid-cols-3 gap-6">
          {EXHIBITS.map((e, i) => (
            <Reveal key={e.n} delay={i * 0.08}>
            <article className="paper frame p-7 h-full flex flex-col relative overflow-hidden">
              <Rosette seed={`step-${e.n}`} variant="medallion" className="absolute -right-20 -top-20 w-56 h-56 text-note/25" />
              <ExhibitIcon n={e.n} />
              <span className="relative t-label text-seal mt-6">
                {e.n} · {e.word}
              </span>
              <h3 className="relative t-display text-[34px] leading-[0.95] mt-3">{e.title}</h3>
              <span className="relative t-label text-ink-faint mt-3">{e.tag}</span>
              <p className="mt-3 text-[17px] leading-snug text-ink-soft">{e.body}</p>
            </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const ATTACKS = [
  ["An opponent asks the rollup for your hand", "Not served — returns null"],
  ["A stranger with their own valid token", "Not served — returns null"],
  ["A request with no token at all", "Refused at the gate"],
  ["A rogue program reads your hand on-chain and copies it to a public account", "403 · Access denied by the TEE"],
  ["Reading the deck after the game ends", "Wiped before anything returns to Solana"],
];

export function Attacks() {
  return (
    <div className="frame-light border p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="t-display text-[34px] text-paper">We attacked our own tables</h3>
        <span className="t-label text-brass-light">tests/security.ts</span>
      </div>
      <ul className="mt-6">
        {ATTACKS.map(([attack, result]) => (
          <li key={attack} className="border-t border-paper/15 py-3.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-6">
            <span className="text-[16px] text-paper/85">{attack}</span>
            <span className="t-label !text-[11px] text-mint sm:text-right sm:shrink-0 sm:max-w-[45%]">✕ {result}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ROWS: [string, string, string, string][] = [
  ["Who can see your cards", "The operator", "Nobody", "Nobody"],
  ["Shuffle you can verify", "No", "Yes", "Yes — VRF proof"],
  ["Time per action", "Instant", "Seconds, many round-trips", "~50 ms"],
  ["Gas per action", "—", "Every move", "Zero"],
  ["Payout", "Withdrawal request", "On-chain", "On-chain, automatic"],
];

export function Comparison() {
  return (
    <section className="border-b-2 border-ink">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28">
        <Reveal>
          <div className="t-label text-seal">Compared</div>
          <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4 max-w-[14ch]">Three ways to deal a card online</h2>
        </Reveal>
        {/* Phones: one block per question, Teexas first. */}
        <dl className="mt-10 sm:hidden border-t-2 border-ink">
          {ROWS.map(([label, a, b, c]) => (
            <div key={label} className="py-4 border-b border-ink/25">
              <dt className="t-label text-ink-faint">{label}</dt>
              <dd className="mt-2 flex items-baseline justify-between gap-3">
                <span className="font-display font-extrabold uppercase text-[15px]">Teexas</span>
                <span className="text-[18px] font-semibold text-right">{c}</span>
              </dd>
              <dd className="mt-1 flex justify-between gap-3 text-[14px] text-ink-soft">
                <span>Card room · {a}</span>
                <span className="text-right">Mental poker · {b}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-12 overflow-x-auto hidden sm:block">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr className="border-b-2 border-ink">
                <th className="py-4 pr-4 text-left t-label text-ink-faint font-medium w-[28%]" />
                <th className="py-4 px-4 text-left font-display uppercase text-[22px] font-extrabold">Online card room</th>
                <th className="py-4 px-4 text-left font-display uppercase text-[22px] font-extrabold">
                  &ldquo;Mental poker&rdquo; <span className="t-label text-ink-faint block !text-[10px] mt-1">ZK / MPC protocols</span>
                </th>
                <th className="py-4 px-4 text-left font-display uppercase text-[22px] font-extrabold bg-ink text-paper">Teexas</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, a, b, c]) => (
                <tr key={label} className="border-b border-ink/25">
                  <td className="py-4 pr-4 t-label text-ink-soft">{label}</td>
                  <td className="py-4 px-4 text-[18px]">{a}</td>
                  <td className="py-4 px-4 text-[18px]">{b}</td>
                  <td className="py-4 px-4 text-[18px] font-semibold bg-ink text-paper">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function Admission() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28">
        <Reveal className="relative mx-auto max-w-[980px] grid sm:grid-cols-[1fr_220px] bg-ink text-paper">
          <div className="p-8 sm:p-12 relative overflow-hidden">
            <Rosette seed="admit" variant="lace" className="absolute -left-40 -bottom-40 w-[520px] h-[520px] text-brass-light/15" />
            <div className="relative">
              <div className="t-label text-brass-light">The Teexas card room · open now</div>
              <h2 className="t-inline text-[clamp(52px,8vw,112px)] mt-4">Take a seat</h2>
              <p className="mt-4 text-[19px] max-w-[40ch] text-paper/80">
                Cash games, Sit &amp; Go, a free-roll every night and five robots to practise on. Free to play, and nobody sees your cards.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/lobby" className="btn btn-seal">
                  Open the card room
                </Link>
                <Link href="/lobby?practice=1" className="btn btn-paper">
                  Practice table
                </Link>
              </div>
            </div>
          </div>
          <div className="relative border-t-2 sm:border-t-0 sm:border-l-2 border-dashed border-paper/40 p-8 flex flex-col items-center justify-center gap-4">
            <Seal word="ADMIT" rim="TEEXAS · NOBODY SEES YOUR CARDS · " className="w-36 h-36" color="var(--color-brass-light)" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink text-paper/80">
      <GuillocheBand className="w-full h-10 text-brass-light/40" waves={36} lines={7} />
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-12 grid sm:grid-cols-3 gap-8">
        <div>
          <div className="t-inline text-[40px] text-paper">Teexas</div>
          <p className="mt-2 text-[15px] max-w-[30ch]">Printed inside a Trusted Execution Environment. Settled on Solana.</p>
        </div>
        <div className="t-label space-y-2">
          <div className="text-paper/65">Built with</div>
          <a className="block hover:text-seal" href="https://docs.magicblock.gg" target="_blank" rel="noreferrer">
            MagicBlock Private Ephemeral Rollups
          </a>
          <a className="block hover:text-seal" href="https://docs.magicblock.gg/pages/verifiable-randomness-functions-vrfs/introduction/solana-vrf" target="_blank" rel="noreferrer">
            MagicBlock VRF
          </a>
          <a className="block hover:text-seal" href="https://solana.com" target="_blank" rel="noreferrer">
            Solana
          </a>
        </div>
        <div className="t-label space-y-2 sm:text-right">
          <div className="text-paper/65">Teexas</div>
          <Link className="block hover:text-seal" href="/lobby">
            Card room
          </Link>
          <Link className="block hover:text-seal" href="/leaderboard">
            Leaderboard
          </Link>
          <Link className="block hover:text-seal" href="/#proof">
            Proof of fairness
          </Link>
          <Link className="block hover:text-seal" href="/film?play=1">
            The film
          </Link>
          <Link className="block hover:text-seal" href="/pitch">
            Pitch deck
          </Link>
          <a className="block hover:text-seal" href="https://github.com/Abhist17/teexas" target="_blank" rel="noreferrer">
            Source on GitHub
          </a>
          <a className="block hover:text-seal" href="https://x.com/teexas_" target="_blank" rel="noreferrer">
            @teexas_ on X
          </a>
        </div>
      </div>
    </footer>
  );
}
