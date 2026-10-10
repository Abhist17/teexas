import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Rosette } from "@/components/brand/Rosette";
import { Footer } from "@/components/landing/Sections";
import { Nav } from "@/components/ui/Nav";
import { chips, ordinal, sol } from "@/lib/format";
import { loadProfile, profilePath, profileQuery } from "@/lib/profile";
import { ProfileActions } from "./ProfileActions";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : "";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await loadProfile((await params).id);
  if (!p) return { title: "Player not found" };
  const s = p.stats;
  const title = `${p.name} on Teexas`;
  const description = s
    ? `${s.wins + s.practiceWins} wins · ${s.games + s.practiceGames} games · ${p.trophiesEarned} trophies. Poker where nobody sees your cards.`
    : "Poker where nobody sees your cards. Not even the house.";
  const image = `${await origin()}/api/pcard?${profileQuery(p)}`;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", site: "@teexas_", title, description, images: [image] },
  };
}

export default async function Profile({ params }: Props) {
  const p = await loadProfile((await params).id);
  if (!p) {
    return (
      <>
        <Nav />
        <main className="mx-auto max-w-[900px] px-4 sm:px-8 py-24 text-center">
          <div className="t-display text-[56px]">No such player</div>
          <p className="mt-3 text-ink-soft text-[18px]">Nobody has that name or wallet on Teexas yet. Maybe it&apos;s you?</p>
          <Link href="/lobby" className="btn btn-ink mt-8">
            Play
          </Link>
        </main>
      </>
    );
  }
  const s = p.stats;
  const tiles: [string, string][] = s
    ? [
        ["Wins vs people", chips(s.wins)],
        ["Games vs people", chips(s.games)],
        ["Best finish", s.bestPlace ? ordinal(s.bestPlace) : "—"],
        ["Paid finishes", chips(s.cashes)],
        ["Wins vs robots", `${s.practiceWins} / ${s.practiceGames}`],
        ["Hands played", chips(s.hands)],
        ...(s.wonLamports ? ([["SOL won", sol(s.wonLamports)]] as [string, string][]) : []),
        ...(p.rank ? ([["Leaderboard", `#${p.rank}`]] as [string, string][]) : []),
      ]
    : [];
  const wins = s ? s.wins + s.practiceWins : 0;
  const shareText = s
    ? `My Teexas record: ${wins} wins in ${s.games + s.practiceGames} games${p.rank ? `, #${p.rank} on the leaderboard` : ""} 🃏\n\nPoker where nobody sees your cards. Not even the house.`
    : "Poker where nobody sees your cards. Not even the house. 🃏";
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1100px] px-4 sm:px-8 pb-24">
        <section className="pt-8 sm:pt-12 flex flex-wrap items-center gap-6 sm:gap-10">
          <Rosette seed={p.wallet} variant="medallion" lines={9} className="w-28 h-28 sm:w-36 sm:h-36 text-note shrink-0" />
          <div className="min-w-0">
            <div className="t-label text-seal">Player · recorded on Solana</div>
            <h1 className="t-inline text-[clamp(48px,9vw,112px)] leading-[0.95] mt-2 break-words">{p.name}</h1>
            <a
              className="t-label !text-[11px] text-ink-faint underline mt-2 inline-block"
              href={`https://explorer.solana.com/address/${p.wallet}?cluster=devnet`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {p.wallet.slice(0, 6)}…{p.wallet.slice(-6)}
            </a>
          </div>
        </section>

        {s ? (
          <dl className="mt-10 grid grid-cols-2 sm:grid-cols-4 border-t-2 border-ink">
            {tiles.map(([label, value]) => (
              <div key={label} className="pt-4 pb-5 pr-4 border-b border-ink/20">
                <dt className="t-label text-ink-faint">{label}</dt>
                <dd className="font-display font-extrabold text-[clamp(30px,4vw,46px)] leading-none mt-2">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-10 text-[18px] text-ink-soft">No games recorded yet.</p>
        )}

        <section className="mt-12">
          <div className="t-label text-ink-faint">
            Trophies · {p.trophiesEarned} earned{p.trophiesMinted ? ` · ${p.trophiesMinted} minted as NFTs` : ""}
          </div>
          {p.trophiesEarned === 0 ? (
            <p className="mt-3 text-ink-soft text-[16px]">Win a table to earn the first one.</p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-3">
              {Array.from({ length: Math.min(p.trophiesEarned, 24) }).map((_, i) => (
                <div
                  key={i}
                  title={i < p.trophiesMinted ? "Minted as an NFT" : "Earned"}
                  className={`w-16 h-16 rounded-full border-2 border-ink flex items-center justify-center text-[28px] ${i < p.trophiesMinted ? "bg-brass-light" : "bg-paper-deep"}`}
                >
                  🏆
                </div>
              ))}
              {p.trophiesEarned > 24 && <div className="w-16 h-16 flex items-center justify-center t-label">+{p.trophiesEarned - 24}</div>}
            </div>
          )}
        </section>

        {s?.lastPlayed ? (
          <p className="mt-8 t-label !text-[11px] text-ink-faint">Last game {new Date(s.lastPlayed * 1000).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}</p>
        ) : null}
        <ProfileActions path={profilePath(p)} text={shareText} imageQuery={profileQuery(p)} />
      </main>
      <Footer />
    </>
  );
}
