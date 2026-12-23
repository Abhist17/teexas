"use client";

import { currentFreeroll } from "@teexas/sdk";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FREEROLL_TIME } from "@/lib/config";
import { countdown, freerollWhen } from "@/lib/useFreerolls";
import { Rosette } from "../brand/Rosette";
import { Chip } from "../cards/Chip";
import { Reveal } from "./Reveal";

/** Four ways to play, as admission tickets. */
export function Modes() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const fr = currentFreeroll(now ?? 0, FREEROLL_TIME);
  const when = now ? freerollWhen(fr.startsAt, now) : null;
  const tickets = [
    {
      kind: "Cash game",
      title: "Sit down any time",
      body: "Take any empty seat with the chips you choose, even mid-hand. Leave whenever you like: your chips go straight back to your wallet in SOL.",
      note: "Fixed blinds, no fee",
      cta: "Open a cash table",
      href: "/lobby",
      stub: <Chip amount={500} size={58} />,
    },
    {
      kind: "Sit & Go",
      title: "Last one standing",
      body: "Two to six players, the same chips each, blinds that keep rising. The winner takes the pool, paid by the vault the moment the game ends.",
      note: "Turbo, standard or deep. Pays 65/35 at four seats or more",
      cta: "Open a Sit & Go",
      href: "/lobby",
      stub: <Chip amount={2500} size={58} />,
    },
    {
      kind: "Daily free-roll",
      title: when ? `${when.day} · ${when.time}` : "Every night",
      body: `Six seats, free to enter, one winner a day. It starts on time with everyone seated, and every finish scores points on the free-roll board.${now && fr.startsAt > now ? ` Starts in ${countdown(fr.startsAt - now)}.` : ""}`,
      note: "Free, with a 30-day points board",
      cta: "Register free",
      href: "/lobby",
      stub: <span className="font-display font-black text-[34px] leading-none text-seal">9PM</span>,
    },
    {
      kind: "Practice",
      title: "Five robots, five styles",
      body: "A maniac who shows his bluffs, a rock, a calling station, a gambler and a machine. Same TEE rules as you; nothing to lose.",
      note: "Elektro, Sparko, Trylon, Perisphere and Futurama",
      cta: "Deal me in",
      href: "/lobby?practice=1",
      stub: <Rosette seed="bot-Sparko" variant="medallion" lines={6} className="w-16 h-16 text-note" />,
    },
  ];
  return (
    <section>
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="t-display text-[clamp(44px,6vw,84px)]">Pick your table.</h2>
          </div>
          <p className="max-w-[40ch] text-[18px] text-ink-soft">Free to play on devnet, with test SOL on the house. One signature to sit, then no more popups.</p>
        </Reveal>
        <div className="mt-12 grid md:grid-cols-2 gap-5">
          {tickets.map((t, i) => (
            <Reveal key={t.kind} delay={(i % 2) * 0.08}>
            <article className="group h-full grid grid-cols-[72px_minmax(0,1fr)] min-[380px]:grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[120px_minmax(0,1fr)] border border-ink bg-paper hover:bg-paper-light transition-colors">
              <div className="relative border-r-2 border-dashed border-ink/50 flex flex-col items-center justify-center gap-3 py-6 overflow-hidden">
                <Rosette seed={`mode-${i}`} variant="medallion" lines={8} className="absolute w-32 h-32 text-note/15" />
                <span className="relative">{t.stub}</span>
              </div>
              <div className="p-5 sm:p-6 flex flex-col">
                <div className="t-label text-seal">{t.kind}</div>
                <h3 className="font-display font-extrabold uppercase text-[30px] sm:text-[34px] leading-[0.95] mt-2">{t.title}</h3>
                <p className="mt-3 text-[16px] leading-snug text-ink-soft">{t.body}</p>
                <p className="mt-3 t-label text-ink-faint">{t.note}</p>
                <Link href={t.href} className="mt-auto pt-5 self-start">
                  <span className="btn btn-ink !text-[14px] !py-2.5 !px-4">
                    {t.cta} <span aria-hidden>→</span>
                  </span>
                </Link>
              </div>
            </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
