"use client";

import type { ReactNode } from "react";
import { Rosette } from "../brand/Rosette";
import { Chip } from "../cards/Chip";
import { CardBack, PlayingCard } from "../cards/PlayingCard";

/** A felt "window" with a small scene in it (or a dark room for scenes that bring their own felt). */
function Window({ children, felt, room = false }: { children: ReactNode; felt?: "navy" | "red"; room?: boolean }) {
  return (
    <div data-felt={felt} className={`relative aspect-[16/10] overflow-hidden border-b-2 border-ink ${room ? "night" : "felt"}`}>
      {!room && <div className="absolute inset-[7%] rounded-[50%] border border-mint/15" />}
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/** A small card table: wooden rail, brass trim, the real felt and a guilloché. */
function MiniTable({ felt, width, label, picked = false, children }: { felt: "green" | "navy" | "red"; width: string; label: string; picked?: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5" style={{ width }}>
      <div data-felt={felt === "green" ? undefined : felt} className={`relative w-full aspect-[100/62] transition-transform duration-500 ${picked ? "-translate-y-1.5 group-hover:-translate-y-3" : "group-hover:-translate-y-1"}`}>
        {/* Six chairs around the rail */}
        {[200, 250, 290, 340, 20, 70, 110, 160].slice(0, 8).map((deg) => {
          const a = (deg * Math.PI) / 180;
          return (
            <span
              key={deg}
              className="absolute w-[9%] aspect-square rounded-[30%] bg-[#1b120a] border border-[#b48a3c]/70 shadow-[0_3px_6px_rgba(0,0,0,.6)] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${50 + Math.cos(a) * 54}%`, top: `${50 + Math.sin(a) * 60}%` }}
            />
          );
        })}
        <div className="absolute inset-0 rounded-[50%] bg-[linear-gradient(180deg,#6b4526_0%,#3a2615_55%,#24170b_100%)] shadow-[0_0_0_1.5px_#b48a3c,0_0_0_3px_#140d06,0_18px_26px_-12px_rgba(0,0,0,.9)]" />
        <div className="absolute rounded-[50%] felt overflow-hidden shadow-[inset_0_0_0_1.5px_#b48a3c,inset_0_8px_16px_rgba(0,0,0,.55)]" style={{ inset: "10% 7.5%" }}>
          <div className="absolute inset-[12%] rounded-[50%] border border-mint/20" />
          <Rosette seed={`mini-${felt}`} variant="lace" lines={10} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[64%] aspect-square text-mint/[0.14]" />
          <div className="absolute inset-0 flex items-center justify-center gap-1">{children}</div>
        </div>
        {picked && (
          <span className="absolute -top-2 -right-1 w-6 h-6 rounded-full bg-brass-light border-2 border-ink text-ink text-[12px] font-bold flex items-center justify-center shadow-[0_4px_8px_rgba(0,0,0,.5)]">
            ✓
          </span>
        )}
      </div>
      <span className={`t-label !text-[10px] ${picked ? "text-brass-light" : "text-paper/70"}`}>{label}</span>
    </div>
  );
}

const MiniCards = () => (
  <span className="relative flex">
    <span className="relative block w-[18px] h-[25px] -rotate-[10deg] translate-x-[3px]">
      <CardBack seed="mini-a" />
    </span>
    <span className="relative block w-[18px] h-[25px] rotate-[8deg] -translate-x-[3px]">
      <CardBack seed="mini-b" />
    </span>
  </span>
);
const MiniChips = ({ amount }: { amount: number }) => (
  <span className="relative block w-[16px] h-[22px]">
    {[0, 1, 2].map((i) => (
      <span key={i} className="absolute left-0" style={{ bottom: i * 3 }}>
        <Chip amount={amount} size={16} />
      </span>
    ))}
  </span>
);

const Badge = ({ name, className = "" }: { name: string; className?: string }) => (
  <span className={`absolute bg-paper text-ink border border-ink shadow-[2px_3px_0_var(--color-ink)] px-2.5 py-1 font-display font-extrabold uppercase text-[13px] ${className}`}>
    {name}
  </span>
);

const TILES: { title: string; body: string; scene: ReactNode; room?: boolean }[] = [
  {
    title: "Throw a tomato",
    body: "Emojis, quick chat and throws: 🍅 splats, 💣 shakes the table, 👑 crowns the winner. Every one an on-chain move, free.",
    scene: (
      <>
        <svg viewBox="0 0 320 200" className="absolute inset-0 w-full h-full" aria-hidden>
          <path d="M70 150 Q160 10 250 60" fill="none" stroke="#e0bf74" strokeOpacity=".7" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
        </svg>
        <Badge name="You" className="left-[9%] bottom-[14%]" />
        <svg viewBox="0 0 100 100" className="absolute right-[19%] top-[9%] w-14 h-14 opacity-85" aria-hidden>
          <path d="M50 14c8 0 9 12 17 10s14-6 15 3-9 11-6 18 14 9 9 18-14 2-18 9 2 16-8 16-6-12-14-12-16 9-20 1 6-12 1-18-16-6-14-15 13-4 14-12-8-14 1-17 13 7 23-1z" fill="#c4321f" />
        </svg>
        <Badge name="Sparko" className="right-[8%] top-[22%] z-10" />
        <span className="absolute left-[47%] top-[14%] text-[30px] -rotate-12 transition-transform duration-500 group-hover:translate-x-10 group-hover:rotate-90">🍅</span>
        <span className="absolute right-[7%] bottom-[10%] text-[18px] tracking-[0.25em] opacity-90">🍺🌹💣👑</span>
      </>
    ),
  },
  {
    title: "Show your bluff",
    body: "Folded a seven-deuce and took the pot? Only your key can turn your cards public, so the reveal is yours to make.",
    scene: (
      <div className="relative flex gap-2 -rotate-3">
        <PlayingCard card={5} size="md" />
        <PlayingCard card={13} size="md" />
        <span className="absolute left-1/2 -bottom-4 -translate-x-1/2 whitespace-nowrap bg-brass-light text-ink border border-ink shadow-[2px_3px_0_var(--color-ink)] px-2 py-0.5 font-display font-extrabold uppercase text-[13px]">
          Shown by choice
        </span>
      </div>
    ),
  },
  {
    title: "Rabbit hunt",
    body: "Hand over before the river? See the cards that would have come, straight from the sealed deck, and never anything more.",
    scene: (
      <div className="flex gap-1.5">
        {[24, 44, 39].map((c) => (
          <PlayingCard key={c} card={c} size="sm" />
        ))}
        {[7, 49].map((c) => (
          <PlayingCard key={c} card={c} size="sm" dim />
        ))}
      </div>
    ),
  },
  {
    title: "Trophies and a profile",
    body: "Every win is written to Solana. Mint it as a trophy NFT and share your record at teexas.fun/p/your-name.",
    scene: (
      <div className="flex items-center gap-4">
        <span className="w-24 h-24 rounded-full border-2 border-ink bg-[radial-gradient(circle_at_35%_30%,#fff1c9_0%,#e0bf74_45%,#b48a3c_100%)] shadow-[0_14px_30px_-10px_rgba(0,0,0,.8)] flex flex-col items-center justify-center text-ink">
          <span className="font-display font-black text-[34px] leading-none">1ST</span>
          <span className="t-label !text-[9px]">place</span>
        </span>
        <span className="t-label !text-[11px] text-paper bg-ink/70 border border-brass-light/50 px-2.5 py-1.5">teexas.fun/p/you</span>
      </div>
    ),
  },
  {
    title: "Your felt, your colour",
    body: "Green, navy or red: pick the cloth from the table header. It stays with you on every table.",
    room: true,
    scene: (
      <div className="w-full px-[6%] flex items-end justify-center gap-[6%]">
        <MiniTable felt="green" width="25%" label="Green">
          <MiniChips amount={25} />
        </MiniTable>
        <MiniTable felt="navy" width="32%" label="Navy · picked" picked>
          <MiniCards />
          <MiniChips amount={500} />
        </MiniTable>
        <MiniTable felt="red" width="25%" label="Red">
          <MiniChips amount={2500} />
        </MiniTable>
      </div>
    ),
  },
  {
    title: "Talk across the table",
    body: "Nice hand. Ship it. GG. Quick chat and reactions float over your seat for everyone at the table, in about 50 ms.",
    scene: (
      <div className="relative w-full h-full">
        {[
          ["Nice hand!", "left-[10%] top-[18%]"],
          ["Ship it!", "right-[12%] top-[34%]"],
          ["GG 🫡", "left-[24%] bottom-[18%]"],
        ].map(([t, cls]) => (
          <span key={t} className={`absolute ${cls} bg-paper text-ink border border-ink rounded-[14px] rounded-bl-none px-3 py-1.5 font-serif italic text-[16px] shadow-[2px_3px_0_var(--color-ink)]`}>
            {t}
          </span>
        ))}
        <span className="absolute right-[18%] bottom-[16%] text-[30px]">👏</span>
      </div>
    ),
  },
];

export function Alive() {
  return (
    <section className="paper-deep border-b-2 border-ink">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="t-label text-seal">At the table</div>
            <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4">A table that feels alive.</h2>
          </div>
          <p className="max-w-[40ch] text-[18px] text-ink-soft">The cards are sealed. Everything around them is meant to be loud.</p>
        </div>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {TILES.map((t, i) => (
            <article key={t.title} className="group paper frame overflow-hidden">
              <Window felt={i === 3 ? "navy" : undefined} room={t.room}>
                {t.scene}
              </Window>
              <div className="p-5">
                <h3 className="font-display font-extrabold uppercase text-[24px] leading-none">{t.title}</h3>
                <p className="mt-2.5 text-[16px] leading-snug text-ink-soft">{t.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
