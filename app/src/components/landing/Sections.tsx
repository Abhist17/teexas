import Link from "next/link";
import { GuillocheBand, Rosette } from "../brand/Rosette";
import { Seal } from "../brand/Seal";
import { SuitIcon } from "../cards/PlayingCard";

export function Problem() {
  return (
    <section className="paper-deep border-b-2 border-ink">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28 grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-4">
          <div className="t-label text-seal">The problem</div>
          <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4">
            The dealer is a server.
            <br />
            The server sees every card.
          </h2>
        </div>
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
          <p className="text-[19px] leading-snug max-w-[58ch]">
            Teexas removes the trusted dealer entirely. Cards are dealt by a program running inside a{" "}
            <strong>Trusted Execution Environment</strong>, the vault every account is locked in is enforced by
            hardware, and the money never leaves Solana.
          </p>
        </div>
      </div>
    </section>
  );
}

const EXHIBITS = [
  {
    n: "I",
    word: "Sealed",
    title: "Dealt inside a vault",
    body: "Your two cards are written to an account only your key may read, inside a MagicBlock Private Ephemeral Rollup running on Intel TDX. The deck's account has no readers at all — not players, not us.",
    tag: "Private Ephemeral Rollup",
  },
  {
    n: "II",
    word: "Shuffled",
    title: "Randomness nobody owns",
    body: "Each hand is shuffled from MagicBlock VRF output mixed with a secret entropy pool that every player stirs with every action. The oracle can't predict the deck, and neither can any player.",
    tag: "VRF × player entropy",
  },
  {
    n: "III",
    word: "Settled",
    title: "Paid by Solana, not by us",
    body: "Buy-ins sit in a program vault on Solana. When one player holds every chip, the table returns to Solana, secrets are wiped, and the vault pays the winners automatically.",
    tag: "Base-layer escrow",
  },
];

export function Exhibits() {
  return (
    <section id="how" className="relative border-b-2 border-ink overflow-hidden">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="t-label text-seal">How the house is kept honest</div>
            <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4">Three exhibits</h2>
          </div>
          <p className="max-w-[44ch] text-[18px] text-ink-soft">
            Built on MagicBlock: a Private Ephemeral Rollup for secrecy and 50 ms gameplay, VRF for the shuffle, and
            Solana for the money.
          </p>
        </div>
        <div className="mt-14 grid md:grid-cols-3 gap-6">
          {EXHIBITS.map((e) => (
            <article key={e.n} className="paper frame p-7 flex flex-col min-h-[460px] relative overflow-hidden">
              <Rosette seed={`exhibit-${e.n}`} variant="medallion" className="absolute -right-20 -top-20 w-64 h-64 text-note/30" />
              <div className="flex items-baseline justify-between">
                <span className="font-serif text-[76px] leading-none text-seal" style={{ fontVariationSettings: '"opsz" 72' }}>{e.n}.</span>
                <span className="t-label text-ink-faint">{e.tag}</span>
              </div>
              <div className="t-stencil text-[44px] leading-none mt-2">{e.word}</div>
              <h3 className="font-serif italic text-[24px] mt-3">{e.title}</h3>
              <p className="mt-4 text-[17px] leading-snug text-ink-soft">{e.body}</p>
              <div className="mt-auto pt-6">
                <GuillocheBand className="w-full h-8 text-note/60" waves={10} />
              </div>
            </article>
          ))}
        </div>
        <div className="mt-6 frame paper-deep p-6 sm:p-7 grid sm:grid-cols-[auto_1fr] gap-6 items-center">
          <div className="w-20 h-20 rounded-full border-2 border-ink flex items-center justify-center">
            <SuitIcon suit="d" className="w-9 h-9" color="var(--color-seal)" />
          </div>
          <p className="text-[19px] leading-snug">
            <strong>One signature to sit down.</strong> Your wallet pays the buy-in and authorises a session key that
            can only act at this table and can never move your funds. After that you play at rollup speed — no
            popups, no gas.
          </p>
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
      <div className="flex items-center justify-between gap-4">
        <h3 className="t-display text-[34px] text-paper">We attacked our own tables</h3>
        <span className="t-label text-brass-light">tests/security.ts</span>
      </div>
      <table className="w-full mt-6 text-left">
        <tbody>
          {ATTACKS.map(([attack, result]) => (
            <tr key={attack} className="border-t border-paper/15 align-top">
              <td className="py-3.5 pr-4 text-[16px] text-paper/85">{attack}</td>
              <td className="py-3.5 t-label !text-[11px] text-mint text-right whitespace-nowrap">✕ {result}</td>
            </tr>
          ))}
        </tbody>
      </table>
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
        <div className="t-label text-seal">Comparative exhibit</div>
        <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4 max-w-[14ch]">Three ways to deal a card online</h2>
        <div className="mt-12 overflow-x-auto">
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
        <div className="relative mx-auto max-w-[980px] grid sm:grid-cols-[1fr_220px] bg-ink text-paper">
          <div className="p-8 sm:p-12 relative overflow-hidden">
            <Rosette seed="admit" variant="lace" className="absolute -left-40 -bottom-40 w-[520px] h-[520px] text-brass-light/15" />
            <div className="relative">
              <div className="t-label text-brass-light">Admit one · Teexas pavilion</div>
              <h2 className="t-inline text-[clamp(52px,8vw,112px)] mt-4">Sit &amp; Go</h2>
              <p className="mt-4 text-[19px] max-w-[40ch] text-paper/80">
                Two to six players, escalating blinds, winner takes the vault. Bring friends, or warm up against the
                Westinghouse-grade robots of the 1939 fair.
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
            <Seal word="ADMIT" rim="TEEXAS · PAVILION Nº 9 · " className="w-36 h-36" color="var(--color-brass-light)" />
            <span className="t-serial !text-brass-light">Nº 0000001</span>
          </div>
        </div>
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
          <div className="text-paper/50">Built with</div>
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
          <div className="text-paper/50">Solana Blitz v9 · Crypto World&apos;s Fair</div>
          <Link className="block hover:text-seal" href="/lobby">
            Card room
          </Link>
          <Link className="block hover:text-seal" href="/#proof">
            Proof of fairness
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
