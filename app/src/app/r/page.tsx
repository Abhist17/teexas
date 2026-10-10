import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Nav } from "@/components/ui/Nav";
import { cardParams, placeLine } from "@/lib/share";
import { Stop } from "@/components/brand/Stop";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const toQuery = (sp: Record<string, string | string[] | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
  return q;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = toQuery(await searchParams);
  const r = cardParams(q);
  const title = r.place === 1 ? `${r.name} won a Teexas table` : `${r.name} finished ${placeLine(r.place, r.players)} at Teexas`;
  // The card on the same host the link was shared from, where the game has
  // already rendered it into the CDN cache (X gives up on slow images).
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const image = `${host ? `${proto}://${host}` : ""}/api/card?${q.toString()}`;
  return {
    title,
    description: "Poker where nobody can see your cards. Not even the house.",
    openGraph: { title, description: "Nobody saw their cards. Not even the house.", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", site: "@teexas_", title, images: [image] },
  };
}

/** Landing page for a shared result: the card, then a way in. */
export default async function SharedResult({ searchParams }: Props) {
  const q = toQuery(await searchParams);
  const r = cardParams(q);
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1100px] px-4 sm:px-8 pb-24">
        <div className="t-label text-ink-faint mt-8">A Teexas result · table {r.serial}</div>
        <h1 className="t-inline text-[clamp(48px,8vw,104px)] mt-2">
          {r.place === 1 ? `${r.name} won` : `${r.name}: ${placeLine(r.place, r.players)}`}
          <Stop />
        </h1>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/card?${q.toString()}`}
          alt={`Result card: ${r.name}, ${placeLine(r.place, r.players)}, ${r.hands} hands. Nobody saw their cards.`}
          width={1200}
          height={630}
          className="mt-8 w-full h-auto frame"
        />
        <p className="mt-8 max-w-[56ch] text-[19px] leading-snug text-ink-soft">
          Every card at that table was dealt inside a hardware-sealed rollup on Solana. Nobody could see anyone else&apos;s
          hand: not the other players, not the robots, not us.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/lobby?practice=1" className="btn btn-seal">
            Play a hand <span aria-hidden>→</span>
          </Link>
          <Link href="/leaderboard" className="btn btn-paper">
            Leaderboard
          </Link>
        </div>
      </main>
    </>
  );
}
