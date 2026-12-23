import { ImageResponse } from "next/og";
import { GOLD, INK, IVORY, LOGO, loadFonts, place, rosette } from "@/lib/cardArt";

/**
 * A player's profile card, 1200×630, for sharing teexas.fun/p/<name>. The
 * numbers come in the query (the profile page reads them from Solana), so
 * the image itself never touches the chain and caches forever.
 */
const int = (v: string | null, hi = 1e9) => Math.min(hi, Math.max(0, Number.parseInt(v ?? "0", 10) || 0));

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const name = (q.get("who") ?? "A player").replace(/[^\p{L}\p{N} '._-]/gu, "").slice(0, 24) || "A player";
  const wallet = (q.get("k") ?? "").replace(/[^1-9A-HJ-NP-Za-km-z]/g, "").slice(0, 44);
  const wins = int(q.get("w"));
  const games = int(q.get("g"));
  const best = int(q.get("b"), 6);
  const pw = int(q.get("pw"));
  const pg = int(q.get("pg"));
  const hands = int(q.get("h"));
  const trophies = int(q.get("t"));
  const rank = int(q.get("r"));
  const seed = [...wallet].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  const [display, mono] = await loadFonts();
  const tiles: [string, string][] = [
    [String(wins + pw), "Wins"],
    [String(games + pg), "Games"],
    [best ? place(best).toUpperCase() : "—", "Best finish"],
    [String(trophies), "Trophies"],
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          fontFamily: "Mono",
          color: IVORY,
          backgroundImage: "radial-gradient(circle at 24% 50%, #1d6149 0%, #0f3a2c 38%, #071f17 70%, #030b08 100%)",
        }}
      >
        <div style={{ position: "absolute", top: 18, left: 18, width: 1164, height: 594, border: `2px solid ${GOLD}`, opacity: 0.7, display: "flex" }} />
        <div style={{ position: "absolute", top: 26, left: 26, width: 1148, height: 578, border: `1px solid ${GOLD}`, opacity: 0.35, display: "flex" }} />
        {/* The player's medallion: their own guilloché, the mark in the middle */}
        <div
          style={{
            position: "absolute",
            left: 80,
            top: 105,
            width: 420,
            height: 420,
            borderRadius: 999,
            border: `3px solid ${GOLD}`,
            backgroundImage: "radial-gradient(circle at 40% 35%, #1b4a3a 0%, #0b2a20 70%)",
            boxShadow: "0 30px 70px rgb(var(--shade)/.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img src={rosette(seed, GOLD, 18, 0.55)} width={400} height={400} style={{ position: "absolute", left: 7, top: 7, opacity: 0.6 }} />
          <div style={{ display: "flex", width: 150, height: 150, borderRadius: 999, background: IVORY, border: `3px solid ${INK}`, alignItems: "center", justifyContent: "center" }}>
            <img src={LOGO} width={96} height={96} />
          </div>
        </div>
        {rank > 0 && (
          <div
            style={{
              position: "absolute",
              left: 330,
              top: 420,
              display: "flex",
              backgroundImage: "radial-gradient(circle at 35% 30%, #fff1c9 0%, #e0bf74 45%, #b48a3c 100%)",
              color: INK,
              border: `3px solid ${INK}`,
              borderRadius: 999,
              padding: "12px 22px",
              fontFamily: "Display",
              fontSize: 40,
              boxShadow: "0 14px 30px rgb(var(--shade)/.6)",
            }}
          >
            #{rank}
          </div>
        )}
        <div style={{ position: "absolute", left: 560, top: 74, width: 590, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 18, letterSpacing: 4, color: GOLD }}>TEEXAS HOLD&apos;EM · PLAYER</div>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: name.length > 14 ? 76 : 96, lineHeight: 0.95, marginTop: 18, textTransform: "uppercase" }}>{name}</div>
          <div style={{ display: "flex", marginTop: 34 }}>
            {tiles.map(([v, label]) => (
              <div key={label} style={{ display: "flex", flexDirection: "column", width: 138, marginRight: 8, borderTop: `2px solid ${GOLD}`, paddingTop: 12 }}>
                <div style={{ display: "flex", fontFamily: "Display", fontSize: 58, lineHeight: 1, color: GOLD }}>{v}</div>
                <div style={{ display: "flex", fontSize: 15, letterSpacing: 2, marginTop: 8, textTransform: "uppercase", opacity: 0.85 }}>{label}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 19, marginTop: 30, opacity: 0.9 }}>
            {`${wins} ${wins === 1 ? "win" : "wins"} vs people · ${pw} vs robots · ${hands.toLocaleString("en-US")} hands`}
          </div>
        </div>
        <div style={{ position: "absolute", left: 560, bottom: 54, display: "flex", fontSize: 16, letterSpacing: 2, color: GOLD, opacity: 0.8 }}>
          NOBODY SEES YOUR CARDS · TEEXAS.FUN
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Display", data: display, weight: 900, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
      headers: { "cache-control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
